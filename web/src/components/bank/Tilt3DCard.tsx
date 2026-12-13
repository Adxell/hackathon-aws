import { useState } from 'react'
import type * as React from 'react'
import { cn } from '@/lib/utils'

interface Tilt3DCardProps {
  children: React.ReactNode
  className?: string
  maxTilt?: number
}

/** Pointer-reactive CSS 3D tilt container with dynamic specular highlight (respects prefers-reduced-motion). */
export const Tilt3DCard = ({ children, className, maxTilt = 11 }: Tilt3DCardProps) => {
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, gx: 50, gy: 50, active: false })

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return
    }
    const rect = event.currentTarget.getBoundingClientRect()
    if (rect.width === 0 || rect.height === 0) return

    const px = (event.clientX - rect.left) / rect.width
    const py = (event.clientY - rect.top) / rect.height
    const ry = (px - 0.5) * maxTilt * 2
    const rx = (0.5 - py) * maxTilt * 2

    setTilt({ rx, ry, gx: px * 100, gy: py * 100, active: true })
  }

  const handlePointerLeave = () => {
    setTilt({ rx: 0, ry: 0, gx: 50, gy: 50, active: false })
  }

  return (
    <div
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className={cn('[perspective:1100px]', className)}
    >
      <div
        style={{
          transform: `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg) translateZ(0)`,
        }}
        className="relative transition-transform duration-200 ease-out [transform-style:preserve-3d]"
      >
        {children}
        {/* Subtle holographic light sheen tracks pointer over the 3D surface */}
        <div
          aria-hidden="true"
          style={{
            background: `radial-gradient(circle at ${tilt.gx}% ${tilt.gy}%, rgba(6, 182, 212, 0.24), rgba(79, 70, 229, 0.08) 42%, transparent 72%)`,
            opacity: tilt.active ? 1 : 0,
          }}
          className="pointer-events-none absolute inset-0 rounded-[inherit] transition-opacity duration-200"
        />
      </div>
    </div>
  )
}
