import { useSyncExternalStore } from 'react'
import { api, type Usuario } from '@/lib/api'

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

/** One /api/yo per page load; login, registro, /cuenta and salir keep it current afterwards. */
export const cargarSesionSiHaceFalta = () => {
  if (actual !== undefined) return
  api<Usuario>('/yo').then(setSesion, () => setSesion(null))
}
