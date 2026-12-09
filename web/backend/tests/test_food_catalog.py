import csv
import io
from decimal import Decimal
from zipfile import ZipFile

import pytest
from sqlalchemy import func, select

from app.models.food import Food, FoodUnit
from scripts.load_foods import SOURCES, import_archive, verify

ROOT = "/api/nutrition"
FOODS = ROOT + "/foods"
LOG = ROOT + "/log"


def add_food(client, headers, **changes):
    data = {"name": "Test oats", "kcal": "120.5", "protein_g": "8.4", "carbs_g": "16", "fat_g": "2"}
    response = client.post(FOODS, json={**data, **changes}, headers=headers)
    assert response.status_code == 201, response.text
    return response.json()


def test_portion_snapshot_and_history(client, db, auth_headers):
    food = add_food(client, auth_headers, serving_g=100)
    payload = {"food_id": food["id"], "amount": ".625", "unit": "serving"}
    log = client.post(LOG, headers=auth_headers, json=payload)
    assert log.status_code == 201, log.text
    result = log.json()
    assert client.get(ROOT + "/today", headers=auth_headers).json()["total_protein_g"] == 5.25
    assert (result["grams"], result["protein_g"], result["calories"]) == (62.5, 5.25, 75.3125)
    item = db.get(Food, food["id"])
    item.kcal = 999
    item.entered_basis = None
    item.units[0].grams_per_unit = 200
    db.commit()
    uri = LOG + "/" + result["id"]
    edit = client.patch(uri, headers=auth_headers, json={"meal_type": "lunch"}).json()
    assert edit["calories"] == 75.3125
    edit = client.patch(uri, headers=auth_headers, json={"amount": "0.25"}).json()
    assert (edit["grams"], edit["calories"]) == (25, 30.125)
    summary = client.get(ROOT + "/today", headers=auth_headers).json()
    assert summary["total_calories"] == 30.125
    assert summary["total_protein_g"] == 2.1
    assert client.get(ROOT + "/history", headers=auth_headers).json()["points"][-1]["calories"] == 30.125
    assert client.get("/api/profile/export", headers=auth_headers).status_code == 200
    assert client.patch(uri, headers=auth_headers, json={"calories": 7}).status_code == 422
    assert client.delete(uri, headers=auth_headers).status_code == 204
    assert client.get(ROOT + "/today", headers=auth_headers).json()["total_calories"] == 0


def test_edge_values_and_units(client, auth_headers):
    zero = add_food(client, auth_headers, kcal=0, protein_g=0, carbs_g=0, fat_g=0)
    payload = {"food_id": zero["id"], "amount": "0.01", "unit": "g"}
    assert client.post(LOG, json=payload, headers=auth_headers).json()["calories"] == 0
    for changes in ({"amount": 0}, {"amount": -1}, {"amount": "NaN"}, {"unit": "ml"}, {"kcal": 100}):
        assert client.post(LOG, json={**payload, **changes}, headers=auth_headers).status_code == 422
    assert client.post(LOG, json=payload).status_code == 401


def test_recipe_yield_per_serving_and_missing_nutrient(client, auth_headers):
    base = add_food(client, auth_headers, serving_g=50, kcal=100, protein_g=10, fiber_g=1)
    other = add_food(client, auth_headers, kcal=200, protein_g=5)
    recipe = {
        "name": "Three portions",
        "yield_g": 200,
        "servings": 3,
        "ingredients": [{"food_id": base["id"], "grams": 50}, {"food_id": other["id"], "grams": 100}],
    }
    response = client.post(FOODS + "/recipes", headers=auth_headers, json=recipe)
    assert response.status_code == 201, response.text
    food = response.json()
    assert Decimal(food["per_100g"]["kcal"]) == 150
    assert "fiber_g" not in food["per_100g"]
    log = client.post(
        LOG, headers=auth_headers, json={"food_id": food["id"], "amount": 1, "unit": "serving"}
    ).json()
    assert log["calories"] == 100
    assert log["protein_g"] == 5
    assert (
        client.post(FOODS + "/recipes", headers=auth_headers, json={**recipe, "yield_g": 0}).status_code
        == 422
    )


def test_private_catalog_and_logs(client, auth_headers):
    food = add_food(client, auth_headers)
    payload = {"food_id": food["id"], "amount": 1}
    log = client.post(LOG, json=payload, headers=auth_headers).json()
    token = client.post(
        "/api/auth/register",
        json={"email": "other@example.com", "password": "TestPass1", "display_name": "Other"},
    ).json()["access_token"]
    other = {"Authorization": "Bearer " + token}
    assert client.post(FOODS + "/search", headers=other, json={}).json()["items"] == []
    assert client.get(FOODS + "/" + food["id"], headers=other).status_code == 404
    assert client.post(LOG, json=payload, headers=other).status_code == 404
    assert client.patch(LOG + "/" + log["id"], json={"amount": 2}, headers=other).status_code == 404
    assert client.delete(LOG + "/" + log["id"], headers=other).status_code == 404
    recipe = {
        "name": "Private",
        "yield_g": 10,
        "servings": 1,
        "ingredients": [{"food_id": food["id"], "grams": 10}],
    }
    assert client.post(FOODS + "/recipes", json=recipe, headers=other).status_code == 404


def test_search_ranking_filters_and_pagination(client, auth_headers):
    a = add_food(client, auth_headers, name="Rice A", category="Grain")
    b = add_food(client, auth_headers, name="Rice B", category="Grain")
    exact = add_food(client, auth_headers, name="Rice", category="Grain")
    for fid in (a["id"], b["id"], b["id"]):
        client.post(LOG, json={"food_id": fid, "amount": 5}, headers=auth_headers)
    params = {"query": "RÍCE", "source": "custom", "category": "Grain", "limit": 2}
    first = client.post(FOODS + "/search", json=params, headers=auth_headers).json()
    assert [f["id"] for f in first["items"]] == [exact["id"], b["id"]]
    assert first["has_more"]
    last = client.post(FOODS + "/search", json={**params, "offset": 2}, headers=auth_headers).json()
    assert [f["id"] for f in last["items"]] == [a["id"]]
    assert not last["has_more"]
    assert not client.post(FOODS + "/search", json={**params, "source": "usda"}, headers=auth_headers).json()[
        "items"
    ]


def synthetic_release(path, protein):
    tables = {
        "food": [
            ["fdc_id", "data_type", "description", "food_category_id"],
            ["1", "foundation_food", "Synthetic oats, raw", "1"],
            ["2", "foundation_food", "Incomplete", "1"],
        ],
        "food_category": [["id", "description"], ["1", "Grain"]],
        "measure_unit": [["id", "name"], ["1", "cup"]],
        "food_portion": [
            ["fdc_id", "measure_unit_id", "modifier", "portion_description", "amount", "gram_weight"],
            ["1", "1", "", "", "2", "125"],
        ],
        "nutrient": [
            ["id", "unit_name"],
            ["1062", "kJ"],
            ["1003", "mg"],
            ["1004", "g"],
            ["1005", "g"],
            ["1089", "mg"],
        ],
        "food_nutrient": [
            ["fdc_id", "nutrient_id", "amount"],
            ["1", "1062", "1046"],
            ["1", "1003", protein],
            ["1", "1004", "1"],
            ["1", "1005", "1"],
            ["1", "1089", "0.55"],
        ],
    }
    with ZipFile(path, "w") as z:
        for table, data in tables.items():
            buf = io.StringIO()
            csv.writer(buf).writerows(data)
            z.writestr("release/" + table + ".csv", buf.getvalue())


def test_loader_dry_run_repeat_and_correction(db, tmp_path):
    path = tmp_path / "small.zip"
    synthetic_release(path, "8400")
    counts = import_archive(None, path, SOURCES["foundation"], dry_run=True)
    assert counts == {"eligible": 1, "skipped_missing_core": 1, "flagged_energy_discrepancy": 1}
    assert db.scalar(select(func.count()).select_from(Food)) == 0
    for protein in ("8400", "7200"):
        synthetic_release(path, protein)
        assert import_archive(db, path, SOURCES["foundation"])["loaded"] == 1
        db.commit()
    item = db.scalars(select(Food)).one()
    assert item.kcal == 250
    assert item.protein_g == Decimal("7.2")
    assert item.micronutrients == {"iron_mg": "0.55"}
    assert len(item.units) == 1
    assert db.scalars(select(FoodUnit)).one().grams_per_unit == Decimal("62.5")
    with pytest.raises(ValueError, match="checksum_mismatch"):
        verify(path, "wrong")


def test_indian_search_progression_aliases_and_word_boundary(client, db, auth_headers):
    from app.services.food_nutrients import normalize_name

    def seed_food(**kwargs):
        item = Food(
            name=kwargs["name"],
            name_normalized=normalize_name(kwargs["name"]),
            search_aliases=normalize_name(kwargs.get("aliases", "")),
            search_rank=kwargs.get("search_rank", 100),
            source=kwargs.get("source", "usda"),
            source_id=kwargs["source_id"],
            state=kwargs.get("state", "unspecified"),
            category=kwargs.get("category"),
            kcal=Decimal("150"),
            protein_g=Decimal("4"),
            carbs_g=Decimal("25"),
            fat_g=Decimal("3"),
            micronutrients={},
        )
        db.add(item)
        return item

    seed_food(
        name="Crackers, rice", source="usda", source_id="u-1", state="packaged", search_rank=100
    )
    seed_food(
        name="White Rice, Raw (Plain)",
        source="indb",
        source_id="i-raw",
        state="raw",
        search_rank=10,
        aliases="chawal",
    )
    seed_food(
        name="Cooked White Rice (Boiled)",
        source="indb",
        source_id="i-ck",
        state="cooked",
        search_rank=14,
        aliases="chawal uble",
    )
    seed_food(
        name="Fried Rice (Veg / Chinese Style)",
        source="indb",
        source_id="i-fr",
        state="cooked",
        search_rank=17,
        aliases="chawal",
    )
    seed_food(
        name="Chicken, broiler, rotisserie",
        source="usda",
        source_id="u-2",
        state="cooked",
        search_rank=100,
    )
    seed_food(
        name="Chapati / Tawa Roti",
        source="indb",
        source_id="i-roti",
        state="cooked",
        search_rank=15,
        aliases="roti fulka",
    )
    seed_food(
        name="Mother Dairy Dahi",
        source="off",
        source_id="8901648010913",
        state="packaged",
        search_rank=16,
        aliases="curd yogurt",
    )
    db.commit()

    rice_res = client.post(
        FOODS + "/search", json={"query": "rice", "limit": 10}, headers=auth_headers
    ).json()
    assert [f["name"] for f in rice_res["items"]] == [
        "White Rice, Raw (Plain)",
        "Cooked White Rice (Boiled)",
        "Fried Rice (Veg / Chinese Style)",
        "Crackers, rice",
    ]

    roti_res = client.post(
        FOODS + "/search", json={"query": "roti", "limit": 5}, headers=auth_headers
    ).json()
    assert roti_res["items"][0]["name"] == "Chapati / Tawa Roti"

    chawal_res = client.post(
        FOODS + "/search", json={"query": "chawal", "limit": 5}, headers=auth_headers
    ).json()
    assert [f["source"] for f in chawal_res["items"]] == ["indb", "indb", "indb"]

    curd_res = client.post(FOODS + "/search", json={"query": "curd", "limit": 5}, headers=auth_headers).json()
    assert curd_res["items"][0]["name"] == "Mother Dairy Dahi"


def test_indb_and_off_india_loaders_dry_run_and_idempotency(db, tmp_path):
    from scripts.load_indb import import_indb
    from scripts.load_off_india import SOURCES as OFF_SOURCES
    from scripts.load_off_india import import_off_india
    from scripts.load_off_india import verify as verify_off

    off_catalog = tmp_path / "off.json"
    off_catalog.write_text(
        """[
          {
            "source_id": "8901262260152",
            "name": "Amul Slim 'n' Trim Skim Milk",
            "brand": "Amul",
            "category": "Indian Market (Amul)",
            "state": "packaged",
            "search_rank": 14,
            "search_aliases": "amul milk doodh",
            "kcal": 46,
            "protein_g": 3.2,
            "carbs_g": 5.0,
            "fat_g": 1.5,
            "units": {"glass (250ml)": 250}
          },
          {
            "source_id": "bad-row",
            "name": "Invalid Sugar Bomb",
            "kcal": 500,
            "protein_g": 120,
            "carbs_g": 0,
            "fat_g": 0
          }
        ]"""
    )
    dry = import_off_india(None, off_catalog, OFF_SOURCES["off_india"]["release"], dry_run=True)
    assert dry == {"eligible": 1, "skipped_impossible_value": 1}
    assert db.scalar(select(func.count()).select_from(Food)) == 0

    for _ in range(2):
        res = import_off_india(db, off_catalog, OFF_SOURCES["off_india"]["release"])
        assert res["loaded"] == 1
        db.commit()
    item = db.scalars(select(Food).where(Food.source == "off")).one()
    assert item.search_rank == 14
    assert item.units[0].unit_name == "glass (250ml)"

    with pytest.raises(ValueError, match="checksum_mismatch"):
        verify_off(off_catalog, "wrong-sha")

    # Verify INDB curated loader on a real archive if present locally in data/indian/
    from pathlib import Path
    local_xlsx = Path(__file__).resolve().parent.parent / "data" / "indian" / "ANUVAAD_INDB_2024.xlsx"
    if local_xlsx.exists():
        indb_dry = import_indb(None, local_xlsx, "INDB Test", mode="curated", dry_run=True)
        assert indb_dry["eligible"] >= 140
