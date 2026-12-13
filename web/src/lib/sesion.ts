import { redirect } from '@tanstack/react-router'
import { useSyncExternalStore } from 'react'
import { ApiError, api, type Usuario } from '@/lib/api'

/** Signed-in user for the header: undefined = not checked yet, null = signed out. */
let actual: Usuario | null | undefined
const listeners = new Set<() => void>()

export const setSesion = (usuario: Usuario | null | undefined) => {
  actual = usuario
  for (const listener of listeners) listener()
}

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export const useSesion = () => useSyncExternalStore(subscribe, () => actual, () => undefined)

export const cerrarSesion = async () => {
  await api('/auth/salir', {}).catch(() => undefined) // Cookie may already be gone; the UI signs out anyway.
  setSesion(null)
}

/** One /api/yo per page load; login, registro, /cuenta and salir keep it current afterwards. */
export const cargarSesionSiHaceFalta = () => {
  if (actual !== undefined) return
  api<Usuario>('/yo').then(setSesion, () => setSesion(null))
}

/** Route loader helper: runs the given requests, or sends a signed-out visitor to /login. */
export const conSesion = async <T,>(cargar: () => Promise<T>): Promise<T> => {
  try {
    return await cargar()
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      setSesion(null)
      throw redirect({ to: '/login' })
    }
    throw error
  }
}
