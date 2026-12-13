import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import { CheckCircle2, CreditCard, FileUp, ShieldCheck } from 'lucide-react'
import { useRef, useState } from 'react'
import { Field, FieldDescription, FieldError } from '@/components/bank/FieldError'
import { Tilt3DCard } from '@/components/bank/Tilt3DCard'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { CurrencyInput } from '@/components/ui/currency-input'
import { Label } from '@/components/ui/label'
import { Select } from '@/components/ui/select'
import { ApiError, api, type Tarjeta } from '@/lib/api'
import { makeDemoReference } from '@/lib/format'
import { useSesion } from '@/lib/sesion'

interface TarjetaErrors {
  ocupacion?: string
  ingresos?: string
  documento?: string
  envio?: string
}

const OCUPACION_OPTIONS = [
  { value: 'empleado', label: 'Empleado o empleada' },
  { value: 'independiente', label: 'Trabajador independiente' },
  { value: 'pensionado', label: 'Pensionado o jubilado' },
  { value: 'estudiante', label: 'Estudiante' },
] as const

const SolicitarTarjetaPage = () => {
  const navigate = useNavigate()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [ocupacion, setOcupacion] = useState('')
  const [ingresos, setIngresos] = useState('')
  const [documentoNombre, setDocumentoNombre] = useState('')
  const [errors, setErrors] = useState<TarjetaErrors>({})
  const [enviando, setEnviando] = useState(false)
  const usuario = useSesion()

  const handleDemoDocument = () => {
    setDocumentoNombre('cedula-ejemplo-demo.pdf (simulado)')
    setErrors((prev) => ({ ...prev, documento: undefined }))
    // Notify guide controller when the user picks the simulated document button instead of a real OS file.
    if (fileInputRef.current) {
      fileInputRef.current.dataset.guiaArchivoCargado = 'true'
      fileInputRef.current.dispatchEvent(new Event('change', { bubbles: true }))
    }
  }

  // Stays on onSubmit: a React 19 form action resets the form and would clear the uncontrolled file input on validation errors.
  const handleSubmit = async (event: React.SubmitEvent<HTMLFormElement>) => {
    event.preventDefault()
    const nextErrors: TarjetaErrors = {}

    if (!ocupacion) {
      nextErrors.ocupacion = 'Elige tu ocupación de la lista.'
    }
    const ingresosNum = Number(ingresos)
    if (!Number.isFinite(ingresosNum) || ingresosNum < 500000) {
      nextErrors.ingresos = 'Escribe tus ingresos mensuales (mínimo $500.000 para esta demo).'
    }
    if (!documentoNombre) {
      nextErrors.documento = 'Sube una foto de tu cédula o usa el documento de ejemplo.'
    }

    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return

    if (!usuario) {
      void navigate({ to: '/confirmacion', search: { tramite: 'tarjeta_credito', ref: makeDemoReference('TDC') } })
      return
    }
    // Signed in: the card is saved. Only ocupación and ingresos travel (to size the cupo); the document stays here.
    setEnviando(true)
    try {
      const tarjeta = await api<Tarjeta>('/tarjetas/solicitar', { ocupacion, ingresos: ingresosNum })
      void navigate({ to: '/confirmacion', search: { tramite: 'tarjeta_guardada', ref: `TDC-${tarjeta.ultimos4}` } })
    } catch (error) {
      setErrors({ envio: error instanceof ApiError ? error.message : String(error) })
    } finally {
      setEnviando(false)
    }
  }

  return (
    <div className="bg-background">
      <section
        aria-labelledby="tarjetas-hero-titulo"
        className="relative isolate overflow-hidden bg-secondary pt-28 pb-14 text-white lg:pt-28 lg:pb-16"
      >
        <img
          src="/images/bento-account.jpg"
          alt=""
          aria-hidden="true"
          width={1200}
          height={1600}
          className="absolute inset-0 -z-20 h-full w-full object-cover object-[50%_28%] opacity-35"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 -z-10 bg-gradient-to-r from-[#0F172A]/95 via-[#0F172A]/80 to-[#0F172A]/75"
        />

        <div className="mx-auto max-w-[1280px] px-5 sm:px-8">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-cyan-accent/15 px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-cyan-accent">
            <CreditCard className="h-3.5 w-3.5" aria-hidden="true" />
            Tarjeta de crédito Puente
          </span>
          <h1
            id="tarjetas-hero-titulo"
            className="mt-4 max-w-2xl text-3xl font-extrabold leading-[1.08] tracking-[-0.03em] text-white sm:text-5xl"
          >
            Solicitar tarjeta de crédito
          </h1>
          <p className="mt-3 max-w-xl text-base text-slate-200 sm:text-lg">
            Completa estos tres datos sencillos. Sin cuota de manejo los primeros 6 meses (solicitud
            ficticia de demostración).
          </p>
        </div>
      </section>

      <div className="mx-auto grid max-w-[1280px] grid-cols-1 gap-6 px-5 py-10 sm:px-8 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle>Datos de tu solicitud</CardTitle>
            <CardDescription>
              {usuario
                ? 'Tu ocupación e ingresos se envían a Banco Puente solo para calcular tu cupo; no los guardamos. El documento no sale de tu navegador.'
                : 'Todos los campos son de prueba y no salen de tu navegador.'}
            </CardDescription>
            {usuario === null ? (
              <p className="mt-2 text-sm text-muted-foreground">
                <Link to="/login" className="font-medium text-primary underline underline-offset-4">
                  Inicia sesión
                </Link>{' '}
                para que tu tarjeta quede guardada en tu cuenta.
              </p>
            ) : null}
          </CardHeader>

          <CardContent>
            <form onSubmit={handleSubmit} noValidate className="grid gap-5">
              <Field>
                <Label htmlFor="tarjeta-ocupacion">¿Cuál es tu ocupación?</Label>
                <Select
                  id="tarjeta-ocupacion"
                  name="ocupacion"
                  data-guia="tarjeta-ocupacion"
                  required
                  value={ocupacion}
                  onValueChange={(next) => {
                    setOcupacion(next)
                    setErrors((prev) => ({ ...prev, ocupacion: undefined }))
                  }}
                  options={OCUPACION_OPTIONS}
                  placeholder="Selecciona una opción..."
                  aria-invalid={Boolean(errors.ocupacion)}
                  aria-describedby={errors.ocupacion ? 'tarjeta-ocupacion-error' : undefined}
                />
                <FieldError id="tarjeta-ocupacion-error" message={errors.ocupacion} />
              </Field>

              <Field>
                <Label htmlFor="tarjeta-ingresos">Ingresos mensuales aproximados</Label>
                <CurrencyInput
                  id="tarjeta-ingresos"
                  name="ingresos"
                  data-guia="tarjeta-ingresos"
                  required
                  value={ingresos}
                  onValueChange={(next) => {
                    setIngresos(next)
                    setErrors((prev) => ({ ...prev, ingresos: undefined }))
                  }}
                  aria-invalid={Boolean(errors.ingresos)}
                  aria-describedby={
                    errors.ingresos ? 'tarjeta-ingresos-error' : 'tarjeta-ingresos-ayuda'
                  }
                  placeholder="$1.800.000"
                />
                <FieldDescription id="tarjeta-ingresos-ayuda">
                  Escribe el monto y lo formateamos automáticamente (mínimo $500.000).
                </FieldDescription>
                <FieldError id="tarjeta-ingresos-error" message={errors.ingresos} />
              </Field>

              <Field className="rounded-lg border border-dashed border-input bg-card/60 p-4">
                <Label htmlFor="tarjeta-documento">Documento de identidad (simulado)</Label>
                <FieldDescription>
                  Puedes subir cualquier archivo de prueba o cargar una cédula de ejemplo.
                </FieldDescription>

                <input
                  ref={fileInputRef}
                  id="tarjeta-documento"
                  name="documento"
                  type="file"
                  data-guia="tarjeta-documento"
                  accept=".pdf,image/*"
                  onChange={(e) => {
                    const file = e.target.files?.[0]
                    if (file) {
                      setDocumentoNombre(file.name)
                      setErrors((prev) => ({ ...prev, documento: undefined }))
                    }
                  }}
                  aria-invalid={Boolean(errors.documento)}
                  aria-describedby={errors.documento ? 'tarjeta-documento-error' : undefined}
                  className="block w-full cursor-pointer rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground shadow-xs outline-none file:mr-3 file:rounded-md file:border-0 file:bg-card file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-secondary hover:file:bg-accent focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/35"
                />

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <Button variant="outline" size="sm" onClick={handleDemoDocument}>
                    <FileUp className="h-4 w-4" aria-hidden="true" />
                    Usar cédula de ejemplo
                  </Button>
                  {documentoNombre ? (
                    <p
                      role="status"
                      aria-live="polite"
                      className="inline-flex items-center gap-1.5 text-sm font-medium text-primary"
                    >
                      <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                      Archivo listo: {documentoNombre}
                    </p>
                  ) : null}
                </div>
                <FieldError id="tarjeta-documento-error" message={errors.documento} />
              </Field>

              <FieldError id="tarjeta-envio-error" message={errors.envio} />
              <Button
                type="submit"
                size="lg"
                data-guia="tarjeta-enviar"
                className="w-full"
                disabled={enviando}
                aria-disabled={enviando}
              >
                {enviando ? 'Enviando…' : 'Enviar solicitud'}
              </Button>
            </form>
          </CardContent>
        </Card>

        <aside className="flex flex-col justify-between gap-6 rounded-2xl bg-secondary p-7 text-white sm:p-8 lg:col-span-5">
          <div className="space-y-5">
            <Tilt3DCard maxTilt={15}>
              <img
                src="/images/card-credit.jpg"
                alt="Ilustración 3D interactiva de la Tarjeta de crédito Puente"
                width={1600}
                height={900}
                className="aspect-video w-full rounded-xl border border-white/20 object-cover shadow-2xl"
              />
            </Tilt3DCard>
            <div className="space-y-2">
              <h2 className="text-xl font-semibold tracking-tight text-white">Requisitos claros</h2>
              <p className="text-sm text-slate-200">
                Antes de llenar tus datos, revisa lo que necesitas para esta tarjeta de
                demostración:
              </p>
            </div>
            <ul className="space-y-2.5 text-sm text-slate-100 sm:text-base">
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-1 h-4 w-4 shrink-0 text-cyan-accent" aria-hidden="true" />
                Ser mayor de 18 años
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-1 h-4 w-4 shrink-0 text-cyan-accent" aria-hidden="true" />
                Cédula de ciudadanía vigente
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-1 h-4 w-4 shrink-0 text-cyan-accent" aria-hidden="true" />
                Ingresos mensuales desde $1.000.000 (valor de ejemplo)
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-1 h-4 w-4 shrink-0 text-cyan-accent" aria-hidden="true" />
                Foto o copia de tu documento de identidad
              </li>
            </ul>
          </div>

          <p className="flex items-center gap-2 border-t border-white/15 pt-5 text-xs text-slate-300">
            <ShieldCheck className="h-4 w-4 shrink-0 text-cyan-accent" aria-hidden="true" />
            Banco Puente es una entidad ficticia para demostración.
          </p>
        </aside>
      </div>
    </div>
  )
}

export const Route = createFileRoute('/tarjetas/solicitar')({
  component: SolicitarTarjetaPage,
})
