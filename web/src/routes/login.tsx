import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import { Eye, EyeOff, Lock } from 'lucide-react'
import { useState } from 'react'
import { FieldError } from '@/components/bank/FieldError'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { makeDemoReference } from '@/lib/format'

export const Route = createFileRoute('/login')({
  component: LoginPage,
})

interface LoginErrors {
  cedula?: string
  clave?: string
}

function LoginPage() {
  const navigate = useNavigate()
  const [cedula, setCedula] = useState('')
  const [clave, setClave] = useState('')
  const [mostrarClave, setMostrarClave] = useState(false)
  const [errors, setErrors] = useState<LoginErrors>({})

  function handleSubmit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    const nextErrors: LoginErrors = {}

    if (!/^\d{6,10}$/.test(cedula.trim())) {
      nextErrors.cedula = 'Escribe tu número de cédula (entre 6 y 10 números, sin puntos ni espacios).'
    }
    if (clave.length < 4) {
      nextErrors.clave = 'Escribe una contraseña de al menos 4 caracteres.'
    }

    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return

    void navigate({
      to: '/confirmacion',
      search: { tramite: 'iniciar_sesion', ref: makeDemoReference('SES') },
    })
  }

  return (
    <div className="mx-auto max-w-xl">
      <Card>
        <CardHeader>
          <h1 className="text-3xl font-bold tracking-tight text-foreground">Inicia sesión</h1>
          <CardDescription>
            Escribe tu cédula y tu contraseña para entrar a tu cuenta de Banco Puente.
          </CardDescription>
        </CardHeader>

        <CardContent>
          <div
            role="note"
            className="mb-6 flex items-start gap-3 rounded-lg border border-primary/30 bg-primary/5 p-4 text-sm text-foreground"
          >
            <Lock className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
            <p>
              <strong>Recordatorio de seguridad:</strong> nunca digas tu contraseña en voz alta.
              Escríbela directamente con tu teclado.
            </p>
          </div>

          <form onSubmit={handleSubmit} noValidate className="space-y-6">
            <div>
              <Label htmlFor="login-cedula">Número de cédula</Label>
              <p id="login-cedula-ayuda" className="mt-1 text-sm text-muted-foreground">
                Solo números, entre 6 y 10 dígitos. Ejemplo: 10234567
              </p>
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
                className="mt-2"
              />
              <FieldError id="login-cedula-error" message={errors.cedula} />
            </div>

            <div>
              <Label htmlFor="login-clave">Contraseña</Label>
              <div className="mt-2 flex gap-2">
                <Input
                  id="login-clave"
                  name="clave"
                  type={mostrarClave ? 'text' : 'password'}
                  data-guia="login-clave"
                  autoComplete="current-password"
                  minLength={4}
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
                  className="shrink-0"
                >
                  {mostrarClave ? (
                    <EyeOff className="h-5 w-5" aria-hidden="true" />
                  ) : (
                    <Eye className="h-5 w-5" aria-hidden="true" />
                  )}
                </Button>
              </div>
              <FieldError id="login-clave-error" message={errors.clave} />
            </div>

            <Button type="submit" size="lg" data-guia="login-ingresar" className="w-full">
              Ingresar
            </Button>
          </form>
        </CardContent>

        <CardFooter className="flex flex-col items-start gap-2 border-t border-border pt-6 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-base text-muted-foreground">¿Aún no tienes cuenta?</p>
          <Link to="/registro" className="font-semibold text-primary underline underline-offset-4">
            Abrir cuenta gratis
          </Link>
        </CardFooter>
      </Card>
    </div>
  )
}
