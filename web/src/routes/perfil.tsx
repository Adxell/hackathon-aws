import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { LogOut } from 'lucide-react'
import { useState } from 'react'
import { Field, FieldDescription, FieldError } from '@/components/bank/FieldError'
import { SubmitButton } from '@/components/bank/SubmitButton'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { ApiError, api, type Usuario } from '@/lib/api'
import { enmascararCedula, formatFechaLarga } from '@/lib/format'
import { cerrarSesion, conSesion, setSesion } from '@/lib/sesion'

const PerfilPage = () => {
  const usuario = Route.useLoaderData()
  const navigate = useNavigate()
  const [claveActual, setClaveActual] = useState('')
  const [claveNueva, setClaveNueva] = useState('')
  const [claveError, setClaveError] = useState('')
  const [aviso, setAviso] = useState('')

  const cambiarClave = async () => {
    setAviso('')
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
    await cerrarSesion()
    void navigate({ to: '/' })
  }

  return (
    <div className="mx-auto grid max-w-2xl grid-cols-1 gap-6 py-4">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-foreground">Datos de tu cuenta</h1>
          <p className="mt-1 text-muted-foreground">Revisa tu información y cambia tu contraseña.</p>
        </div>
        <Button variant="outline" onClick={salir}>
          <LogOut className="h-4 w-4" aria-hidden="true" />
          Cerrar sesión
        </Button>
      </div>

      <Card>
        <CardHeader>
          <h2 className="text-xl font-semibold text-secondary">Tu información</h2>
        </CardHeader>
        <CardContent>
          <dl className="grid gap-4 sm:grid-cols-3">
            <div>
              <dt className="text-sm text-muted-foreground">Nombre</dt>
              <dd className="text-lg font-semibold text-foreground">{usuario.nombre}</dd>
            </div>
            <div>
              <dt className="text-sm text-muted-foreground">Cédula</dt>
              <dd className="text-lg font-semibold text-foreground">{enmascararCedula(usuario.cedula)}</dd>
            </div>
            <div>
              <dt className="text-sm text-muted-foreground">Cliente desde</dt>
              <dd className="text-lg font-semibold text-foreground">{formatFechaLarga(usuario.creado_en)}</dd>
            </div>
          </dl>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <h2 className="text-xl font-semibold text-secondary">Cambiar contraseña</h2>
          <CardDescription>Al cambiarla se cierra la sesión en tus otros dispositivos.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4">
          <p role="status" aria-live="polite" className="font-medium text-secondary empty:hidden">
            {aviso}
          </p>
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

export const Route = createFileRoute('/perfil')({
  loader: () =>
    conSesion(async () => {
      const usuario = await api<Usuario>('/yo')
      setSesion(usuario)
      return usuario
    }),
  component: PerfilPage,
})
