import { createFileRoute, Link, useRouter } from '@tanstack/react-router'
import { CreditCard, Sparkles } from 'lucide-react'
import { useState } from 'react'
import { FieldDescription, FieldError } from '@/components/bank/FieldError'
import { SubmitButton } from '@/components/bank/SubmitButton'
import { Card, CardContent, CardDescription, CardHeader } from '@/components/ui/card'
import { ApiError, api, type Movimiento, type Tarjeta, type Usuario } from '@/lib/api'
import { formatCOP } from '@/lib/format'
import { hoyEnBogota, resumirMovimientos } from '@/lib/resumen'
import { conSesion, setSesion } from '@/lib/sesion'

// Dates arrive as YYYY-MM-DD; formatting in UTC keeps the same calendar day everywhere.
const fechaFormatter = new Intl.DateTimeFormat('es-CO', { dateStyle: 'medium', timeZone: 'UTC' })

const StatTile = ({ label, value, detail }: { label: string; value: string; detail: string }) => (
  <div className="rounded-2xl border border-border bg-white p-4">
    <p className="text-sm text-muted-foreground">{label}</p>
    <p className="mt-1 text-2xl font-bold text-foreground [overflow-wrap:anywhere]">{value}</p>
    <p className="mt-1 text-sm text-muted-foreground">{detail}</p>
  </div>
)

const TarjetaItem = ({ tarjeta }: { tarjeta: Tarjeta }) => {
  const usoPct = Math.round((tarjeta.usado / tarjeta.cupo) * 100)
  return (
    <li className="grid gap-3 rounded-2xl border border-border bg-white p-4">
      {/* Decorative face of a fictional product: only the last 4 digits, never a full number. */}
      <div
        className="flex aspect-[1.6] w-full max-w-56 flex-col justify-between rounded-xl bg-gradient-to-br from-secondary to-[#312e81] p-4 text-white"
        aria-hidden="true"
      >
        <p className="font-semibold">{tarjeta.nombre}</p>
        <p className="font-mono text-lg tracking-widest">•••• {tarjeta.ultimos4}</p>
      </div>
      <div>
        <h3 className="font-semibold text-foreground">
          {tarjeta.nombre} <span className="font-normal text-muted-foreground">terminada en {tarjeta.ultimos4}</span>
        </h3>
        <p className="mt-2 text-sm text-muted-foreground">Disponible</p>
        <p className="text-2xl font-bold text-foreground">{formatCOP(tarjeta.disponible)}</p>
        {/* Meter on a same-hue track; the sentence below carries the values for screen readers. */}
        <div className="mt-2 h-2.5 rounded-full bg-[#e0e7ff]" aria-hidden="true">
          <div className="h-full rounded-full bg-primary" style={{ width: `${usoPct}%` }} />
        </div>
        <p className="mt-2 text-sm text-muted-foreground">
          Usado {formatCOP(tarjeta.usado)} de {formatCOP(tarjeta.cupo)} ({usoPct}%) · Corte el día {tarjeta.dia_corte}
        </p>
      </div>
    </li>
  )
}

const CuentaPage = () => {
  const { usuario, movimientos, tarjetas } = Route.useLoaderData()
  const router = useRouter()
  const [aviso, setAviso] = useState('')
  const [seedError, setSeedError] = useState('')

  const resumen = resumirMovimientos(movimientos, hoyEnBogota())
  const cupoDisponible = tarjetas.reduce((t, x) => t + x.disponible, 0)
  const cupoTotal = tarjetas.reduce((t, x) => t + x.cupo, 0)
  const mayorGasto = resumen.porCategoria[0]?.total ?? 0
  const sinDatos = movimientos.length === 0 && tarjetas.length === 0

  const generarDatos = async () => {
    setSeedError('')
    try {
      const nuevos = await api<Movimiento[]>('/movimientos/seed', {})
      await router.invalidate()
      setAviso(`Listo: creamos ${nuevos.length} movimientos y tus tarjetas de prueba.`)
    } catch (error) {
      setSeedError(error instanceof ApiError ? error.message : String(error))
    }
  }

  return (
    <div className="mx-auto grid max-w-5xl grid-cols-1 gap-6 py-4">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-foreground">Hola, {usuario.nombre}</h1>
          <p className="mt-1 text-muted-foreground">
            Resumen de tu cuenta de demostración.{' '}
            <Link to="/perfil" className="font-medium text-primary underline underline-offset-4">
              Datos y contraseña
            </Link>
          </p>
        </div>
        <form action={generarDatos} className="grid gap-1 sm:justify-items-end">
          <SubmitButton pendingLabel="Generando…" variant="secondary">
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            Generar datos de prueba
          </SubmitButton>
          <FieldDescription>Reemplaza tus movimientos y tarjetas por otros inventados.</FieldDescription>
          <FieldError id="seed-error" message={seedError} />
        </form>
      </div>

      <p role="status" aria-live="polite" className="font-medium text-secondary empty:hidden">
        {aviso}
      </p>

      {sinDatos ? (
        <Card>
          <CardContent className="py-8 text-center text-lg text-muted-foreground">
            Aún no tienes movimientos ni tarjetas. Toca{' '}
            <strong className="text-foreground">Generar datos de prueba</strong> para ver tu resumen.
          </CardContent>
        </Card>
      ) : (
        <>
          <section aria-labelledby="resumen-titulo" className="grid gap-4">
            <h2 id="resumen-titulo" className="sr-only">
              Resumen
            </h2>
            <div className="flex flex-col justify-center rounded-2xl bg-secondary p-6 text-white">
              <p className="text-base text-slate-200">Saldo disponible</p>
              <p className="mt-1 text-5xl font-bold tracking-tight [overflow-wrap:anywhere]">{formatCOP(resumen.saldo)}</p>
              <p className="mt-2 text-sm text-slate-200">Cuenta de ahorros · datos de prueba</p>
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              <StatTile label="Ingresos" value={`+${formatCOP(resumen.ingresos)}`} detail="Últimos 30 días" />
              <StatTile label="Gastos" value={`−${formatCOP(resumen.gastos)}`} detail="Últimos 30 días" />
              <StatTile
                label="Cupo disponible"
                value={formatCOP(cupoDisponible)}
                detail={
                  tarjetas.length
                    ? `De ${formatCOP(cupoTotal)} en ${tarjetas.length} ${tarjetas.length === 1 ? 'tarjeta' : 'tarjetas'}`
                    : 'Sin tarjetas'
                }
              />
            </div>
          </section>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <h2 className="text-xl font-semibold text-secondary">¿En qué gastaste?</h2>
                <CardDescription>Últimos 30 días, de mayor a menor.</CardDescription>
              </CardHeader>
              <CardContent>
                {resumen.porCategoria.length === 0 ? (
                  <p className="text-muted-foreground">No tienes gastos en los últimos 30 días.</p>
                ) : (
                  // Ranked bars in one hue; each row prints name, amount and share, so the list is its own table view.
                  <ul aria-label="Gastos por categoría" className="grid gap-3">
                    {resumen.porCategoria.map((c) => (
                      <li key={c.categoria} className="grid gap-1">
                        <div className="flex items-baseline justify-between gap-3">
                          <span className="font-medium text-foreground">{c.categoria}</span>
                          <span className="text-foreground">
                            {formatCOP(c.total)} <span className="text-sm text-muted-foreground">({c.porcentaje}%)</span>
                          </span>
                        </div>
                        <div className="h-3" aria-hidden="true">
                          <div
                            className="h-full rounded-r-[4px] bg-primary"
                            style={{ width: `${Math.max(2, (c.total / mayorGasto) * 100)}%` }}
                          />
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <h2 className="flex items-center gap-2 text-xl font-semibold text-secondary">
                  <CreditCard className="h-5 w-5 text-primary" aria-hidden="true" />
                  Mis tarjetas de crédito
                </h2>
                <CardDescription>Tarjetas ficticias de demostración.</CardDescription>
              </CardHeader>
              <CardContent>
                {tarjetas.length === 0 ? (
                  <p className="text-muted-foreground">Aún no tienes tarjetas.</p>
                ) : (
                  <ul className="grid gap-4">
                    {tarjetas.map((t) => (
                      <TarjetaItem key={t.id} tarjeta={t} />
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <h2 className="text-xl font-semibold text-secondary">Tus movimientos</h2>
              <CardDescription>Del más reciente al más antiguo.</CardDescription>
            </CardHeader>
            <CardContent>
              {movimientos.length === 0 ? (
                <p className="text-muted-foreground">Aún no tienes movimientos.</p>
              ) : (
                <div className="overflow-x-auto" role="region" aria-label="Tabla de movimientos" tabIndex={0}>
                  <table className="w-full text-left">
                    <caption className="sr-only">Movimientos de prueba, del más reciente al más antiguo</caption>
                    <thead className="border-b border-border text-sm text-muted-foreground">
                      <tr>
                        <th scope="col" className="py-2 pr-4 font-medium">Fecha</th>
                        <th scope="col" className="py-2 pr-4 font-medium">Descripción</th>
                        <th scope="col" className="py-2 pr-4 font-medium">Categoría</th>
                        <th scope="col" className="py-2 text-right font-medium">Monto</th>
                      </tr>
                    </thead>
                    <tbody>
                      {movimientos.map((m) => (
                        <tr key={m.id} className="border-b border-border last:border-0">
                          <td className="py-2 pr-4 whitespace-nowrap">{fechaFormatter.format(new Date(m.fecha))}</td>
                          <td className="py-2 pr-4">{m.descripcion}</td>
                          <td className="py-2 pr-4 text-muted-foreground">{m.categoria}</td>
                          <td
                            className={`py-2 text-right whitespace-nowrap tabular-nums ${m.monto > 0 ? 'font-semibold text-emerald-700' : ''}`}
                          >
                            {m.monto > 0 ? '+' : '−'}
                            {formatCOP(Math.abs(m.monto))}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  )
}

export const Route = createFileRoute('/cuenta')({
  loader: () =>
    conSesion(async () => {
      const [usuario, movimientos, tarjetas] = await Promise.all([
        api<Usuario>('/yo'),
        api<Movimiento[]>('/movimientos'),
        api<Tarjeta[]>('/tarjetas'),
      ])
      setSesion(usuario)
      return { usuario, movimientos, tarjetas }
    }),
  component: CuentaPage,
})
