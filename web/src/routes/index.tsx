/*
  tasteskill plan (references/sections.md):
  1 kind: software (a fictional banking app with a voice assistant)
  2 deal: palette cool-grey-cobalt (the first dealt, warm-black-gold, clashes with the client's daylight photographs);
    Figtree + DM Mono; radius sharp (fintech); hero split (film re-dealt: there is no film); nav-centre;
    footer-statement with close-word; rhythm space; buttons pill; mark ring; moment letters-assemble
  hero      split: the promise, the client's photograph, the assistant's live step as the float card   1 screen
  tramites  app-frame: the five procedures beside the open loan simulator (the product big)          1 screen
  guia      steps beside a photograph of a customer with her phone                                  1 screen
  momento   letters-assemble statement (its own section, no picture)                                1 screen
  resumen   features-2x2: fragments of the account summary                                          1 screen
  preguntas faq open beside a photograph                                                           1 screen
  close and footer: BankShell (close-word on footer-statement)
  Voice: plain-helpful; "tú" for the customer; 8 to 16 words a sentence; no humour; house words trámite, cuota, cupo.
*/
import { createFileRoute, Link } from '@tanstack/react-router'
import { useEffect, useRef } from 'react'
import type * as React from 'react'
import { buttonVariants } from '@/components/ui/button'
import { estimateMonthlyPayment, formatCOP } from '@/lib/format'
import { useSesion } from '@/lib/sesion'
import { cn } from '@/lib/utils'

const CUOTA_EJEMPLO = estimateMonthlyPayment(5_000_000, 24)
const H2 = 'text-[clamp(30px,1.72vw+23.3px,48px)] leading-[1.1]'

const TRAMITES = [
  { to: '/login', label: 'Ingresar a mi cuenta' },
  { to: '/registro', label: 'Abrir una cuenta de ahorros' },
  { to: '/tarjetas/solicitar', label: 'Solicitar tarjeta de crédito', guia: 'inicio-tarjetas' },
  { to: '/creditos/solicitar', label: 'Solicitar crédito', guia: 'inicio-creditos' },
  { to: '/certificados', label: 'Descargar certificados', guia: 'inicio-certificados' },
] as const

const PASOS = [
  { titulo: 'Dile qué quieres hacer', texto: 'Por voz o escribiendo: “quiero un crédito”. El asistente abre el trámite correcto.' },
  { titulo: 'Escribe en el campo resaltado', texto: 'La pantalla se oscurece alrededor del campo y el asistente te dice qué poner.' },
  { titulo: 'Revisa y envía', texto: 'Antes de enviar repasas lo que escribiste. Nada se envía sin que lo confirmes.' },
]

const PREGUNTAS = [
  { p: '¿Es un banco real?', r: 'No. Banco Puente es una demostración: el dinero, las tarjetas y los créditos son de prueba.' },
  {
    p: '¿El asistente puede mover mi dinero?',
    r: 'No. Solo lee tu saldo, movimientos, tarjetas y créditos para contestarte. No hace pagos ni cambia datos.',
  },
  {
    p: '¿Me va a pedir la contraseña en voz alta?',
    r: 'Nunca. Contraseñas y códigos se escriben solo en su campo; el asistente te lo recuerda antes de ese paso.',
  },
  {
    p: '¿Funciona con teclado o lector de pantalla?',
    r: 'Sí. Todo se usa con Tab y Enter, el texto mide 18 px o más y los avisos se leen en voz alta.',
  },
]

// Mounts the dealt moment with the kit's own loader (public/assets/moments), never with a script of our own.
const useMomento = () => {
  const ref = useRef<HTMLElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!el || typeof window === 'undefined' || import.meta.env.MODE === 'test') return
    const url = '/assets/moments/moments.js'
    import(/* @vite-ignore */ url)
      .then((m: { mount: (e: HTMLElement) => Promise<unknown> }) => m.mount(el))
      .catch(() => {})
  }, [])
  return ref
}

const HomePage = () => {
  const usuario = useSesion()
  const momento = useMomento()

  return (
    <>
      {/* 1. Hero, split: words on five columns, the photograph on six ending on the right line. */}
      <section aria-labelledby="hero-titulo" data-enter className="hero flex min-h-[100svh] flex-col lg:h-[100svh] lg:min-h-[640px]">
        {/* One screen: the words first, the photograph takes what is left (at least 240px); a very small phone grows. */}
        <div className="wrap flex flex-1 flex-col pt-[96px] pb-6 lg:pt-[120px] lg:pb-16">
          <div className="hero-text grid flex-1 grid-rows-[auto_minmax(240px,1fr)] gap-8 lg:grid-cols-12 lg:grid-rows-1 lg:gap-6">
          <div className="animate-hero-reveal lg:col-span-6 xl:col-span-5">
            <p className="text-sm font-medium text-muted-foreground">Banco ficticio de demostración · 5 trámites guiados</p>
            <h1 id="hero-titulo" className="mt-4 text-[clamp(38px,3.24vw+25.4px,72px)] leading-[1.02] tracking-[-0.035em]">
              La cuenta de ahorros que te guía por voz
            </h1>
            <p className="mt-6 max-w-[42ch] text-xl leading-[1.5] text-muted-foreground">
              Para quien se pierde en las apps del banco: el asistente resalta cada campo y te dice qué escribir. Abres tu
              cuenta en menos de 3 minutos.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              {usuario ? (
                <Link to="/cuenta" className={buttonVariants({ size: 'lg' })}>
                  Ver mi resumen
                </Link>
              ) : (
                <Link to="/registro" className={buttonVariants({ size: 'lg' })}>
                  Abrir mi cuenta
                </Link>
              )}
              <a href="#tramites" className={buttonVariants({ variant: 'secondary', size: 'lg' })}>
                Ver los trámites
              </a>
            </div>
          </div>

          <div className="animate-hero-reveal-delay relative h-full overflow-hidden rounded-lg lg:col-span-6 lg:col-start-7">
            <img
              src="/images/hero-editorial.jpg"
              alt="Mujer sonriendo al aire libre con su celular en la mano"
              width={1344}
              height={756}
              fetchPriority="high"
              className="absolute inset-0 h-full w-full object-cover object-[50%_20%]"
            />
            {/* The one float card: opaque, flat, a hairline, a live fact from the product. */}
            <div
              role="img"
              aria-label="Asistente, paso 2 de 5: escribe tu número de cédula en el campo resaltado"
              className="absolute bottom-6 left-6 hidden w-[300px] rounded-md border border-border bg-background p-4 sm:block"
            >
              <span className="flex items-center justify-between text-sm">
                <span className="flex items-center gap-2 font-medium">
                  <span className="punto-vivo h-2 w-2 rounded-full bg-primary" />
                  Asistente Puente
                </span>
                <span className="text-muted-foreground">Paso 2 de 5</span>
              </span>
              <span className="mt-3 block text-base leading-snug">Escribe tu número de cédula en el campo resaltado.</span>
            </div>
          </div>
          </div>
        </div>
      </section>

      {/* 2. App-frame: the product big, its list beside the open item in one window across the wrap. */}
      <section id="tramites" aria-labelledby="tramites-titulo" className="pantalla">
        <div className="wrap">
          <h2 id="tramites-titulo" className={H2}>
            Cinco trámites, cada uno con su guía.
          </h2>
          <p className="mt-3 max-w-[60ch] text-lg text-muted-foreground">
            Elige uno y el asistente te acompaña del primer campo a la confirmación.
          </p>

          <div className="frame mt-12 grid overflow-hidden rounded-lg border border-border bg-card lg:grid-cols-[340px_1fr]">
            <nav aria-label="Trámites guiados" className="border-b border-border p-3 lg:border-r lg:border-b-0">
              <ul className="grid gap-1">
                {TRAMITES.map((t) => (
                  <li key={t.to}>
                    <Link
                      to={t.to}
                      data-guia={'guia' in t ? t.guia : undefined}
                      className={cn(
                        // Inset ring: the window clips anything drawn outside its links.
                        'flex min-h-12 items-center justify-between gap-3 rounded-sm px-3 text-base font-medium transition-colors hover:bg-foreground/5 focus-visible:outline-offset-[-3px]',
                        t.to === '/creditos/solicitar' && 'bg-foreground/5',
                      )}
                    >
                      {t.label}
                      <span aria-hidden="true" className="text-muted-foreground">
                        →
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>

            <div
              role="img"
              data-ui
              aria-label={`Simulador de crédito: 5.000.000 de pesos a 24 meses, cuota de ${formatCOP(CUOTA_EJEMPLO)}. El asistente resalta el plazo.`}
              className="grid gap-5 p-6 lg:p-8"
            >
              <span className="block text-sm text-muted-foreground">Créditos · Simula y solicita tu crédito</span>
              <span className="grid gap-5 sm:grid-cols-2">
                <span className="block">
                  <span className="block text-sm font-medium">¿Cuánto dinero necesitas?</span>
                  <span className="mt-2 block rounded-sm border border-input bg-background px-4 py-3 font-mono">$ 5.000.000</span>
                </span>
                <span className="block">
                  <span className="block text-sm font-medium">Plazo para pagar</span>
                  <span className="mt-2 block rounded-sm border border-primary bg-background px-4 py-3 ring-4 ring-primary/25">
                    24 meses — 2 años
                  </span>
                </span>
              </span>
              <span className="block max-w-[46ch] rounded-md bg-foreground px-4 py-3 text-base text-background">
                <span className="mb-1 flex items-center gap-2 text-sm text-background/75">
                  <span className="punto-vivo h-2 w-2 rounded-full bg-background" />
                  Asistente Puente
                </span>
                Elige en cuántos meses quieres pagarlo. Con 24 meses tu cuota queda en {formatCOP(CUOTA_EJEMPLO)}.
              </span>
              <span className="flex flex-wrap items-baseline justify-between gap-2 border-t border-border pt-4">
                <span className="text-base text-muted-foreground">Cuota mensual aproximada</span>
                <span className="text-[clamp(28px,.952vw+24.29px,38px)] font-medium tracking-[-0.02em]">
                  {formatCOP(CUOTA_EJEMPLO)}
                </span>
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Steps beside a photograph. */}
      <section aria-labelledby="guia-titulo" className="pantalla sm:max-lg:min-h-[200svh]">
        <div className="wrap grid gap-10 lg:grid-cols-12 lg:gap-6">
          <div className="lg:col-span-5">
            <h2 id="guia-titulo" className={H2}>
              Así te guía el asistente de voz
            </h2>
            <ol className="mt-12">
              {PASOS.map((paso, i) => (
                <li key={paso.titulo} className="grid grid-cols-[40px_1fr] gap-x-2 border-t border-border py-5">
                  <span className="font-mono text-base text-muted-foreground">{i + 1}</span>
                  <span>
                    <span className="block text-xl font-medium">{paso.titulo}</span>
                    <span className="mt-1 block text-lg text-muted-foreground">{paso.texto}</span>
                  </span>
                </li>
              ))}
            </ol>
          </div>
          <div className="overflow-hidden rounded-lg lg:col-span-6 lg:col-start-7">
            <img
              src="/images/bento-account.jpg"
              alt="Mujer sonriendo mientras usa su celular en un café"
              width={864}
              height={1152}
              loading="lazy"
              className="aspect-[4/5] h-full max-h-[708px] w-full object-cover object-[50%_25%] transition-transform duration-500 motion-safe:hover:scale-[1.02]"
            />
          </div>
        </div>
      </section>

      {/* 4. The dealt moment: one statement set very large; its letters fly into the line. */}
      <section
        ref={momento}
        aria-labelledby="momento-titulo"
        data-moment="letters-assemble"
        className="pantalla"
        // The kit's moment CSS reads these names; ours mean other things (--muted is a ground here).
        style={
          {
            '--ink': 'var(--foreground)',
            '--muted': 'var(--muted-foreground)',
            '--t-lead': '20px',
            '--s-6': '32px',
            '--display-weight': '500',
          } as React.CSSProperties
        }
      >
        <div className="wrap">
          <h2 id="momento-titulo" className="mo-la__type">
            Sin letra pequeña
          </h2>
          <p className="mo-la__sub">Textos de 18 px o más, contraste AA y cada paso en palabras simples.</p>
          {/* Under 1024 the statement stands smaller (the moment rests), so its three facts fill the screen. */}
          <dl className="mt-10 grid gap-0 lg:hidden">
            {[
              ['18 px', 'tamaño mínimo del texto'],
              ['AA', 'contraste de color, pautas WCAG 2.2'],
              ['Tab y Enter', 'para usar todo sin mouse'],
            ].map(([dato, detalle]) => (
              <div key={dato} className="border-t border-border py-5">
                <dt className="text-[clamp(28px,.952vw+24.29px,38px)] font-medium tracking-[-0.02em]">{dato}</dt>
                <dd className="text-lg text-muted-foreground">{detalle}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* 5. Features 2x2: fragments of the real account summary. */}
      <section aria-labelledby="resumen-titulo" className="pantalla">
        <div className="wrap">
          <h2 id="resumen-titulo" className={H2}>
            Resumen de tu cuenta con saldo, tarjetas y créditos
          </h2>
          <p className="mt-3 max-w-[60ch] text-lg text-muted-foreground">
            Pregúntale al asistente cuánto cupo te queda: lee tus datos, pero nunca mueve dinero.
          </p>
          <ul className="mt-12 grid gap-6 sm:grid-cols-2">
            <li className="card rounded-lg border border-border bg-card p-6 sm:min-h-[240px] lg:min-h-[250px]">
              <h3 className="text-xl font-medium">Muestra tu saldo al día</h3>
              <p
                role="img"
                data-ui
                aria-label="Saldo disponible de ejemplo: 2.450.000 pesos"
                className="mt-4 text-[clamp(28px,.952vw+24.29px,38px)] font-medium tracking-[-0.02em]"
              >
                $ 2.450.000
              </p>
            </li>
            <li className="card rounded-lg border border-border bg-card p-6 sm:min-h-[240px] lg:min-h-[250px]">
              <h3 className="text-xl font-medium">Guarda tus tarjetas en una billetera</h3>
              <div
                role="img"
                data-ui
                aria-label="Dos tarjetas de ejemplo, Clásica terminada en 9876 y Oro terminada en 1234"
                className="mt-4 flex gap-3"
              >
                <span className="flex h-16 w-28 items-end rounded-md bg-foreground p-2 font-mono text-sm text-background">
                  •••• 9876
                </span>
                <span className="flex h-16 w-28 items-end rounded-md bg-primary p-2 font-mono text-sm text-primary-foreground">
                  •••• 1234
                </span>
              </div>
            </li>
            <li className="card rounded-lg border border-border bg-card p-6 sm:min-h-[240px] lg:min-h-[250px]">
              <h3 className="text-xl font-medium">Calcula la cuota de tu crédito</h3>
              <p className="mt-4 text-lg text-muted-foreground">
                $ 5.000.000 a 24 meses: <span className="font-medium text-foreground">{formatCOP(CUOTA_EJEMPLO)}</span> al mes
              </p>
            </li>
            <li className="card rounded-lg border border-border bg-card p-6 sm:min-h-[240px] lg:min-h-[250px]">
              <h3 className="text-xl font-medium">Ordena tus gastos por categoría</h3>
              <div
                role="img"
                data-ui
                aria-label="Gastos de ejemplo: mercado 50 por ciento, servicios 30, transporte 20"
                className="mt-4 grid gap-2"
              >
                {[50, 30, 20].map((w) => (
                  <span key={w} className="block h-2.5 rounded-full bg-primary" style={{ width: `${w}%` }} />
                ))}
              </div>
            </li>
          </ul>
        </div>
      </section>

      {/* 6. Questions, open (no accordion), beside a photograph. */}
      <section aria-labelledby="preguntas-titulo" className="pantalla sm:max-lg:min-h-[200svh]">
        <div className="wrap grid gap-10 lg:grid-cols-12 lg:gap-6">
          <div className="lg:col-span-6">
            <h2 id="preguntas-titulo" className={H2}>
              Preguntas sobre Banco Puente
            </h2>
            <dl className="mt-8">
              {PREGUNTAS.map(({ p, r }) => (
                <div key={p} className="border-t border-border py-4">
                  <dt className="text-xl font-medium">{p}</dt>
                  <dd className="mt-1 text-lg text-muted-foreground">{r}</dd>
                </div>
              ))}
            </dl>
            <div className="mt-8">
              {usuario ? (
                <Link to="/cuenta" className={buttonVariants({ size: 'lg' })}>
                  Ver mi resumen
                </Link>
              ) : (
                <Link to="/registro" className={buttonVariants({ size: 'lg' })}>
                  Abrir mi cuenta
                </Link>
              )}
            </div>
          </div>
          <div className="overflow-hidden rounded-lg lg:col-span-6 lg:col-start-7">
            <img
              src="/images/bento-certificates.jpg"
              alt="Pareja revisando juntos un trámite en el celular"
              width={1152}
              height={864}
              loading="lazy"
              className="aspect-[4/5] h-full max-h-[708px] w-full object-cover transition-transform duration-500 motion-safe:hover:scale-[1.02]"
            />
          </div>
        </div>
      </section>
    </>
  )
}

export const Route = createFileRoute('/')({
  component: HomePage,
})
