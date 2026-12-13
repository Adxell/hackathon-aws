import { createRootRoute, HeadContent, Outlet, Scripts } from '@tanstack/react-router'
import { BankShell } from '@/components/bank/BankShell'
import appCss from '@/styles/app.css?url'

const RootDocument = () => {
  return (
    <html lang="es">
      <head>
        <HeadContent />
      </head>
      <body>
        <BankShell>
          <Outlet />
        </BankShell>
        <Scripts />
      </body>
    </html>
  )
}

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      { title: 'Banco Puente — Banca en línea accesible' },
      {
        name: 'description',
        content:
          'Banco Puente es un banco ficticio accesible diseñado para guiarte paso a paso en tus trámites financieros.',
      },
    ],
    links: appCss ? [{ rel: 'stylesheet', href: appCss }] : [],
  }),
  component: RootDocument,
})
