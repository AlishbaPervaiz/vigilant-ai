# Purpose: AI service configuration from environment variables (AI_SERVICE_HOST, AI_SERVICE_PORT, MODEL_PATH).
# Connects to: app/main.py (binds host/port), prediction_service.py (loads the model from MODEL_PATH).
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

AI_SERVICE_ROOT = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    ai_service_host: str = "127.0.0.1"
    ai_service_port: int = 8000
    model_path: str = "ml/models/vigilant_model.joblib"

    def resolved_model_path(self) -> Path:
        """Resolve MODEL_PATH whether the process runs from ai-service/ or the repo root."""
        raw = Path(self.model_path)
        if raw.is_absolute():
            return raw
        candidates = [Path.cwd() / raw, AI_SERVICE_ROOT / raw]
        for candidate in candidates:
            if candidate.exists():
                return candidate
        return candidates[0]


def get_settings() -> Settings:
    return Settings()
