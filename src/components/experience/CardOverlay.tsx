import { useEffect, useRef } from "react"
import { FINAL_CARD, LIVE_CARDS, codeLink, type SecretCard } from "../../data/cards"
import { getCharacter } from "../../data/people"
import { music, useMusic } from "../../game/audio"
import { useProfile } from "../../game/profile"

interface CardOverlayProps {
  /** carta del mapa, o null para la carta final (todas encontradas) */
  card: SecretCard | null
  onClose: () => void
  /** encargo: camina hasta el personaje */
  onFind: (characterId: string) => void
}

/**
 * Una carta escondida, abierta: papel claro sobre el mundo (lo único
 * claro de la interfaz, para que se sienta como un objeto encontrado).
 * Según su tipo trae un mensaje, un encargo, la música o un enlace.
 */
export function CardOverlay({ card, onClose, onFind }: CardOverlayProps) {
  const prof = useProfile()
  const audio = useMusic()
  const found = LIVE_CARDS.filter((c) => prof.cards.includes(c.id)).length
  const total = LIVE_CARDS.length
  const missing = total - found
  const index = card ? LIVE_CARDS.findIndex((c) => c.id === card.id) + 1 : total
  const playing = audio.enabled && audio.playing
  const who = card?.meet ? getCharacter(card.meet) : undefined
  const done = !!card?.meet && prof.met.includes(card.meet)
  const title = card ? card.title : FINAL_CARD.title
  const body = card ? (done && card.doneBody ? card.doneBody : card.body) : FINAL_CARD.body
  const link = card ? card.cta : FINAL_CARD.cta
  // el foco entra a la carta (teclado y lector de pantalla), como en las fichas
  const closeRef = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    closeRef.current?.focus()
  }, [card?.id])

  return (
    <div className="popup letter" role="dialog" aria-modal="true" aria-label={`Carta: ${title}`}>
      <button type="button" className="popup__backdrop" onClick={onClose} aria-label="Cerrar" />
      <article className="letter__paper">
        <p className="letter__kicker">{card ? `CARTA ${index} DE ${total}` : "CARTA FINAL"}</p>
        <h2 className="letter__title">{title}</h2>
        <p className="letter__body">{body}</p>
        {done && <p className="letter__stamp">HECHO</p>}

        <div className="letter__actions">
          {card?.kind === "music" && (
            <button type="button" className="letter__cta" onClick={() => music.toggle()}>
              {playing ? "PAUSAR LA MÚSICA" : "PRENDER LA MÚSICA"}
            </button>
          )}
          {card?.kind === "errand" && who && !done && (
            <button type="button" className="letter__cta" onClick={() => onFind(who.id)}>
              IR CON {who.name.toUpperCase()}
            </button>
          )}
          {card?.kind === "code" && card.code && (
            <a className="letter__cta" href={codeLink(card)} target="_blank" rel="noreferrer">
              MI CÓDIGO: {card.code} · WHATSAPP
            </a>
          )}
          {link && (
            <a className="letter__cta" href={link.href} target="_blank" rel="noreferrer">
              {link.label}
            </a>
          )}
          <button ref={closeRef} type="button" className="letter__close" onClick={onClose}>
            GUARDAR CARTA
          </button>
        </div>
        <p className="letter__count">{missing > 0 ? `${found} DE ${total} ENCONTRADAS · ${missing === 1 ? "FALTA 1" : `FALTAN ${missing}`}` : "LAS TIENES TODAS"}</p>
      </article>
    </div>
  )
}
