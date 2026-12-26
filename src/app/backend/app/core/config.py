from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """ReservoirTwin 后端强类型配置（优先读取环境变量与 .env）。"""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_name: str = "ReservoirTwin API"
    app_version: str = "0.1.0"
    app_env: str = "development"
    app_host: str = "127.0.0.1"
    app_port: int = 8090
    app_root_path: str = ""
    enable_docs: bool | None = None
    proxy_forwarded_allow_ips: str = "127.0.0.1"

    database_url: str = (
        "postgresql+asyncpg://reservoir_twin@127.0.0.1:5433/reservoir_twin"
    )
    database_sync_url: str = (
        "postgresql+psycopg://reservoir_twin@127.0.0.1:5433/reservoir_twin"
    )
    db_echo: bool = False

    cors_origins: list[str] = [
        "http://127.0.0.1:5180",
        "http://localhost:5180",
        "http://127.0.0.1:4173",
        "http://localhost:4173",
    ]
    spatial_assets_base_url: str = "http://127.0.0.1:8089/spatial-assets"

    @property
    def docs_enabled(self) -> bool:
        """开发/测试环境默认开启 /docs；生产环境（APP_ENV=production）默认关闭。"""
        if self.enable_docs is not None:
            return self.enable_docs
        return self.app_env.lower() != "production"


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    return Settings()
