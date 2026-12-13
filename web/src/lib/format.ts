const copFormatter = new Intl.NumberFormat('es-CO', {
  style: 'currency',
  currency: 'COP',
  maximumFractionDigits: 0,
})

export function formatCOP(amount: number): string {
  return copFormatter.format(amount)
}

/** Fixed-rate monthly payment estimate (1.5% monthly reference rate for the demo). */
export function estimateMonthlyPayment(principal: number, months: number, monthlyRate = 0.015): number {
  if (principal <= 0 || months <= 0) return 0
  const factor = (1 + monthlyRate) ** months
  return Math.round((principal * monthlyRate * factor) / (factor - 1))
}

/** Generates a non-sensitive confirmation code so URLs never carry personal data. */
export function makeDemoReference(prefix: string): string {
  const suffix = Math.floor(1000 + Math.random() * 9000)
  return `${prefix}-${suffix}`
}

const fechaLarga = new Intl.DateTimeFormat('es-CO', { dateStyle: 'long', timeZone: 'America/Bogota' })

/** "13 de diciembre de 2026" for an ISO timestamp, in Colombia's time zone. */
export function formatFechaLarga(iso: string): string {
  return fechaLarga.format(new Date(iso))
}

/** Shows only the last 4 digits of a cédula, e.g. "•••• 4567". */
export function enmascararCedula(cedula: string): string {
  return `•••• ${cedula.slice(-4)}`
}
