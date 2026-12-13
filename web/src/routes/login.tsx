import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import { Eye, EyeOff, Lock } from 'lucide-react'
import { useState } from 'react'
import { Field, FieldDescription, FieldError } from '@/components/bank/FieldError'
import { SubmitButton } from '@/components/bank/SubmitButton'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
} from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { ApiError, api, type Usuario } from '@/lib/api'
import { setSesion } from '@/lib/sesion'

interface LoginErrors {
  cedula?: string
  clave?: string
}

const LoginPage = () => {
  const navigate = useNavigate()
  const [cedula, setCedula] = useState('')
  const [clave, setClave] = useState('')
  const [mostrarClave, setMostrarClave] = useState(false)
  const [errors, setErrors] = useState<LoginErrors>({})

  const handleSubmit = async () => {
    const nextErrors: LoginErrors = {}

    if (!/^\d{6,10}$/.test(cedula.trim())) {
      nextErrors.cedula =
        'Escribe tu número de cédula (entre 6 y 10 números, sin puntos ni espacios).'
    }
    if (clave.length < 8) {
      nextErrors.clave = 'Escribe tu contraseña (mínimo 8 caracteres).'
    }

    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return

    try {
      setSesion(await api<Usuario>('/auth/ingresar', { cedula: cedula.trim(), clave }))
    } catch (error) {
      setErrors({ clave: error instanceof ApiError ? error.message : String(error) })
      return
    }
    setClave('')
    void navigate({ to: '/cuenta' })
  }

  return (
    <div className="mx-auto max-w-md py-4">
      <Card>
        <CardHeader>
          <h1 className="text-2xl font-semibold tracking-tight text-secondary">Inicia sesión</h1>
          <CardDescription>
            Escribe tu cédula y tu contraseña para entrar a tu cuenta de Banco Puente.
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-6">
          <div
            role="note"
            className="flex items-start gap-2.5 rounded-lg border border-border bg-card px-3.5 py-3 text-sm text-muted-foreground"
          >
            <Lock className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
            <p>
              <strong className="font-medium text-secondary">Privacidad:</strong> nunca digas tu
              contraseña en voz alta. Escríbela con tu teclado.
            </p>
          </div>

          <form action={handleSubmit} noValidate className="grid gap-5">
            <Field>
              <Label htmlFor="login-cedula">Número de cédula</Label>
              <Input
                id="login-cedula"
                name="cedula"
                data-guia="login-cedula"
                inputMode="numeric"
                pattern="[0-9]{6,10}"
                autoComplete="username"
                required
                value={cedula}
                onChange={(e) => setCedula(e.target.value)}
                aria-invalid={Boolean(errors.cedula)}
                aria-describedby={errors.cedula ? 'login-cedula-error' : 'login-cedula-ayuda'}
                placeholder="Ej. 10234567"
              />
              <FieldDescription id="login-cedula-ayuda">
                Solo números, entre 6 y 10 dígitos, sin puntos ni espacios.
              </FieldDescription>
              <FieldError id="login-cedula-error" message={errors.cedula} />
            </Field>

            <Field>
              <Label htmlFor="login-clave">Contraseña</Label>
              <div className="flex items-center gap-2">
                <Input
                  id="login-clave"
                  name="clave"
                  type={mostrarClave ? 'text' : 'password'}
                  data-guia="login-clave"
                  autoComplete="current-password"
                  minLength={8}
                  required
                  value={clave}
                  onChange={(e) => setClave(e.target.value)}
                  aria-invalid={Boolean(errors.clave)}
                  aria-describedby={errors.clave ? 'login-clave-error' : undefined}
                  placeholder="Escribe tu contraseña"
                />
                <Button
                  variant="outline"
                  onClick={() => setMostrarClave((v) => !v)}
                  aria-label={mostrarClave ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                  aria-pressed={mostrarClave}
                  className="shrink-0 px-3"
                >
                  {mostrarClave ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </Button>
              </div>
              <FieldError id="login-clave-error" message={errors.clave} />
            </Field>

            <SubmitButton pendingLabel="Ingresando…" data-guia="login-ingresar" className="w-full">
              Ingresar
            </SubmitButton>
          </form>
        </CardContent>

        <CardFooter className="justify-between border-t border-border pt-6 text-sm">
          <span className="text-text-secondary">¿Aún no tienes cuenta?</span>
          <Link
            to="/registro"
            className="font-medium text-primary underline underline-offset-4 hover:text-[#1823b8]"
          >
            Abrir cuenta gratis
          </Link>
        </CardFooter>
      </Card>
    </div>
  )
}

export const Route = createFileRoute('/login')({
  component: LoginPage,
})
