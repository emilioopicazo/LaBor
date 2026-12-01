import { useEffect, useMemo, useRef } from "react"
import { characterLink } from "../../data/leads"
import { profile } from "../../game/profile"
import type { Character } from "../../data/people"
import type { WorkshopSpace } from "../../data/spaces"
import { AvatarSprite } from "./AvatarSprite"

interface CharacterOverlayProps {
  character: Character
  /** el taller para el que trabaja (su WhatsApp) */
  space: WorkshopSpace
  onClose: () => void
  onViewSpace: (id: string) => void
}

/**
 * Personaje del patio (hoy: Juan, de MANNNO). Su carácter en dos líneas,
 * una de sus frases y un solo camino: escribir al taller preguntando por él.
 */
export function CharacterOverlay({ character, space, onClose, onViewSpace }: CharacterOverlayProps) {
  const short = space.shortName ?? space.name
  const wa = characterLink(space, character.ask)
  // ya lo conoces: cumple los encargos de las cartas que piden platicar con él
  const closeRef = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    profile.markMet(character.id)
    closeRef.current?.focus()
  }, [character.id])
  // una frase por apertura (no cambia mientras la hoja está abierta)
  const quote = useMemo(() => character.lines[Math.floor(Math.random() * character.lines.length)], [character])
  return (
    <div className="overlay person" role="dialog" aria-modal="true" aria-label={`${character.name} · ${space.name}`}>
      <button type="button" className="overlay__backdrop" aria-label="Cerrar" onClick={onClose} />
      <article className="overlay__panel person__panel">
        <header className="overlay__header">
          <p className="overlay__kicker">{short}</p>
          <button ref={closeRef} type="button" className="overlay__close" onClick={onClose} aria-label="Cerrar">
            ×
          </button>
        </header>

        <div className="person__hero">
          <span className="person__figure">
            <AvatarSprite avatar={character} scale={4} />
          </span>
          <div className="person__id">
            <h2 className="overlay__name person__name">
              <span>{character.name.toUpperCase()}</span>
            </h2>
            <p className="person__role">{character.role}</p>
          </div>
        </div>

        <p className="person__quote">“{quote}”</p>
        <p className="overlay__description">{character.blurb}</p>

        <div className="overlay__cta-row">
          {wa && (
            <a className="overlay__cta overlay__cta--primary overlay__cta--wa" href={wa} target="_blank" rel="noreferrer">
              {character.cta}
            </a>
          )}
          <button type="button" className="overlay__cta overlay__cta--plain" onClick={() => onViewSpace(space.id)}>
            VER FICHA DE {short}
          </button>
        </div>
        <p className="lead__legend">El mensaje llega al WhatsApp de {short}.</p>
      </article>
    </div>
  )
}
