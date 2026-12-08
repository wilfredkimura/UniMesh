import os
from functools import lru_cache

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pymongo import MongoClient
from pymongo.errors import PyMongoError


production = os.environ.get("APP_ENV") == "production"
app = FastAPI(
    title="UniMesh API",
    version="0.1.0",
    docs_url=None if production else "/docs",
    redoc_url=None if production else "/redoc",
    openapi_url=None if production else "/openapi.json",
)

origins = [origin.strip().rstrip("/") for origin in os.environ.get("FRONTEND_ORIGINS", "").split(",") if origin.strip()]
if "*" in origins:
    raise RuntimeError("FRONTEND_ORIGINS must name explicit origins")
if origins:
    app.add_middleware(CORSMiddleware, allow_origins=origins, allow_methods=["GET"], allow_headers=["Content-Type"])


@lru_cache
def database_client() -> MongoClient:
    uri = os.environ.get("MONGODB_URI")
    if not uri:
        raise RuntimeError("MONGODB_URI is required for database readiness")
    return MongoClient(uri, serverSelectionTimeoutMS=2000)


def probe_database() -> None:
    database_client().admin.command("ping")


@app.get("/api/v1/health/live")
def live() -> dict[str, str]:
    return {"status": "alive"}


@app.get("/api/v1/health/ready")
def ready() -> dict[str, str]:
    try:
        probe_database()
    except (RuntimeError, PyMongoError) as exc:
        raise HTTPException(status_code=503, detail="Database unavailable") from exc
    return {"status": "ready"}
