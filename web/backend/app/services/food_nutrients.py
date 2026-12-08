import re
import unicodedata
from decimal import Decimal

CORE = ("kcal", "protein_g", "carbs_g", "fat_g")
NUTRIENTS = (*CORE, "fiber_g", "sugar_g", "sodium_mg")


def normalize_name(name: str) -> str:
    folded = unicodedata.normalize("NFKD", name.casefold())
    return " ".join(re.findall(r"[^\W_]+", "".join(c for c in folded if not unicodedata.combining(c))))


def scale(values: dict, weight: Decimal, basis: Decimal = Decimal(100)) -> dict:
    return {key: Decimal(value) * weight / basis for key, value in values.items() if value is not None}


def decimal_strings(values: dict) -> dict:
    return {key: str(value) for key, value in values.items() if value is not None}
