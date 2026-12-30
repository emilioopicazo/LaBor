// ============================================================
// LaBor — landing: a dónde lleva cada botón.
// Sin formularios: un toque y a WhatsApp con el mensaje ya escrito,
// en el idioma en que se está leyendo el sitio. En español son los
// mismos mensajes de `src/data/leads.ts`.
// ============================================================

import { calendarUrl, nextEvent } from "../data/events"
import { infoLink, interestLink, openingLink, vendorLink, vendorNextEventLink, venueLink, visitLink, workshopInfoLink, notifyNextEventLink } from "../data/leads"
import { CONTACT, getSpace, whatsappLink, whatsappLinkTo, type WorkshopSpace } from "../data/spaces"
import { COPY, type Lang } from "./copy"
import type { PlaceId } from "./places"

export const INSTAGRAM = "https://www.instagram.com/labortulum/"
export const MAPS = CONTACT.maps
export const MAIL = `mailto:${CONTACT.email}`
export const PHONE = CONTACT.phoneDisplay

export interface PlaceLink {
  label: string
  href: string
}

/** el espacio del sitio (datos compartidos) con el nombre que se anuncia hoy */
function named(id: string, name: string): WorkshopSpace {
  return { ...(getSpace(id) as WorkshopSpace), name }
}

function workshop(lang: Lang, id: "veta" | "mannno" | "contraste"): string {
  const space = getSpace(id) as WorkshopSpace
  const c = space.contact!
  const wa = COPY[lang].wa
  return wa ? whatsappLinkTo(c.phoneWa, wa.workshop(c.name, space.shortName ?? space.name)) : workshopInfoLink(space)!
}

function opening(lang: Lang, id: string, name: string): string {
  const wa = COPY[lang].wa
  return wa ? whatsappLink(wa.opening(name)) : openingLink(named(id, name))
}

export function generalLink(lang: Lang): string {
  const wa = COPY[lang].wa
  return wa ? whatsappLink(wa.general) : infoLink()
}

function spaceLink(lang: Lang): string {
  const wa = COPY[lang].wa
  return wa ? whatsappLink(wa.space) : interestLink(getSpace("pabellon-02") as WorkshopSpace)
}

function visitSpaceLink(lang: Lang): string {
  const wa = COPY[lang].wa
  return wa ? whatsappLink(wa.visit) : visitLink(getSpace("pabellon-02"))
}

function hallLink(lang: Lang): string {
  const wa = COPY[lang].wa
  return wa ? whatsappLink(wa.hall) : venueLink()
}

function stallLink(lang: Lang, now: Date): string {
  const ev = nextEvent(now)
  const t = COPY[lang]
  if (t.wa) return whatsappLink(t.wa.stall(ev ? t.day(ev) : null))
  return ev ? vendorLink(ev) : vendorNextEventLink()
}

function nextPatioLink(lang: Lang): string {
  const wa = COPY[lang].wa
  return wa ? whatsappLink(wa.next) : notifyNextEventLink()
}

/** los enlaces de cada lugar, en orden: el primero es el principal */
export function placeLinks(lang: Lang, id: PlaceId, now: Date = new Date()): PlaceLink[] {
  const l = COPY[lang].links
  const ig = (space: string): PlaceLink[] => {
    const url = getSpace(space)?.contact?.instagram
    return url ? [{ label: "Instagram", href: url }] : []
  }
  switch (id) {
    case "veta":
      return [{ label: l.whatsapp, href: workshop(lang, "veta") }, ...ig("veta")]
    case "mannno":
      return [{ label: l.whatsapp, href: workshop(lang, "mannno") }]
    case "contraste":
      return [{ label: l.whatsapp, href: workshop(lang, "contraste") }, ...ig("contraste")]
    case "p01":
      return [{ label: l.opens, href: opening(lang, "pabellon-01", "Comunal") }]
    case "p03":
      return [{ label: l.opens, href: opening(lang, "pabellon-03", "Doggo Care") }]
    case "p02":
      return [
        { label: l.whatsapp, href: spaceLink(lang) },
        { label: l.visit, href: visitSpaceLink(lang) },
      ]
    case "nave":
      return [{ label: l.dates, href: hallLink(lang) }]
    case "soon":
      return []
    case "patio":
      return nextEvent(now)
        ? [
            { label: l.stall, href: stallLink(lang, now) },
            { label: "@labortulum", href: INSTAGRAM },
          ]
        : [
            { label: l.next, href: nextPatioLink(lang) },
            { label: "@labortulum", href: INSTAGRAM },
          ]
  }
}

/** Google Calendar del próximo PATIO (si hay fecha) */
export function patioCalendar(now: Date = new Date()): string | null {
  const ev = nextEvent(now)
  return ev ? calendarUrl(ev) : null
}
