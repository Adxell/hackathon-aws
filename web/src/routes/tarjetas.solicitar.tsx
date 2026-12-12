import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { CheckCircle2, CreditCard, FileUp, ShieldCheck } from 'lucide-react'
import { useRef, useState } from 'react'
import { FieldError } from '@/components/bank/FieldError'
import { Tilt3DCard } from '@/components/bank/Tilt3DCard'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select } from '@/components/ui/select'
import { makeDemoReference } from '@/lib/format'

export const Route = createFileRoute('/tarjetas/solicitar')({
  component: SolicitarTarjetaPage,
})

interface TarjetaErrors {
  ocupacion?: string
  ingresos?: string
  documento?: string
}

function SolicitarTarjetaPage() {
  const navigate = useNavigate()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [ocupacion, setOcupacion] = useState('')
  const [ingresos, setIngresos] = useState('')
  const [documentoNombre, setDocumentoNombre] = useState('')
  const [errors, setErrors] = useState<TarjetaErrors>({})

  function handleDemoDocument() {
    setDocumentoNombre('cedula-ejemplo-demo.pdf (simulado)')
    setErrors((prev) => ({ ...prev, documento: undefined }))
    // Notify guide controller when the user picks the simulated document button instead of a real OS file.
    if (fileInputRef.current) {
      fileInputRef.current.dataset.guiaArchivoCargado = 'true'
      fileInputRef.current.dispatchEvent(new Event('change', { bubbles: true }))
    }
  }

  function handleSubmit(event: React.SubmitEvent<HTMLFormElement>) {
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

    void navigate({
      to: '/confirmacion',
      search: { tramite: 'tarjeta_credito', ref: makeDemoReference('TDC') },
    })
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
        <div className="rounded-[2rem] border border-border bg-card p-6 sm:p-8 lg:col-span-7">
          <h2 className="text-2xl font-extrabold tracking-tight text-secondary">
            Datos de tu solicitud
          </h2>
          <p className="mt-1 text-base text-muted-foreground">
            Todos los campos son de prueba y no salen de tu navegador.
          </p>

          <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-6">
            <div>
              <Label htmlFor="tarjeta-ocupacion">¿Cuál es tu ocupación?</Label>
              <Select
                id="tarjeta-ocupacion"
                name="ocupacion"
                data-guia="tarjeta-ocupacion"
                required
                value={ocupacion}
                onChange={(e) => setOcupacion(e.target.value)}
                aria-invalid={Boolean(errors.ocupacion)}
                aria-describedby={errors.ocupacion ? 'tarjeta-ocupacion-error' : undefined}
                className="mt-2"
              >
                <option value="">Selecciona una opción...</option>
                <option value="empleado">Empleado o empleada</option>
                <option value="independiente">Trabajador independiente</option>
                <option value="pensionado">Pensionado o jubilado</option>
                <option value="estudiante">Estudiante</option>
              </Select>
              <FieldError id="tarjeta-ocupacion-error" message={errors.ocupacion} />
            </div>

            <div>
              <Label htmlFor="tarjeta-ingresos">Ingresos mensuales aproximados (COP)</Label>
              <p id="tarjeta-ingresos-ayuda" className="mt-1 text-sm text-muted-foreground">
                Escribe solo números. Ejemplo: 1800000
              </p>
              <Input
                id="tarjeta-ingresos"
                name="ingresos"
                type="number"
                data-guia="tarjeta-ingresos"
                inputMode="numeric"
                min={500000}
                step={50000}
                required
                value={ingresos}
                onChange={(e) => setIngresos(e.target.value)}
                aria-invalid={Boolean(errors.ingresos)}
                aria-describedby={
                  errors.ingresos ? 'tarjeta-ingresos-error' : 'tarjeta-ingresos-ayuda'
                }
                placeholder="Ej. 1800000"
                className="mt-2"
              />
              <FieldError id="tarjeta-ingresos-error" message={errors.ingresos} />
            </div>

            <div className="rounded-2xl border-2 border-dashed border-input bg-background p-5">
              <Label htmlFor="tarjeta-documento">Documento de identidad (simulado)</Label>
              <p className="mt-1 text-sm text-muted-foreground">
                Puedes subir cualquier archivo de prueba o cargar una cédula de ejemplo.
              </p>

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
                className="mt-3 block w-full cursor-pointer text-sm text-foreground file:mr-4 file:min-h-11 file:rounded-full file:border-0 file:bg-primary file:px-4 file:py-2 file:text-sm file:font-semibold file:text-primary-foreground hover:file:bg-[#4338ca]"
              />

              <div className="mt-3 flex flex-wrap items-center gap-3">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleDemoDocument}
                  className="rounded-full"
                >
                  <FileUp className="h-4 w-4" aria-hidden="true" />
                  Usar cédula de ejemplo
                </Button>
                {documentoNombre ? (
                  <p
                    role="status"
                    aria-live="polite"
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary"
                  >
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    Archivo listo: {documentoNombre}
                  </p>
                ) : null}
              </div>
              <FieldError id="tarjeta-documento-error" message={errors.documento} />
            </div>

            <Button
              type="submit"
              size="lg"
              data-guia="tarjeta-enviar"
              className="w-full rounded-full"
            >
              Enviar solicitud
            </Button>
          </form>
        </div>

        <aside className="flex flex-col justify-between gap-6 rounded-[2rem] bg-secondary p-7 text-white sm:p-8 lg:col-span-5">
          <div className="space-y-5">
            <Tilt3DCard maxTilt={15}>
              <img
                src="/images/card-credit.jpg"
                alt="Ilustración 3D interactiva de la Tarjeta de crédito Puente"
                width={1600}
                height={900}
                className="aspect-video w-full rounded-2xl border border-white/20 object-cover shadow-2xl"
              />
            </Tilt3DCard>
            <div className="space-y-2">
              <h2 className="text-2xl font-extrabold tracking-tight text-white">
                Requisitos claros
              </h2>
              <p className="text-sm text-slate-200">
                Antes de llenar tus datos, revisa lo que necesitas para esta tarjeta de
                demostración:
              </p>
            </div>
            <ul className="space-y-2.5 text-base text-slate-100">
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
