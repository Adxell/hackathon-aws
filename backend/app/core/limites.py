"""Rate limiting with fixed windows stored in Postgres, so the limit holds across Lambda instances.

API Gateway already throttles the whole API (20 req/s); these limits are per person or per cédula.
"""

import hashlib
import math
import random

from sqlalchemy import delete, func, literal
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from app.core.errores import ErrorApp
from app.core.modelos import Limite


def limitar(session: Session, cubo: str, quien: str, maximo: int, segundos: int) -> None:
    """Counts one request for (cubo, quien); raises 429 with Retry-After once the window holds `maximo`.

    Commits at once: the count must stay even when the request then fails (a wrong password is
    exactly the attempt to count), so call it first, before the route changes anything else.
    """
    clave = hashlib.sha256(f"{cubo}:{quien}".encode()).hexdigest()
    ahora = func.extract("epoch", func.now())
    ventana = func.to_timestamp(func.floor(ahora / segundos) * segundos)
    stmt = (
        insert(Limite)
        .values(clave=clave, ventana=ventana, n=literal(1))
        .on_conflict_do_update(index_elements=[Limite.clave, Limite.ventana], set_={"n": Limite.n + 1})
        .returning(Limite.n, func.extract("epoch", Limite.ventana).label("inicio"), ahora.label("ahora"))
    )
    fila = session.execute(stmt).one()
    if random.random() < 0.01:  # shortcut: lazy cleanup; move to a scheduled job if the table grows.
        session.execute(delete(Limite).where(Limite.ventana < func.now() - func.make_interval(0, 0, 0, 1)))
    session.commit()
    if fila.n > maximo:
        espera = max(1, math.ceil(float(fila.inicio) + segundos - float(fila.ahora)))
        raise ErrorApp(
            429, f"Hiciste demasiadas solicitudes. Espera {espera} segundos e inténtalo de nuevo.",
            "demasiadas_solicitudes", {"Retry-After": str(espera)},
        )
