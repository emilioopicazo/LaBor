// ============================================================
// LaBor — landing: a dónde lleva cada botón.
// Sin formularios: un toque y a WhatsApp con el mensaje ya escrito.
// El mensaje sale en español si el navegador está en español (son los
// mismos de `src/data/leads.ts`); si no, en inglés, como el sitio.
// ============================================================

import { calendarUrl, nextEvent } from "../data/events"
import { infoLink, interestLink, openingLink, vendorLink, vendorNextEventLink, venueLink, visitLink, workshopInfoLink, notifyNextEventLink } from "../data/leads"
import { CONTACT, getSpace, whatsappLink, whatsappLinkTo, type WorkshopSpace } from "../data/spaces"
import { eventDay, type PlaceId } from "./places"

export const INSTAGRAM = "https://www.instagram.com/labortulum/"
export const MAPS = CONTACT.maps
export const MAIL = `mailto:${CONTACT.email}`
export const PHONE = CONTACT.phoneDisplay

export interface PlaceLink {
  label: string
  href: string
}

const spanish = typeof navigator !== "undefined" && /^es\b/i.test(navigator.language || "")

/** el espacio del sitio (datos compartidos) con el nombre que se anuncia hoy */
function named(id: string, name: string): WorkshopSpace {
  return { ...(getSpace(id) as WorkshopSpace), name }
}

function workshop(id: "veta" | "mannno" | "contraste"): string {
  const space = getSpace(id) as WorkshopSpace
  const c = space.contact!
  return spanish ? workshopInfoLink(space)! : whatsappLinkTo(c.phoneWa, `Hi ${c.name}, I found ${space.shortName ?? space.name} on labortulum.com and would like to know more.`)
}

function opening(id: string, name: string): string {
  return spanish ? openingLink(named(id, name)) : whatsappLink(`Hi LaBor, I saw ${name} is opening soon. Please let me know when it opens.`)
}

export function generalLink(): string {
  return spanish ? infoLink() : whatsappLink("Hi LaBor, I would like to know more about the spaces: terms and availability.")
}

export function spaceLink(): string {
  return spanish ? interestLink(getSpace("pabellon-02") as WorkshopSpace) : whatsappLink("Hi LaBor, I am interested in Pabellón 02 (80 m²). I would like to know terms and availability.")
}

export function visitSpaceLink(): string {
  return spanish ? visitLink(getSpace("pabellon-02")) : whatsappLink("Hi LaBor, I would like to visit Pabellón 02 and the yard. What day and time works?")
}

function hallLink(): string {
  return spanish ? venueLink() : whatsappLink("Hi LaBor, I would like to know more about renting the hall for an event or activation. My idea: ___ (tentative date: ___).")
}

function stallLink(now: Date): string {
  const ev = nextEvent(now)
  if (spanish) return ev ? vendorLink(ev) : vendorNextEventLink()
  return whatsappLink(ev ? `Hi LaBor, I would like to bring a stall to PATIO on ${eventDay(ev)}. My brand / what I sell: ___.` : "Hi LaBor, I would like to bring a stall to the next PATIO. My brand / what I sell: ___.")
}

function nextPatioLink(): string {
  return spanish ? notifyNextEventLink() : whatsappLink("Hi LaBor, please let me know about the next PATIO.")
}

/** los enlaces de cada lugar, en orden: el primero es el principal */
export function placeLinks(id: PlaceId, now: Date = new Date()): PlaceLink[] {
  const ig = (space: string): PlaceLink[] => {
    const url = getSpace(space)?.contact?.instagram
    return url ? [{ label: "Instagram", href: url }] : []
  }
  switch (id) {
    case "veta":
      return [{ label: "Ask on WhatsApp", href: workshop("veta") }, ...ig("veta")]
    case "mannno":
      return [{ label: "Ask on WhatsApp", href: workshop("mannno") }]
    case "contraste":
      return [{ label: "Ask on WhatsApp", href: workshop("contraste") }, ...ig("contraste")]
    case "p01":
      return [{ label: "Tell me when it opens", href: opening("pabellon-01", "Comunal") }]
    case "p03":
      return [{ label: "Tell me when it opens", href: opening("pabellon-03", "Doggo Care") }]
    case "p02":
      return [
        { label: "Ask on WhatsApp", href: spaceLink() },
        { label: "Book a visit", href: visitSpaceLink() },
      ]
    case "nave":
      return [{ label: "Ask about dates", href: hallLink() }]
    case "soon":
      return []
    case "patio":
      return nextEvent(now)
        ? [
            { label: "Bring a stall", href: stallLink(now) },
            { label: "@labortulum", href: INSTAGRAM },
          ]
        : [
            { label: "Tell me about the next one", href: nextPatioLink() },
            { label: "@labortulum", href: INSTAGRAM },
          ]
  }
}

/** Google Calendar del próximo PATIO (si hay fecha) */
export function patioCalendar(now: Date = new Date()): string | null {
  const ev = nextEvent(now)
  return ev ? calendarUrl(ev) : null
}
