import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { ShieldAlert } from 'lucide-react'
import { useState } from 'react'
import { Field, FieldDescription, FieldError } from '@/components/bank/FieldError'
import { SubmitButton } from '@/components/bank/SubmitButton'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { ApiError, api, type Usuario } from '@/lib/api'
import { setSesion } from '@/lib/sesion'

const DEMO_VERIFICATION_CODE = '123456'

interface RegistroErrors {
  nombre?: string
  cedula?: string
  celular?: string
  clave?: string
  correo?: string
  codigo?: string
}

const RegistroPage = () => {
  const navigate = useNavigate()
  const [etapa, setEtapa] = useState<'datos' | 'verificacion'>('datos')
  const [nombre, setNombre] = useState('')
  const [cedula, setCedula] = useState('')
  const [celular, setCelular] = useState('')
  const [clave, setClave] = useState('')
  const [correo, setCorreo] = useState('')
  const [codigo, setCodigo] = useState('')
  const [errors, setErrors] = useState<RegistroErrors>({})

  const handleContinuar = () => {
    const nextErrors: RegistroErrors = {}

    if (nombre.trim().length < 3) {
      nextErrors.nombre = 'Escribe tu nombre completo (mínimo 3 letras).'
    }
    if (!/^\d{6,10}$/.test(cedula.trim())) {
      nextErrors.cedula = 'Escribe tu cédula sin puntos ni espacios (6 a 10 números).'
    }
    if (!/^\d{10}$/.test(celular.trim())) {
      nextErrors.celular = 'Escribe un número de celular de 10 dígitos.'
    }
    if (clave.length < 8 || clave.length > 128) {
      nextErrors.clave = 'Crea una contraseña de al menos 8 caracteres.'
    }
    if (correo.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo.trim())) {
      nextErrors.correo = 'Escribe un correo válido o déjalo vacío.'
    }

    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return

    setEtapa('verificacion')
  }

  const handleConfirmar = async () => {
    if (codigo.trim() !== DEMO_VERIFICATION_CODE) {
      setErrors({
        codigo: `El código de prueba no coincide. Escribe ${DEMO_VERIFICATION_CODE}.`,
      })
      return
    }

    try {
      setSesion(await api<Usuario>('/auth/registro', { cedula: cedula.trim(), nombre: nombre.trim(), clave }))
    } catch (error) {
      const message = error instanceof ApiError ? error.message : String(error)
      if (error instanceof ApiError && error.status === 409) {
        // The cédula is taken: send the person back to the field they need to change.
        setEtapa('datos')
        setErrors({ cedula: `${message} Si es tuya, inicia sesión.` })
      } else {
        setErrors({ codigo: message })
      }
      return
    }
    setErrors({})
    setClave('')
    void navigate({ to: '/cuenta' })
  }

  return (
    <div className="mx-auto max-w-lg py-4">
      <Card>
        <CardHeader>
          <div className="mb-1">
            <Badge variant="default">
              {etapa === 'datos' ? 'Etapa 1 de 2 · Tus datos' : 'Etapa 2 de 2 · Verificación'}
            </Badge>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-secondary">
            Abrir cuenta de ahorros
          </h1>
          <CardDescription>
            Sin cuota de manejo. Solo necesitas tu cédula y un número de celular propio.
          </CardDescription>
        </CardHeader>

        <CardContent>
          {etapa === 'datos' ? (
            <form action={handleContinuar} noValidate className="grid gap-5">
              <Field>
                <Label htmlFor="registro-nombre">Nombre completo</Label>
                <Input
                  id="registro-nombre"
                  name="nombre"
                  data-guia="registro-nombre"
                  autoComplete="name"
                  minLength={3}
                  maxLength={80}
                  required
                  value={nombre}
                  onChange={(e) => setNombre(e.target.value)}
                  aria-invalid={Boolean(errors.nombre)}
                  aria-describedby={errors.nombre ? 'registro-nombre-error' : undefined}
                  placeholder="Ej. María Gómez"
                />
                <FieldError id="registro-nombre-error" message={errors.nombre} />
              </Field>

              <Field>
                <Label htmlFor="registro-cedula">Número de cédula</Label>
                <Input
                  id="registro-cedula"
                  name="cedula"
                  data-guia="registro-cedula"
                  inputMode="numeric"
                  pattern="[0-9]{6,10}"
                  required
                  value={cedula}
                  onChange={(e) => setCedula(e.target.value)}
                  aria-invalid={Boolean(errors.cedula)}
                  aria-describedby={
                    errors.cedula ? 'registro-cedula-error' : 'registro-cedula-ayuda'
                  }
                  placeholder="Ej. 52123456"
                />
                <FieldDescription id="registro-cedula-ayuda">
                  Sin puntos ni espacios (6 a 10 dígitos).
                </FieldDescription>
                <FieldError id="registro-cedula-error" message={errors.cedula} />
              </Field>

              <Field>
                <Label htmlFor="registro-celular">Número de celular</Label>
                <Input
                  id="registro-celular"
                  name="celular"
                  type="tel"
                  data-guia="registro-celular"
                  inputMode="tel"
                  pattern="[0-9]{10}"
                  required
                  value={celular}
                  onChange={(e) => setCelular(e.target.value)}
                  aria-invalid={Boolean(errors.celular)}
                  aria-describedby={
                    errors.celular ? 'registro-celular-error' : 'registro-celular-ayuda'
                  }
                  placeholder="Ej. 3001234567"
                />
                <FieldDescription id="registro-celular-ayuda">
                  10 números, sin espacios.
                </FieldDescription>
                <FieldError id="registro-celular-error" message={errors.celular} />
              </Field>

              <Field>
                <Label htmlFor="registro-clave">Crea una contraseña</Label>
                <Input
                  id="registro-clave"
                  name="clave"
                  type="password"
                  data-guia="registro-clave"
                  autoComplete="new-password"
                  minLength={8}
                  maxLength={128}
                  required
                  value={clave}
                  onChange={(e) => setClave(e.target.value)}
                  aria-invalid={Boolean(errors.clave)}
                  aria-describedby={errors.clave ? 'registro-clave-error' : 'registro-clave-ayuda'}
                />
                <FieldDescription id="registro-clave-ayuda">
                  Mínimo 8 caracteres. Escríbela con el teclado; nunca la digas en voz alta.
                </FieldDescription>
                <FieldError id="registro-clave-error" message={errors.clave} />
              </Field>

              <Field>
                <Label htmlFor="registro-correo">Correo electrónico (opcional)</Label>
                <Input
                  id="registro-correo"
                  name="correo"
                  type="email"
                  autoComplete="email"
                  value={correo}
                  onChange={(e) => setCorreo(e.target.value)}
                  aria-invalid={Boolean(errors.correo)}
                  aria-describedby={errors.correo ? 'registro-correo-error' : undefined}
                  placeholder="Ej. maria@ejemplo.com"
                />
                <FieldError id="registro-correo-error" message={errors.correo} />
              </Field>

              <Button type="submit" size="lg" data-guia="registro-continuar" className="w-full">
                Continuar
              </Button>
            </form>
          ) : (
            <form action={handleConfirmar} noValidate className="grid gap-5">
              <div
                role="status"
                aria-live="polite"
                className="rounded-lg border border-cyan-accent bg-card p-4 text-sm text-secondary"
              >
                <p className="flex items-center gap-2 font-semibold">
                  <ShieldAlert className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                  Código de verificación simulado para la demo
                </p>
                <p className="mt-1 text-muted-foreground">
                  Usa el código{' '}
                  <strong className="font-mono text-base tracking-widest text-secondary">
                    {DEMO_VERIFICATION_CODE}
                  </strong>
                  . Recuerda no decir códigos de seguridad en voz alta.
                </p>
              </div>

              <Field>
                <Label htmlFor="registro-codigo">Código de verificación (6 números)</Label>
                <Input
                  id="registro-codigo"
                  name="codigo"
                  data-guia="registro-codigo"
                  inputMode="numeric"
                  pattern="[0-9]{6}"
                  autoComplete="one-time-code"
                  required
                  value={codigo}
                  onChange={(e) => setCodigo(e.target.value)}
                  aria-invalid={Boolean(errors.codigo)}
                  aria-describedby={errors.codigo ? 'registro-codigo-error' : undefined}
                  placeholder="123456"
                  className="font-mono tracking-widest"
                />
                <FieldError id="registro-codigo-error" message={errors.codigo} />
              </Field>

              <div className="flex flex-col gap-3 sm:flex-row">
                <Button
                  variant="outline"
                  onClick={() => {
                    setErrors({})
                    setEtapa('datos')
                  }}
                  className="sm:w-1/3"
                >
                  Volver
                </Button>
                <SubmitButton
                  pendingLabel="Abriendo tu cuenta…"
                  data-guia="registro-confirmar"
                  className="sm:flex-1"
                >
                  Confirmar apertura
                </SubmitButton>
              </div>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

export const Route = createFileRoute('/registro')({
  component: RegistroPage,
})
