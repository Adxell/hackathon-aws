from fastapi import APIRouter, status

from app.core.db import Sesion
from app.core.errores import ErrorApp
from app.dominios.auth import queries as usuarios
from app.dominios.auth.sesion import ESCRITURA, LECTURA, UsuarioActual
from app.dominios.creditos import queries
from app.dominios.creditos.schemas import MAX_CREDITOS, CreditoOut, SolicitudCreditoIn, calcular_cuota
from app.dominios.movimientos import queries as movimientos

router = APIRouter(prefix="/api/creditos", tags=["creditos"], dependencies=[LECTURA])


@router.get("")
def listar(user: UsuarioActual, session: Sesion) -> list[CreditoOut]:
    return [CreditoOut.model_validate(c) for c in queries.listar(session, user.id)]


@router.post("/solicitar", status_code=status.HTTP_201_CREATED, dependencies=[ESCRITURA])
def solicitar(body: SolicitudCreditoIn, user: UsuarioActual, session: Sesion) -> CreditoOut:
    cuota = calcular_cuota(body.monto, body.plazo_meses)
    usuarios.bloquear(session, user.id)
    if queries.contar(session, user.id) >= MAX_CREDITOS:
        raise ErrorApp(409, f"Ya tienes el máximo de {MAX_CREDITOS} créditos de prueba.", "maximo_creditos")
    credito = queries.crear(session, user.id, body.monto, body.plazo_meses, cuota)
    # The money lands in the account, so the balance and movements reflect the loan (same transaction).
    movimientos.crear(session, user.id, credito.creado_en, "Desembolso crédito de libre inversión", "Créditos", body.monto)
    session.commit()
    return CreditoOut.model_validate(credito)
