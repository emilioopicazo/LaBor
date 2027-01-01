// ============================================================
// LaBor — landing: quién está y qué se dice de cada lugar.
// El plano ES el sitio: cada lugar tiene una fila, un techo y una puerta.
// Regla de la casa: solo datos que Emilio dio. Sin precios, sin fechas
// inventadas, sin detalles del espacio que nadie dijo.
// La fecha de PATIO sale de `src/data/events.ts` (nextEvent).
// ============================================================

import { nextEvent } from "../data/events"
import { COPY, type Lang } from "./copy"

export type PlaceId = "veta" | "mannno" | "contraste" | "p01" | "p03" | "p02" | "nave" | "soon" | "patio"

export type Tone = "open" | "soon" | "available" | "plain" | "date"

export interface Place {
  id: PlaceId
  name: string
  /** oficio o uso, en una o dos palabras */
  craft: string
  /** estado de hoy */
  tag: string
  tone: Tone
  /** lo único que hay que saber, junto al nombre: el oficio de quien ya abrió, el estado de lo demás */
  note: string
  line: string
  /** el único espacio en renta: techo naranja */
  available?: boolean
}

/** orden de la lista */
export const ORDER: PlaceId[] = ["veta", "mannno", "contraste", "p01", "p03", "p02", "nave", "soon", "patio"]

const TONE: Record<Exclude<PlaceId, "patio">, Tone> = { veta: "open", mannno: "open", contraste: "open", p01: "soon", p03: "soon", p02: "available", nave: "plain", soon: "soon" }

export function places(lang: Lang, now: Date = new Date()): Record<PlaceId, Place> {
  const t = COPY[lang]
  const ev = nextEvent(now)
  const out = {} as Record<PlaceId, Place>
  for (const id of Object.keys(TONE) as Array<Exclude<PlaceId, "patio">>) {
    const c = t.place[id]
    const tone = TONE[id]
    out[id] = { id, ...c, tone, note: tone === "open" ? c.craft : c.tag, ...(tone === "available" ? { available: true } : null) }
  }
  const patio = t.patio(ev)
  out.patio = { id: "patio", ...patio, tone: ev ? "date" : "plain", note: patio.tag }
  return out
}

/** la cinta: lo que hay que saber hoy, en una línea */
export function ticker(lang: Lang, now: Date = new Date()): string[] {
  return COPY[lang].ticker(nextEvent(now))
}

// ------------------------------------------------------------
// Geometría del plano (unidades de plano: 1020 × 1220, y hacia el norte).
// Es la misma del mapa del juego: por eso el plano puede volverse mapa.
// ------------------------------------------------------------

/** [lugar, x0, y0, x1, y1, altura] — VETA ocupa dos cuerpos */
export const BOXES: ReadonlyArray<readonly [Exclude<PlaceId, "patio">, number, number, number, number, number]> = [
  ["veta", 2, 732, 157, 1150, 78],
  ["veta", 152, 895, 322, 1090, 56],
  ["contraste", 324, 895, 490, 1090, 56],
  ["p01", 637, 902, 970, 1090, 56],
  ["p02", 735, 717, 970, 900, 56],
  ["mannno", 2, 222, 157, 730, 66],
  ["p03", 777, 530, 970, 712, 56],
  ["soon", 4, 50, 155, 220, 124],
  ["nave", 207, 48, 972, 388, 86],
]

/** terraza del pabellón 02: piso sin techo, con reja */
export const TERRACE = { of: "p02", x0: 637, y0: 717, x1: 735, y1: 900 } as const
/** el patiecito de Comunal: muros a media altura, mesitas y la ceiba */
export const YARDLET = {
  x0: 497,
  y0: 878,
  x1: 637,
  y1: 1090,
  gap: [571, 603],
  ceiba: [534, 1044, 40],
  tables: [
    [528, 925],
    [622, 935],
    [618, 1036],
  ],
} as const
/** frente de herrería negra */
export const IRON: ReadonlySet<string> = new Set(["p02", "p03"])
/** el rótulo de PATIO, pintado en el piso */
export const YARD = { x0: 176, y0: 524, x1: 626, y1: 744 } as const
/** puestos que aparecen de noche: [x, y, lona] */
export const STALLS: ReadonlyArray<readonly [number, number, "p" | "r"]> = [
  [190, 772, "p"],
  [296, 826, "r"],
  [404, 772, "p"],
  [512, 826, "p"],
  [664, 470, "r"],
  [664, 566, "p"],
]

export type Spot = PlaceId | "ent" | "hub"
/** dónde se para quien camina el plano */
export const DOOR: Record<Spot, readonly [number, number]> = {
  ent: [1062, 440],
  hub: [560, 560],
  veta: [184, 815],
  mannno: [184, 480],
  contraste: [407, 870],
  p01: [588, 962],
  p02: [686, 800],
  p03: [750, 620],
  nave: [600, 406],
  soon: [184, 252],
  patio: [430, 470],
}
/** a dónde apunta la línea de cada fila: [x, y, altura] */
export const PIN: Record<PlaceId, readonly [number, number, number]> = {
  veta: [80, 960, 78],
  mannno: [80, 470, 66],
  contraste: [407, 990, 56],
  p01: [800, 996, 56],
  p02: [852, 808, 56],
  p03: [873, 621, 56],
  nave: [590, 218, 86],
  soon: [80, 135, 124],
  patio: [402, 634, 0],
}

/** ¿se puede caminar derecho de a a b sin cruzar un edificio? (si no, se pasa por el centro del patio) */
export function clearWalk(a: Spot, b: Spot): boolean {
  const [x0, y0] = DOOR[a]
  const [x1, y1] = DOOR[b]
  for (let t = 1; t < 40; t++) {
    const f = t / 40
    const x = x0 + (x1 - x0) * f
    const y = y0 + (y1 - y0) * f
    for (const [, X0, Y0, X1, Y1] of BOXES) if (X0 - 6 < x && x < X1 + 6 && Y0 - 6 < y && y < Y1 + 6) return false
  }
  return true
}
