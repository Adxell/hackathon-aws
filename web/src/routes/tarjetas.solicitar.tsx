import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { CheckCircle2, FileUp } from 'lucide-react'
import { useRef, useState } from 'react'
import { FieldError } from '@/components/bank/FieldError'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader } from '@/components/ui/card'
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
    <div className="mx-auto max-w-xl">
      <Card>
        <div className="overflow-hidden rounded-t-xl border-b border-border bg-card">
          <img
            src="/images/card-credit.jpg"
            alt="Ilustración moderna de la Tarjeta de crédito Puente"
            width={1600}
            height={900}
            className="h-48 w-full object-cover"
          />
        </div>
        <CardHeader>
          <h1 className="text-3xl font-bold tracking-tight text-foreground">
            Solicitar tarjeta de crédito
          </h1>
          <CardDescription>
            Completa estos tres datos sencillos. Es una solicitud de demostración.
          </CardDescription>
        </CardHeader>

        <CardContent>
          <form onSubmit={handleSubmit} noValidate className="space-y-6">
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
                aria-describedby={errors.ingresos ? 'tarjeta-ingresos-error' : 'tarjeta-ingresos-ayuda'}
                placeholder="Ej. 1800000"
                className="mt-2"
              />
              <FieldError id="tarjeta-ingresos-error" message={errors.ingresos} />
            </div>

            <div className="rounded-xl border-2 border-dashed border-input bg-muted/40 p-4">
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
                className="mt-3 block w-full cursor-pointer text-sm text-foreground file:mr-4 file:min-h-11 file:rounded-lg file:border-0 file:bg-primary file:px-4 file:py-2 file:text-sm file:font-semibold file:text-primary-foreground hover:file:bg-[#0f3f7d]"
              />

              <div className="mt-3 flex flex-wrap items-center gap-3">
                <Button variant="outline" size="sm" onClick={handleDemoDocument}>
                  <FileUp className="h-4 w-4" aria-hidden="true" />
                  Usar cédula de ejemplo
                </Button>
                {documentoNombre ? (
                  <p
                    role="status"
                    aria-live="polite"
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-secondary"
                  >
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    Archivo listo: {documentoNombre}
                  </p>
                ) : null}
              </div>
              <FieldError id="tarjeta-documento-error" message={errors.documento} />
            </div>

            <Button type="submit" size="lg" data-guia="tarjeta-enviar" className="w-full">
              Enviar solicitud
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
