"""Integration tests for database extensions, OpenAPI schema, health, and admin auth."""

import pytest
from fastapi import FastAPI
from httpx import AsyncClient
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession


@pytest.mark.asyncio
async def test_postgres_extensions_enabled(db_session: AsyncSession) -> None:
    """Verify PostGIS and pgvector extensions are installed in the test DB."""
    result = await db_session.execute(
        text("SELECT extname FROM pg_extension WHERE extname IN ('postgis', 'vector');")
    )
    extensions = {row[0] for row in result.fetchall()}
    assert "postgis" in extensions
    assert "vector" in extensions


@pytest.mark.asyncio
async def test_users_tables_exist(db_session: AsyncSession) -> None:
    """Verify initial Alembic schema tables exist and are queryable."""
    result = await db_session.execute(text("SELECT count(*) FROM users;"))
    assert result.scalar_one() >= 0


@pytest.mark.asyncio
async def test_health_and_openapi_schema(
    async_client: AsyncClient, app: FastAPI
) -> None:
    """Verify /health responds 200 and OpenAPI schema contains core v1 paths."""
    resp = await async_client.get("/health")
    assert resp.status_code == 200
    assert resp.json()["status"] == "ok"

    schema = app.openapi()
    paths = set(schema.get("paths", {}).keys())
    for expected in (
        "/api/v1/sites",
        "/api/v1/safety/sos",
        "/api/v1/assistant/chat",
        "/api/v1/satellite/provenance/today",
        "/api/v1/admin/seed",
    ):
        assert expected in paths


@pytest.mark.asyncio
async def test_admin_endpoint_requires_api_key(
    async_client: AsyncClient, admin_api_key: str
) -> None:
    """Verify admin routes reject missing/invalid keys and succeed with valid key."""
    missing = await async_client.post("/api/v1/admin/seed")
    assert missing.status_code in (401, 403)

    wrong = await async_client.post(
        "/api/v1/admin/seed",
        headers={"X-Admin-API-Key": "definitely-wrong-key"},
    )
    assert wrong.status_code in (401, 403)

    ok_resp = await async_client.post(
        "/api/v1/admin/seed",
        headers={"X-Admin-API-Key": admin_api_key},
    )
    assert ok_resp.status_code == 200
    assert ok_resp.json()["status"] == "ok"


@pytest.mark.asyncio
@pytest.mark.parametrize(
    "origin",
    [
        "http://localhost:5173",
        "https://localhost",
        "capacitor://localhost",
        "http://localhost",
    ],
)
async def test_cors_allows_web_and_capacitor_origins(origin: str) -> None:
    """Verify CORS allows both web dev origins and Capacitor mobile app origins."""
    import httpx

    from app.main import create_app

    full_app = create_app()
    transport = httpx.ASGITransport(app=full_app)
    async with httpx.AsyncClient(transport=transport, base_url="http://testserver") as client:
        resp = await client.options(
            "/health",
            headers={
                "Origin": origin,
                "Access-Control-Request-Method": "GET",
            },
        )
    assert resp.status_code == 200
    assert resp.headers.get("access-control-allow-origin") == origin
