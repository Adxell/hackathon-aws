import { createFileRoute, Link } from '@tanstack/react-router'
import {
  ArrowRight,
  Banknote,
  CreditCard,
  FileDown,
  Lock,
  LogIn,
  UserPlus,
  Wallet,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { buttonVariants } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'

export const Route = createFileRoute('/')({
  component: HomePage,
})

function HomePage() {
  return (
    <div className="space-y-12">
      <section
        aria-labelledby="hero-titulo"
        className="grid items-center gap-8 overflow-hidden rounded-3xl border border-cyan-accent/30 bg-secondary px-6 py-10 text-white shadow-md sm:px-10 lg:grid-cols-[1.15fr_1fr]"
      >
        <div>
          <Badge variant="cyan" className="mb-4">
            Personas · Neobanco accesible
          </Badge>
          <h1 id="hero-titulo" className="text-3xl font-bold tracking-tight sm:text-4xl">
            Tu banco 100 % digital, explicado paso a paso.
          </h1>
          <p className="mt-4 text-lg text-slate-200">
            Abre tu cuenta, descarga certificados en PDF o pide una tarjeta con letra grande, alto
            contraste y lenguaje sencillo.
          </p>
          <div className="mt-8 flex flex-wrap gap-4">
            <Link
              to="/registro"
              className={buttonVariants({ variant: 'default', size: 'lg' })}
            >
              Abrir cuenta de ahorros
              <ArrowRight className="h-5 w-5" aria-hidden="true" />
            </Link>
            <Link
              to="/login"
              className={buttonVariants({ variant: 'accent', size: 'lg' })}
            >
              Entrar a Sucursal Virtual
            </Link>
          </div>
        </div>

        <div className="overflow-hidden rounded-2xl border border-white/15 bg-secondary shadow-lg">
          <img
            src="/images/hero-neobank.jpg"
            alt="Ilustración digital moderna de Banco Puente en índigo y cian"
            width={1600}
            height={900}
            fetchPriority="high"
            className="aspect-video w-full object-cover"
          />
        </div>
      </section>

      <section aria-labelledby="tramites-rapidos-titulo" className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <h2 id="tramites-rapidos-titulo" className="text-2xl font-bold text-secondary">
            Trámites rápidos
          </h2>
          <p className="text-base text-text-secondary">Accesos directos para lo que más usas</p>
        </div>

        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
          <Link
            to="/certificados"
            data-guia="inicio-certificados"
            className="flex min-h-32 flex-col items-center justify-center gap-3 rounded-2xl border-2 border-primary bg-card p-4 text-center font-semibold text-secondary shadow-sm transition-colors hover:bg-primary/5"
          >
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-primary text-white">
              <FileDown className="h-6 w-6" aria-hidden="true" />
            </span>
            <span className="text-base leading-snug">Descargar certificados</span>
          </Link>

          <Link
            to="/registro"
            className="flex min-h-32 flex-col items-center justify-center gap-3 rounded-2xl border-2 border-border bg-card p-4 text-center font-semibold text-secondary shadow-sm transition-colors hover:border-primary hover:bg-primary/5"
          >
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-secondary text-cyan-accent">
              <UserPlus className="h-6 w-6" aria-hidden="true" />
            </span>
            <span className="text-base leading-snug">Abrir cuenta</span>
          </Link>

          <Link
            to="/tarjetas/solicitar"
            className="flex min-h-32 flex-col items-center justify-center gap-3 rounded-2xl border-2 border-border bg-card p-4 text-center font-semibold text-secondary shadow-sm transition-colors hover:border-primary hover:bg-primary/5"
          >
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/15 text-primary">
              <CreditCard className="h-6 w-6" aria-hidden="true" />
            </span>
            <span className="text-base leading-snug">Pedir tarjeta</span>
          </Link>

          <Link
            to="/creditos/solicitar"
            className="flex min-h-32 flex-col items-center justify-center gap-3 rounded-2xl border-2 border-border bg-card p-4 text-center font-semibold text-secondary shadow-sm transition-colors hover:border-primary hover:bg-primary/5"
          >
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-cyan-accent/25 text-secondary">
              <Banknote className="h-6 w-6" aria-hidden="true" />
            </span>
            <span className="text-base leading-snug">Simular crédito</span>
          </Link>

          <Link
            to="/login"
            className="col-span-2 flex min-h-32 flex-col items-center justify-center gap-3 rounded-2xl border-2 border-border bg-card p-4 text-center font-semibold text-secondary shadow-sm transition-colors hover:border-primary hover:bg-primary/5 sm:col-span-1"
          >
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-secondary text-white">
              <LogIn className="h-6 w-6" aria-hidden="true" />
            </span>
            <span className="text-base leading-snug">Sucursal Virtual</span>
          </Link>
        </div>
      </section>

      <section aria-labelledby="productos-titulo" className="space-y-5">
        <div>
          <h2 id="productos-titulo" className="text-2xl font-bold text-secondary">
            Productos pensados para ti
          </h2>
          <p className="mt-1 text-base text-text-secondary">
            Elige una opción. Todos los productos y requisitos son ficticios para esta demostración.
          </p>
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          <Card className="flex flex-col justify-between overflow-hidden">
            <div>
              <img
                src="/images/card-credit.jpg"
                alt="Tarjeta de crédito digital Banco Puente"
                width={1600}
                height={900}
                loading="lazy"
                className="aspect-video w-full border-b border-border object-cover"
              />
              <CardHeader>
                <div className="mb-1">
                  <Badge variant="default">Sin cuota 6 meses</Badge>
                </div>
                <CardTitle>Tarjeta de crédito Puente</CardTitle>
                <CardDescription>
                  Paga compras en cuotas y construye historial financiero de forma 100 % digital.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <ul className="list-disc space-y-1 pl-5 text-base text-muted-foreground">
                  <li>Ser mayor de 18 años</li>
                  <li>Cédula de ciudadanía vigente</li>
                  <li>Ingresos mensuales desde $1.000.000</li>
                </ul>
              </CardContent>
            </div>
            <CardFooter>
              <Link
                to="/tarjetas/solicitar"
                data-guia="inicio-tarjetas"
                className={buttonVariants({ variant: 'default', size: 'lg', className: 'w-full' })}
              >
                Solicitar tarjeta de crédito
                <ArrowRight className="h-5 w-5" aria-hidden="true" />
              </Link>
            </CardFooter>
          </Card>

          <Card className="flex flex-col justify-between overflow-hidden">
            <div>
              <img
                src="/images/certificates-digital.jpg"
                alt="Trámites y crédito digital verificado en Banco Puente"
                width={1600}
                height={900}
                loading="lazy"
                className="aspect-video w-full border-b border-border object-cover"
              />
              <CardHeader>
                <div className="mb-1">
                  <Badge variant="cyan">Cuota fija</Badge>
                </div>
                <CardTitle>Crédito de libre inversión</CardTitle>
                <CardDescription>
                  Un préstamo transparente para el proyecto que necesites, sin costo de estudio.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <ul className="list-disc space-y-1 pl-5 text-base text-muted-foreground">
                  <li>Montos de $1.000.000 a $50.000.000</li>
                  <li>Plazos de 12 a 60 meses</li>
                  <li>Respuesta simulada al instante</li>
                </ul>
              </CardContent>
            </div>
            <CardFooter>
              <Link
                to="/creditos/solicitar"
                data-guia="inicio-creditos"
                className={buttonVariants({ variant: 'secondary', size: 'lg', className: 'w-full' })}
              >
                Solicitar crédito
                <ArrowRight className="h-5 w-5" aria-hidden="true" />
              </Link>
            </CardFooter>
          </Card>
        </div>
      </section>

      <section
        aria-labelledby="seguridad-titulo"
        className="grid gap-5 rounded-2xl border-2 border-border bg-card p-6 sm:grid-cols-2"
      >
        <div className="flex items-start gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary text-white">
            <Lock className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h2 id="seguridad-titulo" className="text-lg font-bold text-secondary">
              Tu contraseña siempre es privada
            </h2>
            <p className="mt-1 text-base text-muted-foreground">
              Nunca digas tu contraseña ni códigos de verificación en voz alta. Solo escríbelos en
              la pantalla.
            </p>
          </div>
        </div>
        <div className="flex items-start gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-secondary text-cyan-accent">
            <Wallet className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-secondary">
              Certificados al instante y sin filas
            </h3>
            <p className="mt-1 text-base text-muted-foreground">
              Descarga tu certificado de cuenta, paz y salvo, ingresos o extracto en PDF desde
              cualquier dispositivo.
            </p>
          </div>
        </div>
      </section>
    </div>
  )
}
