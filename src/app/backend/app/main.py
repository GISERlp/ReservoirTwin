from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from datetime import UTC, datetime

from fastapi import Depends, FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import Settings, get_settings
from app.core.database import engine, get_db
from app.core.exceptions import register_exception_handlers
from app.core.logging import setup_logging
from app.modules.cascade.router import router as cascade_router
from app.modules.monitoring.router import router as monitoring_router
from app.modules.reservoirs.router import router as reservoirs_router
from app.modules.simulations.router import router as simulations_router
from app.modules.snapshots.router import router as snapshots_router
from app.modules.watershed.router import router as watershed_router
from app.shared.schemas import HealthResponse


@asynccontextmanager
async def lifespan(_: FastAPI) -> AsyncIterator[None]:
    setup_logging()
    yield
    await engine.dispose()


def create_app(custom_settings: Settings | None = None) -> FastAPI:
    settings = custom_settings or get_settings()
    docs_on = settings.docs_enabled
    app = FastAPI(
        title=settings.app_name,
        version=settings.app_version,
        description=(
            "黄河上游智慧水库数字孪生平台（ReservoirTwin）后端业务与水文仿真 API，"
            "采用按业务域切片的模块化单体架构（FastAPI + PostgreSQL 16）。"
        ),
        root_path=settings.app_root_path,
        docs_url="/docs" if docs_on else None,
        redoc_url="/redoc" if docs_on else None,
        openapi_url="/openapi.json" if docs_on else None,
        lifespan=lifespan,
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    register_exception_handlers(app)

    api_prefix = "/api/v1"
    app.include_router(reservoirs_router, prefix=api_prefix)
    app.include_router(simulations_router, prefix=api_prefix)
    app.include_router(cascade_router, prefix=api_prefix)
    app.include_router(monitoring_router, prefix=api_prefix)
    app.include_router(snapshots_router, prefix=api_prefix)
    app.include_router(watershed_router, prefix=api_prefix)

    async def _build_health(db: AsyncSession) -> HealthResponse:
        await db.execute(text("SELECT 1"))
        return HealthResponse(
            status="ok",
            service=settings.app_name,
            version=settings.app_version,
            database="ok",
            timestamp=datetime.now(UTC),
        )

    @app.get("/health", response_model=HealthResponse, tags=["system"], summary="本机直连探活")
    async def health(db: AsyncSession = Depends(get_db)) -> HealthResponse:
        return await _build_health(db)

    @app.get(
        f"{api_prefix}/health",
        response_model=HealthResponse,
        tags=["system"],
        summary="反向代理统一入口探活（与静态资产 /health 隔离）",
    )
    async def api_health(db: AsyncSession = Depends(get_db)) -> HealthResponse:
        return await _build_health(db)

    return app


app = create_app()
