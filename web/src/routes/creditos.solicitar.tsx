import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import { Banknote, CheckCircle2, ShieldCheck } from 'lucide-react'
import { useState } from 'react'
import { Field, FieldDescription, FieldError } from '@/components/bank/FieldError'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { CurrencyInput } from '@/components/ui/currency-input'
import { Label } from '@/components/ui/label'
import { Select } from '@/components/ui/select'
import { ApiError, api, type Credito } from '@/lib/api'
import { estimateMonthlyPayment, formatCOP, makeDemoReference } from '@/lib/format'
import { useSesion } from '@/lib/sesion'

interface CreditoErrors {
  monto?: string
  plazo?: string
  ingresos?: string
  envio?: string
}

const PLAZO_OPTIONS = [
  { value: '12', label: '12 meses — 1 año' },
  { value: '24', label: '24 meses — 2 años' },
  { value: '36', label: '36 meses — 3 años' },
  { value: '48', label: '48 meses — 4 años' },
  { value: '60', label: '60 meses — 5 años' },
] as const

const SolicitarCreditoPage = () => {
  const navigate = useNavigate()
  const [monto, setMonto] = useState('')
  const [plazo, setPlazo] = useState('')
  const [ingresos, setIngresos] = useState('')
  const [errors, setErrors] = useState<CreditoErrors>({})
  const [enviando, setEnviando] = useState(false)
  const usuario = useSesion()

  const montoNum = Number(monto)
  const plazoNum = Number(plazo)
  const cuotaEstimada =
    montoNum >= 1000000 && montoNum <= 50000000 && plazoNum > 0
      ? estimateMonthlyPayment(montoNum, plazoNum)
      : 0

  const handleSubmit = async () => {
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

    if (!usuario) {
      void navigate({
        to: '/confirmacion',
        search: { tramite: 'credito_libre_inversion', ref: makeDemoReference('CRD') },
      })
      return
    }
    // Only monto and plazo travel: ingresos were checked above and stay in the browser.
    setEnviando(true)
    try {
      const credito = await api<Credito>('/creditos/solicitar', { monto: montoNum, plazo_meses: plazoNum })
      void navigate({ to: '/confirmacion', search: { tramite: 'credito_guardado', ref: `CRD-${credito.id}` } })
    } catch (error) {
      setErrors({ envio: error instanceof ApiError ? error.message : String(error) })
    } finally {
      setEnviando(false)
    }
  }

  return (
    <div>
      {/* Page head on the ground: a label, the h1 and one line (no photograph under words, no scrim). */}
      <div className="mb-10 max-w-3xl">
        <p className="text-sm font-medium text-muted-foreground">Cuota fija mensual</p>
        <h1 id="creditos-hero-titulo" className="mt-3 text-[clamp(34px,2.4vw+24px,56px)] leading-[1.05] tracking-[-0.03em]">
          Crédito de libre inversión
        </h1>
        <p className="mt-4 text-xl text-muted-foreground">Elige cuánto necesitas y en cuántos meses prefieres pagarlo. Sin estudio de crédito (simulación ficticia).</p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle>Simula y solicita tu crédito</CardTitle>
            <CardDescription>
              Calculamos tu cuota aproximada al instante mientras llenas los campos.
              {usuario
                ? ' Solo el monto y el plazo se envían a Banco Puente; tus ingresos no salen de tu navegador.'
                : ''}
            </CardDescription>
            {usuario === null ? (
              <p className="mt-2 text-sm text-muted-foreground">
                <Link to="/login" className="font-medium text-primary underline underline-offset-4">
                  Inicia sesión
                </Link>{' '}
                para que tu crédito quede guardado en tu cuenta.
              </p>
            ) : null}
          </CardHeader>

          <CardContent>
            <form action={handleSubmit} noValidate className="grid gap-5">
              <Field>
                <Label htmlFor="credito-monto">¿Cuánto dinero necesitas?</Label>
                <CurrencyInput
                  id="credito-monto"
                  name="monto"
                  data-guia="credito-monto"
                  required
                  value={monto}
                  onValueChange={(next) => {
                    setMonto(next)
                    setErrors((prev) => ({ ...prev, monto: undefined }))
                  }}
                  aria-invalid={Boolean(errors.monto)}
                  aria-describedby={errors.monto ? 'credito-monto-error' : 'credito-monto-ayuda'}
                  placeholder="$5.000.000"
                />
                <FieldDescription id="credito-monto-ayuda">
                  Entre $1.000.000 y $50.000.000. Lo formateamos automáticamente.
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
                <Label htmlFor="credito-ingresos">Ingresos mensuales aproximados</Label>
                <CurrencyInput
                  id="credito-ingresos"
                  name="ingresos"
                  data-guia="credito-ingresos"
                  required
                  value={ingresos}
                  onValueChange={(next) => {
                    setIngresos(next)
                    setErrors((prev) => ({ ...prev, ingresos: undefined }))
                  }}
                  aria-invalid={Boolean(errors.ingresos)}
                  aria-describedby={errors.ingresos ? 'credito-ingresos-error' : undefined}
                  placeholder="$2.500.000"
                />
                <FieldError id="credito-ingresos-error" message={errors.ingresos} />
              </Field>

              <FieldError id="credito-envio-error" message={errors.envio} />
              <Button
                type="submit"
                size="lg"
                data-guia="credito-enviar"
                className="w-full"
                disabled={enviando}
                aria-disabled={enviando}
              >
                {enviando ? 'Enviando…' : 'Enviar solicitud de crédito'}
              </Button>
            </form>
          </CardContent>
        </Card>

        <aside className="flex flex-col justify-between gap-6 rounded-lg bg-foreground p-7 text-background sm:p-8 lg:col-span-5">
          <div className="space-y-6">
            <div className="flex items-center gap-4 rounded-lg border border-background/20 bg-background/5 p-5">
              <div role="status" aria-live="polite" className="min-w-0">
                <p className="text-sm font-medium text-background">
                  Cuota mensual estimada
                </p>
                <p className="mt-1 text-2xl font-medium tracking-tight tabular-nums text-background sm:text-3xl">
                  {cuotaEstimada > 0 ? `${formatCOP(cuotaEstimada)} / mes` : '$ 0 / mes'}
                </p>
                <p className="mt-1.5 text-sm leading-relaxed text-background/85">
                  {cuotaEstimada > 0
                    ? `Para ${formatCOP(montoNum)} a ${plazoNum} meses (tasa referencial 1,5 % mensual).`
                    : 'Escribe el monto y elige un plazo para ver tu cuota aproximada.'}
                </p>
              </div>
            </div>

            <div className="space-y-3">
              <h2 className="text-xl font-medium text-background">Condiciones claras</h2>
              <ul className="space-y-2.5 text-sm text-background/85 sm:text-base">
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-1 h-4 w-4 shrink-0 text-background" aria-hidden="true" />
                  Ser mayor de 18 años con cédula vigente
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-1 h-4 w-4 shrink-0 text-background" aria-hidden="true" />
                  Sin costo de estudio de crédito
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-1 h-4 w-4 shrink-0 text-background" aria-hidden="true" />
                  Cuota fija mensual durante todo el plazo
                </li>
              </ul>
            </div>
          </div>

          <p className="flex items-center gap-2 border-t border-background/20 pt-5 text-sm text-background/85">
            <ShieldCheck className="h-4 w-4 shrink-0 text-background" aria-hidden="true" />
            Simulación de Banco Puente (entidad ficticia para demostración).
          </p>
        </aside>
      </div>
    </div>
  )
}

export const Route = createFileRoute('/creditos/solicitar')({
  component: SolicitarCreditoPage,
})
