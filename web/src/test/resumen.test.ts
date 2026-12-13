import { resumirMovimientos } from '@/lib/resumen'

const mov = (fecha: string, categoria: string, monto: number) => ({ id: 0, fecha, descripcion: 'x', categoria, monto })

describe('resumirMovimientos', () => {
  it('sums the last 30 days by sign and ranks spending categories, largest first', () => {
    const r = resumirMovimientos(
      [
        mov('2026-12-13', 'Ingresos', 1_800_000),
        mov('2026-12-10', 'Mercado', -200_000),
        mov('2026-12-01', 'Comida', -50_000),
        mov('2026-11-14', 'Mercado', -100_000), // exactly 29 days back: inside
        mov('2026-11-13', 'Servicios', -999_000), // 30 days back: outside the window
        mov('2026-12-14', 'Comida', -1), // future-dated: ignored
      ],
      '2026-12-13',
    )
    expect(r.saldo).toBe(1_800_000 - 200_000 - 50_000 - 100_000 - 999_000 - 1)
    expect(r.ingresos).toBe(1_800_000)
    expect(r.gastos).toBe(350_000)
    expect(r.porCategoria).toEqual([
      { categoria: 'Mercado', total: 300_000, porcentaje: 86 },
      { categoria: 'Comida', total: 50_000, porcentaje: 14 },
    ])
  })

  it('handles an account with no movimientos', () => {
    expect(resumirMovimientos([], '2026-12-13')).toEqual({ saldo: 0, ingresos: 0, gastos: 0, porCategoria: [] })
  })
})
