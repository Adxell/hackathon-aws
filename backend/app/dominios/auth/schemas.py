import uuid
from datetime import datetime
from typing import Annotated

from pydantic import BaseModel, ConfigDict, Field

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
    """Built from the Usuario model (from_attributes); clave_hash is not a field, so it never leaves."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    cedula: str
    nombre: str
    creado_en: datetime


class TokenAsistenteOut(BaseModel):
    token: str
    expira_en: int
