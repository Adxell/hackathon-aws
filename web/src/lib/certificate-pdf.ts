export interface CertificateOption {
  id: string
  nombre: string
  descripcion: string
  resumen: string
}

export const CERTIFICATE_OPTIONS: CertificateOption[] = [
  {
    id: 'cuenta_ahorros',
    nombre: 'Certificado de cuenta de ahorros',
    descripcion: 'Constancia de titularidad y estado activo de tu cuenta de ahorros.',
    resumen: 'Cuenta de ahorros activa No. ****4821 — Sin embargos ni bloqueos (demo).',
  },
  {
    id: 'ingresos_retenciones',
    nombre: 'Certificado de ingresos y retenciones',
    descripcion: 'Resumen anual de movimientos y retenciones para trámites y declaración.',
    resumen: 'Periodo gravable de demostracion — Retenciones aplicadas: $0 COP (demo).',
  },
  {
    id: 'paz_y_salvo',
    nombre: 'Paz y salvo de crédito',
    descripcion: 'Documento que confirma que estás al día con tus obligaciones financieras.',
    resumen: 'Estado de obligaciones: Al dia / Paz y salvo vigente (demo).',
  },
  {
    id: 'extracto_mensual',
    nombre: 'Extracto mensual',
    descripcion: 'Detalle de entradas, salidas y saldo final del último mes.',
    resumen: 'Saldo disponible de demostracion: $2.450.000 COP — Ultimo corte mensual.',
  },
]

function sanitizePdfText(text: string): string {
  // Normalize diacritics to basic ASCII so standard PDF Type1 Helvetica renders cleanly without embedded fonts.
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)')
}

export function maskDocumentId(cedula: string): string {
  const digits = cedula.replace(/\D/g, '')
  const tail = digits.slice(-4) || '0000'
  return `****${tail}`
}

/** Builds a minimal valid PDF 1.4 document with exact xref offsets (zero external libraries). */
export function buildDemoCertificatePdf(params: {
  option: CertificateOption
  cedula: string
  referencia: string
  fecha: string
}): string {
  const lines = [
    'BANCO PUENTE - BANCA ACCESIBLE (ENTIDAD FICTICIA)',
    '==================================================',
    '',
    `Documento: ${params.option.nombre}`,
    `Referencia de verificacion: ${params.referencia}`,
    `Fecha de emision: ${params.fecha}`,
    `Titular identificado con cedula terminada en: ${maskDocumentId(params.cedula)}`,
    '',
    'Detalle del certificado:',
    params.option.resumen,
    '',
    '--------------------------------------------------',
    'AVISO IMPORTANTE: Este documento es una simulacion',
    'generada por Banco Puente para una demostracion.',
    'No tiene validez legal ni corresponde a un banco real.',
  ]

  const streamOps = [
    'BT',
    '/F1 12 Tf',
    '54 740 Td',
    '18 TL',
    ...lines.map((line, idx) => `${idx === 0 ? '' : 'T* '}(${sanitizePdfText(line)}) Tj`),
    'ET',
  ].join('\n')

  const objects = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>\nendobj\n',
    '4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
    `5 0 obj\n<< /Length ${streamOps.length} >>\nstream\n${streamOps}\nendstream\nendobj\n`,
  ]

  let pdf = '%PDF-1.4\n'
  const offsets: number[] = []
  for (const obj of objects) {
    offsets.push(pdf.length)
    pdf += obj
  }

  const xrefStart = pdf.length
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`
  for (const offset of offsets) {
    pdf += `${String(offset).padStart(10, '0')} 00000 n \n`
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`
  return pdf
}

export function triggerPdfDownload(filename: string, pdfContent: string): void {
  const blob = new Blob([pdfContent], { type: 'application/pdf' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
