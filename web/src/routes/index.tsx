import { createFileRoute, Link } from '@tanstack/react-router'
import {
  ArrowRight,
  Banknote,
  CheckCircle2,
  CreditCard,
  FileDown,
  FileText,
  Lock,
  ShieldCheck,
  Star,
} from 'lucide-react'
import { Tilt3DCard } from '@/components/bank/Tilt3DCard'
import { buttonVariants } from '@/components/ui/button'
import { useSesion } from '@/lib/sesion'
import { cn } from '@/lib/utils'

// One button pair for the hero: steps up on hover, presses on click (motion-safe only).
const heroBoton =
  'inline-flex min-h-12 items-center justify-center gap-2 rounded-full px-6 py-3 text-base font-semibold transition motion-safe:hover:-translate-y-0.5 motion-safe:active:translate-y-0 motion-safe:active:scale-[0.98]'

const HERO_DATOS = [
  { dato: 'Menos de 3 minutos', detalle: 'para abrir tu cuenta' },
  { dato: '5 trámites guiados', detalle: 'cuenta, tarjeta, crédito y más' },
  { dato: 'WCAG 2.2 AA', detalle: 'letra clara y teclado' },
  { dato: 'Sin datos reales', detalle: 'todo es de prueba' },
]

const HomePage = () => {
  const usuario = useSesion()
  return (
    <div className="bg-background">
      {/* Hero: photo kept; copy names the product and buyer, and the real guided-step UI stands in for a mockup. */}
      <section
        aria-labelledby="hero-titulo"
        className="relative isolate flex min-h-[100svh] flex-col overflow-hidden bg-secondary text-white"
      >
        <img
          src="/images/hero-editorial.jpg"
          alt="Persona sonriendo al aire libre con su teléfono celular usando Banco Puente"
          width={1600}
          height={900}
          fetchPriority="high"
          className="absolute inset-0 -z-20 h-full w-full object-cover object-[50%_18%]"
        />
        {/* Scrims darken only the text edges so the face stays bright and copy keeps AA contrast. */}
        <div
          aria-hidden="true"
          className="absolute inset-0 -z-10 bg-gradient-to-r from-[#0F172A]/80 via-[#0F172A]/10 to-[#0F172A]/45"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 -z-10 bg-gradient-to-t from-[#0F172A]/85 via-transparent to-[#0F172A]/30"
        />
        {/* On phones the copy covers the photo, so it needs an even veil to stay readable. */}
        <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[#0F172A]/45 lg:hidden" />

        <div className="mx-auto grid w-full max-w-[1440px] flex-1 grid-cols-1 items-center gap-10 px-5 pt-32 pb-10 sm:px-8 lg:grid-cols-[minmax(0,1fr)_340px] lg:px-12">
          <div className="animate-hero-reveal max-w-xl space-y-6">
            <p className="inline-flex items-center gap-2 rounded-full border border-white/30 bg-[#0F172A]/40 px-3.5 py-1 text-sm font-semibold text-white backdrop-blur-sm">
              <ShieldCheck className="h-4 w-4 text-cyan-accent" aria-hidden="true" />
              Banco ficticio de demostración
            </p>
            <h1
              id="hero-titulo"
              className="text-4xl font-bold leading-[1.04] tracking-[-0.03em] text-white sm:text-5xl lg:text-[3.75rem]"
            >
              La cuenta de ahorros que te guía paso a paso.
            </h1>
            <p className="max-w-lg text-lg leading-relaxed text-white/95">
              Para quien prefiere hacer sus trámites con calma: un asistente de voz te muestra dónde tocar en
              cada pantalla. Abres tu cuenta en menos de 3 minutos.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              {usuario ? (
                <Link to="/cuenta" className={cn(heroBoton, 'bg-white text-secondary hover:bg-slate-100')}>
                  Ver mi resumen
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              ) : (
                <>
                  <Link to="/registro" className={cn(heroBoton, 'bg-white text-secondary hover:bg-slate-100')}>
                    Abrir mi cuenta
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                  <Link to="/login" className={cn(heroBoton, 'border border-white/70 text-white hover:bg-white/10')}>
                    Entrar a mi cuenta
                  </Link>
                </>
              )}
            </div>
          </div>

          {/* The product's own UI (the assistant guiding a step), not a generic phone mockup. */}
          <div
            role="img"
            aria-label="Ejemplo del asistente: paso 2 de 5, escribe tu número de cédula en el campo resaltado"
            className="animate-hero-reveal-delay hidden w-full rounded-2xl border border-white/20 bg-[#0F172A]/80 p-5 shadow-2xl backdrop-blur-md lg:block"
          >
            <div className="flex items-center justify-between text-sm">
              <span className="flex items-center gap-2 font-semibold text-white">
                <span className="h-2.5 w-2.5 rounded-full bg-cyan-accent" />
                Asistente Puente
              </span>
              <span className="text-white/85">Paso 2 de 5</span>
            </div>
            <div className="mt-3 h-1.5 rounded-full bg-white/15">
              <div className="h-full w-2/5 rounded-full bg-cyan-accent" />
            </div>
            <p className="mt-4 rounded-xl bg-white/10 px-4 py-3 text-base leading-snug text-white">
              Escribe tu número de cédula en el campo resaltado. Yo te espero.
            </p>
            <div className="mt-4 rounded-xl bg-white p-3 text-secondary ring-4 ring-cyan-accent/70">
              <span className="block text-sm font-semibold">Número de cédula</span>
              <span className="mt-1 block rounded-md border border-slate-300 px-3 py-2 font-mono text-slate-600">
                •••• ••••
              </span>
            </div>
          </div>
        </div>

        <div className="mx-auto w-full max-w-[1440px] px-5 pb-10 sm:px-8 lg:px-12">
          <ul className="animate-hero-reveal-delay grid grid-cols-2 gap-x-6 gap-y-5 border-t border-white/25 pt-6 lg:grid-cols-4">
            {HERO_DATOS.map(({ dato, detalle }) => (
              <li key={dato}>
                <p className="text-lg font-bold text-white">{dato}</p>
                <p className="text-base text-white/90">{detalle}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Editorial headline + Asymmetric 3-Card Bento Grid */}
      <section
        id="bento-tramites"
        aria-labelledby="bento-titulo"
        className="mx-auto max-w-[1280px] px-5 pt-20 pb-8 sm:px-8"
      >
        <div className="mx-auto max-w-2xl text-center">
          <h2
            id="bento-titulo"
            className="text-3xl font-extrabold leading-[1.1] tracking-[-0.03em] text-secondary sm:text-5xl"
          >
            Tu banca diaria,
            <br />
            hecha para{' '}
            <span className="bg-gradient-to-r from-[#4F46E5] to-[#06B6D4] bg-clip-text text-transparent">
              personas reales
            </span>
          </h2>
          <p className="mt-4 text-base text-text-secondary sm:text-lg">
            Sin enredos ni letra pequeña. Todos los trámites son ficticios para esta demostración.
          </p>
        </div>

        <div className="mt-12 grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Card 1: Tall left vertical editorial photo card */}
          <article className="relative isolate flex min-h-[500px] flex-col justify-between overflow-hidden rounded-[2rem] bg-secondary text-white shadow-sm lg:col-span-5 lg:row-span-2 lg:min-h-[580px]">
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
              className="absolute inset-0 -z-10 bg-gradient-to-t from-[#0F172A]/95 via-[#0F172A]/35 to-transparent"
            />

            <div className="flex justify-end p-6">
              <div className="rounded-2xl border border-white/25 bg-[#0F172A]/70 px-4 py-2.5 text-right backdrop-blur-md">
                <p className="text-xs font-medium text-cyan-accent">Cuenta de ahorros</p>
                <p className="text-base font-bold tabular-nums text-white">$ 2.450.000</p>
              </div>
            </div>

            <div className="space-y-3.5 p-7 sm:p-8">
              <h3 className="text-2xl font-extrabold leading-tight tracking-tight text-white sm:text-3xl">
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
                  size: 'sm',
                  className: 'rounded-full px-5',
                })}
              >
                Abrir cuenta
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </article>

          {/* Card 2: Top-right horizontal split card (midnight navy + photo) for Certificates */}
          <article className="grid overflow-hidden rounded-[2rem] bg-secondary text-white shadow-sm sm:grid-cols-2 lg:col-span-7">
            <div className="flex flex-col justify-between gap-5 p-7 sm:p-8">
              <div className="space-y-2.5">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-cyan-accent/15 px-3 py-1 text-xs font-bold uppercase tracking-wider text-cyan-accent">
                  <FileDown className="h-3.5 w-3.5" aria-hidden="true" />
                  Descarga inmediata
                </span>
                <h3 className="text-2xl font-extrabold leading-tight tracking-tight text-white">
                  Certificados en segundos
                </h3>
                <p className="text-sm leading-relaxed text-slate-200 sm:text-base">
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
                    size: 'sm',
                    className: 'rounded-full px-5',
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
              <div className="absolute right-4 bottom-4 left-4 flex items-center justify-between gap-2 rounded-2xl border border-white/25 bg-[#0F172A]/80 px-4 py-2.5 text-white shadow-lg backdrop-blur-md">
                <span className="flex items-center gap-2 text-xs font-semibold sm:text-sm">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-cyan-accent" aria-hidden="true" />
                  Certificado PDF listo
                </span>
                <span className="rounded-full bg-white px-2.5 py-0.5 text-xs font-bold text-secondary">
                  Gratis
                </span>
              </div>
            </div>
          </article>

          {/* Card 3: Bottom-right horizontal split card (#F1F5F9 surface) with interactive 3D showcase */}
          <article className="grid overflow-hidden rounded-[2rem] border border-border bg-card shadow-sm sm:grid-cols-[0.95fr_1.15fr] lg:col-span-7">
            <div className="flex items-center justify-center bg-[#e2e8f0]/65 p-6">
              <Tilt3DCard maxTilt={14} className="w-full max-w-[255px]">
                <div className="overflow-hidden rounded-2xl border border-white/80 bg-background shadow-xl [transform-style:preserve-3d]">
                  <img
                    src="/images/card-credit.jpg"
                    alt="Tarjeta digital de crédito Banco Puente en 3D interactivo"
                    width={1600}
                    height={900}
                    loading="lazy"
                    className="aspect-video w-full object-cover"
                  />
                  <div className="flex items-center justify-between px-4 py-3 [transform:translateZ(18px)]">
                    <div>
                      <p className="text-xs font-semibold text-text-secondary">Tarjeta Puente</p>
                      <p className="text-sm font-bold text-secondary">Sin cuota 6 meses</p>
                    </div>
                    <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-bold text-primary">
                      3D Digital
                    </span>
                  </div>
                </div>
              </Tilt3DCard>
            </div>

            <div className="flex flex-col justify-between gap-5 p-7 sm:p-8">
              <div className="space-y-3">
                {/* Three tactile 3D product charms mirroring the video's bottom-right Bento card */}
                <div className="flex items-center gap-2.5" aria-hidden="true">
                  <img
                    src="/images/object-3d-vault.jpg"
                    alt=""
                    width={96}
                    height={96}
                    loading="lazy"
                    className="h-12 w-12 rounded-xl border border-border object-cover shadow-sm transition-transform duration-200 hover:-translate-y-1 hover:scale-105"
                  />
                  <img
                    src="/images/object-3d-certificate.jpg"
                    alt=""
                    width={96}
                    height={96}
                    loading="lazy"
                    className="h-12 w-12 rounded-xl border border-border object-cover shadow-sm transition-transform duration-200 hover:-translate-y-1 hover:scale-105"
                  />
                  <img
                    src="/images/card-credit.jpg"
                    alt=""
                    width={96}
                    height={96}
                    loading="lazy"
                    className="h-12 w-12 rounded-xl border border-border object-cover shadow-sm transition-transform duration-200 hover:-translate-y-1 hover:scale-105"
                  />
                </div>
                <h3 className="text-2xl font-extrabold leading-tight tracking-tight text-secondary">
                  Tarjeta y crédito a tu ritmo
                </h3>
                <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
                  Conoce los requisitos claros antes de empezar y simula tu cuota mensual en
                  segundos.
                </p>
              </div>
              <div className="flex flex-wrap gap-2.5">
                <Link
                  to="/tarjetas/solicitar"
                  data-guia="inicio-tarjetas"
                  className={buttonVariants({
                    variant: 'default',
                    size: 'sm',
                    className: 'rounded-full px-4',
                  })}
                >
                  Solicitar tarjeta de crédito
                </Link>
                <Link
                  to="/creditos/solicitar"
                  data-guia="inicio-creditos"
                  className={buttonVariants({
                    variant: 'outline',
                    size: 'sm',
                    className: 'rounded-full px-4',
                  })}
                >
                  Solicitar crédito
                </Link>
              </div>
            </div>
          </article>
        </div>

        {/* Minimal privacy reassurance bar */}
        <div className="mt-10 flex flex-col items-start justify-between gap-4 rounded-2xl border border-border bg-card px-6 py-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary text-white">
              <Lock className="h-4 w-4" aria-hidden="true" />
            </span>
            <p className="text-sm font-semibold text-secondary sm:text-base">
              Tu contraseña y tus códigos siempre son privados: nunca los digas en voz alta.
            </p>
          </div>
          <Link
            to="/login"
            className="shrink-0 text-sm font-bold text-primary underline underline-offset-4 hover:text-[#4338ca] sm:text-base"
          >
            Ir a Sucursal Virtual
          </Link>
        </div>
      </section>

      {/* Dedicated Section 1: Cuenta de ahorros */}
      <section
        id="seccion-cuenta"
        aria-labelledby="seccion-cuenta-titulo"
        className="mx-auto max-w-[1280px] px-5 py-16 sm:px-8 lg:py-20"
      >
        <div className="grid items-center gap-10 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-7">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-primary">
              01 · Cuenta de ahorros
            </span>
            <h2
              id="seccion-cuenta-titulo"
              className="text-3xl font-extrabold leading-[1.1] tracking-[-0.03em] text-secondary sm:text-4xl"
            >
              Tu cuenta digital, sin cuota de manejo ni papeleos
            </h2>
            <p className="text-base leading-relaxed text-muted-foreground sm:text-lg">
              Una cuenta sencilla para guardar tu dinero, recibir pagos y transferir sin costo.
              Pensada para que cualquier persona pueda abrirla con tranquilidad en 2 etapas.
            </p>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-2xl border border-border bg-card p-5">
                <h3 className="text-base font-bold text-secondary">Qué necesitas tener a mano</h3>
                <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                    Ser mayor de 18 años
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                    Cédula de ciudadanía original
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                    Un número de celular propio
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                    Correo electrónico (opcional)
                  </li>
                </ul>
              </div>

              <div className="rounded-2xl border border-border bg-card p-5">
                <h3 className="text-base font-bold text-secondary">Cómo es el proceso</h3>
                <ol className="mt-3 space-y-2.5 text-sm text-muted-foreground">
                  <li className="flex items-start gap-2.5">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-secondary text-xs font-bold text-white">
                      1
                    </span>
                    Escribes tu nombre, cédula y celular.
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-secondary text-xs font-bold text-white">
                      2
                    </span>
                    Confirmas con tu código de verificación de prueba.
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-white">
                      3
                    </span>
                    ¡Listo! Recibes tu número de referencia al instante.
                  </li>
                </ol>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-4 pt-1">
              <Link
                to="/registro"
                className={buttonVariants({
                  variant: 'default',
                  size: 'lg',
                  className: 'rounded-full px-7',
                })}
              >
                Abrir cuenta de ahorros
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <span className="text-sm font-medium text-text-secondary">
                $0 cuota de manejo · Demo ficticia
              </span>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="relative overflow-hidden rounded-[2rem] bg-secondary shadow-md">
              <img
                src="/images/bento-account.jpg"
                alt="Persona sonriendo mientras abre su cuenta de ahorros desde su celular"
                width={1200}
                height={1600}
                loading="lazy"
                className="aspect-[4/5] w-full object-cover object-top"
              />
              <div className="absolute right-5 bottom-5 left-5 rounded-2xl border border-white/20 bg-[#0F172A]/80 p-4 text-white backdrop-blur-md">
                <p className="text-xs font-bold uppercase tracking-wider text-cyan-accent">
                  Sin letra pequeña
                </p>
                <p className="mt-1 text-base font-semibold">
                  Sin saldo mínimo obligatorio ni cobros por consulta.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Dedicated Section 2: Certificados en segundos */}
      <section
        id="seccion-certificados"
        aria-labelledby="seccion-certificados-titulo"
        className="bg-secondary py-16 text-white lg:py-20"
      >
        <div className="mx-auto grid max-w-[1280px] items-center gap-10 px-5 sm:px-8 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-5">
            <Tilt3DCard maxTilt={12} className="mx-auto max-w-sm">
              <div className="overflow-hidden rounded-[2rem] border border-white/15 bg-white/5 p-6 shadow-2xl">
                <img
                  src="/images/object-3d-certificate.jpg"
                  alt="Ilustración 3D de documento y sello de certificado digital"
                  width={600}
                  height={600}
                  loading="lazy"
                  className="animate-float-3d aspect-square w-full rounded-2xl object-cover"
                />
                <div className="mt-4 flex items-center justify-between text-sm">
                  <span className="font-semibold text-white">Formato PDF inmediato</span>
                  <span className="rounded-full bg-cyan-accent px-3 py-0.5 text-xs font-bold text-secondary">
                    Gratis
                  </span>
                </div>
              </div>
            </Tilt3DCard>
          </div>

          <div className="space-y-6 lg:col-span-7">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-cyan-accent/15 px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-cyan-accent">
              <FileDown className="h-3.5 w-3.5" aria-hidden="true" />
              02 · Certificados en línea
            </span>
            <h2
              id="seccion-certificados-titulo"
              className="text-3xl font-extrabold leading-[1.1] tracking-[-0.03em] text-white sm:text-4xl"
            >
              Tus certificados bancarios en PDF, sin filas ni llamadas
            </h2>
            <p className="text-base leading-relaxed text-slate-200 sm:text-lg">
              Solo eliges el documento que necesitas y escribes tu cédula. El PDF se genera directo
              en tu dispositivo con tu documento enmascarado (<span className="font-mono">****XXXX</span>)
              para cuidar tu privacidad.
            </p>

            <div className="grid gap-3.5 sm:grid-cols-2">
              {[
                {
                  title: 'Certificado de cuenta de ahorros',
                  desc: 'Constancia de titularidad y estado activo para pagos o nómina.',
                },
                {
                  title: 'Ingresos y retenciones',
                  desc: 'Resumen anual listo para trámites tributarios o declaraciones.',
                },
                {
                  title: 'Paz y salvo de crédito',
                  desc: 'Confirmación oficial de obligaciones al día en segundos.',
                },
                {
                  title: 'Extracto mensual',
                  desc: 'Detalle claro de tus movimientos y saldo del último corte.',
                },
              ].map((cert) => (
                <div
                  key={cert.title}
                  className="rounded-2xl border border-white/15 bg-white/5 p-4"
                >
                  <p className="flex items-center gap-2 text-sm font-bold text-white">
                    <FileText className="h-4 w-4 shrink-0 text-cyan-accent" aria-hidden="true" />
                    {cert.title}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-slate-300">{cert.desc}</p>
                </div>
              ))}
            </div>

            <div className="pt-1">
              <Link
                to="/certificados"
                className={buttonVariants({
                  variant: 'accent',
                  size: 'lg',
                  className: 'rounded-full px-7',
                })}
              >
                Ir a descargar certificados
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Dedicated Section 3: Tarjeta de crédito y Crédito de libre inversión */}
      <section
        id="seccion-productos"
        aria-labelledby="seccion-productos-titulo"
        className="mx-auto max-w-[1280px] px-5 py-16 sm:px-8 lg:py-20"
      >
        <div className="max-w-2xl space-y-3">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-primary">
            03 · Financiación transparente
          </span>
          <h2
            id="seccion-productos-titulo"
            className="text-3xl font-extrabold leading-[1.1] tracking-[-0.03em] text-secondary sm:text-4xl"
          >
            Tarjeta de crédito y crédito de libre inversión, sin sorpresas
          </h2>
          <p className="text-base text-muted-foreground sm:text-lg">
            Conoce las condiciones exactas antes de llenar un solo campo. Todos los requisitos son
            ficticios para esta demostración.
          </p>
        </div>

        <div className="mt-10 grid gap-6 lg:grid-cols-2">
          <article className="flex flex-col justify-between gap-6 rounded-[2rem] border border-border bg-card p-7 sm:p-8">
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <span className="inline-flex items-center gap-2 text-sm font-bold text-primary">
                  <CreditCard className="h-4 w-4" aria-hidden="true" />
                  Tarjeta de crédito Puente
                </span>
                <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-bold text-primary">
                  Sin cuota 6 meses
                </span>
              </div>

              <Tilt3DCard maxTilt={12}>
                <img
                  src="/images/card-credit.jpg"
                  alt="Tarjeta digital de crédito Puente en 3D interactivo"
                  width={1600}
                  height={900}
                  loading="lazy"
                  className="aspect-video w-full rounded-2xl border border-border object-cover shadow-md"
                />
              </Tilt3DCard>

              <p className="text-base text-muted-foreground">
                Paga compras en cuotas y construye historial financiero. Puedes cargar tu documento
                de identidad o usar una cédula de ejemplo durante la demo.
              </p>

              <ul className="space-y-2 text-sm text-foreground">
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                  Ser mayor de 18 años con cédula vigente
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                  Ingresos mensuales desde $1.000.000 (valor de ejemplo)
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                  Solicitud en 3 pasos: ocupación, ingresos y documento
                </li>
              </ul>
            </div>

            <div>
              <Link
                to="/tarjetas/solicitar"
                className={buttonVariants({
                  variant: 'default',
                  size: 'lg',
                  className: 'w-full rounded-full sm:w-auto sm:px-7',
                })}
              >
                Solicitar tarjeta de crédito
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </article>

          <article className="flex flex-col justify-between gap-6 rounded-[2rem] border border-border bg-card p-7 sm:p-8">
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <span className="inline-flex items-center gap-2 text-sm font-bold text-secondary">
                  <Banknote className="h-4 w-4 text-primary" aria-hidden="true" />
                  Crédito de libre inversión
                </span>
                <span className="rounded-full bg-cyan-accent/25 px-3 py-1 text-xs font-bold text-secondary">
                  Cuota fija · 12 a 60 meses
                </span>
              </div>

              <div className="flex items-center gap-5 rounded-2xl bg-secondary p-6 text-white">
                <Tilt3DCard maxTilt={12} className="shrink-0">
                  <img
                    src="/images/object-3d-vault.jpg"
                    alt="Ilustración 3D de monedas y escudo de crédito"
                    width={240}
                    height={240}
                    loading="lazy"
                    className="animate-float-3d h-28 w-28 rounded-2xl border border-white/20 object-cover shadow-lg"
                  />
                </Tilt3DCard>
                <div className="space-y-1">
                  <p className="text-xs font-bold uppercase tracking-wider text-cyan-accent">
                    Montos disponibles (demo)
                  </p>
                  <p className="text-2xl font-extrabold tracking-tight tabular-nums text-white">
                    $1M – $50M COP
                  </p>
                  <p className="text-xs text-slate-300">
                    Simula tu cuota mensual al instante antes de enviar tu solicitud.
                  </p>
                </div>
              </div>

              <p className="text-base text-muted-foreground">
                Un préstamo con cuota fija mensual para el proyecto que necesites, sin cobro por
                estudio de crédito.
              </p>

              <ul className="space-y-2 text-sm text-foreground">
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                  Ser mayor de 18 años con cédula vigente
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                  Ingresos mensuales comprobables y cuenta activa
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                  Plazos flexibles de 12, 24, 36, 48 o 60 meses
                </li>
              </ul>
            </div>

            <div>
              <Link
                to="/creditos/solicitar"
                className={buttonVariants({
                  variant: 'secondary',
                  size: 'lg',
                  className: 'w-full rounded-full sm:w-auto sm:px-7',
                })}
              >
                Simular y pedir crédito
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </article>
        </div>
      </section>
    </div>
  )
}

export const Route = createFileRoute('/')({
  component: HomePage,
})
