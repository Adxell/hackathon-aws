import { createFileRoute } from '@tanstack/react-router'
import { CheckCircle2, Download, FileDown, FileText, ShieldCheck } from 'lucide-react'
import { useState } from 'react'
import { Field, FieldDescription, FieldError } from '@/components/bank/FieldError'
import { Tilt3DCard } from '@/components/bank/Tilt3DCard'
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
    <div className="bg-background">
      <section
        aria-labelledby="certificados-hero-titulo"
        className="relative isolate overflow-hidden bg-secondary pt-28 pb-14 text-white lg:pt-28 lg:pb-16"
      >
        <img
          src="/images/bento-certificates.jpg"
          alt=""
          aria-hidden="true"
          width={1200}
          height={900}
          className="absolute inset-0 -z-20 h-full w-full object-cover object-center opacity-35"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 -z-10 bg-gradient-to-r from-[#0F172A]/95 via-[#0F172A]/80 to-[#0F172A]/70"
        />

        <div className="mx-auto max-w-[1280px] px-5 sm:px-8">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-cyan-accent/15 px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-cyan-accent">
            <FileDown className="h-3.5 w-3.5" aria-hidden="true" />
            Documentos en PDF al instante
          </span>
          <h1
            id="certificados-hero-titulo"
            className="mt-4 max-w-2xl text-3xl font-extrabold leading-[1.08] tracking-[-0.03em] text-white sm:text-5xl"
          >
            Descargar certificados bancarios
          </h1>
          <p className="mt-3 max-w-xl text-base text-slate-200 sm:text-lg">
            Elige tu documento y guárdalo en PDF directo desde tu navegador, sin filas ni trámites
            presenciales.
          </p>
        </div>
      </section>

      <div className="mx-auto grid max-w-[1280px] grid-cols-1 gap-6 px-5 py-10 sm:px-8 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle>Genera tu certificado en PDF</CardTitle>
            <CardDescription>
              El archivo se crea en tu dispositivo y enmascara tu cédula automáticamente.
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-6">
            <form onSubmit={handleDescargar} noValidate className="grid gap-5">
              <Field>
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
                >
                  <option value="">Selecciona un certificado...</option>
                  {CERTIFICATE_OPTIONS.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.nombre}
                    </option>
                  ))}
                </Select>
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
                <p className="text-xs text-muted-foreground">
                  <strong>Archivo:</strong> {descarga.archivo} · <strong>Referencia:</strong>{' '}
                  {descarga.referencia} · <strong>Cédula:</strong> {descarga.cedulaEnmascarada}
                </p>
                <p className="text-xs text-muted-foreground">{descarga.resumen}</p>
              </div>
            ) : null}
          </CardContent>
        </Card>

        <aside className="flex flex-col justify-between gap-5 rounded-2xl bg-secondary p-7 text-white sm:p-8 lg:col-span-5">
          <div className="space-y-4">
            <div className="flex items-center gap-4 rounded-xl border border-white/15 bg-white/5 p-4">
              <Tilt3DCard maxTilt={14} className="shrink-0">
                <img
                  src="/images/object-3d-certificate.jpg"
                  alt="Ilustración 3D de documento digital verificado"
                  width={200}
                  height={200}
                  className="animate-float-3d h-20 w-20 rounded-xl border border-white/20 object-cover shadow-lg"
                />
              </Tilt3DCard>
              <div>
                <h2 className="text-xl font-semibold tracking-tight text-white">
                  Certificados disponibles
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-slate-300">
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
                    className={`flex w-full cursor-pointer flex-col items-start gap-1 rounded-xl border p-4 text-left transition-colors ${
                      active
                        ? 'border-cyan-accent bg-white/15 text-white'
                        : 'border-white/15 bg-white/5 text-slate-100 hover:border-white/35 hover:bg-white/10'
                    }`}
                  >
                    <span className="flex items-center gap-2 text-sm font-semibold text-white">
                      <FileText className="h-4 w-4 shrink-0 text-cyan-accent" aria-hidden="true" />
                      {item.nombre}
                    </span>
                    <span className="text-xs leading-relaxed text-slate-300">
                      {item.descripcion}
                    </span>
                  </button>
                )
              })}
            </div>
          </div>

          <p className="flex items-center gap-2 border-t border-white/15 pt-5 text-xs text-slate-300">
            <ShieldCheck className="h-4 w-4 shrink-0 text-cyan-accent" aria-hidden="true" />
            Certificado simulado de Banco Puente (entidad ficticia para demostración).
          </p>
        </aside>
      </div>
    </div>
  )
}
