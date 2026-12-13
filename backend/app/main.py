from contextlib import asynccontextmanager

from fastapi import FastAPI

from app.core.errores import registrar_manejadores
from app.dominios.auth.routes import router as auth
from app.dominios.creditos.routes import router as creditos
from app.dominios.movimientos.routes import router as movimientos
from app.dominios.tarjetas.routes import router as tarjetas
from app.mcp_server import mcp, mcp_app


@asynccontextmanager
async def lifespan(_app: FastAPI):
    async with mcp.session_manager.run():
        yield


app = FastAPI(title="Banco Puente API", docs_url=None, redoc_url=None, openapi_url=None, lifespan=lifespan)
registrar_manejadores(app)
for router in (auth, movimientos, tarjetas, creditos):
    app.include_router(router)
app.mount("/api/mcp", mcp_app)


@app.get("/api/salud")
def salud() -> dict:
    return {"ok": True}
