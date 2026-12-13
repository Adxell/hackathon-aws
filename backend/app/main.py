from contextlib import asynccontextmanager

from fastapi import FastAPI

from app.auth import router as auth_router
from app.mcp_server import mcp, mcp_app
from app.movimientos import router as movimientos_router


@asynccontextmanager
async def lifespan(_app: FastAPI):
    async with mcp.session_manager.run():
        yield


app = FastAPI(title="Banco Puente API", docs_url=None, redoc_url=None, openapi_url=None, lifespan=lifespan)
app.include_router(auth_router)
app.include_router(movimientos_router)
app.mount("/api/mcp", mcp_app)


@app.get("/api/salud")
def salud() -> dict:
    return {"ok": True}
