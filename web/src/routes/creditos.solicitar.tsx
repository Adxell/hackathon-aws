import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { useState } from 'react'
import { FieldError } from '@/components/bank/FieldError'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader } from '@/components/ui/card'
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
    <div className="mx-auto max-w-xl">
      <Card>
        <CardHeader>
          <h1 className="text-3xl font-bold tracking-tight text-foreground">
            Crédito de libre inversión
          </h1>
          <CardDescription>
            Elige cuánto necesitas y en cuántos meses prefieres pagarlo.
          </CardDescription>
        </CardHeader>

        <CardContent>
          <form onSubmit={handleSubmit} noValidate className="space-y-6">
            <div>
              <Label htmlFor="credito-monto">¿Cuánto dinero necesitas? (COP)</Label>
              <p id="credito-monto-ayuda" className="mt-1 text-sm text-muted-foreground">
                Entre $1.000.000 y $50.000.000, solo números. Ejemplo: 5000000
              </p>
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
                className="mt-2"
              />
              <FieldError id="credito-monto-error" message={errors.monto} />
            </div>

            <div>
              <Label htmlFor="credito-plazo">Plazo para pagar</Label>
              <Select
                id="credito-plazo"
                name="plazo"
                data-guia="credito-plazo"
                required
                value={plazo}
                onChange={(e) => setPlazo(e.target.value)}
                aria-invalid={Boolean(errors.plazo)}
                aria-describedby={errors.plazo ? 'credito-plazo-error' : undefined}
                className="mt-2"
              >
                <option value="">Selecciona un plazo...</option>
                <option value="12">12 meses (1 año)</option>
                <option value="24">24 meses (2 años)</option>
                <option value="36">36 meses (3 años)</option>
                <option value="48">48 meses (4 años)</option>
                <option value="60">60 meses (5 años)</option>
              </Select>
              <FieldError id="credito-plazo-error" message={errors.plazo} />
            </div>

            {cuotaEstimada > 0 ? (
              <div
                role="status"
                aria-live="polite"
                className="rounded-xl border-2 border-secondary/30 bg-secondary/5 p-4"
              >
                <p className="text-sm font-semibold text-secondary">Cuota mensual aproximada</p>
                <p className="mt-1 text-2xl font-bold text-foreground">
                  {formatCOP(cuotaEstimada)} / mes
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Cálculo referencial de demostración a tasa fija del 1,5 % mensual.
                </p>
              </div>
            ) : null}

            <div>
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
                className="mt-2"
              />
              <FieldError id="credito-ingresos-error" message={errors.ingresos} />
            </div>

            <Button
              type="submit"
              variant="secondary"
              size="lg"
              data-guia="credito-enviar"
              className="w-full"
            >
              Enviar solicitud de crédito
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
