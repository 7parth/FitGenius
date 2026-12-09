"""Load curated Open Food Facts India packaged market SKUs into FitGenius.

Run from web/backend with:
  python -m scripts.load_off_india --dry-run
  python -m scripts.load_off_india
"""

import argparse
import hashlib
import json
from collections import Counter
from decimal import Decimal
from pathlib import Path

from sqlalchemy import select, text
from sqlalchemy.orm import selectinload

from app.models.food import Food, FoodUnit
from app.services.food_nutrients import CORE, NUTRIENTS, normalize_name

HERE = Path(__file__).parent
SOURCES = json.loads((HERE / "off_india_sources.json").read_text())


def verify(path: Path, digest: str) -> None:
    with path.open("rb") as stream:
        if hashlib.file_digest(stream, "sha256").hexdigest() != digest:
            raise ValueError("checksum_mismatch")


def read_off_catalog(path: Path, release: str, counts: Counter):
    items = json.loads(path.read_text())
    for item in items:
        code = str(item.get("source_id") or "").strip()
        name = str(item.get("name") or "").strip()
        if not code or not name:
            counts["skipped_missing_id_or_name"] += 1
            continue
        nutrients = {}
        for key in NUTRIENTS:
            val = item.get(key)
            if val is not None:
                dec = Decimal(str(val))
                if dec < 0:
                    counts["skipped_negative_nutrient"] += 1
                    nutrients = {}
                    break
                nutrients[key] = dec
        if any(key not in nutrients for key in CORE):
            counts["skipped_missing_core"] += 1
            continue
        if (
            any(value > 100 for key, value in nutrients.items() if key.endswith("_g"))
            or nutrients["kcal"] > 960
            or nutrients.get("sodium_mg", Decimal(0)) > 100000
        ):
            counts["skipped_impossible_value"] += 1
            continue

        units = {
            str(label): Decimal(str(grams))
            for label, grams in (item.get("units") or {}).items()
            if label and grams and Decimal(str(grams)) > 0
        }
        aliases = normalize_name(f"{item.get('search_aliases', '')} {item.get('brand', '')}")
        yield (
            code,
            dict(
                name=name,
                name_normalized=normalize_name(name),
                search_aliases=aliases,
                search_rank=int(item.get("search_rank", 20)),
                release=release,
                category=item.get("category") or "Indian Market",
                state=item.get("state") or "packaged",
                is_recipe=False,
                micronutrients={},
                **{key: nutrients.get(key) for key in NUTRIENTS},
            ),
            units,
        )


def import_off_india(db, path: Path, release: str, dry_run: bool = False) -> Counter:
    counts: Counter = Counter()
    if not dry_run and db.get_bind().dialect.name == "postgresql":
        db.execute(text("SELECT pg_advisory_xact_lock(706321816)"))
    existing = {}
    if not dry_run:
        existing = {
            f.source_id: f
            for f in db.scalars(select(Food).where(Food.source == "off").options(selectinload(Food.units)))
        }
    for code, fields, units in read_off_catalog(path, release, counts):
        counts["eligible" if dry_run else "loaded"] += 1
        if dry_run:
            continue
        food = existing.get(code)
        if food is None:
            food = Food(source="off", source_id=code)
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


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--catalog", type=Path, help="Use a custom OFF India JSON catalog")
    parser.add_argument("--dry-run", action="store_true", help="Validate without opening DB")
    args = parser.parse_args()

    spec = SOURCES["off_india"]
    path = args.catalog or (HERE / spec["catalog_file"])
    if not args.catalog:
        verify(path, spec["sha256"])

    if args.dry_run:
        counts = import_off_india(None, path, spec["release"], dry_run=True)
    else:
        from app.core.database import SessionLocal

        with SessionLocal.begin() as db:
            counts = import_off_india(db, path, spec["release"])
    print(json.dumps(counts, sort_keys=True))


if __name__ == "__main__":
    main()
