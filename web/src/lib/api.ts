/** Same-origin calls to the FastAPI backend (CloudFront /api/*; Vite proxies it in dev). */

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message)
  }
}

export interface Usuario {
  id: string
  cedula: string
  nombre: string
  creado_en: string
}

export interface Credito {
  id: number
  monto: number
  plazo_meses: number
  cuota: number
  creado_en: string
}

export interface Tarjeta {
  id: number
  nombre: string
  ultimos4: string
  cupo: number
  usado: number
  disponible: number
  dia_corte: number
}

export interface Movimiento {
  id: number
  fecha: string
  descripcion: string
  categoria: string
  monto: number
}

export interface PaginaMovimientos {
  items: Movimiento[]
  /** Cursor for the next page; null when there are no more movimientos. */
  siguiente: string | null
}

export interface ResumenMovimientos {
  saldo: number
  ingresos: number
  gastos: number
  por_categoria: { categoria: string; total: number; porcentaje: number }[]
}

export const api = async <T,>(path: string, body?: unknown): Promise<T> => {
  let res: Response
  try {
    res = await fetch(`/api${path}`, {
      method: body === undefined ? 'GET' : 'POST',
      credentials: 'same-origin',
      headers: body === undefined ? undefined : { 'content-type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch {
    throw new ApiError(0, 'No pudimos conectar con el banco. Revisa tu conexión e inténtalo de nuevo.')
  }
  if (res.status === 204) return undefined as T
  const data: unknown = await res.json().catch(() => null)
  if (!res.ok) {
    const detail = (data as { detail?: unknown } | null)?.detail
    // FastAPI 422 sends a list of field errors; show a generic sentence instead of raw text.
    throw new ApiError(res.status, typeof detail === 'string' ? detail : 'Revisa los datos e inténtalo de nuevo.')
  }
  return data as T
}
