import { createFileRoute, Link } from '@tanstack/react-router'
import { ArrowDown, ArrowRight, CheckCircle2, FileDown, Lock, ShieldCheck, Star } from 'lucide-react'
import { buttonVariants } from '@/components/ui/button'

export const Route = createFileRoute('/')({
  component: HomePage,
})

function HomePage() {
  return (
    <div className="bg-background">
      {/* Full-bleed editorial hero inspired by contemporary digital bank campaigns */}
      <section
        aria-labelledby="hero-titulo"
        className="relative isolate min-h-[600px] overflow-hidden bg-secondary text-white lg:min-h-[660px]"
      >
        <img
          src="/images/hero-editorial.jpg"
          alt="Persona sonriendo al aire libre con su teléfono celular usando Banco Puente"
          width={1600}
          height={900}
          fetchPriority="high"
          className="absolute inset-0 -z-20 h-full w-full object-cover object-center"
        />
        {/* Dual edge scrim guarantees >= 4.5:1 WCAG AA contrast for all overlaid white copy */}
        <div
          aria-hidden="true"
          className="absolute inset-0 -z-10 bg-gradient-to-r from-[#0F172A]/85 via-[#0F172A]/25 to-[#0F172A]/80"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 -z-10 bg-gradient-to-t from-[#0F172A]/85 via-transparent to-[#0F172A]/30"
        />

        <div className="mx-auto grid min-h-[600px] max-w-7xl items-center gap-8 px-4 py-12 sm:px-6 lg:min-h-[660px] lg:grid-cols-[1.05fr_0.9fr_0.95fr] lg:py-14">
          {/* Left column: headline, primary pill CTA, accessibility ratings */}
          <div className="animate-hero-reveal flex h-full flex-col justify-between gap-10">
            <div className="space-y-4 lg:pt-8">
              <h1
                id="hero-titulo"
                className="text-4xl font-extrabold leading-[1.08] tracking-tight text-white sm:text-5xl"
              >
                Un banco que sí se entiende.
              </h1>
              <p className="max-w-md text-lg font-medium text-slate-100">
                Sin filas, sin letra pequeña y con ayuda paso a paso cuando la necesites.
              </p>
              <div className="flex flex-wrap items-center gap-3 pt-2">
                <Link
                  to="/registro"
                  className={buttonVariants({
                    variant: 'default',
                    size: 'lg',
                    className: 'rounded-full px-7',
                  })}
                >
                  Abrir cuenta gratis
                  <ArrowRight className="h-5 w-5" aria-hidden="true" />
                </Link>
                <Link
                  to="/login"
                  className="inline-flex min-h-14 items-center justify-center rounded-full border-2 border-white/80 bg-white px-6 py-3 text-base font-semibold text-secondary transition-colors hover:bg-slate-100"
                >
                  Entrar a mi cuenta
                </Link>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-6 text-sm text-slate-100">
              <div>
                <p className="flex items-center gap-1.5 text-lg font-bold text-white">
                  <Star className="h-4 w-4 fill-cyan-accent text-cyan-accent" aria-hidden="true" />
                  WCAG 2.2 AA
                </p>
                <p className="text-slate-200">Lectura clara y teclado</p>
              </div>
              <div className="h-9 w-px bg-white/30" aria-hidden="true" />
              <div>
                <p className="flex items-center gap-1.5 text-lg font-bold text-white">
                  <ShieldCheck className="h-4 w-4 text-cyan-accent" aria-hidden="true" />
                  100 % privado
                </p>
                <p className="text-slate-200">Sin compartir contraseñas</p>
              </div>
            </div>
          </div>

          {/* Center column: translucent phone/ID frame overlay with balance preview */}
          <div
            aria-label="Vista previa de cuenta de demostración"
            className="animate-hero-reveal-delay mx-auto hidden h-[470px] w-full max-w-[290px] flex-col justify-end rounded-[2.2rem] border-2 border-white/75 p-5 shadow-2xl lg:flex"
          >
            <div className="space-y-3 text-center">
              <p className="text-base font-semibold tracking-wide text-white drop-shadow">
                Cuenta Puente
              </p>
              <div className="rounded-2xl border border-white/25 bg-[#0F172A]/70 px-5 py-4 backdrop-blur-md">
                <p className="text-xs font-semibold uppercase tracking-wider text-cyan-accent">
                  Disponible (demo)
                </p>
                <p className="mt-1 text-3xl font-extrabold tracking-tight tabular-nums text-white">
                  $ 2.450.000
                </p>
              </div>
              <p className="text-xs font-medium text-slate-100">Sin cuota • Paso a paso</p>
            </div>
          </div>

          {/* Right column: editorial thumbnail, quick intro, metric */}
          <div className="animate-hero-reveal-delay flex h-full flex-col justify-between gap-8 lg:items-end lg:text-right">
            <div className="max-w-xs space-y-3 lg:pt-16">
              <img
                src="/images/bento-certificates.jpg"
                alt="Familia revisando sus trámites bancarios en el celular"
                width={400}
                height={300}
                className="h-24 w-32 rounded-2xl border-2 border-white/40 object-cover shadow-lg lg:ml-auto"
              />
              <p className="text-base font-medium leading-snug text-white">
                Abre tu cuenta o descarga tus certificados en PDF en menos de 3 minutos.
              </p>
              <a
                href="#bento-tramites"
                className="inline-flex items-center gap-1.5 text-base font-bold text-cyan-accent underline decoration-cyan-accent/70 underline-offset-4 hover:text-white"
              >
                Ver trámites rápidos
                <ArrowDown className="h-4 w-4" aria-hidden="true" />
              </a>
            </div>

            <div className="text-slate-100">
              <p className="text-2xl font-extrabold tracking-tight text-white">5 trámites</p>
              <p className="text-sm text-slate-200">guiados en lenguaje sencillo</p>
            </div>
          </div>
        </div>
      </section>

      {/* Editorial headline + Asymmetric 3-Card Bento Grid */}
      <section
        id="bento-tramites"
        aria-labelledby="bento-titulo"
        className="mx-auto max-w-7xl px-4 pt-16 pb-8 sm:px-6 lg:pt-20"
      >
        <div className="mx-auto max-w-3xl text-center">
          <h2
            id="bento-titulo"
            className="text-3xl font-extrabold tracking-tight text-secondary sm:text-5xl"
          >
            Tu banca diaria, hecha para{' '}
            <span className="bg-gradient-to-r from-[#4F46E5] to-[#06B6D4] bg-clip-text text-transparent">
              personas reales
            </span>
          </h2>
          <p className="mt-4 text-lg text-text-secondary">
            Sin enredos ni letra pequeña. Todos los trámites son ficticios para esta demostración.
          </p>
        </div>

        <div className="mt-12 grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Card 1: Tall left vertical editorial photo card */}
          <article className="relative isolate flex min-h-[520px] flex-col justify-between overflow-hidden rounded-3xl bg-secondary text-white shadow-sm lg:col-span-5 lg:row-span-2 lg:min-h-[600px]">
            <img
              src="/images/bento-account.jpg"
              alt="Mujer sonriendo en una cafetería mientras revisa su cuenta de ahorros en su celular"
              width={1200}
              height={1600}
              loading="lazy"
              className="absolute inset-0 -z-20 h-full w-full object-cover object-top"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 -z-10 bg-gradient-to-t from-[#0F172A] via-[#0F172A]/45 to-transparent"
            />

            <div className="flex justify-end p-6">
              <div className="rounded-2xl border border-white/20 bg-[#0F172A]/75 px-4 py-3 text-right backdrop-blur-md">
                <p className="text-xs font-semibold text-cyan-accent">Cuenta de ahorros</p>
                <p className="text-lg font-extrabold tabular-nums text-white">$ 2.450.000</p>
              </div>
            </div>

            <div className="space-y-4 p-7 sm:p-8">
              <h3 className="text-3xl font-extrabold leading-tight tracking-tight text-white">
                Tu cuenta, sin cuota ni filas
              </h3>
              <p className="text-base text-slate-200">
                Ábrela en minutos con tu cédula y celular. Pantalla limpia, saldo siempre visible y
                cero costos escondidos.
              </p>
              <Link
                to="/registro"
                className={buttonVariants({
                  variant: 'accent',
                  size: 'default',
                  className: 'rounded-full px-6',
                })}
              >
                Abrir cuenta
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </article>

          {/* Card 2: Top-right horizontal split card (midnight navy + photo) for Certificates */}
          <article className="grid overflow-hidden rounded-3xl bg-secondary text-white shadow-sm sm:grid-cols-2 lg:col-span-7">
            <div className="flex flex-col justify-between gap-6 p-7 sm:p-8">
              <div className="space-y-3">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-cyan-accent/15 px-3 py-1 text-xs font-bold uppercase tracking-wider text-cyan-accent">
                  <FileDown className="h-3.5 w-3.5" aria-hidden="true" />
                  Descarga inmediata
                </span>
                <h3 className="text-2xl font-extrabold leading-tight tracking-tight text-white sm:text-3xl">
                  Certificados en segundos
                </h3>
                <p className="text-base text-slate-200">
                  Descarga tu certificado de cuenta, paz y salvo, ingresos o extracto en PDF sin
                  salir de casa.
                </p>
              </div>
              <div>
                <Link
                  to="/certificados"
                  data-guia="inicio-certificados"
                  className={buttonVariants({
                    variant: 'accent',
                    size: 'default',
                    className: 'rounded-full px-6',
                  })}
                >
                  Descargar certificados
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
            </div>

            <div className="relative min-h-[240px]">
              <img
                src="/images/bento-certificates.jpg"
                alt="Padre e hija revisando juntos un certificado bancario en su teléfono"
                width={1200}
                height={900}
                loading="lazy"
                className="h-full w-full object-cover"
              />
              <div className="absolute right-4 bottom-4 left-4 flex items-center justify-between gap-2 rounded-2xl border border-white/25 bg-[#0F172A]/85 px-4 py-3 text-white shadow-lg backdrop-blur-md">
                <span className="flex items-center gap-2 text-sm font-semibold">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-cyan-accent" aria-hidden="true" />
                  Certificado PDF listo
                </span>
                <span className="rounded-full bg-white px-3 py-1 text-xs font-bold text-secondary">
                  Gratis
                </span>
              </div>
            </div>
          </article>

          {/* Card 3: Bottom-right horizontal split card (#F1F5F9 surface) for Card & Credit */}
          <article className="grid overflow-hidden rounded-3xl border border-border bg-card shadow-sm sm:grid-cols-[0.95fr_1.15fr] lg:col-span-7">
            <div className="flex items-center justify-center bg-[#e2e8f0]/60 p-6">
              <div className="w-full max-w-[260px] overflow-hidden rounded-2xl border border-border bg-background shadow-md">
                <img
                  src="/images/card-credit.jpg"
                  alt="Tarjeta digital de crédito Banco Puente"
                  width={1600}
                  height={900}
                  loading="lazy"
                  className="aspect-video w-full object-cover"
                />
                <div className="flex items-center justify-between px-4 py-3">
                  <div>
                    <p className="text-xs font-semibold text-text-secondary">Tarjeta Puente</p>
                    <p className="text-sm font-bold text-secondary">Sin cuota 6 meses</p>
                  </div>
                  <span className="rounded-full bg-primary/10 px-2.5 py-1 text-xs font-bold text-primary">
                    Digital
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-col justify-between gap-5 p-7 sm:p-8">
              <div className="space-y-2.5">
                <h3 className="text-2xl font-extrabold leading-tight tracking-tight text-secondary sm:text-3xl">
                  Tarjeta y crédito a tu ritmo
                </h3>
                <p className="text-base text-muted-foreground">
                  Conoce los requisitos claros antes de empezar y simula tu cuota mensual en
                  segundos.
                </p>
              </div>
              <div className="flex flex-wrap gap-3">
                <Link
                  to="/tarjetas/solicitar"
                  data-guia="inicio-tarjetas"
                  className={buttonVariants({
                    variant: 'default',
                    size: 'default',
                    className: 'rounded-full px-5',
                  })}
                >
                  Solicitar tarjeta de crédito
                </Link>
                <Link
                  to="/creditos/solicitar"
                  data-guia="inicio-creditos"
                  className={buttonVariants({
                    variant: 'outline',
                    size: 'default',
                    className: 'rounded-full px-5',
                  })}
                >
                  Solicitar crédito
                </Link>
              </div>
            </div>
          </article>
        </div>

        {/* Minimal privacy reassurance bar */}
        <div className="mt-10 flex flex-col items-start justify-between gap-4 rounded-2xl border border-border bg-card px-6 py-5 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary text-white">
              <Lock className="h-5 w-5" aria-hidden="true" />
            </span>
            <p className="text-base font-semibold text-secondary">
              Tu contraseña y tus códigos siempre son privados: nunca los digas en voz alta.
            </p>
          </div>
          <Link
            to="/login"
            className="shrink-0 text-base font-bold text-primary underline underline-offset-4 hover:text-[#4338ca]"
          >
            Ir a Sucursal Virtual
          </Link>
        </div>
      </section>
    </div>
  )
}
