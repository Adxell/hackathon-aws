import { createFileRoute } from '@tanstack/react-router'
import { CheckCircle2, Download, FileDown, FileText, ShieldCheck } from 'lucide-react'
import { useState } from 'react'
import { Field, FieldDescription, FieldError } from '@/components/bank/FieldError'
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

const CertificadosPage = () => {
  const [tipo, setTipo] = useState('')
  const [cedula, setCedula] = useState('')
  const [errors, setErrors] = useState<CertificadosErrors>({})
  const [descarga, setDescarga] = useState<DescargaInfo | null>(null)

  const selectedOption = CERTIFICATE_OPTIONS.find((item) => item.id === tipo)

  const handleDescargar = () => {
    const nextErrors: CertificadosErrors = {}

    if (!selectedOption) {
      nextErrors.tipo = 'Elige el tipo de certificado que deseas descargar.'
    }
    if (!/^\d{6,10}$/.test(cedula.trim())) {
      nextErrors.cedula =
        'Escribe tu número de cédula (entre 6 y 10 números, sin puntos ni espacios).'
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
    <div>
      {/* Page head on the ground: a label, the h1 and one line (no photograph under words, no scrim). */}
      <div className="mb-10 max-w-3xl">
        <p className="text-sm font-medium text-muted-foreground">Documentos en PDF al instante</p>
        <h1 id="certificados-hero-titulo" className="mt-3 text-[clamp(34px,2.4vw+24px,56px)] leading-[1.05] tracking-[-0.03em]">
          Descargar certificados bancarios
        </h1>
        <p className="mt-4 text-xl text-muted-foreground">Elige tu documento y guárdalo en PDF directo desde tu navegador, sin filas ni trámites presenciales.</p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle>Genera tu certificado en PDF</CardTitle>
            <CardDescription>
              El archivo se crea en tu dispositivo y enmascara tu cédula automáticamente.
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-6">
            <form action={handleDescargar} noValidate className="grid gap-5">
              <Field>
                <Label htmlFor="certificado-tipo">Tipo de certificado</Label>
                <Select
                  id="certificado-tipo"
                  name="tipo"
                  data-guia="certificado-tipo"
                  required
                  value={tipo}
                  onValueChange={(next) => {
                    setTipo(next)
                    setErrors((prev) => ({ ...prev, tipo: undefined }))
                  }}
                  options={CERTIFICATE_OPTIONS.map((item) => ({
                    value: item.id,
                    label: item.nombre,
                  }))}
                  placeholder="Selecciona un certificado..."
                  aria-invalid={Boolean(errors.tipo)}
                  aria-describedby={errors.tipo ? 'certificado-tipo-error' : undefined}
                />
                <FieldError id="certificado-tipo-error" message={errors.tipo} />
              </Field>

              <Field>
                <Label htmlFor="certificado-cedula">Número de cédula</Label>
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
                />
                <FieldDescription id="certificado-cedula-ayuda">
                  Solo números, entre 6 y 10 dígitos. Nunca enviamos tu cédula a servidores
                  externos.
                </FieldDescription>
                <FieldError id="certificado-cedula-error" message={errors.cedula} />
              </Field>

              <Button type="submit" size="lg" data-guia="certificado-descargar" className="w-full">
                <Download className="h-4 w-4" aria-hidden="true" />
                Descargar certificado (PDF)
              </Button>
            </form>

            {descarga ? (
              <div
                role="status"
                aria-live="polite"
                className="space-y-1.5 rounded-lg border border-cyan-accent bg-card p-4"
              >
                <p className="flex items-center gap-2 text-base font-semibold text-primary">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                  ¡Listo! Tu certificado se descargó correctamente
                </p>
                <p className="text-sm text-foreground">
                  <strong>Documento:</strong> {descarga.nombre}
                </p>
                <p className="text-sm text-muted-foreground">
                  <strong>Archivo:</strong> {descarga.archivo} · <strong>Referencia:</strong>{' '}
                  {descarga.referencia} · <strong>Cédula:</strong> {descarga.cedulaEnmascarada}
                </p>
                <p className="text-sm text-muted-foreground">{descarga.resumen}</p>
              </div>
            ) : null}
          </CardContent>
        </Card>

        <aside className="flex flex-col justify-between gap-5 rounded-lg bg-foreground p-7 text-background sm:p-8 lg:col-span-5">
          <div className="space-y-4">
            <div className="flex items-center gap-4 rounded-lg border border-background/20 bg-background/5 p-4">
              <div>
                <h2 className="text-xl font-medium text-background">
                  Certificados disponibles
                </h2>
                <p className="mt-1 text-sm leading-relaxed text-background/85">
                  Toca cualquiera para seleccionarlo directamente en el formulario.
                </p>
              </div>
            </div>
            <div className="space-y-2.5" aria-label="Certificados disponibles">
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
                    className={`flex w-full cursor-pointer flex-col items-start gap-1 rounded-lg border p-4 text-left transition-colors ${
                      active
                        ? 'border-background bg-background/15 text-background'
                        : 'border-background/20 bg-background/5 text-background/85 hover:border-background/35 hover:bg-background/10'
                    }`}
                  >
                    <span className="flex items-center gap-2 text-sm font-semibold text-background">
                      <FileText className="h-4 w-4 shrink-0 text-background" aria-hidden="true" />
                      {item.nombre}
                    </span>
                    <span className="text-sm leading-relaxed text-background/85">
                      {item.descripcion}
                    </span>
                  </button>
                )
              })}
            </div>
          </div>

          <p className="flex items-center gap-2 border-t border-background/20 pt-5 text-sm text-background/85">
            <ShieldCheck className="h-4 w-4 shrink-0 text-background" aria-hidden="true" />
            Certificado simulado de Banco Puente (entidad ficticia para demostración).
          </p>
        </aside>
      </div>
    </div>
  )
}

export const Route = createFileRoute('/certificados')({
  component: CertificadosPage,
})
