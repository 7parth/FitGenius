"""Run from web/backend with python -m scripts.load_foods --help."""

import argparse
import csv
import hashlib
import io
import json
import re
import shutil
import tempfile
from collections import Counter, defaultdict
from decimal import Decimal, InvalidOperation
from pathlib import Path
from urllib.request import urlopen
from zipfile import ZipFile

from sqlalchemy import select, text
from sqlalchemy.orm import selectinload

from app.models.food import Food, FoodUnit
from app.services.food_nutrients import CORE, NUTRIENTS, decimal_strings, normalize_name

HERE = Path(__file__).parent
SOURCES = json.loads((HERE / "usda_sources.json").read_text())
MAPPING = json.loads((HERE / "usda_nutrients.json").read_text())
MASS_IN_GRAMS = {"g": Decimal(1), "mg": Decimal(".001"), "ug": Decimal(".000001")}


def verify(path, digest):
    with path.open("rb") as stream:
        if hashlib.file_digest(stream, "sha256").hexdigest() != digest:
            raise ValueError("checksum_mismatch")


def download(source, directory):
    directory.mkdir(parents=True, exist_ok=True)
    path = directory / source["url"].rsplit("/", 1)[1]
    if not path.exists():
        with tempfile.NamedTemporaryFile(dir=directory, delete=False) as tmp:
            staging = Path(tmp.name)
        try:
            with urlopen(source["url"], timeout=90) as remote, staging.open("wb") as out:  # noqa: S310 (pinned USDA manifest)
                shutil.copyfileobj(remote, out)
            verify(staging, source["sha256"])
            staging.replace(path)
        finally:
            staging.unlink(missing_ok=True)
    verify(path, source["sha256"])
    return path


def rows(archive, table):
    (member,) = (name for name in archive.namelist() if Path(name).name == table + ".csv")
    with io.TextIOWrapper(archive.open(member), encoding="utf-8-sig", newline="") as stream:
        yield from csv.DictReader(stream)


def convert(value, unit, target):
    unit = unit.lower().replace("µ", "u").replace("μ", "u")
    amount = Decimal(value)
    if not amount.is_finite() or amount < 0:
        raise ValueError("invalid_nutrient")
    if unit == target:
        return amount
    if unit == "kj" and target == "kcal":
        return amount / Decimal("4.184")
    if unit in MASS_IN_GRAMS and target in MASS_IN_GRAMS:
        return amount * MASS_IN_GRAMS[unit] / MASS_IN_GRAMS[target]
    raise ValueError("unexpected_nutrient_unit")


def read_portions(archive, foods, counts):
    measures = {r["id"]: r["name"] for r in rows(archive, "measure_unit")}
    portions = defaultdict(dict)
    for row in rows(archive, "food_portion"):
        fid = row["fdc_id"]
        if fid not in foods:
            continue
        measure = measures.get(row["measure_unit_id"], "")
        if measure.lower() in ("undetermined", "quantity not specified"):
            measure = ""
        label = " ".join(filter(None, [measure, row["modifier"]])).strip() or row["portion_description"]
        try:
            # Empty 'amount' gives no reliable divisor for a single named unit.
            weight, amount = Decimal(row["gram_weight"]), Decimal(row["amount"])
            if not label or min(weight, amount) <= 0:
                raise ValueError
        except (InvalidOperation, ValueError):
            counts["skipped_portion_missing_measure"] += 1
            continue
        per_unit = weight / amount
        if label == "g":
            continue
        if label in portions[fid] and portions[fid][label] != per_unit:
            label = f"{label} ({per_unit.normalize():f} g)"
        portions[fid][label] = per_unit
    return portions


def read_foods(archive, source, counts):
    foods = {}
    for row in rows(archive, "food"):
        if row["data_type"] == source["data_type"]:
            foods[row["fdc_id"]] = row
        else:
            counts["excluded_other_data_type"] += 1
    categories = {r["id"]: r["description"] for r in rows(archive, "food_category")}
    definitions = {r["id"]: r["unit_name"] for r in rows(archive, "nutrient")}
    targets = {nid: spec["unit"] for spec in MAPPING.values() for nid in spec["ids"]}
    values = defaultdict(dict)
    invalid = set()
    for row in rows(archive, "food_nutrient"):
        fid, nid = row["fdc_id"], row["nutrient_id"]
        if fid not in foods or nid not in targets or not row["amount"]:
            continue
        try:
            value = convert(row["amount"], definitions[nid], targets[nid])
            if nid in values[fid] and value != values[fid][nid]:
                raise ValueError("conflicting_nutrient")
            values[fid][nid] = value
        except (ValueError, InvalidOperation, KeyError):
            invalid.add(fid)
    portions = read_portions(archive, foods, counts)
    for fid, row in foods.items():
        nutrients = {}
        for key, spec in MAPPING.items():
            for nid in spec["ids"]:
                if nid in values[fid]:
                    nutrients[key] = values[fid][nid]
                    break
        name = row["description"].strip()
        if fid in invalid or not name:
            counts["skipped_invalid_record"] += 1
            continue
        if any(key not in nutrients for key in CORE):
            counts["skipped_missing_core"] += 1
            continue
        if (
            any(value > 100 for key, value in nutrients.items() if key.endswith("_g"))
            or nutrients["kcal"] > 1000
            or nutrients.get("sodium_mg", 0) > 100000
        ):
            counts["skipped_impossible_value"] += 1
            continue
        estimate = 4 * (nutrients["protein_g"] + nutrients["carbs_g"]) + 9 * nutrients["fat_g"]
        if abs(nutrients["kcal"] - estimate) > max(30, nutrients["kcal"] * Decimal(".2")):
            counts["flagged_energy_discrepancy"] += 1
        state = "unspecified"
        if re.search(r"\braw\b", name, re.I):
            state = "raw"
        elif re.search(r"\b(cooked|boiled|roasted|baked|fried|steamed)\b", name, re.I):
            state = "cooked"
        yield (
            fid,
            dict(
                name=name,
                name_normalized=normalize_name(name),
                release=source["release"],
                category=categories.get(row["food_category_id"]),
                state=state,
                micronutrients=decimal_strings({k: v for k, v in nutrients.items() if k not in NUTRIENTS}),
                **{k: nutrients.get(k) for k in NUTRIENTS},
            ),
            portions[fid],
        )


def import_archive(db, path, source, dry_run=False):
    counts = Counter()
    if not dry_run and db.get_bind().dialect.name == "postgresql":
        db.execute(text("SELECT pg_advisory_xact_lock(706321814)"))
    existing = {}
    if not dry_run:
        existing = {
            f.source_id: f
            for f in db.scalars(select(Food).where(Food.source == "usda").options(selectinload(Food.units)))
        }
    with ZipFile(path) as archive:
        for fid, fields, units in read_foods(archive, source, counts):
            counts["eligible" if dry_run else "loaded"] += 1
            if dry_run:
                continue
            food = existing.get(fid)
            if food is None:
                food = Food(source="usda", source_id=fid)
                db.add(food)
            for key, value in fields.items():
                setattr(food, key, value)
            previous = {u.unit_name: u for u in food.units}
            updated = []
            for label, weight in units.items():
                unit = previous.get(label) or FoodUnit(unit_name=label)
                unit.grams_per_unit = weight
                updated.append(unit)
            food.units = updated
    return counts


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("dataset", choices=SOURCES)
    parser.add_argument("--archive", type=Path, help="Use a local copy of the pinned archive")
    parser.add_argument("--data-dir", type=Path, default=HERE.parent / "data" / "usda")
    parser.add_argument(
        "--dry-run", action="store_true", help="Validate all rows without opening the database"
    )
    args = parser.parse_args()
    source = SOURCES[args.dataset]
    path = args.archive or download(source, args.data_dir)
    verify(path, source["sha256"])
    if args.dry_run:
        counts = import_archive(None, path, source, dry_run=True)
    else:
        from app.core.database import SessionLocal

        with SessionLocal.begin() as db:
            counts = import_archive(db, path, source)
    print(json.dumps(counts, sort_keys=True))


if __name__ == "__main__":
    main()
