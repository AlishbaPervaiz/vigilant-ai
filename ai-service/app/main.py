# Purpose: FastAPI entry point for the AI service. Run with `python -m app.main` from ai-service/.
# Loads the model once at startup (a missing model does not prevent startup; see /health),
# and mounts the routes from app/api/routes.py at the root: GET /health, POST /predict, GET /schema.
from contextlib import asynccontextmanager

import uvicorn
from fastapi import FastAPI

from app.api.routes import router
from app.core.config import get_settings
from app.services.prediction_service import get_prediction_service


@asynccontextmanager
async def lifespan(_app: FastAPI):
    # Load once at startup; failure is reported via /health (model_missing), not a crash.
    get_prediction_service()
    yield


def create_app() -> FastAPI:
    application = FastAPI(
        title="Vigilant AI inference service",
        description=(
            "Batch network-traffic classification (Random Forest). "
            "Confidence is the model's own confidence score, not a guaranteed probability of malicious activity."
        ),
        lifespan=lifespan,
    )
    application.include_router(router)
    return application


app = create_app()


if __name__ == "__main__":
    settings = get_settings()
    uvicorn.run("app.main:app", host=settings.ai_service_host, port=settings.ai_service_port, reload=False)
