// ============================================================
// LaBor — landing: lo que se dice.
// El sitio abre en inglés, como toda la comunicación de la marca; el
// español se elige en el pie y se queda guardado (o se pide en el
// enlace: ?lang=es). Regla de la casa: solo datos que Emilio dio. Sin
// precios, sin fechas inventadas, sin detalles del espacio que nadie
// dijo. PATIO conserva su fórmula tal como se ha publicado:
// Open workshop · Creative bazaar.
// ============================================================

import type { LaborEvent } from "../data/events"

export type Lang = "es" | "en"
/** el idioma con el que abre el sitio (se cambia aquí, en una palabra) */
export const DEFAULT_LANG: Lang = "en"

export type RoofId = "veta" | "mannno" | "contraste" | "p01" | "p03" | "p02" | "nave" | "soon"
export type PlaceKey = RoofId | "patio"

export interface PlaceCopy {
  name: string
  /** oficio o uso, en una o dos palabras */
  craft: string
  /** estado de hoy */
  tag: string
  line: string
}

export interface Copy {
  htmlLang: string
  /** "jueves 14 de enero" */
  day(ev: LaborEvent): string
  /** "14 de enero" */
  short(ev: LaborEvent): string
  /** "6:00 pm a 12:30 am" */
  hours(ev: LaborEvent): string
  nav: { label: string; workshops: string; spaces: string; events: string; patio: string; game: string; contact: string; cta: string }
  /** el titular: lo que es (tinta) y de qué está hecho (gris) */
  h1: readonly [string, string]
  plan: string
  list: { title: string; day: string; night: string; dayNight: string }
  /** letrero de cada techo: [texto, tamaño] */
  roof: Record<RoofId, readonly [string, number]>
  entrance: string
  place: Record<RoofId, PlaceCopy>
  patio(ev: LaborEvent | null): PlaceCopy
  links: { whatsapp: string; visit: string; opens: string; dates: string; stall: string; next: string; calendar: string }
  ticker(ev: LaborEvent | null): string[]
  /** la sección del videojuego */
  game: { tag: string; text: string; play: string; playLabel: string; art: string; artNight: string }
  /** dentro del juego */
  g: {
    label: string
    available: string
    walkIn: string
    back: string
    backShort: string
    backLabel: string
    index: string
    close: string
    hint: string
    foot: string
    last: string
    events: string
    contact: string
    soon: string
    bye: string
    poster: readonly [string, string]
    posterFacts: string
    scenes: { workshops: string; pavilions: string; space: string }
  }
  foot: { h: readonly [string, string]; visit: string; write: string; maps: string; other: string; otherLang: Lang; about: string }
  /** mensajes de WhatsApp (en español salen de `src/data/leads.ts`) */
  wa?: {
    workshop(name: string, place: string): string
    opening(name: string): string
    general: string
    space: string
    visit: string
    hall: string
    stall(day: string | null): string
    next: string
  }
}

const date = (ev: LaborEvent) => {
  const [y, m, d] = ev.date.split("-").map(Number)
  return { weekday: new Date(Date.UTC(y, m - 1, d)).getUTCDay(), month: m - 1, d }
}
const clock = (time: string) => {
  const [hh, mm] = time.split(":").map(Number)
  return { h: ((hh + 11) % 12) + 1, mm, pm: hh >= 12 }
}

const DIAS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"]
const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"]
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
const PATIO_IS = "Open workshop · Creative bazaar."

const es: Copy = {
  htmlLang: "es-MX",
  day: (ev) => {
    const { weekday, month, d } = date(ev)
    return `${DIAS[weekday]} ${d} de ${MESES[month]}`
  },
  short: (ev) => {
    const { month, d } = date(ev)
    return `${d} de ${MESES[month]}`
  },
  hours: (ev) => {
    const one = (t: string) => {
      const { h, mm, pm } = clock(t)
      return `${h}:${String(mm).padStart(2, "0")} ${pm ? "pm" : "am"}`
    }
    return `${one(ev.start)} a ${one(ev.end)}`
  },
  nav: { label: "Secciones", workshops: "Talleres", spaces: "Espacios", events: "Eventos", patio: "PATIO", game: "Juego", contact: "Contacto", cta: "Un espacio disponible" },
  h1: ["Talleres alrededor de un patio.", "Madera, metal y plata en La Veleta, Tulum."],
  plan: "LaBor Talleres: el plano",
  list: { title: "Quién está", day: "Día", night: "Noche", dayNight: "Día o noche" },
  roof: { veta: ["VETA", 34], contraste: ["Contraste", 21], p01: ["Comunal", 30], p02: ["Disponible", 27], mannno: ["MANNNO", 27], p03: ["Doggo Care", 22], soon: ["Bodega", 24], nave: ["La nave", 40] },
  entrance: "ENTRADA",
  place: {
    veta: { name: "VETA", craft: "Carpintería", tag: "Abierto", line: "Carpintería, diseño y producción en madera." },
    mannno: { name: "MANNNO", craft: "Herrería", tag: "Abierto", line: "Herrería y trabajo en metal." },
    contraste: { name: "CONTRASTE", craft: "Joyería", tag: "Abierto", line: "Joyería en plata, producción y talleres presenciales." },
    p01: { name: "Comunal", craft: "Panadería y café", tag: "Próxima apertura", line: "Panadería y café. Próxima apertura." },
    p03: { name: "Doggo Care", craft: "Estética canina", tag: "Próxima apertura", line: "Estética canina. Próxima apertura." },
    p02: { name: "Pabellón 02", craft: "En renta", tag: "Disponible", line: "El último espacio. 80 m²: 45.7 interior y 33.3 de terraza." },
    nave: { name: "La nave", craft: "Eventos", tag: "Eventos", line: "Eventos, activaciones y más. Cuéntanos qué quieres hacer." },
    soon: { name: "Bodega", craft: "Dos niveles", tag: "Próximamente", line: "Bodega de dos niveles. Todavía no abre." },
  },
  patio: (ev) =>
    ev
      ? { name: "PATIO", craft: "Creative bazaar", tag: es.short(ev), line: `${PATIO_IS} ${cap(es.day(ev))}, de ${es.hours(ev)}.` }
      : { name: "PATIO", craft: "Creative bazaar", tag: "Creative bazaar", line: `${PATIO_IS} La próxima fecha se anuncia aquí.` },
  links: { whatsapp: "WhatsApp", visit: "Agendar visita", opens: "Avísame cuando abra", dates: "Consultar fechas", stall: "Quiero un puesto", next: "Avísame del próximo", calendar: "Agregar al calendario" },
  ticker: (ev) => ["Queda un espacio · Pabellón 02, 80 m²", "Comunal, próxima apertura", "Doggo Care, próxima apertura", ...(ev ? [`PATIO, ${es.day(ev)}`] : []), "La nave, para eventos"],
  game: {
    tag: "Videojuego",
    text: "LaBor también se camina. Recorre el patio y entra a cada taller.",
    play: "Jugar",
    playLabel: "Jugar: recorre el patio de LaBor",
    art: "El patio de LaBor en pixel art: el taller, el andamio y el camión, de día",
    artNight: "El patio de LaBor en pixel art, de noche: luces colgadas y un puesto junto al camión",
  },
  g: {
    label: "El patio de LaBor. Camina con las flechas o toca un lugar.",
    available: "Disponible",
    walkIn: "Entrar",
    back: "Volver al plano",
    backShort: "Plano",
    backLabel: "LaBor: volver al plano",
    index: "Índice",
    close: "Cerrar",
    hint: "Toca el patio o usa las flechas",
    foot: "Toca el patio para caminar. Toca un nombre para ir.",
    last: "Último espacio",
    events: "Eventos",
    contact: "Contacto",
    soon: "Pronto",
    bye: "Salir",
    poster: ["Último", "espacio."],
    posterFacts: "80 m², 45.7 interior, 33.3 terraza",
    scenes: {
      workshops: "Los tres talleres en corte: madera, metal y plata",
      pavilions: "Los pabellones en corte: el café, el espacio vacío y la estética canina",
      space: "Pabellón 02: muros de block, ventanas de herrería negra y la puerta abierta",
    },
  },
  foot: { h: ["Ven.", "La puerta está abierta."], visit: "Visítanos", write: "Escríbenos", maps: "Abrir en Maps", other: "English", otherLang: "en", about: "Acerca de LaBor" },
}

const en: Copy = {
  htmlLang: "en",
  day: (ev) => {
    const { weekday, month, d } = date(ev)
    return `${DAYS[weekday]} ${d} ${MONTHS[month]}`
  },
  short: (ev) => {
    const { month, d } = date(ev)
    return `${d} ${MONTHS[month]}`
  },
  hours: (ev) => {
    const one = (t: string) => {
      const { h, mm, pm } = clock(t)
      return `${h}${mm ? `:${String(mm).padStart(2, "0")}` : ""} ${pm ? "pm" : "am"}`
    }
    return `${one(ev.start)} to ${one(ev.end)}`
  },
  nav: { label: "Sections", workshops: "Workshops", spaces: "Spaces", events: "Events", patio: "PATIO", game: "Game", contact: "Contact", cta: "One space left" },
  h1: ["Workshops around a yard.", "Wood, metal and silver in La Veleta, Tulum."],
  plan: "LaBor Talleres: the plan",
  list: { title: "Who’s here", day: "Day", night: "Night", dayNight: "Day or night" },
  roof: { veta: ["VETA", 34], contraste: ["Contraste", 21], p01: ["Comunal", 30], p02: ["Available", 27], mannno: ["MANNNO", 27], p03: ["Doggo Care", 22], soon: ["Warehouse", 17], nave: ["The hall", 40] },
  entrance: "ENTRANCE",
  place: {
    veta: { name: "VETA", craft: "Wood", tag: "Open", line: "Carpentry, design and production in wood." },
    mannno: { name: "MANNNO", craft: "Metal", tag: "Open", line: "Ironwork and metalwork." },
    contraste: { name: "CONTRASTE", craft: "Silver", tag: "Open", line: "Silver jewelry, production and classes." },
    p01: { name: "Comunal", craft: "Bakery, café", tag: "Opening soon", line: "Bakery and café. Opening soon." },
    p03: { name: "Doggo Care", craft: "Dog grooming", tag: "Opening soon", line: "Dog grooming. Opening soon." },
    p02: { name: "Pabellón 02", craft: "For rent", tag: "Available", line: "The last space. 80 m²: 45.7 inside, 33.3 terrace." },
    nave: { name: "The hall", craft: "Events", tag: "Events", line: "Events, activations and more. Tell us what you want to do." },
    soon: { name: "Warehouse", craft: "Two levels", tag: "Soon", line: "A two-level warehouse. Not open yet." },
  },
  patio: (ev) =>
    ev
      ? { name: "PATIO", craft: "Creative bazaar", tag: en.short(ev), line: `${PATIO_IS} ${en.day(ev)}, ${en.hours(ev)}.` }
      : { name: "PATIO", craft: "Creative bazaar", tag: "Creative bazaar", line: `${PATIO_IS} The next date is announced here.` },
  links: { whatsapp: "Ask on WhatsApp", visit: "Book a visit", opens: "Tell me when it opens", dates: "Ask about dates", stall: "Bring a stall", next: "Tell me about the next one", calendar: "Add to calendar" },
  ticker: (ev) => ["One space left · Pabellón 02, 80 m²", "Comunal, opening soon", "Doggo Care, opening soon", ...(ev ? [`PATIO, ${en.day(ev)}`] : []), "The hall, for events"],
  game: {
    tag: "Video game",
    text: "LaBor can be walked, too. Cross the yard and step into each workshop.",
    play: "Play",
    playLabel: "Play: walk the LaBor yard",
    art: "The LaBor yard in pixel art: the workshop, the scaffold and the truck, by day",
    artNight: "The LaBor yard in pixel art, at night: string lights and a stall next to the truck",
  },
  g: {
    label: "The LaBor yard. Walk with the arrow keys or tap a place.",
    available: "Available",
    walkIn: "Walk in",
    back: "Back to the plan",
    backShort: "Plan",
    backLabel: "LaBor: back to the plan",
    index: "Index",
    close: "Close",
    hint: "Tap the yard or use the arrow keys",
    foot: "Tap the yard to walk. Tap a name to go there.",
    last: "Last space",
    events: "For events",
    contact: "Contact",
    soon: "Soon",
    bye: "Bye",
    poster: ["One space", "left."],
    posterFacts: "80 m², 45.7 inside, 33.3 terrace",
    scenes: {
      workshops: "The three workshops in section: wood, metal and silver",
      pavilions: "The pavilions in section: the café, the empty space and the grooming room",
      space: "Pabellón 02: block walls, black steel windows and the door open",
    },
  },
  foot: { h: ["Come by.", "The door is open."], visit: "Visit", write: "Write", maps: "Open in Maps", other: "Español", otherLang: "es", about: "Acerca de LaBor" },
  wa: {
    workshop: (name, place) => `Hi ${name}, I found ${place} on labortulum.com and would like to know more.`,
    opening: (name) => `Hi LaBor, I saw ${name} is opening soon. Please let me know when it opens.`,
    general: "Hi LaBor, I would like to know more about the spaces: terms and availability.",
    space: "Hi LaBor, I am interested in Pabellón 02 (80 m²). I would like to know terms and availability.",
    visit: "Hi LaBor, I would like to visit Pabellón 02 and the yard. What day and time works?",
    hall: "Hi LaBor, I would like to know more about renting the hall for an event or activation. My idea: ___ (tentative date: ___).",
    stall: (day) => (day ? `Hi LaBor, I would like to bring a stall to PATIO on ${day}. My brand / what I sell: ___.` : "Hi LaBor, I would like to bring a stall to the next PATIO. My brand / what I sell: ___."),
    next: "Hi LaBor, please let me know about the next PATIO.",
  },
}

export const COPY: Record<Lang, Copy> = { es, en }

const KEY = "labor.lang"
const isLang = (v: unknown): v is Lang => v === "es" || v === "en"

/** el idioma al llegar: ?lang=en|es en el enlace, luego lo que la persona eligió antes, luego el del sitio (DEFAULT_LANG) */
export function startLang(): Lang {
  if (typeof window === "undefined") return DEFAULT_LANG
  const asked = new URLSearchParams(window.location.search).get("lang")
  if (isLang(asked)) return asked
  try {
    const kept = window.localStorage.getItem(KEY)
    if (isLang(kept)) return kept
  } catch {
    // sin almacenamiento (modo privado, incrustado): se queda el idioma del sitio
  }
  return DEFAULT_LANG
}

export function keepLang(lang: Lang): void {
  try {
    window.localStorage.setItem(KEY, lang)
  } catch {
    // no se pudo guardar: vale para esta visita
  }
  // si el enlace pedía un idioma (?lang=), ya no manda: manda lo que la persona eligió
  const url = new URL(window.location.href)
  if (url.searchParams.has("lang")) {
    url.searchParams.delete("lang")
    window.history.replaceState(null, "", url)
  }
}
