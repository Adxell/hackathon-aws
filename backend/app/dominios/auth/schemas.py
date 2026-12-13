from datetime import datetime
from typing import Annotated

from pydantic import BaseModel, Field

Cedula = Annotated[str, Field(pattern=r"^\d{6,10}$")]
Clave = Annotated[str, Field(min_length=8, max_length=128)]


class RegistroIn(BaseModel):
    cedula: Cedula
    nombre: Annotated[str, Field(min_length=2, max_length=80)]
    clave: Clave


class IngresoIn(BaseModel):
    cedula: Cedula
    clave: Annotated[str, Field(min_length=1, max_length=128)]


class CambioClaveIn(BaseModel):
    clave_actual: Annotated[str, Field(min_length=1, max_length=128)]
    clave_nueva: Clave


class UsuarioOut(BaseModel):
    id: str
    cedula: str
    nombre: str
    creado_en: datetime

    @classmethod
    def de_fila(cls, row: dict) -> "UsuarioOut":
        return cls(id=str(row["id"]), cedula=row["cedula"], nombre=row["nombre"], creado_en=row["creado_en"])


class TokenAsistenteOut(BaseModel):
    token: str
    expira_en: int
