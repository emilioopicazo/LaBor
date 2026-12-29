// ============================================================
// LaBor — el juego dentro del landing.
// El plano se vuelve mapa: se camina el patio (teclado, toque o
// tocando un letrero), se entra a cada lugar y se abre su tarjeta.
// Sin selector de personaje, sin misión: es otra forma de ver lo mismo
// que dice la lista. El arte (mapa de día y de noche, escenas) vive en
// public/assets/landing/.
// ============================================================

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react"
import { frameOf, makeWalker, makeWorld, step, type Facing, type Point, type Walker, type World } from "./engine"
import { generalLink, patioCalendar, placeLinks } from "./links"
import { Out, PixelLogo } from "./marks"
import { ORDER, type Place, type PlaceId } from "./places"
import { DOORS, MAP_H, MAP_W } from "./world"

export const asset = (name: string) => `${import.meta.env.BASE_URL}assets/landing/${name}`
const SPRITES = `${import.meta.env.BASE_URL}assets/characters/avatars/creativa.png`
/** cuadro de la hoja de sprites: 4 columnas (quieto, paso 1-3) × 3 renglones (frente, espalda, perfil) */
const FW = 16
const FH = 28
const ROW: Record<Facing, number> = { front: 0, back: 1, right: 2, left: 2 }
/** qué tan cerca de una puerta aparece "Walk in" */
const REACH = 13

/** letreros sobre los techos (px nativos): el centro del techo de cada lugar */
const PLATES: ReadonlyArray<{ id: PlaceId; at: Point }> = [
  { id: "veta", at: [56, 90] },
  { id: "contraste", at: [190.8, 79.2] },
  { id: "mannno", at: [56, 186.5] },
  { id: "nave", at: [266.2, 240] },
  { id: "p01", at: [354.2, 78.5] },
  { id: "p03", at: [383, 156.3] },
  { id: "p02", at: [374.3, 117.3] },
]
/** el letrero de PATIO, en medio del patio (solo de noche) */
const PATIO_AT: Point = [240, 127]

/** la escena de cada lugar: qué dibujo y hacia qué lado se encuadra */
const SCENE: Record<PlaceId, { img: string; pos: string; alt: string } | null> = {
  veta: { img: "scene-workshops.png", pos: "0% 50%", alt: "The three workshops in section: wood, metal and silver" },
  mannno: { img: "scene-workshops.png", pos: "50% 50%", alt: "The three workshops in section: wood, metal and silver" },
  contraste: { img: "scene-workshops.png", pos: "100% 50%", alt: "The three workshops in section: wood, metal and silver" },
  p01: { img: "scene-pavilions.png", pos: "0% 50%", alt: "The pavilions in section: the café, the empty space and the grooming room" },
  p03: { img: "scene-pavilions.png", pos: "100% 50%", alt: "The pavilions in section: the café, the empty space and the grooming room" },
  p02: { img: "scene-space.png", pos: "60% 50%", alt: "Pabellón 02: block walls, black steel windows and the door open" },
  nave: null,
  soon: null,
  patio: null,
}

interface GameProps {
  places: Record<PlaceId, Place>
  night: boolean
  onNight(night: boolean): void
  /** dónde aparece quien camina (viene de donde estaba en el plano) */
  startAt: PlaceId | "ent"
  onExit(): void
  /** "frame": dentro de la hoja de escritorio; "full": a pantalla completa (teléfono) */
  layout: "frame" | "full"
}

function loadImage(src: string): HTMLImageElement {
  const im = new Image()
  im.decoding = "async"
  im.src = src
  return im
}

export function Game({ places, night, onNight, startAt, onExit, layout }: GameProps) {
  const rootRef = useRef<HTMLDivElement>(null)
  const viewRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const worldRef = useRef<HTMLDivElement>(null)
  const walkInRef = useRef<HTMLButtonElement>(null)

  const [card, setCard] = useState<PlaceId | null>(null)
  const [index, setIndex] = useState(false)
  const [near, setNear] = useState<PlaceId | null>(null)
  const [moved, setMoved] = useState(false)
  const [scale, setScale] = useState(3)
  const [tall, setTall] = useState(false)
  /** escala del índice: la hoja mide 258 × 286 px nativos y tiene que caber entera */
  const [indexScale, setIndexScale] = useState(3)

  const world = useMemo<World>(() => makeWorld(night), [night])
  const walker = useRef<Walker>(makeWalker(DOORS[startAt]))
  /** a qué puerta va (para abrir su tarjeta al llegar) */
  const goal = useRef<PlaceId | null>(null)
  const live = useRef({ world, card, index, near, scale, cam: [0, 0] as [number, number], view: [MAP_W, MAP_H] as [number, number] })
  live.current.world = world
  live.current.card = card
  live.current.index = index
  live.current.near = near
  live.current.scale = scale
  const wake = useRef<() => void>(() => {})

  const images = useMemo(() => ({ day: loadImage(asset("map-day.png")), night: loadImage(asset("map-night.png")), sprites: loadImage(SPRITES) }), [])
  const nightRef = useRef(night)
  nightRef.current = night

  const paused = card !== null || index

  // ---- tamaño: cuántos px de pantalla por px del mapa y cuánto mapa cabe
  useEffect(() => {
    const view = viewRef.current!
    const fit = () => {
      const w = view.clientWidth
      const h = view.clientHeight
      // en la hoja, 3 px por px del mapa; a pantalla completa, lo que haga falta para llenarla (mínimo 2)
      const s = layout === "frame" ? 3 : Math.round(Math.max(2, h / MAP_H, w / MAP_W) * 100) / 100
      setScale(s)
      const root = rootRef.current!
      setTall(layout === "full" && root.clientHeight > root.clientWidth)
      const head = layout === "full" ? 58 : 8
      setIndexScale(Math.round(Math.min(s, (root.clientWidth - 12) / 270, (root.clientHeight - head) / 292) * 100) / 100)
      const vw = Math.min(MAP_W, Math.ceil(w / s - 0.01))
      const vh = Math.min(MAP_H, Math.ceil(h / s - 0.01))
      live.current.view = [vw, vh]
      const cv = canvasRef.current!
      if (cv.width !== vw || cv.height !== vh) {
        cv.width = vw
        cv.height = vh
      }
      const map = mapRef.current!
      map.style.width = `${vw * s}px`
      map.style.height = `${vh * s}px`
      wake.current()
    }
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(view)
    ro.observe(rootRef.current!)
    return () => ro.disconnect()
  }, [layout, tall])

  // ---- si de noche quedó parado dentro de un puesto, se mueve al punto libre más cercano
  useEffect(() => {
    const w = walker.current
    if (!world.canStand(w.x, w.y)) {
      const [x, y] = world.nearest(w.x, w.y)
      w.x = x
      w.y = y
      w.path = []
    }
    wake.current()
  }, [world])

  const openCard = useCallback(
    (id: PlaceId) => {
      setIndex(false)
      setCard(id)
      if (id === "patio") onNight(true)
    },
    [onNight],
  )

  /** caminar a un lugar y abrir su tarjeta al llegar */
  const goTo = useCallback(
    (id: PlaceId) => {
      const w = walker.current
      const door = DOORS[id]
      setIndex(false)
      setCard(null)
      if (Math.hypot(w.x - door[0], w.y - door[1]) < 3) {
        openCard(id)
        return
      }
      const path = live.current.world.route([w.x, w.y], door)
      if (!path.length) {
        // sin ruta (no debería pasar): se abre de todos modos, la información no depende de llegar
        openCard(id)
        return
      }
      w.path = path
      goal.current = id
      wake.current()
    },
    [openCard],
  )

  // ---- el ciclo: mover, cámara, dibujar. Corre solo mientras algo se mueve.
  useEffect(() => {
    const cv = canvasRef.current!
    const ctx = cv.getContext("2d")!
    const keys = new Set<string>()
    let raf = 0
    let last = 0
    let idle = 0
    let running = false

    const draw = () => {
      const st = live.current
      const w = walker.current
      const [vw, vh] = st.view
      const cx = Math.round(Math.max(0, Math.min(MAP_W - vw, w.x - vw / 2)))
      const cy = Math.round(Math.max(0, Math.min(MAP_H - vh, w.y - 12 - vh / 2)))
      st.cam = [cx, cy]
      ctx.imageSmoothingEnabled = false
      const map = nightRef.current ? images.night : images.day
      if (map.complete && map.naturalWidth) ctx.drawImage(map, -cx, -cy)
      else {
        ctx.fillStyle = "#1c211d"
        ctx.fillRect(0, 0, vw, vh)
      }
      const px = Math.round(w.x) - cx
      const py = Math.round(w.y) - cy
      ctx.fillStyle = "rgba(0,0,0,.28)"
      ctx.fillRect(px - 5, py - 1, 10, 3)
      if (images.sprites.complete && images.sprites.naturalWidth) {
        const sx = frameOf(w) * FW
        const sy = ROW[w.facing] * FH
        if (w.facing === "left") {
          ctx.save()
          ctx.translate(px, 0)
          ctx.scale(-1, 1)
          ctx.drawImage(images.sprites, sx, sy, FW, FH, -FW / 2, py - FH + 1, FW, FH)
          ctx.restore()
        } else ctx.drawImage(images.sprites, sx, sy, FW, FH, px - FW / 2, py - FH + 1, FW, FH)
      }
      const s = st.scale
      if (worldRef.current) worldRef.current.style.transform = `translate(${-cx * s}px,${-cy * s}px)`
      if (walkInRef.current) {
        walkInRef.current.style.left = `${Math.round(w.x) * s}px`
        walkInRef.current.style.top = `${(Math.round(w.y) - FH - 5) * s}px`
      }
    }

    const nearby = () => {
      const w = walker.current
      let best: PlaceId | null = null
      let bestD = REACH
      for (const id of ORDER) {
        const d = Math.hypot(w.x - DOORS[id][0], (w.y - DOORS[id][1]) * 1.4)
        if (d < bestD) {
          bestD = d
          best = id
        }
      }
      if (best !== live.current.near) setNear(best)
    }

    const tick = (now: number) => {
      const st = live.current
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      const blocked = st.card !== null || st.index
      const dir: Point = blocked
        ? [0, 0]
        : [(keys.has("ArrowRight") || keys.has("d") ? 1 : 0) - (keys.has("ArrowLeft") || keys.has("a") ? 1 : 0), (keys.has("ArrowDown") || keys.has("s") ? 1 : 0) - (keys.has("ArrowUp") || keys.has("w") ? 1 : 0)]
      if (dir[0] || dir[1]) goal.current = null
      const w = walker.current
      // quien tocó un letrero quiere llegar: hacia una puerta se camina casi al doble
      const arrived = !blocked && step(w, st.world, dt * (goal.current ? 1.9 : 1), dir)
      if (w.moving) setMoved(true)
      if (arrived && goal.current) {
        const id = goal.current
        goal.current = null
        if (Math.hypot(w.x - DOORS[id][0], w.y - DOORS[id][1]) < 6) openCard(id)
      }
      draw()
      nearby()
      idle = w.moving || w.path.length || dir[0] || dir[1] ? 0 : idle + dt
      if (idle > 0.25) {
        running = false
        return
      }
      raf = requestAnimationFrame(tick)
    }
    wake.current = () => {
      idle = 0
      if (running) return
      running = true
      last = performance.now()
      raf = requestAnimationFrame(tick)
    }

    const redraw = () => wake.current()
    images.day.addEventListener("load", redraw)
    images.night.addEventListener("load", redraw)
    images.sprites.addEventListener("load", redraw)

    const typing = (t: EventTarget | null) => t instanceof HTMLElement && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)
    const down = (e: KeyboardEvent) => {
      if (typing(e.target) || e.metaKey || e.ctrlKey || e.altKey) return
      const st = live.current
      const k = e.key.length === 1 ? e.key.toLowerCase() : e.key
      if (k === "Escape") {
        e.preventDefault()
        if (st.card !== null) setCard(null)
        else if (st.index) setIndex(false)
        else onExit()
        return
      }
      if (st.card !== null || st.index) return
      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "w", "a", "s", "d"].includes(k)) {
        e.preventDefault()
        keys.add(k)
        wake.current()
      } else if ((k === "Enter" || k === "e" || k === " ") && st.near && !(e.target instanceof HTMLButtonElement) && !(e.target instanceof HTMLAnchorElement)) {
        e.preventDefault()
        openCard(st.near)
      }
    }
    const up = (e: KeyboardEvent) => {
      keys.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key)
    }
    const blur = () => keys.clear()
    window.addEventListener("keydown", down)
    window.addEventListener("keyup", up)
    window.addEventListener("blur", blur)

    // tocar el piso: caminar hasta ahí
    const tap = (e: PointerEvent) => {
      const st = live.current
      if (st.card !== null || st.index) return
      const r = cv.getBoundingClientRect()
      const x = ((e.clientX - r.left) / r.width) * st.view[0] + st.cam[0]
      const y = ((e.clientY - r.top) / r.height) * st.view[1] + st.cam[1]
      const w = walker.current
      const path = st.world.route([w.x, w.y], [x, y])
      if (path.length) {
        w.path = path
        goal.current = null
        wake.current()
      }
    }
    cv.addEventListener("pointerdown", tap)

    wake.current()
    return () => {
      cancelAnimationFrame(raf)
      running = false
      wake.current = () => {}
      window.removeEventListener("keydown", down)
      window.removeEventListener("keyup", up)
      window.removeEventListener("blur", blur)
      cv.removeEventListener("pointerdown", tap)
      images.day.removeEventListener("load", redraw)
      images.night.removeEventListener("load", redraw)
      images.sprites.removeEventListener("load", redraw)
    }
  }, [images, onExit, openCard])

  // día / noche cambia el mapa: se vuelve a dibujar
  useEffect(() => {
    wake.current()
  }, [night, scale])

  // a pantalla completa no se desplaza la página de atrás; el foco entra al juego
  useEffect(() => {
    rootRef.current?.focus({ preventScroll: true })
    if (layout !== "full") return
    const html = document.documentElement
    const was = html.style.overflow
    html.style.overflow = "hidden"
    return () => {
      html.style.overflow = was
    }
  }, [layout])

  const closeCard = useCallback(() => {
    setCard(null)
    rootRef.current?.focus({ preventScroll: true })
    wake.current()
  }, [])

  const style = { "--s": scale } as CSSProperties
  const scene = card ? SCENE[card] : null

  return (
    <div ref={rootRef} className={`lb-g lb-g--${layout}${tall ? " is-tall" : ""}${night ? " is-night" : ""}`} style={style} tabIndex={-1} role="application" aria-label="The LaBor yard. Walk with the arrow keys or tap a place.">
      <div ref={viewRef} className="lb-g-view">
        <div ref={mapRef} className="lb-g-map">
          <canvas ref={canvasRef} className="lb-g-cv" width={MAP_W} height={MAP_H} />
          <div ref={worldRef} className="lb-g-world" aria-hidden={paused}>
            {PLATES.map(({ id, at }) => (
              <button
                key={id}
                type="button"
                className={`lb-plate lb-g-pl${places[id].available ? " is-or is-big" : ""}`}
                style={{ left: `calc(${at[0]}px * var(--s))`, top: `calc(${at[1]}px * var(--s))` }}
                onClick={() => goTo(id)}
                tabIndex={paused ? -1 : 0}
              >
                {places[id].available ? "Available" : places[id].name}
              </button>
            ))}
            {night && (
              <button type="button" className="lb-plate lb-g-pl is-or is-big" style={{ left: `calc(${PATIO_AT[0]}px * var(--s))`, top: `calc(${PATIO_AT[1]}px * var(--s))` }} onClick={() => goTo("patio")} tabIndex={paused ? -1 : 0}>
                PATIO
              </button>
            )}
            <button ref={walkInRef} type="button" className="lb-plate lb-g-pl lb-g-in" hidden={!near || paused || tall} onClick={() => near && openCard(near)}>
              Walk in
            </button>
          </div>
          {scene && (
            <div className="lb-g-scene">
              <img src={asset(scene.img)} alt={scene.alt} style={{ objectPosition: scene.pos }} />
            </div>
          )}
        </div>
      </div>

      <div className="lb-g-hud">
        {!index && (
          <>
            <button type="button" className="lb-plate lb-g-logo" onClick={onExit} aria-label="LaBor: back to the plan">
              <PixelLogo style={{ height: "calc(var(--s) * 9px)" }} />
            </button>
            <button type="button" className="lb-plate lb-g-back" onClick={onExit}>
              <i className="lb-tri lb-tri--l" aria-hidden="true" />
              {tall ? "Plan" : "Back to the plan"}
            </button>
          </>
        )}
        <span className="lb-g-gap" />
        {!index && (
          <button type="button" className="lb-plate" onClick={() => onNight(!night)} aria-pressed={night}>
            {night ? "Day" : "Night"}
          </button>
        )}
        <button type="button" className="lb-plate" onClick={() => (card ? closeCard() : setIndex((v) => !v))}>
          {card || index ? "Close" : "Index"}
        </button>
      </div>

      {!moved && !paused && !tall && (
        <div className="lb-g-hint" aria-hidden="true">
          <span className="lb-plate">Tap the yard or use the arrow keys</span>
        </div>
      )}

      {tall && !card && !index && (
        <div className="lb-g-foot">
          {near ? (
            <>
              <p className="lb-g-foot__k">{places[near].craft}</p>
              <h2 className="lb-g-foot__n">{places[near].name}</h2>
              <button type="button" className="lb-plate is-or lb-g-wide" onClick={() => openCard(near)}>
                Walk in
              </button>
            </>
          ) : (
            <p className="lb-g-foot__t">Tap the yard to walk. Tap a name to go there.</p>
          )}
        </div>
      )}

      {card && <Card place={places[card]} onClose={closeCard} poster={layout === "frame"} />}

      {index && (
        <div className="lb-g-index" role="dialog" aria-label="Index" style={{ "--s": indexScale } as CSSProperties}>
          <div className="lb-g-index__sheet" style={{ backgroundImage: `url(${asset("sheet-tall.png")})` }}>
            <ul className="lb-g-index__big">
              {(["p02", "nave", "patio"] as PlaceId[]).map((id) => (
                <li key={id}>
                  <button type="button" onClick={() => goTo(id)}>
                    <span>{places[id].name}</span>
                    <em className={places[id].available ? "is-or" : ""}>{id === "p02" ? "Last space" : id === "nave" ? "For events" : places[id].tag}</em>
                  </button>
                </li>
              ))}
              <li>
                <a href={generalLink()} target="_blank" rel="noopener">
                  <span>Contact</span>
                  <em>WhatsApp</em>
                </a>
              </li>
            </ul>
            <ul className="lb-g-index__small">
              {(["veta", "mannno", "contraste", "p01", "p03"] as PlaceId[]).map((id) => (
                <li key={id}>
                  <button type="button" onClick={() => goTo(id)}>
                    <span>{places[id].name}</span>
                    <em>{places[id].tone === "green" ? "Soon" : places[id].craft}</em>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  )
}

/** la tarjeta de un lugar. `poster`: en la hoja de escritorio, el espacio en renta sale como cartel */
function Card({ place, onClose, poster }: { place: Place; onClose(): void; poster: boolean }) {
  const links = placeLinks(place.id)
  const calendar = place.id === "patio" ? patioCalendar() : null
  const acts = useRef<HTMLDivElement>(null)
  // el foco entra a la tarjeta: primero la acción principal
  useEffect(() => {
    acts.current?.querySelector<HTMLElement>("a,button")?.focus({ preventScroll: true })
  }, [place.id])
  const actions = (
    <div className="lb-g-acts" ref={acts}>
      {links.map((l, i) => (
        <a key={l.label} className={`lb-plate${i === 0 ? " is-or" : ""}`} href={l.href} target="_blank" rel="noopener">
          {i === 0 && <i className="lb-tri" aria-hidden="true" />}
          {l.label}
          <Out />
        </a>
      ))}
      {calendar && (
        <a className="lb-plate" href={calendar} target="_blank" rel="noopener">
          Add to calendar
          <Out />
        </a>
      )}
      <button type="button" className="lb-plate" onClick={onClose}>
        Bye
      </button>
    </div>
  )
  if (place.available && poster) {
    // el único espacio en renta: su hoja, como cartel
    return (
      <div className="lb-g-card lb-g-card--sheet" role="dialog" aria-label={place.name}>
        <div className="lb-g-paper" style={{ backgroundImage: `url(${asset("sheet.png")})` }}>
          <PixelLogo style={{ height: "calc(var(--s) * 13px)", marginLeft: "auto" }} />
          <h2 className="lb-g-paper__h">
            One space
            <br />
            left.
          </h2>
          <p className="lb-g-paper__n">{place.name}</p>
          <p className="lb-g-paper__f">80 m², 45.7 inside, 33.3 terrace</p>
          {actions}
        </div>
      </div>
    )
  }
  return (
    <div className="lb-g-card" role="dialog" aria-label={place.name}>
      <div className="lb-g-dlg">
        <span className="lb-plate is-or lb-g-dlg__tag">{place.name}</span>
        <p className="lb-g-dlg__t">
          {place.line}
          <i className="lb-caret" aria-hidden="true" />
        </p>
        {actions}
      </div>
    </div>
  )
}
