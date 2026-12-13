"""One error shape for the whole API: {"detail": <sentence for the person>, "codigo": <stable id>}.

`detail` stays the key the web already reads. Responses and logs never echo what the person typed
(FastAPI's default 422 does, which would leak cédulas or claves into the browser console and logs).
"""

import logging

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

log = logging.getLogger("banco_puente")


class ErrorApp(Exception):
    def __init__(self, estado: int, mensaje: str, codigo: str, encabezados: dict[str, str] | None = None) -> None:
        super().__init__(mensaje)
        self.estado, self.mensaje, self.codigo, self.encabezados = estado, mensaje, codigo, encabezados


def _respuesta(estado: int, mensaje: str, codigo: str, encabezados: dict[str, str] | None = None, **extra) -> JSONResponse:
    return JSONResponse({"detail": mensaje, "codigo": codigo, **extra}, status_code=estado, headers=encabezados)


def registrar_manejadores(app: FastAPI) -> None:
    @app.exception_handler(ErrorApp)
    async def _app(_req: Request, exc: ErrorApp) -> JSONResponse:
        return _respuesta(exc.estado, exc.mensaje, exc.codigo, exc.encabezados)

    @app.exception_handler(RequestValidationError)
    async def _validacion(_req: Request, exc: RequestValidationError) -> JSONResponse:
        # Field names only (e.g. "cedula"), never the rejected values.
        campos = sorted({".".join(str(p) for p in e["loc"][1:]) or str(e["loc"][0]) for e in exc.errors()})
        return _respuesta(422, "Revisa los datos e inténtalo de nuevo.", "datos_invalidos", campos=campos)

    @app.exception_handler(StarletteHTTPException)
    async def _http(_req: Request, exc: StarletteHTTPException) -> JSONResponse:
        mensaje = exc.detail if isinstance(exc.detail, str) else "No pudimos atender tu solicitud."
        return _respuesta(exc.status_code, mensaje, f"http_{exc.status_code}", exc.headers)

    @app.exception_handler(Exception)
    async def _inesperado(req: Request, exc: Exception) -> JSONResponse:
        # Type and place only: exception messages (e.g. psycopg's "Key (cedula)=(...)") can carry personal data.
        tb = exc.__traceback__
        while tb and tb.tb_next:
            tb = tb.tb_next
        donde = f"{tb.tb_frame.f_code.co_filename.rsplit('/', 1)[-1]}:{tb.tb_lineno}" if tb else "?"
        log.error("Error no controlado en %s %s: %s en %s", req.method, req.url.path, type(exc).__name__, donde)
        return _respuesta(500, "Tuvimos un problema. Inténtalo de nuevo en un momento.", "error_interno")
