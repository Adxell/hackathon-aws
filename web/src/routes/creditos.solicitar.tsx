import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { Banknote, CheckCircle2, ShieldCheck } from 'lucide-react'
import { useState } from 'react'
import { Field, FieldDescription, FieldError } from '@/components/bank/FieldError'
import { Tilt3DCard } from '@/components/bank/Tilt3DCard'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select } from '@/components/ui/select'
import { estimateMonthlyPayment, formatCOP, makeDemoReference } from '@/lib/format'

export const Route = createFileRoute('/creditos/solicitar')({
  component: SolicitarCreditoPage,
})

interface CreditoErrors {
  monto?: string
  plazo?: string
  ingresos?: string
}

const PLAZO_OPTIONS = [
  { value: '12', label: '12 meses — 1 año' },
  { value: '24', label: '24 meses — 2 años' },
  { value: '36', label: '36 meses — 3 años' },
  { value: '48', label: '48 meses — 4 años' },
  { value: '60', label: '60 meses — 5 años' },
] as const

function SolicitarCreditoPage() {
  const navigate = useNavigate()
  const [monto, setMonto] = useState('')
  const [plazo, setPlazo] = useState('')
  const [ingresos, setIngresos] = useState('')
  const [errors, setErrors] = useState<CreditoErrors>({})

  const montoNum = Number(monto)
  const plazoNum = Number(plazo)
  const cuotaEstimada =
    montoNum >= 1000000 && montoNum <= 50000000 && plazoNum > 0
      ? estimateMonthlyPayment(montoNum, plazoNum)
      : 0

  function handleSubmit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    const nextErrors: CreditoErrors = {}

    if (!Number.isFinite(montoNum) || montoNum < 1000000 || montoNum > 50000000) {
      nextErrors.monto = 'Escribe un monto entre $1.000.000 y $50.000.000.'
    }
    if (!plazo) {
      nextErrors.plazo = 'Elige en cuántos meses quieres pagarlo.'
    }
    const ingresosNum = Number(ingresos)
    if (!Number.isFinite(ingresosNum) || ingresosNum < 500000) {
      nextErrors.ingresos = 'Escribe tus ingresos mensuales (mínimo $500.000).'
    }

    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return

    void navigate({
      to: '/confirmacion',
      search: { tramite: 'credito_libre_inversion', ref: makeDemoReference('CRD') },
    })
  }

  return (
    <div className="bg-background">
      <section
        aria-labelledby="creditos-hero-titulo"
        className="relative isolate overflow-hidden bg-secondary pt-28 pb-14 text-white lg:pt-28 lg:pb-16"
      >
        <img
          src="/images/hero-editorial.jpg"
          alt=""
          aria-hidden="true"
          width={1600}
          height={900}
          className="absolute inset-0 -z-20 h-full w-full object-cover object-[50%_22%] opacity-30"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 -z-10 bg-gradient-to-r from-[#0F172A]/95 via-[#0F172A]/85 to-[#0F172A]/75"
        />

        <div className="mx-auto max-w-[1280px] px-5 sm:px-8">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-cyan-accent/15 px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-cyan-accent">
            <Banknote className="h-3.5 w-3.5" aria-hidden="true" />
            Cuota fija mensual
          </span>
          <h1
            id="creditos-hero-titulo"
            className="mt-4 max-w-2xl text-3xl font-extrabold leading-[1.08] tracking-[-0.03em] text-white sm:text-5xl"
          >
            Crédito de libre inversión
          </h1>
          <p className="mt-3 max-w-xl text-base text-slate-200 sm:text-lg">
            Elige cuánto necesitas y en cuántos meses prefieres pagarlo. Sin estudio de crédito
            (simulación ficticia).
          </p>
        </div>
      </section>

      <div className="mx-auto grid max-w-[1280px] grid-cols-1 gap-6 px-5 py-10 sm:px-8 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle>Simula y solicita tu crédito</CardTitle>
            <CardDescription>
              Calculamos tu cuota aproximada al instante mientras llenas los campos.
            </CardDescription>
          </CardHeader>

          <CardContent>
            <form onSubmit={handleSubmit} noValidate className="grid gap-5">
              <Field>
                <Label htmlFor="credito-monto">¿Cuánto dinero necesitas? (COP)</Label>
                <Input
                  id="credito-monto"
                  name="monto"
                  type="number"
                  data-guia="credito-monto"
                  inputMode="numeric"
                  min={1000000}
                  max={50000000}
                  step={100000}
                  required
                  value={monto}
                  onChange={(e) => setMonto(e.target.value)}
                  aria-invalid={Boolean(errors.monto)}
                  aria-describedby={errors.monto ? 'credito-monto-error' : 'credito-monto-ayuda'}
                  placeholder="Ej. 5000000"
                />
                <FieldDescription id="credito-monto-ayuda">
                  Entre $1.000.000 y $50.000.000, solo números. Ejemplo: 5000000
                </FieldDescription>
                <FieldError id="credito-monto-error" message={errors.monto} />
              </Field>

              <Field>
                <Label htmlFor="credito-plazo">Plazo para pagar</Label>
                <Select
                  id="credito-plazo"
                  name="plazo"
                  data-guia="credito-plazo"
                  required
                  value={plazo}
                  onValueChange={(next) => {
                    setPlazo(next)
                    setErrors((prev) => ({ ...prev, plazo: undefined }))
                  }}
                  options={PLAZO_OPTIONS}
                  placeholder="Selecciona un plazo..."
                  aria-invalid={Boolean(errors.plazo)}
                  aria-describedby={errors.plazo ? 'credito-plazo-error' : undefined}
                />
                <FieldError id="credito-plazo-error" message={errors.plazo} />
              </Field>

              <Field>
                <Label htmlFor="credito-ingresos">Ingresos mensuales aproximados (COP)</Label>
                <Input
                  id="credito-ingresos"
                  name="ingresos"
                  type="number"
                  data-guia="credito-ingresos"
                  inputMode="numeric"
                  min={500000}
                  step={50000}
                  required
                  value={ingresos}
                  onChange={(e) => setIngresos(e.target.value)}
                  aria-invalid={Boolean(errors.ingresos)}
                  aria-describedby={errors.ingresos ? 'credito-ingresos-error' : undefined}
                  placeholder="Ej. 2500000"
                />
                <FieldError id="credito-ingresos-error" message={errors.ingresos} />
              </Field>

              <Button type="submit" size="lg" data-guia="credito-enviar" className="w-full">
                Enviar solicitud de crédito
              </Button>
            </form>
          </CardContent>
        </Card>

        <aside className="flex flex-col justify-between gap-6 rounded-2xl bg-secondary p-7 text-white sm:p-8 lg:col-span-5">
          <div className="space-y-6">
            <div className="flex items-center gap-4 rounded-xl border border-white/15 bg-white/5 p-5">
              <Tilt3DCard maxTilt={14} className="shrink-0">
                <img
                  src="/images/object-3d-vault.jpg"
                  alt="Ilustración 3D de monedas y escudo financiero"
                  width={200}
                  height={200}
                  className="animate-float-3d h-24 w-24 rounded-xl border border-white/20 object-cover shadow-lg"
                />
              </Tilt3DCard>
              <div role="status" aria-live="polite" className="min-w-0">
                <p className="text-xs font-bold uppercase tracking-wider text-cyan-accent">
                  Cuota mensual estimada
                </p>
                <p className="mt-1 text-2xl font-extrabold tracking-tight tabular-nums text-white sm:text-3xl">
                  {cuotaEstimada > 0 ? `${formatCOP(cuotaEstimada)} / mes` : '$ 0 / mes'}
                </p>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
                  {cuotaEstimada > 0
                    ? `Para ${formatCOP(montoNum)} a ${plazoNum} meses (tasa referencial 1,5 % mensual).`
                    : 'Escribe el monto y elige un plazo para ver tu cuota aproximada.'}
                </p>
              </div>
            </div>

            <div className="space-y-3">
              <h2 className="text-xl font-semibold text-white">Condiciones claras</h2>
              <ul className="space-y-2.5 text-sm text-slate-100 sm:text-base">
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-1 h-4 w-4 shrink-0 text-cyan-accent" aria-hidden="true" />
                  Ser mayor de 18 años con cédula vigente
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-1 h-4 w-4 shrink-0 text-cyan-accent" aria-hidden="true" />
                  Sin costo de estudio de crédito
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-1 h-4 w-4 shrink-0 text-cyan-accent" aria-hidden="true" />
                  Cuota fija mensual durante todo el plazo
                </li>
              </ul>
            </div>
          </div>

          <p className="flex items-center gap-2 border-t border-white/15 pt-5 text-xs text-slate-300">
            <ShieldCheck className="h-4 w-4 shrink-0 text-cyan-accent" aria-hidden="true" />
            Simulación de Banco Puente (entidad ficticia para demostración).
          </p>
        </aside>
      </div>
    </div>
  )
}
