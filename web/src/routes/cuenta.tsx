import { createFileRoute, redirect, useNavigate, useRouter } from '@tanstack/react-router'
import { LogOut, Sparkles } from 'lucide-react'
import { useState } from 'react'
import { Field, FieldDescription, FieldError } from '@/components/bank/FieldError'
import { SubmitButton } from '@/components/bank/SubmitButton'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { ApiError, api, type Movimiento, type Usuario } from '@/lib/api'
import { formatCOP } from '@/lib/format'
import { setSesion } from '@/lib/sesion'

// Dates arrive as YYYY-MM-DD; formatting in UTC keeps the same calendar day everywhere.
const fechaFormatter = new Intl.DateTimeFormat('es-CO', { dateStyle: 'medium', timeZone: 'UTC' })

const CuentaPage = () => {
  const { usuario, movimientos } = Route.useLoaderData()
  const router = useRouter()
  const navigate = useNavigate()
  const [aviso, setAviso] = useState('')
  const [seedError, setSeedError] = useState('')
  const [claveActual, setClaveActual] = useState('')
  const [claveNueva, setClaveNueva] = useState('')
  const [claveError, setClaveError] = useState('')

  const saldo = movimientos.reduce((total, m) => total + m.monto, 0)

  const generarMovimientos = async () => {
    setSeedError('')
    try {
      const nuevos = await api<Movimiento[]>('/movimientos/seed', {})
      await router.invalidate()
      setAviso(`Listo: creamos ${nuevos.length} movimientos de prueba.`)
    } catch (error) {
      setSeedError(error instanceof ApiError ? error.message : String(error))
    }
  }

  const cambiarClave = async () => {
    if (claveNueva.length < 8) {
      setClaveError('La nueva contraseña debe tener al menos 8 caracteres.')
      return
    }
    try {
      await api('/auth/clave', { clave_actual: claveActual, clave_nueva: claveNueva })
    } catch (error) {
      setClaveError(error instanceof ApiError ? error.message : String(error))
      return
    }
    setClaveError('')
    setClaveActual('')
    setClaveNueva('')
    setAviso('Tu contraseña se cambió. Cerramos la sesión en tus otros dispositivos.')
  }

  const salir = async () => {
    await api('/auth/salir', {}).catch(() => undefined)
    setSesion(null)
    void navigate({ to: '/' })
  }

  return (
    <div className="mx-auto grid max-w-3xl gap-6 py-4">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-foreground">Hola, {usuario.nombre}</h1>
          <p className="mt-1 text-muted-foreground">Esta es tu cuenta de ahorros de demostración.</p>
        </div>
        <Button variant="outline" onClick={salir}>
          <LogOut className="h-4 w-4" aria-hidden="true" />
          Cerrar sesión
        </Button>
      </div>

      <p role="status" aria-live="polite" className="text-secondary empty:hidden">
        {aviso}
      </p>

      <Card>
        <CardHeader>
          <h2 className="text-xl font-semibold text-secondary">Tus movimientos</h2>
          <CardDescription>
            Saldo de prueba: <strong className="text-foreground">{formatCOP(saldo)}</strong>
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <form action={generarMovimientos} className="grid gap-2">
            <SubmitButton pendingLabel="Generando…" variant="secondary" className="sm:w-fit">
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              Generar movimientos de prueba
            </SubmitButton>
            <FieldDescription>Reemplaza tus movimientos por un conjunto nuevo inventado.</FieldDescription>
            <FieldError id="seed-error" message={seedError} />
          </form>

          {movimientos.length === 0 ? (
            <p className="text-muted-foreground">Aún no tienes movimientos.</p>
          ) : (
            <div className="overflow-x-auto" role="region" aria-label="Tabla de movimientos" tabIndex={0}>
              <table className="w-full text-left">
                <caption className="sr-only">Movimientos de prueba, del más reciente al más antiguo</caption>
                <thead className="border-b border-border text-sm text-text-secondary">
                  <tr>
                    <th scope="col" className="py-2 pr-4 font-medium">Fecha</th>
                    <th scope="col" className="py-2 pr-4 font-medium">Descripción</th>
                    <th scope="col" className="py-2 pr-4 font-medium">Categoría</th>
                    <th scope="col" className="py-2 text-right font-medium">Monto</th>
                  </tr>
                </thead>
                <tbody>
                  {movimientos.map((m) => (
                    <tr key={m.id} className="border-b border-border last:border-0">
                      <td className="py-2 pr-4 whitespace-nowrap">{fechaFormatter.format(new Date(m.fecha))}</td>
                      <td className="py-2 pr-4">{m.descripcion}</td>
                      <td className="py-2 pr-4 text-text-secondary">{m.categoria}</td>
                      <td
                        className={`py-2 text-right whitespace-nowrap tabular-nums ${m.monto > 0 ? 'font-semibold text-emerald-700' : ''}`}
                      >
                        {m.monto > 0 ? '+' : '−'}
                        {formatCOP(Math.abs(m.monto))}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <h2 className="text-xl font-semibold text-secondary">Cambiar contraseña</h2>
          <CardDescription>Al cambiarla se cierra la sesión en tus otros dispositivos.</CardDescription>
        </CardHeader>
        <CardContent>
          <form action={cambiarClave} noValidate className="grid gap-5 sm:max-w-sm">
            <Field>
              <Label htmlFor="clave-actual">Contraseña actual</Label>
              <Input
                id="clave-actual"
                name="clave_actual"
                type="password"
                autoComplete="current-password"
                required
                value={claveActual}
                onChange={(e) => setClaveActual(e.target.value)}
              />
            </Field>
            <Field>
              <Label htmlFor="clave-nueva">Nueva contraseña</Label>
              <Input
                id="clave-nueva"
                name="clave_nueva"
                type="password"
                autoComplete="new-password"
                minLength={8}
                maxLength={128}
                required
                value={claveNueva}
                onChange={(e) => setClaveNueva(e.target.value)}
                aria-invalid={Boolean(claveError)}
                aria-describedby={claveError ? 'clave-error' : 'clave-nueva-ayuda'}
              />
              <FieldDescription id="clave-nueva-ayuda">Mínimo 8 caracteres.</FieldDescription>
              <FieldError id="clave-error" message={claveError} />
            </Field>
            <SubmitButton pendingLabel="Guardando…" className="sm:w-fit">
              Cambiar contraseña
            </SubmitButton>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}

export const Route = createFileRoute('/cuenta')({
  loader: async () => {
    try {
      const [usuario, movimientos] = await Promise.all([
        api<Usuario>('/yo'),
        api<Movimiento[]>('/movimientos'),
      ])
      setSesion(usuario)
      return { usuario, movimientos }
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        setSesion(null)
        throw redirect({ to: '/login' })
      }
      throw error
    }
  },
  component: CuentaPage,
})
