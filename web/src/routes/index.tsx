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
    <div className="space-y-10">
      <section
        aria-labelledby="hero-titulo"
        className="rounded-2xl border-2 border-[#0F2D52]/15 bg-[#0F2D52] px-6 py-10 text-white shadow-sm sm:px-10"
      >
        <Badge variant="warning" className="mb-4">
          Personas · Banca clara y accesible
        </Badge>
        <h1 id="hero-titulo" className="max-w-2xl text-3xl font-bold tracking-tight sm:text-4xl">
          Tu banco para el día a día, explicado paso a paso.
        </h1>
        <p className="mt-4 max-w-2xl text-lg text-slate-100">
          Abre tu cuenta, descarga tus certificados o solicita un producto con letras grandes,
          colores de alto contraste e instrucciones sencillas.
        </p>
        <div className="mt-8 flex flex-wrap gap-4">
          <Link
            to="/registro"
            className={buttonVariants({ variant: 'secondary', size: 'lg' })}
          >
            Abrir cuenta de ahorros
            <ArrowRight className="h-5 w-5" aria-hidden="true" />
          </Link>
          <Link
            to="/login"
            className="inline-flex min-h-14 items-center justify-center gap-2 rounded-lg border-2 border-white bg-white px-6 py-3.5 text-lg font-semibold text-[#0F2D52] hover:bg-slate-100"
          >
            Entrar a Sucursal Virtual
          </Link>
        </div>
      </section>

      <section aria-labelledby="tramites-rapidos-titulo" className="space-y-4">
        <h2 id="tramites-rapidos-titulo" className="text-2xl font-bold text-foreground">
          Trámites rápidos
        </h2>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
          <Link
            to="/certificados"
            data-guia="inicio-certificados"
            className="flex min-h-32 flex-col items-center justify-center gap-3 rounded-xl border-2 border-primary/35 bg-card p-4 text-center font-semibold text-foreground shadow-sm transition-colors hover:border-primary hover:bg-primary/5"
          >
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
              <FileDown className="h-6 w-6" aria-hidden="true" />
            </span>
            <span className="text-base leading-snug">Descargar certificados</span>
          </Link>

          <Link
            to="/registro"
            className="flex min-h-32 flex-col items-center justify-center gap-3 rounded-xl border-2 border-border bg-card p-4 text-center font-semibold text-foreground shadow-sm transition-colors hover:border-secondary hover:bg-secondary/5"
          >
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-secondary/10 text-secondary">
              <UserPlus className="h-6 w-6" aria-hidden="true" />
            </span>
            <span className="text-base leading-snug">Abrir cuenta</span>
          </Link>

          <Link
            to="/tarjetas/solicitar"
            className="flex min-h-32 flex-col items-center justify-center gap-3 rounded-xl border-2 border-border bg-card p-4 text-center font-semibold text-foreground shadow-sm transition-colors hover:border-primary hover:bg-primary/5"
          >
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
              <CreditCard className="h-6 w-6" aria-hidden="true" />
            </span>
            <span className="text-base leading-snug">Pedir tarjeta</span>
          </Link>

          <Link
            to="/creditos/solicitar"
            className="flex min-h-32 flex-col items-center justify-center gap-3 rounded-xl border-2 border-border bg-card p-4 text-center font-semibold text-foreground shadow-sm transition-colors hover:border-secondary hover:bg-secondary/5"
          >
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-secondary/10 text-secondary">
              <Banknote className="h-6 w-6" aria-hidden="true" />
            </span>
            <span className="text-base leading-snug">Simular crédito</span>
          </Link>

          <Link
            to="/login"
            className="col-span-2 flex min-h-32 flex-col items-center justify-center gap-3 rounded-xl border-2 border-border bg-card p-4 text-center font-semibold text-foreground shadow-sm transition-colors hover:border-primary hover:bg-primary/5 sm:col-span-1"
          >
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[#0F2D52]/10 text-[#0F2D52]">
              <LogIn className="h-6 w-6" aria-hidden="true" />
            </span>
            <span className="text-base leading-snug">Sucursal Virtual</span>
          </Link>
        </div>
      </section>

      <section aria-labelledby="productos-titulo" className="space-y-5">
        <div>
          <h2 id="productos-titulo" className="text-2xl font-bold text-foreground">
            Productos pensados para ti
          </h2>
          <p className="mt-1 text-base text-muted-foreground">
            Elige una opción. Todos los productos y requisitos son ficticios para esta demostración.
          </p>
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          <Card className="flex flex-col justify-between">
            <CardHeader>
              <div className="mb-2 flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <CreditCard className="h-6 w-6" aria-hidden="true" />
              </div>
              <CardTitle>Tarjeta de crédito Puente</CardTitle>
              <CardDescription>
                Paga compras en cuotas y construye historial. Sin cuota de manejo los primeros 6
                meses.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ul className="list-disc space-y-1 pl-5 text-base text-muted-foreground">
                <li>Ser mayor de 18 años</li>
                <li>Cédula de ciudadanía vigente</li>
                <li>Ingresos mensuales desde $1.000.000</li>
              </ul>
            </CardContent>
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

          <Card className="flex flex-col justify-between">
            <CardHeader>
              <div className="mb-2 flex h-12 w-12 items-center justify-center rounded-lg bg-secondary/10 text-secondary">
                <Banknote className="h-6 w-6" aria-hidden="true" />
              </div>
              <CardTitle>Crédito de libre inversión</CardTitle>
              <CardDescription>
                Un préstamo con cuota fija mensual para el proyecto que necesites, sin costo de
                estudio.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ul className="list-disc space-y-1 pl-5 text-base text-muted-foreground">
                <li>Montos de $1.000.000 a $50.000.000</li>
                <li>Plazos de 12 a 60 meses</li>
                <li>Respuesta simulada al instante</li>
              </ul>
            </CardContent>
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
        className="grid gap-4 rounded-xl border-2 border-border bg-card p-6 sm:grid-cols-2"
      >
        <div className="flex items-start gap-4">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <Lock className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h2 id="seguridad-titulo" className="text-lg font-bold">
              Tu contraseña siempre es privada
            </h2>
            <p className="mt-1 text-base text-muted-foreground">
              Nunca digas tu contraseña ni códigos de verificación en voz alta. Solo escríbelos en
              la pantalla.
            </p>
          </div>
        </div>
        <div className="flex items-start gap-4">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-secondary/10 text-secondary">
            <Wallet className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h3 className="text-lg font-bold">Certificados al instante y sin filas</h3>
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
