import '@testing-library/jest-dom/vitest'

window.scrollTo = () => {}

if (typeof window.matchMedia !== 'function') {
  window.matchMedia = (query: string) =>
    ({
      matches: false,
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    }) as MediaQueryList
}

// The header's session store is module state; reset it so one test's login never leaks into the next.
afterEach(async () => {
  const { setSesion } = await import('@/lib/sesion')
  setSesion(undefined)
})
