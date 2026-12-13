from fastapi import FastAPI

from app.auth import router as auth_router

app = FastAPI(title="Banco Puente API", docs_url=None, redoc_url=None, openapi_url=None)
app.include_router(auth_router)


@app.get("/api/salud")
def salud() -> dict:
    return {"ok": True}
