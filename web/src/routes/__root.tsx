import { createRootRoute, HeadContent, Outlet, Scripts } from '@tanstack/react-router'
import { BankShell } from '@/components/bank/BankShell'
import appCss from '@/styles/app.css?url'

const RootDocument = () => {
  return (
    <html lang="es" className="m-enter" data-type="software" data-radius="sharp" data-buttons="pill">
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
      { title: 'Banco Puente: cuenta de ahorros guiada paso a paso' },
      { name: 'page-type', content: 'software' },
      { name: 'site-kind', content: 'software' },
      { name: 'theme-color', content: '#eef0f3' },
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
