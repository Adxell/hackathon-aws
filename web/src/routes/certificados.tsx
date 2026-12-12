import { createFileRoute } from '@tanstack/react-router'
import { CheckCircle2, Download, FileText, ShieldCheck } from 'lucide-react'
import { useState } from 'react'
import { FieldError } from '@/components/bank/FieldError'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select } from '@/components/ui/select'
import {
  buildDemoCertificatePdf,
  CERTIFICATE_OPTIONS,
  maskDocumentId,
  triggerPdfDownload,
} from '@/lib/certificate-pdf'
import { makeDemoReference } from '@/lib/format'

export const Route = createFileRoute('/certificados')({
  component: CertificadosPage,
})

interface CertificadosErrors {
  tipo?: string
  cedula?: string
}

interface DescargaInfo {
  nombre: string
  archivo: string
  referencia: string
  cedulaEnmascarada: string
  resumen: string
}

function CertificadosPage() {
  const [tipo, setTipo] = useState('')
  const [cedula, setCedula] = useState('')
  const [errors, setErrors] = useState<CertificadosErrors>({})
  const [descarga, setDescarga] = useState<DescargaInfo | null>(null)

  const selectedOption = CERTIFICATE_OPTIONS.find((item) => item.id === tipo)

  function handleDescargar(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    const nextErrors: CertificadosErrors = {}

    if (!selectedOption) {
      nextErrors.tipo = 'Elige el tipo de certificado que deseas descargar.'
    }
    if (!/^\d{6,10}$/.test(cedula.trim())) {
      nextErrors.cedula = 'Escribe tu número de cédula (entre 6 y 10 números, sin puntos ni espacios).'
    }

    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0 || !selectedOption) return

    const referencia = makeDemoReference('CERT')
    const fecha = new Date().toLocaleDateString('es-CO')
    const archivo = `banco-puente-${selectedOption.id}-${referencia.toLowerCase()}.pdf`
    const pdf = buildDemoCertificatePdf({
      option: selectedOption,
      cedula,
      referencia,
      fecha,
    })

    triggerPdfDownload(archivo, pdf)

    setDescarga({
      nombre: selectedOption.nombre,
      archivo,
      referencia,
      cedulaEnmascarada: maskDocumentId(cedula),
      resumen: selectedOption.resumen,
    })
  }

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <div className="grid items-center gap-6 rounded-2xl border-2 border-border bg-card p-6 sm:grid-cols-[1.2fr_1fr]">
        <div className="space-y-2">
          <Badge variant="cyan">Documentos en línea</Badge>
          <h1 className="text-3xl font-bold tracking-tight text-foreground">
            Descargar certificados bancarios
          </h1>
          <p className="text-lg text-muted-foreground">
            Genera y descarga al instante tus certificados de prueba en formato PDF, sin hacer filas.
          </p>
        </div>
        <img
          src="/images/certificates-digital.jpg"
          alt="Ilustración de certificado digital verificado de Banco Puente"
          width={1600}
          height={900}
          className="aspect-video w-full rounded-xl object-cover shadow-sm"
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2" aria-label="Certificados disponibles">
        {CERTIFICATE_OPTIONS.map((item) => {
          const active = tipo === item.id
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setTipo(item.id)
                setErrors((prev) => ({ ...prev, tipo: undefined }))
              }}
              aria-pressed={active}
              className={`flex flex-col items-start gap-2 rounded-xl border-2 p-4 text-left transition-colors cursor-pointer ${
                active
                  ? 'border-primary bg-primary/5'
                  : 'border-border bg-card hover:border-primary/50'
              }`}
            >
              <span className="flex items-center gap-2 font-bold text-foreground">
                <FileText className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
                {item.nombre}
              </span>
              <span className="text-sm text-muted-foreground">{item.descripcion}</span>
            </button>
          )
        })}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Genera tu certificado en PDF</CardTitle>
          <CardDescription>
            Elige el documento y escribe tu cédula. El PDF se genera directamente en tu navegador.
          </CardDescription>
        </CardHeader>

        <CardContent>
          <form onSubmit={handleDescargar} noValidate className="space-y-6">
            <div>
              <Label htmlFor="certificado-tipo">Tipo de certificado</Label>
              <Select
                id="certificado-tipo"
                name="tipo"
                data-guia="certificado-tipo"
                required
                value={tipo}
                onChange={(e) => {
                  setTipo(e.target.value)
                  setErrors((prev) => ({ ...prev, tipo: undefined }))
                }}
                aria-invalid={Boolean(errors.tipo)}
                aria-describedby={errors.tipo ? 'certificado-tipo-error' : undefined}
                className="mt-2"
              >
                <option value="">Selecciona un certificado...</option>
                {CERTIFICATE_OPTIONS.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.nombre}
                  </option>
                ))}
              </Select>
              <FieldError id="certificado-tipo-error" message={errors.tipo} />
            </div>

            <div>
              <Label htmlFor="certificado-cedula">Número de cédula</Label>
              <p id="certificado-cedula-ayuda" className="mt-1 text-sm text-muted-foreground">
                Solo números, entre 6 y 10 dígitos. Nunca enviamos tu cédula a servidores externos.
              </p>
              <Input
                id="certificado-cedula"
                name="cedula"
                data-guia="certificado-cedula"
                inputMode="numeric"
                pattern="[0-9]{6,10}"
                required
                value={cedula}
                onChange={(e) => setCedula(e.target.value)}
                aria-invalid={Boolean(errors.cedula)}
                aria-describedby={
                  errors.cedula ? 'certificado-cedula-error' : 'certificado-cedula-ayuda'
                }
                placeholder="Ej. 10234567"
                className="mt-2"
              />
              <FieldError id="certificado-cedula-error" message={errors.cedula} />
            </div>

            <Button
              type="submit"
              size="lg"
              data-guia="certificado-descargar"
              className="w-full"
            >
              <Download className="h-5 w-5" aria-hidden="true" />
              Descargar certificado (PDF)
            </Button>
          </form>

          {descarga ? (
            <div
              role="status"
              aria-live="polite"
              className="mt-6 space-y-2 rounded-xl border-2 border-cyan-accent bg-background p-5"
            >
              <p className="flex items-center gap-2 text-lg font-bold text-primary">
                <CheckCircle2 className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
                ¡Listo! Tu certificado se descargó correctamente
              </p>
              <p className="text-base text-foreground">
                <strong>Documento:</strong> {descarga.nombre}
              </p>
              <p className="text-sm text-muted-foreground">
                <strong>Archivo:</strong> {descarga.archivo} · <strong>Referencia:</strong>{' '}
                {descarga.referencia} · <strong>Cédula:</strong> {descarga.cedulaEnmascarada}
              </p>
              <p className="text-sm text-muted-foreground">{descarga.resumen}</p>
            </div>
          ) : null}

          <p className="mt-6 flex items-center gap-2 text-sm text-muted-foreground">
            <ShieldCheck className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
            Certificado simulado de Banco Puente (entidad ficticia). Solo para demostración.
          </p>
        </CardContent>
      </Card>
    </div>
  )
}
