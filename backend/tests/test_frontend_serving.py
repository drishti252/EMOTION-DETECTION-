from fastapi.testclient import TestClient

from app.main import create_app

from .conftest import make_settings


def _dist(tmp_path):
    dist = tmp_path / "dist"
    (dist / "assets").mkdir(parents=True)
    (dist / "samples").mkdir()
    (dist / "index.html").write_text("<!doctype html><div id=root></div>", encoding="utf-8")
    (dist / "assets" / "index-abc.js").write_text("console.log(1)", encoding="utf-8")
    (dist / "samples" / "s.jpg").write_bytes(b"\xff\xd8fake")
    (tmp_path / "secret.txt").write_text("do not serve", encoding="utf-8")
    return dist


def test_production_mode_serves_spa_and_api_from_one_origin(empty_models_dir, tmp_path):
    settings = make_settings(empty_models_dir)
    settings.frontend_dist = _dist(tmp_path)
    with TestClient(create_app(settings)) as c:
        assert "id=root" in c.get("/").text
        assert "id=root" in c.get("/face").text          # client-side route → app shell
        asset = c.get("/assets/index-abc.js")
        assert asset.status_code == 200 and "immutable" in asset.headers["cache-control"]
        assert c.get("/samples/s.jpg").content.startswith(b"\xff\xd8")
        assert c.get("/api/health").json()["status"] == "ok"  # API still wins
        r = c.get("/api/does-not-exist")
        assert r.status_code == 404 and r.json()["error"]["code"] == "NOT_FOUND"
        assert c.get("/docs").status_code == 200
        # Path traversal never reaches files outside dist.
        assert "do not serve" not in c.get("/..%2Fsecret.txt").text
        assert "do not serve" not in c.get("/assets/..%2F..%2Fsecret.txt").text


def test_without_frontend_root_describes_the_api(client):
    assert client.get("/").json()["health"] == "/api/health"
