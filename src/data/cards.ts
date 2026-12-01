// ============================================================
// LA BOR — cartas escondidas (easter eggs)
// Cartitas tiradas por el mapa. No llevan baliza ni animación: se
// encuentran caminando. Cada una abre una carta con un mensaje, un
// encargo, algo que prende la música o un camino a WhatsApp.
//
// Para agregar una: una entrada aquí con su posición en px de mundo
// (48 px = 1 m; debe ser pisable: la prueba de humo lo verifica).
// `enabled: false` = definida pero NO publicada (p. ej. un beneficio
// cuyo detalle todavía no confirma Emilio: nunca publicar descuentos
// inventados).
// ============================================================

import { getSpace, CONTACT, whatsappLink } from "./spaces"
import { interestLink } from "./leads"

export type CardKind = "message" | "music" | "errand" | "code"

export interface SecretCard {
  id: string
  x: number
  y: number
  kind: CardKind
  /** título en la carta */
  title: string
  body: string
  /** encargo: personaje que hay que conocer para cumplirlo, y el texto al cumplirlo */
  meet?: string
  doneBody?: string
  /** botón de la carta (enlace externo) */
  cta?: { label: string; href: string }
  /** código que se menciona por WhatsApp (solo kind "code") */
  code?: string
  enabled?: boolean
}

const P02 = getSpace("pabellon-02")

export const CARDS: SecretCard[] = [
  {
    // detrás del árbol, bajo la copa
    id: "arbol",
    x: 884,
    y: 286,
    kind: "message",
    title: "LA ENCONTRASTE",
    body: "Hay más cartas escondidas en La Bor. Unas traen mensajes, otras encargos y una prende la música. Camina por todos lados.",
  },
  {
    // bajo la carpa beduina de la Nave 02 (solo se ve cuando te metes debajo)
    id: "musica",
    x: 1010,
    y: 1700,
    kind: "music",
    title: "PRENDE LA MÚSICA",
    body: "Bajo la carpa suena mejor. Esta carta enciende la música del patio; desde el MENÚ la pausas cuando quieras.",
  },
  {
    // junto a las tarimas, frente a MANNNO
    id: "encargo-juan",
    x: 300,
    y: 1348,
    kind: "errand",
    title: "ENCARGO",
    body: "Busca a Juan en el patio y platica con él. Anda por el frente de MANNNO.",
    meet: "juan",
    doneBody: "Ya conoces a Juan. Lo que ocupes, él lo consigue.",
  },
  {
    // en la calle, lejos del portón
    id: "calle",
    x: 1800,
    y: 288,
    kind: "message",
    title: "TE SALISTE DEL MAPA",
    body: "Así de cerca queda. Ven a conocer La Bor en persona.",
    cta: { label: "CÓMO LLEGAR · GOOGLE MAPS", href: CONTACT.maps },
  },
  {
    // esquina del Pabellón 02 (disponible)
    id: "p02",
    x: 1632,
    y: 590,
    kind: "message",
    title: "ESTE ESPACIO ESTÁ VACÍO A PROPÓSITO",
    body: "Imagina aquí tu taller.",
    ...(P02 ? { cta: { label: "ME INTERESA EL PABELLÓN 02", href: interestLink(P02) } } : {}),
  },
  {
    // PLANTILLA de beneficio: NO publicada. Emilio define qué se da y con qué condiciones;
    // entonces se llena `body`, se confirma `code` y se pone enabled: true.
    id: "beneficio-plantilla",
    x: 700,
    y: 700,
    kind: "code",
    title: "CARTA CON SORPRESA",
    body: "(por definir: qué se obtiene, dónde y hasta cuándo)",
    code: "LABOR",
    enabled: false,
  },
]

/** cartas publicadas */
export const LIVE_CARDS = CARDS.filter((c) => c.enabled !== false)

export function getCard(id: string): SecretCard | undefined {
  return LIVE_CARDS.find((c) => c.id === id)
}

/** carta final (no está en el mapa): aparece en el menú al juntar todas */
export const FINAL_CARD = {
  title: "LAS TIENES TODAS",
  body: "Encontraste todas las cartas de La Bor. Cuéntanos: nos gusta saber quién llegó hasta aquí.",
  cta: { label: "AVISAR POR WHATSAPP", href: whatsappLink(`Hola La Bor, encontré las ${LIVE_CARDS.length} cartas escondidas del recorrido.`) },
}

/** mensaje para canjear un código (kind "code") */
export function codeLink(card: SecretCard): string {
  return whatsappLink(`Hola La Bor, encontré la carta «${card.title}» en el recorrido. Mi código: ${card.code ?? ""}.`)
}
