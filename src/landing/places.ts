// ============================================================
// LaBor — landing: quién está y qué se dice de cada lugar.
// El plano ES el sitio: cada lugar tiene una fila, un techo y una puerta.
// Regla de la casa: solo datos que Emilio dio. Sin precios, sin fechas
// inventadas, sin detalles del espacio que nadie dijo.
// La fecha de PATIO sale de `src/data/events.ts` (nextEvent).
// ============================================================

import { nextEvent, type LaborEvent } from "../data/events"

export type PlaceId = "veta" | "mannno" | "contraste" | "p01" | "p03" | "p02" | "nave" | "soon" | "patio"

/** color de la etiqueta en la lista */
export type TagTone = "plain" | "green" | "orange" | "primer"

export interface Place {
  id: PlaceId
  /** número de hoja (01–09) */
  n: string
  name: string
  /** oficio o uso, en dos palabras */
  craft: string
  tag: string
  tone: TagTone
  line: string
  /** el único espacio en renta: techo naranja */
  available?: boolean
}

/** orden de la lista (y de los números) */
export const ORDER: PlaceId[] = ["veta", "mannno", "contraste", "p01", "p03", "p02", "nave", "soon", "patio"]

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]

function hour(time: string): string {
  const [hh, mm] = time.split(":").map(Number)
  const h = ((hh + 11) % 12) + 1
  return `${h}${mm ? `:${String(mm).padStart(2, "0")}` : ""} ${hh >= 12 ? "pm" : "am"}`
}

/** "Thursday 14 January" */
export function eventDay(ev: LaborEvent): string {
  const [y, m, d] = ev.date.split("-").map(Number)
  return `${DAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]} ${d} ${MONTHS[m - 1]}`
}

/** "14 January" */
export function eventShort(ev: LaborEvent): string {
  const [, m, d] = ev.date.split("-").map(Number)
  return `${d} ${MONTHS[m - 1]}`
}

/** "6 pm to 12:30 am" */
export function eventHours(ev: LaborEvent): string {
  return `${hour(ev.start)} to ${hour(ev.end)}`
}

export function places(now: Date = new Date()): Record<PlaceId, Place> {
  const ev = nextEvent(now)
  return {
    veta: { id: "veta", n: "01", name: "VETA", craft: "Wood", tag: "Open", tone: "plain", line: "Carpentry, design and production in wood." },
    mannno: { id: "mannno", n: "02", name: "MANNNO", craft: "Metal", tag: "Open", tone: "plain", line: "Ironwork and metalwork." },
    contraste: { id: "contraste", n: "03", name: "CONTRASTE", craft: "Silver", tag: "Open", tone: "plain", line: "Silver jewelry, production and classes." },
    p01: { id: "p01", n: "04", name: "Comunal", craft: "Bakery, café", tag: "Opening soon", tone: "green", line: "Bakery and café. Opening soon." },
    p03: { id: "p03", n: "05", name: "Doggo Care", craft: "Dog grooming", tag: "Opening soon", tone: "green", line: "Dog grooming. Opening soon." },
    p02: { id: "p02", n: "06", name: "Pabellón 02", craft: "For rent", tag: "Available", tone: "orange", line: "The last space. 80 m²: 45.7 inside, 33.3 terrace.", available: true },
    nave: { id: "nave", n: "07", name: "The hall", craft: "Events", tag: "For rent", tone: "plain", line: "Events, activations and more. Tell us what you want to do." },
    soon: { id: "soon", n: "08", name: "Warehouse", craft: "Two levels", tag: "Soon", tone: "green", line: "A two-level warehouse. Not open yet." },
    patio: ev
      ? { id: "patio", n: "09", name: "PATIO", craft: "Night market", tag: eventShort(ev), tone: "primer", line: `The night market in our yard. ${eventDay(ev)}, ${eventHours(ev)}.` }
      : { id: "patio", n: "09", name: "PATIO", craft: "Night market", tag: "Night market", tone: "plain", line: "The night market in our yard. The next date is announced here." },
  }
}

/** la cinta: lo que hay que saber hoy, en una línea */
export function ticker(now: Date = new Date()): string[] {
  const ev = nextEvent(now)
  return ["One space left · Pabellón 02, 80 m²", "Comunal, opening soon", "Doggo Care, opening soon", ...(ev ? [`PATIO, ${eventDay(ev)}`] : []), "The hall, for events"]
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

/** letrero del techo: [texto, tamaño] y estado debajo */
export const ROOF: Record<Exclude<PlaceId, "patio">, readonly [string, number, string]> = {
  veta: ["VETA", 34, "Open"],
  contraste: ["Contraste", 21, "Open"],
  p01: ["Comunal", 30, "Opening soon"],
  p02: ["Available", 27, "80 m²"],
  mannno: ["MANNNO", 27, "Open"],
  p03: ["Doggo Care", 22, "Opening soon"],
  soon: ["Soon", 26, ""],
  nave: ["The hall", 40, "For events"],
}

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
