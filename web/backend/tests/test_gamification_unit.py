"""Tests for gamification level calculation and summary response fields."""

from app.models.gamification import UserGamification
from app.services.gamification_service import _update_level, compute_points_to_next_level


class TestGamificationLevels:
    def test_points_to_next_level_thresholds(self):
        assert compute_points_to_next_level(0) == 500
        assert compute_points_to_next_level(100) == 400
        assert compute_points_to_next_level(500) == 1000
        assert compute_points_to_next_level(1500) == 2000
        assert compute_points_to_next_level(65000) == 0

    def test_update_level_advances_at_exact_thresholds(self):
        gam = UserGamification(user_id="u-test", total_points=100, xp_toward_next_level=0)
        _update_level(gam)
        assert gam.level == 1
        assert gam.xp_toward_next_level == 100

        gam.total_points = 500
        _update_level(gam)
        assert gam.level == 2
        assert gam.xp_toward_next_level == 0

        gam.total_points = 1750
        _update_level(gam)
        assert gam.level == 3
        assert gam.xp_toward_next_level == 250

    def test_summary_includes_points_to_next_level(self, client, auth_headers):
        resp = client.get("/api/gamification/summary", headers=auth_headers)
        assert resp.status_code == 200
        data = resp.json()
        assert data["level"] == 1
        assert data["total_points"] == 0
        assert data["points_to_next_level"] == 500
