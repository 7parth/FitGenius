from datetime import date, timedelta


def test_get_nutrition_today_empty(client, auth_headers):
    res = client.get("/api/nutrition/today", headers=auth_headers)
    assert res.status_code == 200
    data = res.json()
    assert data["total_calories"] == 0
    assert data["total_water_ml"] == 0
    assert data["logs"] == []
    assert "goal" in data
    assert data["goal"]["target_calories"] > 0
    assert data["goal"]["target_water_ml"] >= 2000
    assert data["goal"]["goal_type"] in {
        "lean_bulk",
        "fat_loss",
        "maintenance",
        "performance",
        "recomp",
    }


def test_log_edit_and_delete_meal(client, auth_headers):
    # 1. Log a meal
    payload = {
        "name": "Oatmeal with Banana & Whey",
        "meal_type": "breakfast",
        "calories": 450,
        "protein_g": 32.0,
        "carbs_g": 60.0,
        "fat_g": 8.0,
    }
    res_log = client.post("/api/nutrition/log", headers=auth_headers, json=payload)
    assert res_log.status_code == 201
    log_data = res_log.json()
    assert log_data["name"] == payload["name"]
    assert log_data["calories"] == 450
    log_id = log_data["id"]

    # 2. Check today summary includes logged meal
    res_today = client.get("/api/nutrition/today", headers=auth_headers)
    assert res_today.status_code == 200
    today_data = res_today.json()
    assert today_data["total_calories"] == 450
    assert today_data["total_protein_g"] == 32.0
    assert len(today_data["logs"]) == 1

    # 3. Edit the logged meal via PATCH
    res_patch = client.patch(
        f"/api/nutrition/log/{log_id}",
        headers=auth_headers,
        json={"name": "Protein Oats Deluxe", "calories": 520, "protein_g": 40.0},
    )
    assert res_patch.status_code == 200
    patched = res_patch.json()
    assert patched["name"] == "Protein Oats Deluxe"
    assert patched["calories"] == 520
    assert patched["protein_g"] == 40.0

    # 4. Verify updated totals
    res_updated = client.get("/api/nutrition/today", headers=auth_headers)
    assert res_updated.json()["total_calories"] == 520

    # 5. Delete logged meal
    res_del = client.delete(f"/api/nutrition/log/{log_id}", headers=auth_headers)
    assert res_del.status_code == 204

    # 6. Confirm deletion
    res_after = client.get("/api/nutrition/today", headers=auth_headers)
    assert res_after.json()["total_calories"] == 0
    assert len(res_after.json()["logs"]) == 0


def test_recent_meals_include_previous_days_newest_entry_first(client, auth_headers):
    for name, day in [("Breakfast oats", "2026-11-10"), ("Dinner bowl", "2026-11-11")]:
        response = client.post(
            "/api/nutrition/log",
            headers=auth_headers,
            json={"name": name, "calories": 400, "log_date": day},
        )
        assert response.status_code == 201
    response = client.get("/api/nutrition/logs/recent?limit=1", headers=auth_headers)
    assert response.status_code == 200
    assert [row["name"] for row in response.json()] == ["Dinner bowl"]


def test_nutrition_history_and_water_logs(client, auth_headers):
    today = date(2026, 12, 7)
    two_days_ago = today - timedelta(days=2)

    client.post(
        "/api/nutrition/log",
        headers=auth_headers,
        json={
            "name": "Salmon Bowl",
            "meal_type": "dinner",
            "calories": 620,
            "protein_g": 45,
            "carbs_g": 50,
            "fat_g": 22,
            "log_date": two_days_ago.isoformat(),
        },
    )
    client.post(
        "/api/nutrition/log",
        headers=auth_headers,
        json={
            "name": "Steak & Rice",
            "meal_type": "lunch",
            "calories": 780,
            "protein_g": 52,
            "carbs_g": 75,
            "fat_g": 24,
            "log_date": today.isoformat(),
        },
    )

    res_water = client.post(
        "/api/nutrition/water",
        headers=auth_headers,
        json={"amount_ml": 500, "log_date": today.isoformat()},
    )
    assert res_water.status_code == 201
    assert res_water.json()["total_water_ml"] == 500

    res_water_set = client.put(
        "/api/nutrition/water",
        headers=auth_headers,
        json={"total_water_ml": 2100, "log_date": today.isoformat()},
    )
    assert res_water_set.status_code == 200
    assert res_water_set.json()["total_water_ml"] == 2100

    res_hist_7 = client.get(
        f"/api/nutrition/history?days=7&end_date={today.isoformat()}",
        headers=auth_headers,
    )
    assert res_hist_7.status_code == 200
    hist_data = res_hist_7.json()
    assert hist_data["days"] == 7
    assert len(hist_data["points"]) == 7
    by_day = {pt["date"]: pt for pt in hist_data["points"]}
    assert by_day[two_days_ago.isoformat()]["calories"] == 620
    assert by_day[today.isoformat()]["calories"] == 780
    assert by_day[today.isoformat()]["water_ml"] == 2100

    res_hist_bad = client.get("/api/nutrition/history?days=14", headers=auth_headers)
    assert res_hist_bad.status_code == 422


def test_update_goals_and_ai_recommend(client, auth_headers):
    # 1. Update goals including goal_type and target_water_ml
    goal_payload = {
        "target_calories": 2500,
        "target_protein_g": 180,
        "target_water_ml": 3500,
        "goal_type": "lean_bulk",
        "dietary_preference": "high_protein",
    }
    res_goal = client.put("/api/nutrition/goals", headers=auth_headers, json=goal_payload)
    assert res_goal.status_code == 200
    goal_data = res_goal.json()
    assert goal_data["target_calories"] == 2500
    assert goal_data["target_protein_g"] == 180
    assert goal_data["target_water_ml"] == 3500
    assert goal_data["goal_type"] == "lean_bulk"

    # 2. Request AI meal recommendations (offline fallback when API keys empty)
    rec_payload = {"target_meal": "lunch", "max_calories": 600}
    res_rec = client.post("/api/nutrition/ai-recommend", headers=auth_headers, json=rec_payload)
    assert res_rec.status_code == 200
    rec_data = res_rec.json()
    assert len(rec_data["recommendations"]) > 0
    assert "rationale" in rec_data
    assert "DietaryPreference." not in rec_data["rationale"]
    assert rec_data["engine"] == "fallback"


def test_ai_recommend_uses_groq_llm_and_handles_think_blocks(
    client, auth_headers, monkeypatch
):
    """When GROQ_API_KEY is configured, ai-recommend queries Groq and parses structured recipes."""
    from types import SimpleNamespace
    from unittest.mock import AsyncMock

    from app.core.config import settings

    monkeypatch.setattr(settings, "GROQ_API_KEY", "test-groq-key")
    monkeypatch.setattr(settings, "GROQ_MODEL", "qwen/qwen3.8-27b")

    # Log a meal first so daily consumed macros and excluded meal names enter prompt context
    client.post(
        "/api/nutrition/log",
        headers=auth_headers,
        json={
            "name": "Morning Oatmeal",
            "meal_type": "breakfast",
            "calories": 400,
            "protein_g": 20,
            "carbs_g": 55,
            "fat_g": 8,
        },
    )
    client.put(
        "/api/nutrition/goals",
        headers=auth_headers,
        json={"dietary_preference": "vegan", "target_calories": 2200, "target_protein_g": 150},
    )

    captured_messages = []

    async def fake_create(**kwargs):
        captured_messages.append(kwargs["messages"])
        content = """<think>Analyzing vegan dinner with high protein...</think>
```json
{
  "rationale": "High-protein plant-based dinners sized cleanly inside your remaining 1,800 kcal budget.",
  "recommendations": [
    {
      "title": "Spicy Tempeh Stir-Fry & Edamame Rice",
      "description": "Seared garlic tempeh tossed with steamed edamame, bell peppers, and jasmine rice.",
      "meal_type": "dinner",
      "calories": 560,
      "protein_g": 42,
      "carbs_g": 58,
      "fat_g": 16,
      "prep_time_minutes": 18,
      "ingredients": ["Tempeh (180g)", "Edamame (100g)", "Jasmine rice (1 cup)"],
      "dietary_tags": ["vegan", "high_protein", "quick_prep"]
    }
  ]
}
```"""
        return SimpleNamespace(
            choices=[SimpleNamespace(message=SimpleNamespace(content=content))]
        )

    fake_groq_module = SimpleNamespace(
        AsyncGroq=lambda api_key: SimpleNamespace(
            chat=SimpleNamespace(completions=SimpleNamespace(create=AsyncMock(side_effect=fake_create)))
        )
    )
    monkeypatch.setitem(__import__("sys").modules, "groq", fake_groq_module)

    res = client.post(
        "/api/nutrition/ai-recommend",
        headers=auth_headers,
        json={
            "target_meal": "dinner",
            "max_calories": 650,
            "cravings": "spicy garlic stir fry",
        },
    )
    assert res.status_code == 200
    body = res.json()
    assert body["engine"] == "groq"
    assert body["model"] == "qwen/qwen3.8-27b"
    assert body["recommendations"][0]["title"] == "Spicy Tempeh Stir-Fry & Edamame Rice"
    assert body["recommendations"][0]["protein_g"] == 42

    # Prompt includes personalized dietary preference, consumed meal, and user craving
    user_prompt = captured_messages[0][1]["content"]
    assert "Dietary preference: vegan" in user_prompt
    assert "Morning Oatmeal" in user_prompt
    assert "spicy garlic stir fry" in user_prompt


def test_ai_recommend_vegan_offline_fallback_excludes_meat_and_dairy(client, auth_headers):
    client.put(
        "/api/nutrition/goals",
        headers=auth_headers,
        json={"dietary_preference": "vegan"},
    )
    res = client.post(
        "/api/nutrition/ai-recommend",
        headers=auth_headers,
        json={"target_meal": "dinner", "max_calories": 600},
    )
    assert res.status_code == 200
    data = res.json()
    assert data["engine"] == "fallback"
    assert "vegan" in data["rationale"].lower()
    assert "DietaryPreference." not in data["rationale"]
    for meal in data["recommendations"]:
        assert "vegan" in meal["dietary_tags"]
