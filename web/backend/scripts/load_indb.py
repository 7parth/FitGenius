"""Load curated or full INDB 2024 Indian foods & recipes into the local catalog.

Run from web/backend with:
  python -m scripts.load_indb --dry-run
  python -m scripts.load_indb
"""

import argparse
import hashlib
import json
import re
import shutil
import tempfile
import xml.etree.ElementTree as ET
from collections import Counter
from decimal import Decimal, InvalidOperation
from pathlib import Path
from urllib.request import urlopen
from zipfile import ZipFile

from sqlalchemy import select, text
from sqlalchemy.orm import selectinload

from app.models.food import Food, FoodUnit
from app.services.food_nutrients import CORE, NUTRIENTS, decimal_strings, normalize_name

HERE = Path(__file__).parent
SOURCES = json.loads((HERE / "indb_sources.json").read_text())
CURATED_SPEC = {
    row["food_code"]: row for row in json.loads((HERE / "indb_curated.json").read_text())
}

INDB_CORE_MAP = {
    "kcal": "energy_kcal",
    "protein_g": "protein_g",
    "carbs_g": "carb_g",
    "fat_g": "fat_g",
    "fiber_g": "fibre_g",
    "sugar_g": "freesugar_g",
    "sodium_mg": "sodium_mg",
}

INDB_MICRO_MAP = {
    "calcium_mg": "calcium_mg",
    "iron_mg": "iron_mg",
    "magnesium_mg": "magnesium_mg",
    "potassium_mg": "potassium_mg",
    "vitamin_c_mg": "vitc_mg",
    "zinc_mg": "zinc_mg",
}

SHEET_NS = "{http://schemas.openxmlformats.org/spreadsheetml/2006/main}"


def verify(path: Path, digest: str) -> None:
    with path.open("rb") as stream:
        if hashlib.file_digest(stream, "sha256").hexdigest() != digest:
            raise ValueError("checksum_mismatch")


def download(source: dict, directory: Path) -> Path:
    directory.mkdir(parents=True, exist_ok=True)
    path = directory / source["filename"]
    if not path.exists():
        with tempfile.NamedTemporaryFile(dir=directory, delete=False) as tmp:
            staging = Path(tmp.name)
        try:
            with urlopen(source["url"], timeout=90) as remote, staging.open("wb") as out:  # noqa: S310 (pinned INDB manifest)
                shutil.copyfileobj(remote, out)
            verify(staging, source["sha256"])
            staging.replace(path)
        finally:
            staging.unlink(missing_ok=True)
    verify(path, source["sha256"])
    return path


def _parse_safe_xml(payload: bytes) -> ET.Element:
    """Reject DTD/entity declarations before parsing SHA-256 verified XLSX XML."""
    if b"<!ENTITY" in payload or b"<!DOCTYPE" in payload:
        raise ValueError("unsafe_xml_declaration")
    return ET.fromstring(payload)  # noqa: S314 (SHA-256 verified archive, DTD/ENTITY rejected)


def parse_xlsx_sheet(path: Path) -> list[dict[str, str]]:
    """Parse sheet1 of ANUVAAD_INDB_2024.xlsx using stdlib XML/ZIP."""
    with ZipFile(path) as archive:
        ss: list[str] = []
        if "xl/sharedStrings.xml" in archive.namelist():
            root = _parse_safe_xml(archive.read("xl/sharedStrings.xml"))
            for si in root.findall(f"{SHEET_NS}si"):
                ss.append("".join(t.text or "" for t in si.iter() if t.tag.endswith("}t")))
        sheet = _parse_safe_xml(archive.read("xl/worksheets/sheet1.xml"))
        raw_rows: list[dict[str, str]] = []
        for row in sheet.findall(f".//{SHEET_NS}sheetData/{SHEET_NS}row"):
            vals: dict[str, str] = {}
            for cell in row.findall(f"{SHEET_NS}c"):
                col = "".join(ch for ch in cell.attrib.get("r", "") if ch.isalpha())
                val_node = cell.find(f"{SHEET_NS}v")
                if val_node is None or val_node.text is None:
                    vals[col] = ""
                elif cell.attrib.get("t") == "s":
                    vals[col] = ss[int(val_node.text)]
                else:
                    vals[col] = val_node.text
            raw_rows.append(vals)
    if not raw_rows:
        return []
    header = raw_rows[0]
    return [{header[col]: r.get(col, "") for col in header if header.get(col)} for r in raw_rows[1:]]


def _to_decimal(raw: str | None) -> Decimal | None:
    if raw is None:
        return None
    clean = raw.strip()
    if not clean:
        return None
    try:
        val = Decimal(clean)
    except InvalidOperation:
        return None
    if not val.is_finite() or val < 0:
        return None
    return val


def _derive_indb_unit(row: dict[str, str], kcal_100: Decimal) -> dict[str, Decimal]:
    units: dict[str, Decimal] = {}
    label = (row.get("servings_unit") or "").strip().lower()
    unit_kcal = _to_decimal(row.get("unit_serving_energy_kcal"))
    if label and label not in ("gm", "g") and unit_kcal and kcal_100 > 0:
        grams = (unit_kcal * Decimal(100)) / kcal_100
        if Decimal("2") <= grams <= Decimal("1500"):
            rounded = round(grams, 1)
            units[f"{label} ({rounded:g}g)"] = rounded
    return units


def read_indb_foods(path: Path, mode: str, release: str, counts: Counter):
    for row in parse_xlsx_sheet(path):
        code = (row.get("food_code") or "").strip()
        raw_name = re.sub(r"\s+", " ", (row.get("food_name") or "").strip())
        if not code or not raw_name:
            counts["skipped_missing_code_or_name"] += 1
            continue
        if mode == "curated" and code not in CURATED_SPEC:
            counts["excluded_non_curated"] += 1
            continue

        nutrients: dict[str, Decimal] = {}
        for target_key, col in INDB_CORE_MAP.items():
            parsed = _to_decimal(row.get(col))
            if parsed is not None:
                nutrients[target_key] = round(parsed, 4)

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
        if mode == "all" and code.startswith(("ASC", "BFP", "OSR")) and nutrients["kcal"] > 540:
            counts["skipped_recipe_oil_anomaly"] += 1
            continue

        micros: dict[str, Decimal] = {}
        for target_key, col in INDB_MICRO_MAP.items():
            parsed = _to_decimal(row.get(col))
            if parsed is not None:
                micros[target_key] = round(parsed, 4)

        spec = CURATED_SPEC.get(code)
        display_name = spec["display_name"] if spec else raw_name
        is_recipe = code.startswith(("ASC", "BFP", "OSR"))
        state = (
            spec["state"]
            if spec
            else ("cooked" if is_recipe else "raw")
        )
        aliases = normalize_name(f"{spec['search_aliases']} {raw_name}" if spec else raw_name)
        rank = spec["search_rank"] if spec else (36 if is_recipe else 28)

        units = _derive_indb_unit(row, nutrients["kcal"])
        if spec:
            for u_label, u_grams in spec.get("extra_units", {}).items():
                units.setdefault(u_label, Decimal(str(u_grams)))

        category = (row.get("food_group_nin") or "").strip() or (
            "Indian Dishes & Recipes" if is_recipe else "Indian Staples (INDB)"
        )

        yield (
            code,
            dict(
                name=display_name,
                name_normalized=normalize_name(display_name),
                search_aliases=aliases,
                search_rank=rank,
                release=release,
                category=category,
                state=state,
                is_recipe=False,
                micronutrients=decimal_strings(micros),
                **{key: nutrients.get(key) for key in NUTRIENTS},
            ),
            units,
        )


def import_indb(db, path: Path, release: str, mode: str = "curated", dry_run: bool = False) -> Counter:
    counts: Counter = Counter()
    if not dry_run and db.get_bind().dialect.name == "postgresql":
        db.execute(text("SELECT pg_advisory_xact_lock(706321815)"))
    existing = {}
    if not dry_run:
        existing = {
            f.source_id: f
            for f in db.scalars(select(Food).where(Food.source == "indb").options(selectinload(Food.units)))
        }
    for code, fields, units in read_indb_foods(path, mode, release, counts):
        counts["eligible" if dry_run else "loaded"] += 1
        if dry_run:
            continue
        food = existing.get(code)
        if food is None:
            food = Food(source="indb", source_id=code)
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
    parser.add_argument("--mode", choices=("curated", "all"), default="curated")
    parser.add_argument("--archive", type=Path, help="Use a local copy of ANUVAAD_INDB_2024.xlsx")
    parser.add_argument("--data-dir", type=Path, default=HERE.parent / "data" / "indian")
    parser.add_argument("--dry-run", action="store_true", help="Validate without opening DB")
    args = parser.parse_args()

    source = SOURCES["indb_2024"]
    path = args.archive or download(source, args.data_dir)
    verify(path, source["sha256"])

    if args.dry_run:
        counts = import_indb(None, path, source["release"], mode=args.mode, dry_run=True)
    else:
        from app.core.database import SessionLocal

        with SessionLocal.begin() as db:
            counts = import_indb(db, path, source["release"], mode=args.mode)
    print(json.dumps(counts, sort_keys=True))


if __name__ == "__main__":
    main()
