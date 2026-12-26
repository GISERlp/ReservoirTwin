from collections.abc import AsyncIterator

import pytest
import pytest_asyncio
from httpx import ASGITransport, AsyncClient
from sqlalchemy import text
from sqlalchemy.ext.asyncio import (
    AsyncEngine,
    AsyncSession,
    async_sessionmaker,
    create_async_engine,
)

from app.core.database import Base, get_db
from app.main import app
from app.modules.monitoring.models import MonitoringObservation
from app.modules.reservoirs.models import Reservoir, ReservoirHavCurve
from app.modules.simulations.models import SimulationDailySeries, SimulationRun
from app.modules.snapshots.models import SceneSnapshot
from app.modules.watershed.models import WatershedDailyProcess, WatershedSubbasin  # noqa: F401

TEST_DATABASE_URL = (
    "postgresql+asyncpg://reservoir_twin@127.0.0.1:5433/reservoir_twin_test"
)


@pytest_asyncio.fixture
async def test_engine() -> AsyncIterator[AsyncEngine]:
    engine = create_async_engine(TEST_DATABASE_URL, pool_pre_ping=True)
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.drop_all)
        await conn.run_sync(Base.metadata.create_all)
    yield engine
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.drop_all)
    await engine.dispose()


@pytest_asyncio.fixture
async def db_session(test_engine: AsyncEngine) -> AsyncIterator[AsyncSession]:
    factory = async_sessionmaker(
        bind=test_engine,
        class_=AsyncSession,
        expire_on_commit=False,
        autoflush=False,
    )
    async with factory() as session:
        yield session


@pytest_asyncio.fixture
async def client(test_engine: AsyncEngine) -> AsyncIterator[AsyncClient]:
    factory = async_sessionmaker(
        bind=test_engine,
        class_=AsyncSession,
        expire_on_commit=False,
        autoflush=False,
    )

    async def override_get_db() -> AsyncIterator[AsyncSession]:
        async with factory() as session:
            yield session

    app.dependency_overrides[get_db] = override_get_db
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://testserver") as ac:
        yield ac
    app.dependency_overrides.clear()


@pytest.fixture
def sample_seed_models() -> tuple[
    type[Reservoir],
    type[ReservoirHavCurve],
    type[SimulationRun],
    type[SimulationDailySeries],
    type[MonitoringObservation],
    type[SceneSnapshot],
]:
    return (
        Reservoir,
        ReservoirHavCurve,
        SimulationRun,
        SimulationDailySeries,
        MonitoringObservation,
        SceneSnapshot,
    )


async def check_test_db_alive(session: AsyncSession) -> bool:
    res = await session.execute(text("SELECT 1"))
    return res.scalar_one() == 1
