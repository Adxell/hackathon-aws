from fastapi import APIRouter, status

from app.core.db import Conn
from app.core.errores import ErrorApp
from app.dominios.auth import queries as usuarios
from app.dominios.auth.sesion import ESCRITURA, LECTURA, UsuarioActual
from app.dominios.creditos import queries
from app.dominios.creditos.schemas import MAX_CREDITOS, CreditoOut, SolicitudCreditoIn, calcular_cuota
from app.dominios.movimientos import queries as movimientos

router = APIRouter(prefix="/api/creditos", tags=["creditos"], dependencies=[LECTURA])


@router.get("")
def listar(user: UsuarioActual, conn: Conn) -> list[CreditoOut]:
    return [CreditoOut(**r) for r in queries.listar(conn, user["id"])]


@router.post("/solicitar", status_code=status.HTTP_201_CREATED, dependencies=[ESCRITURA])
def solicitar(body: SolicitudCreditoIn, user: UsuarioActual, conn: Conn) -> CreditoOut:
    cuota = calcular_cuota(body.monto, body.plazo_meses)
    with conn.transaction():
        usuarios.bloquear(conn, user["id"])
        if queries.contar(conn, user["id"]) >= MAX_CREDITOS:
            raise ErrorApp(409, f"Ya tienes el máximo de {MAX_CREDITOS} créditos de prueba.", "maximo_creditos")
        row = queries.crear(conn, user["id"], body.monto, body.plazo_meses, cuota)
        # The money lands in the account, so the balance and movements reflect the loan.
        movimientos.crear(conn, user["id"], row["creado_en"], "Desembolso crédito de libre inversión", "Créditos", body.monto)
    return CreditoOut(**row)
