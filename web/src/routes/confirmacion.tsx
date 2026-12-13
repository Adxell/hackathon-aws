import { createFileRoute, Link } from '@tanstack/react-router'
import { CheckCircle2, Home, Wallet } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { buttonVariants } from '@/components/ui/button'
import { Card, CardContent, CardFooter, CardHeader } from '@/components/ui/card'

const TRAMITE_COPY: Record<string, { titulo: string; mensaje: string }> = {
  iniciar_sesion: {
    titulo: '¡Bienvenido a tu cuenta!',
    mensaje: 'Iniciaste sesión correctamente en tu cuenta de demostración de Banco Puente.',
  },
  cuenta_ahorros: {
    titulo: '¡Listo! Tu cuenta de ahorros fue abierta',
    mensaje: 'Completaste la apertura de tu cuenta de ahorros ficticia sin cuota de manejo.',
  },
  tarjeta_credito: {
    titulo: '¡Listo! Tu solicitud de tarjeta fue enviada',
    mensaje: 'Recibimos tu solicitud de Tarjeta de crédito Puente. Esta es una confirmación de prueba.',
  },
  tarjeta_guardada: {
    titulo: '¡Listo! Tu tarjeta quedó guardada',
    mensaje: 'Aprobamos tu Tarjeta de crédito Puente de prueba. Ya la puedes ver en tu billetera, en Mi resumen.',
  },
  credito_guardado: {
    titulo: '¡Listo! Tu crédito quedó registrado',
    mensaje: 'Aprobamos tu crédito de libre inversión de prueba y el dinero ya está en tu cuenta. Lo ves en Mi resumen.',
  },
  credito_libre_inversion: {
    titulo: '¡Listo! Tu solicitud de crédito fue enviada',
    mensaje: 'Recibimos tu solicitud de crédito de libre inversión. Esta es una confirmación de prueba.',
  },
}

interface ConfirmacionSearch {
  tramite?: string
  ref?: string
}

const ConfirmacionPage = () => {
  const { tramite, ref } = Route.useSearch()
  const verEnCuenta = tramite === 'tarjeta_guardada' ? 'Ver mis tarjetas' : tramite === 'credito_guardado' ? 'Ver mis créditos' : null
  const copy = (tramite && TRAMITE_COPY[tramite]) || {
    titulo: '¡Listo! Tu solicitud fue enviada',
    mensaje: 'Completaste tu trámite de demostración en Banco Puente.',
  }

  return (
    <div className="mx-auto max-w-xl">
      <Card>
        <CardHeader className="items-center text-center">
          <div className="mb-3 flex h-16 w-16 items-center justify-center rounded-full bg-cyan-accent/25 text-secondary">
            <CheckCircle2 className="h-10 w-10 text-primary" aria-hidden="true" />
          </div>
          <Badge variant="cyan">Trámite completado</Badge>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-foreground">{copy.titulo}</h1>
        </CardHeader>

        <CardContent className="space-y-4 text-center">
          <p className="text-lg text-muted-foreground">{copy.mensaje}</p>
          {ref ? (
            <div
              role="status"
              aria-live="polite"
              className="rounded-xl border border-border bg-muted/60 p-4"
            >
              <p className="text-sm text-muted-foreground">Número de referencia (demo)</p>
              <p className="mt-1 text-xl font-bold tracking-wider text-foreground">{ref}</p>
            </div>
          ) : null}
        </CardContent>

        <CardFooter className="flex-wrap justify-center gap-3 pt-2">
          {verEnCuenta ? (
            <Link to="/cuenta" className={buttonVariants({ variant: 'default', size: 'lg' })}>
              <Wallet className="h-5 w-5" aria-hidden="true" />
              {verEnCuenta}
            </Link>
          ) : null}
          <Link
            to="/"
            className={buttonVariants({ variant: verEnCuenta ? 'outline' : 'default', size: 'lg' })}
          >
            <Home className="h-5 w-5" aria-hidden="true" />
            Volver al inicio
          </Link>
        </CardFooter>
      </Card>
    </div>
  )
}

export const Route = createFileRoute('/confirmacion')({
  validateSearch: (search: Record<string, unknown>): ConfirmacionSearch => ({
    tramite: typeof search.tramite === 'string' ? search.tramite : undefined,
    ref: typeof search.ref === 'string' ? search.ref : undefined,
  }),
  component: ConfirmacionPage,
})
