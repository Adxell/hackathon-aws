import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { ShieldAlert } from 'lucide-react'
import { useState } from 'react'
import { FieldError } from '@/components/bank/FieldError'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
} from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { makeDemoReference } from '@/lib/format'

export const Route = createFileRoute('/registro')({
  component: RegistroPage,
})

const DEMO_VERIFICATION_CODE = '123456'

interface RegistroErrors {
  nombre?: string
  cedula?: string
  celular?: string
  correo?: string
  codigo?: string
}

function RegistroPage() {
  const navigate = useNavigate()
  const [etapa, setEtapa] = useState<'datos' | 'verificacion'>('datos')
  const [nombre, setNombre] = useState('')
  const [cedula, setCedula] = useState('')
  const [celular, setCelular] = useState('')
  const [correo, setCorreo] = useState('')
  const [codigo, setCodigo] = useState('')
  const [errors, setErrors] = useState<RegistroErrors>({})

  function handleContinuar(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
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
    if (correo.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo.trim())) {
      nextErrors.correo = 'Escribe un correo válido o déjalo vacío.'
    }

    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return

    setEtapa('verificacion')
  }

  function handleConfirmar(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    if (codigo.trim() !== DEMO_VERIFICATION_CODE) {
      setErrors({
        codigo: `El código de prueba no coincide. Escribe ${DEMO_VERIFICATION_CODE}.`,
      })
      return
    }

    setErrors({})
    void navigate({
      to: '/confirmacion',
      search: { tramite: 'cuenta_ahorros', ref: makeDemoReference('CTA') },
    })
  }

  return (
    <div className="mx-auto max-w-xl">
      <Card>
        <CardHeader>
          <div className="mb-2">
            <Badge variant="secondary">
              {etapa === 'datos' ? 'Etapa 1 de 2: Tus datos' : 'Etapa 2 de 2: Verificación'}
            </Badge>
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-foreground">
            Abrir cuenta de ahorros
          </h1>
          <CardDescription>
            Sin cuota de manejo. Solo necesitas tu cédula y un número de celular propio.
          </CardDescription>
        </CardHeader>

        <CardContent>
          {etapa === 'datos' ? (
            <form onSubmit={handleContinuar} noValidate className="space-y-5">
              <div>
                <Label htmlFor="registro-nombre">Nombre completo</Label>
                <Input
                  id="registro-nombre"
                  name="nombre"
                  data-guia="registro-nombre"
                  autoComplete="name"
                  minLength={3}
                  required
                  value={nombre}
                  onChange={(e) => setNombre(e.target.value)}
                  aria-invalid={Boolean(errors.nombre)}
                  aria-describedby={errors.nombre ? 'registro-nombre-error' : undefined}
                  placeholder="Ej. María Gómez"
                  className="mt-2"
                />
                <FieldError id="registro-nombre-error" message={errors.nombre} />
              </div>

              <div>
                <Label htmlFor="registro-cedula">Número de cédula</Label>
                <p id="registro-cedula-ayuda" className="mt-1 text-sm text-muted-foreground">
                  Sin puntos ni espacios.
                </p>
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
                  aria-describedby={errors.cedula ? 'registro-cedula-error' : 'registro-cedula-ayuda'}
                  placeholder="Ej. 52123456"
                  className="mt-2"
                />
                <FieldError id="registro-cedula-error" message={errors.cedula} />
              </div>

              <div>
                <Label htmlFor="registro-celular">Número de celular</Label>
                <p id="registro-celular-ayuda" className="mt-1 text-sm text-muted-foreground">
                  10 números, sin espacios.
                </p>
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
                  aria-describedby={errors.celular ? 'registro-celular-error' : 'registro-celular-ayuda'}
                  placeholder="Ej. 3001234567"
                  className="mt-2"
                />
                <FieldError id="registro-celular-error" message={errors.celular} />
              </div>

              <div>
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
                  className="mt-2"
                />
                <FieldError id="registro-correo-error" message={errors.correo} />
              </div>

              <Button
                type="submit"
                variant="secondary"
                size="lg"
                data-guia="registro-continuar"
                className="w-full"
              >
                Continuar
              </Button>
            </form>
          ) : (
            <form onSubmit={handleConfirmar} noValidate className="space-y-6">
              <div
                role="status"
                aria-live="polite"
                className="rounded-lg border-2 border-amber-400 bg-amber-50 p-4 text-amber-950"
              >
                <p className="flex items-center gap-2 font-bold">
                  <ShieldAlert className="h-5 w-5 shrink-0" aria-hidden="true" />
                  Código de verificación simulado para la demo
                </p>
                <p className="mt-1 text-base">
                  Usa el código <strong className="tracking-widest">{DEMO_VERIFICATION_CODE}</strong>.
                  Recuerda no decir códigos de seguridad en voz alta.
                </p>
              </div>

              <div>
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
                  className="mt-2 tracking-widest"
                />
                <FieldError id="registro-codigo-error" message={errors.codigo} />
              </div>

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
                <Button
                  type="submit"
                  variant="secondary"
                  size="lg"
                  data-guia="registro-confirmar"
                  className="sm:flex-1"
                >
                  Confirmar apertura
                </Button>
              </div>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
