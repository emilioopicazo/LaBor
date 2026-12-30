// ============================================================
// LaBor — landing: la axonometría del plano.
// Cada cara (techo, frente, costado) es un rectángulo HTML con una
// matriz CSS: así los techos son botones de verdad y el plano puede
// aplanarse hasta quedar encima del mapa del juego.
// ============================================================

import type { CSSProperties } from "react"

export interface AxConfig {
  /** origen en pantalla (esquina suroeste del predio) */
  ox: number
  oy: number
  /** escala: px de pantalla por unidad de plano */
  sc: number
  /** grosor de línea, en unidades de plano */
  lw: number
}

/** ejes del plano en pantalla: x casi horizontal, y hacia arriba a la derecha */
const U = [1, 0.04] as const
const V = [0.42, -0.62] as const

// El mismo predio visto desde arriba, dentro del cuadro del juego (1440 × 900):
const FLAT = { x0: 70, x1: 1330, y0: 96, y1: 856 }
const KX = (FLAT.x1 - FLAT.x0) / 1020
const KY = (FLAT.y1 - FLAT.y0) / 1220
/** plano → cuadro del juego */
export const flatX = (x: number) => FLAT.x0 + x * KX
export const flatY = (y: number) => FLAT.y1 - y * KY

export interface Face {
  width: number
  height: number
  /** posición en la axonometría */
  iso: string
  /** posición aplanada sobre el mapa (solo techos y piso) */
  flat?: string
}

export interface Ax {
  cfg: AxConfig
  /** punto del plano → pantalla */
  point(x: number, y: number, z?: number): [number, number]
  top(x0: number, y0: number, x1: number, y1: number, z: number): Face
  front(x0: number, x1: number, y: number, z: number, h: number): Face
  side(x: number, y0: number, y1: number, z: number, h: number): Face
}

const f = (n: number, d = 4) => Number(n.toFixed(d))

export function makeAx(cfg: AxConfig): Ax {
  const k = cfg.sc
  const point = (x: number, y: number, z = 0): [number, number] => [cfg.ox + (x * U[0] + y * V[0]) * k, cfg.oy + (x * U[1] + y * V[1] - z) * k]
  const matrix = (a: number, b: number, c: number, d: number, [e, g]: [number, number]) => `matrix(${f(a * k)},${f(b * k)},${f(c * k)},${f(d * k)},${f(e, 1)},${f(g, 1)})`
  return {
    cfg,
    point,
    top: (x0, y0, x1, y1, z) => ({
      width: x1 - x0,
      height: y1 - y0,
      iso: matrix(U[0], U[1], -V[0], -V[1], point(x0, y1, z)),
      flat: `matrix(${f(KX)},0,0,${f(KY)},${f(flatX(x0), 1)},${f(flatY(y1), 1)})`,
    }),
    front: (x0, x1, y, z, h) => ({ width: x1 - x0, height: h, iso: matrix(U[0], U[1], 0, 1, point(x0, y, z)) }),
    side: (x, y0, y1, z, h) => ({ width: y1 - y0, height: h, iso: matrix(V[0], V[1], 0, 1, point(x, y0, z)) }),
  }
}

/** estilo de una cara; `flat` la manda a su lugar sobre el mapa */
export function faceStyle(face: Face, flat = false, extra?: CSSProperties): CSSProperties {
  return { width: face.width, height: face.height, transform: flat && face.flat ? face.flat : face.iso, ...extra }
}

/** la hoja de escritorio (1440 × 900) y el plano chico (cabe en 367 × 223; se estira al ancho del teléfono) */
export const AX_SHEET: AxConfig = { ox: 64, oy: 784, sc: 0.64, lw: 3 }
export const AX_PHONE: AxConfig = { ox: 1, oy: 191, sc: 0.238, lw: 7 }
