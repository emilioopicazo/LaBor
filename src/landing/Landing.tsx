// ============================================================
// LaBor — landing.
// El plano ES el sitio: el predio en axonometría, la lista de quién
// está y una línea que une las dos cosas. De noche, PATIO.
// El videojuego tiene su propia sección, más abajo: ahí está Jugar,
// y al picarle el plano se vuelve el mapa.
//
// Dos composiciones con las mismas piezas:
//   · Sheet (≥ 1060 px): la hoja de 1440 × 900, escalada para caber.
//   · Stack (teléfono y tableta): todo en columna.
// Lo que se dice (español; inglés a elección) vive en copy.ts.
// ============================================================

import { createContext, lazy, Suspense, useCallback, useContext, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from "react"
import { AX_PHONE, AX_SHEET, makeAx } from "./ax"
import { COPY, keepLang, startLang, type Copy, type Lang } from "./copy"
import { generalLink, INSTAGRAM, MAIL, MAPS, PHONE, placeLinks } from "./links"
import { Lockup, Out, PixelLogo } from "./marks"
import { Lights, Plan } from "./Plan"
import { clearWalk, DOOR, ORDER, PIN, places as readPlaces, ticker, type Place, type PlaceId, type Spot } from "./places"
import "./landing.css"

// el juego (motor, mapa, escenas) se descarga hasta que alguien pica Jugar
const loadGame = () => import("./Game").then((m) => ({ default: m.Game }))
const Game = lazy(loadGame)
const asset = (name: string) => `${import.meta.env.BASE_URL}assets/landing/${name}`
const SPRITES = `${import.meta.env.BASE_URL}assets/characters/avatars/creativa.png`

interface Said {
  lang: Lang
  t: Copy
  setLang(lang: Lang): void
}
const SaidContext = createContext<Said>({ lang: "es", t: COPY.es, setLang: () => {} })
const useSaid = () => useContext(SaidContext)

type Facing = "front" | "back" | "right" | "left"

interface HeroState {
  sel: PlaceId | ""
  open: PlaceId | ""
  hot: PlaceId | ""
  night: boolean
  /** dónde está parado quien camina el plano */
  at: Spot
  walking: boolean
  facing: Facing
  /** cuánto dura el tramo que está caminando */
  ms: number
  game: boolean
  /** los techos se están acomodando (plano ⇄ mapa) */
  moving: boolean
}

const START: HeroState = { sel: "", open: "", hot: "", night: false, at: "ent", walking: false, facing: "left", ms: 0, game: false, moving: false }
const SPOTS = Object.keys(DOOR) as Spot[]
/** pares de puertas que se caminan en línea recta */
const DIRECT = new Set(SPOTS.flatMap((a) => SPOTS.filter((b) => a !== b && a !== "hub" && b !== "hub" && clearWalk(a, b)).map((b) => `${a}>${b}`)))

const reducedMotion = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches

/**
 * El estado de la hoja. `points` son las puertas en pantalla: si viene vacío
 * (teléfono) nadie camina y los lugares se abren al tocarlos.
 */
function useHero(points: Record<Spot, readonly [number, number]> | null) {
  const [st, setSt] = useState<HeroState>(START)
  const ref = useRef(st)
  ref.current = st
  const timers = useRef<number[]>([])
  const used = useRef(false)
  const patch = useCallback((p: Partial<HeroState>) => setSt((s) => ({ ...s, ...p })), [])
  const clear = useCallback(() => {
    timers.current.forEach((t) => window.clearTimeout(t))
    timers.current = []
  }, [])
  useEffect(() => clear, [clear])

  /** caminar hasta una puerta; si hay un edificio en medio, se pasa por el centro del patio */
  const go = useCallback(
    (to: Spot, done?: () => void) => {
      if (!points || reducedMotion()) {
        patch({ at: to, walking: false, ms: 0 })
        done?.()
        return
      }
      const from = ref.current.at
      const legs: Spot[] = from === to ? [] : from === "hub" || DIRECT.has(`${from}>${to}`) ? [to] : ["hub", to]
      let at = from
      const next = () => {
        const k = legs.shift()
        if (!k) {
          patch({ walking: false })
          done?.()
          return
        }
        const a = points[at]
        const b = points[k]
        const dx = b[0] - a[0]
        const dy = b[1] - a[1]
        const ms = Math.max(160, Math.round(Math.hypot(dx, dy) / 0.62))
        const facing: Facing = Math.abs(dx) >= Math.abs(dy) ? (dx >= 0 ? "right" : "left") : dy > 0 ? "front" : "back"
        at = k
        patch({ at: k, walking: true, ms, facing })
        timers.current.push(window.setTimeout(next, ms + 20))
      }
      next()
    },
    [points, patch],
  )

  /** elegir un lugar: se marca, alguien camina hasta ahí y el techo se abre. Otra vez: se suelta. */
  const pick = useCallback(
    (k: PlaceId, toggle = true) => {
      const s = ref.current
      if (s.game) return
      used.current = true
      clear()
      if (s.sel === k) {
        if (!toggle) return
        patch({ sel: "", open: "", night: false })
        go("ent")
        return
      }
      patch({ sel: k, open: "", night: k === "patio" })
      go(k, () => patch({ open: k }))
    },
    [clear, go, patch],
  )

  const setNight = useCallback(
    (night: boolean) => {
      const s = ref.current
      used.current = true
      if (s.game) {
        patch(night ? { night: true, sel: "patio", open: "" } : { night: false, sel: s.sel === "patio" ? "" : s.sel, open: s.open === "patio" ? "" : s.open })
        return
      }
      if (night && s.sel !== "patio") pick("patio")
      else if (!night && s.sel === "patio") pick("patio")
    },
    [patch, pick],
  )

  const setGame = useCallback(
    (on: boolean) => {
      used.current = true
      clear()
      patch({ game: on, moving: true, walking: false, ...(on ? { open: "" } : {}) })
      timers.current.push(window.setTimeout(() => patch({ moving: false }), 1700))
    },
    [clear, patch],
  )

  const setHot = useCallback((hot: PlaceId | "") => patch({ hot }), [patch])

  /** si nadie toca nada, se enseña cómo funciona con el espacio disponible */
  const demo = useCallback(
    (k: PlaceId, after: number) => {
      const t = window.setTimeout(() => {
        if (!used.current && !ref.current.sel && !document.hidden && window.scrollY < 80) {
          pick(k)
          used.current = false
        }
      }, after)
      return () => window.clearTimeout(t)
    },
    [pick],
  )

  return { st, pick, setNight, setGame, setHot, demo }
}

type Hero = ReturnType<typeof useHero>

// ------------------------------------------------------------ piezas

/** día / noche: de noche el patio es PATIO */
function Switch({ hero }: { hero: Hero }) {
  const { t } = useSaid()
  const { st, setNight } = hero
  return (
    <div className="lb-sw" role="group" aria-label={t.list.dayNight}>
      <button type="button" aria-pressed={!st.night} onClick={() => setNight(false)}>
        {t.list.day}
      </button>
      <button type="button" aria-pressed={st.night} onClick={() => setNight(true)}>
        {t.list.night}
      </button>
    </div>
  )
}

/** quién está: el nombre y lo único que hay que saber. Al elegir, su línea y a dónde escribir. */
function Legend({ places, hero, style }: { places: Record<PlaceId, Place>; hero: Hero; style?: CSSProperties }) {
  const { lang, t } = useSaid()
  const { st, pick, setHot } = hero
  return (
    <div className={`lb-lg${st.sel ? " has-sel" : ""}`} style={style}>
      <div className="lb-lg__head">
        <h2 className="lb-lg__t">{t.list.title}</h2>
        <Switch hero={hero} />
      </div>
      {ORDER.map((id, n) => {
        const p = places[id]
        const on = st.sel === id
        const links = placeLinks(lang, id)
        return (
          <div key={id} className={`lb-row${on ? " is-sel" : ""}${st.hot === id ? " is-hot" : ""}`} style={{ animationDelay: `${(0.45 + n * 0.04).toFixed(2)}s` }}>
            <button type="button" className="lb-rowh" onClick={() => pick(id)} onMouseEnter={() => setHot(id)} onMouseLeave={() => setHot("")} aria-expanded={on} aria-controls={`lb-more-${id}`}>
              <span className="lb-rm">{p.name}</span>
              <span className={`lb-rt${p.available ? " lb-rt--av" : ""}`}>{p.note}</span>
            </button>
            <div className="lb-more" id={`lb-more-${id}`}>
              <div className="lb-mi">
                {p.line}
                {links.length > 0 && (
                  <div className="lb-lks">
                    {links.map((l) => (
                      <a key={l.label} className="lb-lk" href={l.href} target="_blank" rel="noopener">
                        {l.label}
                        <Out />
                      </a>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )
      })}
      <div className="lb-lg__end" />
    </div>
  )
}

function Headline({ className = "", style }: { className?: string; style?: CSSProperties }) {
  const { t } = useSaid()
  return (
    <h1 className={`lb-h1 ${className}`} style={style}>
      {t.h1[0]} <span>{t.h1[1]}</span>
    </h1>
  )
}

function Ticker({ items }: { items: string[] }) {
  const run = (
    <span className="lb-tk__run">
      {items.map((t) => (
        <span key={t}>
          {t}
          <i aria-hidden="true" />
        </span>
      ))}
    </span>
  )
  return (
    <div className="lb-tk" role="marquee" aria-label={items.join(". ")}>
      <div className="lb-tk__move" aria-hidden="true">
        {run}
        {run}
        {run}
        {run}
      </div>
    </div>
  )
}

/**
 * El videojuego: su pantalla de inicio. Es otro universo (pixeles, placas, Handjet)
 * y por eso vive en su propia franja, con Jugar donde se entiende qué es.
 */
function GameBand({ night, onPlay, playRef, z }: { night: boolean; onPlay(): void; playRef?: RefObject<HTMLButtonElement>; z?: number }) {
  const { t } = useSaid()
  const inner = (
    <>
      <div className="lb-gs__art">
        <img className={night ? "" : "is-on"} src={asset("key-day.png")} alt={night ? "" : t.game.art} width={480} height={300} loading="lazy" decoding="async" />
        <img className={night ? "is-on" : ""} src={asset("key-night.png")} alt={night ? t.game.artNight : ""} width={480} height={300} loading="lazy" decoding="async" />
        <span className="lb-plate lb-gs__logo" aria-hidden="true">
          <PixelLogo style={{ height: "calc(var(--s) * 11px)" }} />
        </span>
      </div>
      <div className="lb-gs__dlg">
        <h2 className="lb-plate is-or lb-gs__tag" id="lb-gs-t">
          {t.game.tag}
        </h2>
        <p className="lb-gs__t">
          {t.game.text}
          <i className="lb-caret" aria-hidden="true" />
        </p>
        <button ref={playRef} type="button" className="lb-plate is-or lb-play" onClick={onPlay} onPointerEnter={() => void loadGame()} onFocus={() => void loadGame()} aria-label={t.game.playLabel}>
          <i className="lb-tri" aria-hidden="true" />
          {t.game.play}
        </button>
      </div>
    </>
  )
  return (
    <section className={`lb-gs${z === undefined ? " lb-gs--stack" : ""}`} id="juego" aria-labelledby="lb-gs-t">
      {z === undefined ? (
        inner
      ) : (
        <div className="lb-fit" style={{ height: 640 * z }}>
          <div className="lb-gs__in">{inner}</div>
        </div>
      )}
    </section>
  )
}

function Contact() {
  const { lang, t } = useSaid()
  return (
    <>
      <div className="lb-ft__col">
        <h3 className="lb-ft__k">{t.foot.visit}</h3>
        <p>
          Calle Cobá esq. Calle 12 Sur
          <br />
          La Veleta, Tulum
          <br />
          <a className="lb-u" href={MAPS} target="_blank" rel="noopener">
            {t.foot.maps}
          </a>
        </p>
      </div>
      <div className="lb-ft__col">
        <h3 className="lb-ft__k">{t.foot.write}</h3>
        <p>
          <a href={generalLink(lang)} target="_blank" rel="noopener">
            WhatsApp {PHONE}
          </a>
          <br />
          <a href={MAIL}>labortulum@gmail.com</a>
          <br />
          <a href={INSTAGRAM} target="_blank" rel="noopener">
            @labortulum
          </a>
        </p>
      </div>
    </>
  )
}

/** la última línea del pie: la marca, el otro idioma y la página de datos */
function FootEnd({ className = "", style }: { className?: string; style?: CSSProperties }) {
  const { t, setLang } = useSaid()
  return (
    <p className={`lb-ft__end ${className}`} style={style}>
      <span>LaBor Talleres</span>
      <button type="button" className="lb-ft__lang" onClick={() => setLang(t.foot.otherLang)} lang={t.foot.otherLang}>
        {t.foot.other}
      </button>
      <a href={`${import.meta.env.BASE_URL}acerca/`} lang="es" hrefLang="es">
        {t.foot.about}
      </a>
    </p>
  )
}

// ------------------------------------------------------------ escritorio: la hoja

/** `inert` todavía no está en los tipos de React 18: mientras se juega, el plano de abajo no recibe foco ni clics */
const INERT = { inert: "" } as object

/** la lista, centrada a la altura del plano: [x, y, ancho], alto del encabezado y de cada fila */
const LEGEND_X = 1084
const LEGEND_Y = 364
const LEGEND_W = 292
const HEAD_H = 42
const ROW_H = 40

function Sheet({ places, hero, z }: { places: Record<PlaceId, Place>; hero: Hero; z: number }) {
  const { lang, t } = useSaid()
  const { st, pick, setGame, setNight, setHot } = hero
  const ax = useMemo(() => makeAx(AX_SHEET), [])
  const gameNav = useRef<HTMLAnchorElement>(null)
  const waiting = useRef(0)

  // quien camina: un sprite de 16 × 28 al doble, con los pies en la puerta
  const [wx, wy] = ax.point(...DOOR[st.at])

  const leader = useMemo(() => {
    if (!st.sel) return null
    const [px, py] = ax.point(...PIN[st.sel])
    const ry = LEGEND_Y + HEAD_H + ORDER.indexOf(st.sel) * ROW_H + ROW_H / 2
    const sx = LEGEND_X - 6
    const ex = sx - 18
    return { px, py, ry, sx, ex, len: Math.hypot(px - ex, py - ry), deg: (Math.atan2(py - ry, px - ex) * 180) / Math.PI }
  }, [ax, st.sel])

  // Jugar está más abajo, en la sección del juego: la página sube a la hoja y el plano se vuelve mapa
  const play = useCallback(() => {
    void loadGame()
    window.cancelAnimationFrame(waiting.current)
    if (window.scrollY < 4) {
      setGame(true)
      return
    }
    window.scrollTo({ top: 0, behavior: reducedMotion() ? "auto" : "smooth" })
    const t0 = performance.now()
    const arrive = () => {
      if (window.scrollY < 4 || performance.now() - t0 > 1600) setGame(true)
      else waiting.current = window.requestAnimationFrame(arrive)
    }
    waiting.current = window.requestAnimationFrame(arrive)
  }, [setGame])
  useEffect(() => () => window.cancelAnimationFrame(waiting.current), [])

  const exit = useCallback(() => {
    setGame(false)
    // el foco vuelve a la hoja: al enlace del juego, que es por donde se entra
    window.setTimeout(() => gameNav.current?.focus({ preventScroll: true }), 60)
  }, [setGame])

  const cls = ["lb-hero", st.night ? "is-night" : "", st.game ? "is-game" : "", st.moving ? "is-mv" : "", st.walking ? "is-walking" : ""].filter(Boolean).join(" ")

  return (
    <>
      <div className={`lb-band${st.night ? " is-night" : ""}${st.game ? " is-game" : ""}`}>
        <img className="lb-ptx" src={asset("paper.webp")} alt="" decoding="async" />
        <div className="lb-fit" style={{ height: 900 * z }}>
          <section className={cls} aria-label={t.plan}>
            <div className="lb-ed" {...(st.game ? INERT : null)}>
              <Lockup className="lb-abs" style={{ left: 64, top: 44, fontSize: 150 }} />
              <nav className="lb-nav" aria-label={t.nav.label}>
                <button type="button" className="lb-nv" onClick={() => pick("veta", false)}>
                  {t.nav.workshops}
                </button>
                <button type="button" className="lb-nv" onClick={() => pick("nave", false)}>
                  {t.nav.events}
                </button>
                <button type="button" className="lb-nv" onClick={() => pick("patio", false)}>
                  {t.nav.patio}
                </button>
                <a ref={gameNav} className="lb-nv" href="#juego">
                  {t.nav.game}
                </a>
                <a className="lb-nv" href="#contact">
                  {t.nav.contact}
                </a>
                <button type="button" className="lb-cta" onClick={() => pick("p02", false)}>
                  {t.nav.cta}
                </button>
              </nav>
              <Headline className="lb-abs" style={{ left: 63, top: 150 }} />
              <Legend places={places} hero={hero} style={{ position: "absolute", left: LEGEND_X, top: LEGEND_Y, width: LEGEND_W }} />
            </div>

            <div className="lb-plan" style={{ "--lw": `${AX_SHEET.lw}px` } as CSSProperties} {...(st.game ? INERT : null)}>
              <Plan ax={ax} t={t} places={places} flat={st.game} sel={st.sel} open={st.open} hot={st.hot} onPick={pick} onHot={setHot} />
            </div>
            <Lights ax={ax} />

            <div className="lb-ed" {...(st.game ? INERT : null)}>
              {leader && (
                <div className="lb-ld" key={st.sel} aria-hidden="true">
                  <i className="lb-lh" style={{ left: leader.ex, top: leader.ry - 0.75, width: leader.sx - leader.ex }} />
                  <i className="lb-la" style={{ left: leader.ex, top: leader.ry - 0.75, width: leader.len, transform: `rotate(${leader.deg.toFixed(2)}deg)` }} />
                  <i className="lb-dot" style={{ left: leader.px - 4.5, top: leader.py - 4.5 }} />
                </div>
              )}
              <div className="lb-walker" data-face={st.facing} style={{ left: Math.round(wx - 16), top: Math.round(wy - 52), transitionDuration: `${st.ms}ms` }} aria-hidden="true">
                <i className="lb-walker__sh" />
                <i className="lb-walker__sp" style={{ backgroundImage: `url(${SPRITES})` }} />
              </div>
            </div>

            <div className="lb-gm" aria-hidden={!st.game}>
              <img className="lb-m lb-mA" src={asset("map-mosaic-a.png")} alt="" />
              <img className="lb-m lb-mB" src={asset("map-mosaic-b.png")} alt="" />
              <img className={`lb-m lb-mC${st.night ? "" : " is-on"}`} src={asset("map-day.png")} alt="" decoding="async" />
              <img className={`lb-m lb-mC${st.night ? " is-on" : ""}`} src={asset("map-night.png")} alt="" decoding="async" />
              {st.game && (
                <Suspense fallback={null}>
                  <Game lang={lang} t={t} places={places} night={st.night} onNight={setNight} startAt={st.at === "hub" ? "patio" : st.at} onExit={exit} layout="frame" />
                </Suspense>
              )}
            </div>
          </section>
        </div>
      </div>
      <Ticker items={ticker(lang)} />
      <GameBand night={st.night} onPlay={play} z={z} />
      <footer className="lb-ft" id="contact">
        <div className="lb-fit" style={{ height: 540 * z }}>
          <div className="lb-ft__in">
            <Lockup className="lb-abs" style={{ left: 64, top: 72, fontSize: 620 }} />
            <h2 className="lb-ft__h lb-abs" style={{ left: 760, top: 84 }}>
              {t.foot.h[0]}
              <br />
              {t.foot.h[1]}
            </h2>
            <div className="lb-ft__cols lb-abs" style={{ left: 760, top: 300 }}>
              <Contact />
            </div>
            <div className="lb-ft__rule lb-abs" style={{ left: 64, top: 470, width: 1312 }} />
            <FootEnd className="lb-abs" style={{ left: 64, top: 486, width: 1312 }} />
          </div>
        </div>
      </footer>
    </>
  )
}

// ------------------------------------------------------------ teléfono y tableta: en columna

/** el plano chico: 367 × 223 a escala .238, y se estira al ancho disponible */
const SMALL_W = 367
const SMALL_H = 223

function Stack({ places, hero }: { places: Record<PlaceId, Place>; hero: Hero }) {
  const { lang, t } = useSaid()
  const { st, pick, setGame, setNight, setHot } = hero
  const ax = useMemo(() => makeAx(AX_PHONE), [])
  const boxRef = useRef<HTMLDivElement>(null)
  const playRef = useRef<HTMLButtonElement>(null)
  const [k, setK] = useState(1)
  useEffect(() => {
    const box = boxRef.current!
    const fit = () => setK(box.clientWidth / SMALL_W)
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(box)
    return () => ro.disconnect()
  }, [])

  // al elegir en el plano, la fila abierta queda a la vista
  const choose = useCallback(
    (id: PlaceId) => {
      const was = st.sel
      pick(id)
      if (was !== id) window.setTimeout(() => document.getElementById(`lb-more-${id}`)?.parentElement?.scrollIntoView({ block: "nearest", behavior: reducedMotion() ? "auto" : "smooth" }), 80)
    },
    [pick, st.sel],
  )

  const exit = useCallback(() => {
    setGame(false)
    window.setTimeout(() => playRef.current?.focus({ preventScroll: true }), 60)
  }, [setGame])

  return (
    <>
      <div className={`lb-band lb-stack${st.night ? " is-night" : ""}`}>
        <div className="lb-s-col">
          <header className="lb-s-top">
            <Lockup style={{ fontSize: 112 }} />
            <button type="button" className="lb-cta" onClick={() => choose("p02")}>
              {t.nav.cta}
            </button>
          </header>
          <Headline className="lb-s-h1" />
          <div className="lb-s-plan" ref={boxRef} style={{ height: SMALL_H * k }}>
            <div className={`lb-hero lb-hero--small${st.night ? " is-night" : ""}`} style={{ width: SMALL_W, height: SMALL_H, transform: `scale(${k})` }}>
              <div className="lb-plan" style={{ "--lw": `${AX_PHONE.lw}px` } as CSSProperties}>
                <Plan ax={ax} t={t} places={places} bare edge={false} sel={st.sel} open="" hot={st.hot} onPick={choose} onHot={setHot} />
              </div>
            </div>
          </div>
          <Legend places={places} hero={hero} />
        </div>
      </div>
      <Ticker items={ticker(lang)} />
      <GameBand night={st.night} onPlay={() => setGame(true)} playRef={playRef} />
      <footer className="lb-ft lb-ft--stack" id="contact">
        <div className="lb-s-col">
          <Lockup className="lb-ft__logo" />
          <h2 className="lb-ft__h">
            {t.foot.h[0]}
            <br />
            {t.foot.h[1]}
          </h2>
          <div className="lb-ft__cols">
            <Contact />
          </div>
          <div className="lb-ft__rule" />
          <FootEnd />
        </div>
      </footer>
      {st.game && (
        <Suspense fallback={<div className="lb-g lb-g--full" />}>
          <Game lang={lang} t={t} places={places} night={st.night} onNight={setNight} startAt={st.sel && st.sel !== "patio" ? st.sel : "ent"} onExit={exit} layout="full" />
        </Suspense>
      )}
    </>
  )
}

// ------------------------------------------------------------ la página

function measure() {
  const vw = document.documentElement.clientWidth
  const vh = window.innerHeight
  // desde 1060 px cabe la hoja (a 0.74 de su tamaño; la letra chica se compensa en CSS)
  const wide = vw >= 1060
  // la hoja y la cinta caben enteras en la ventana (sin bajar de .85 para que la letra se lea):
  // la cinta al pie de la ventana avisa que abajo hay más (el videojuego, el contacto)
  const z = wide ? Math.min(1.7, Math.min(vw / 1440, Math.max(vh / (900 + 46), 0.85))) : 1
  return { wide, z: Math.round(z * 1000) / 1000 }
}

export function Landing(): ReactNode {
  const [fit, setFit] = useState(measure)
  useEffect(() => {
    const on = () =>
      setFit((f) => {
        const n = measure()
        return n.wide === f.wide && n.z === f.z ? f : n
      })
    window.addEventListener("resize", on)
    return () => window.removeEventListener("resize", on)
  }, [])

  // el idioma: español; quien elige inglés en el pie lo conserva en su navegador
  const [lang, setLangState] = useState<Lang>(startLang)
  const setLang = useCallback((next: Lang) => {
    keepLang(next)
    setLangState(next)
  }, [])
  const said = useMemo<Said>(() => ({ lang, t: COPY[lang], setLang }), [lang, setLang])
  useEffect(() => {
    const html = document.documentElement
    const was = html.lang
    html.lang = COPY[lang].htmlLang
    return () => {
      html.lang = was
    }
  }, [lang])

  const places = useMemo(() => readPlaces(lang), [lang])
  const points = useMemo(() => {
    if (!fit.wide) return null
    const ax = makeAx(AX_SHEET)
    const pts = {} as Record<Spot, readonly [number, number]>
    for (const k of Object.keys(DOOR) as Spot[]) pts[k] = ax.point(...DOOR[k])
    return pts
  }, [fit.wide])
  const hero = useHero(points)
  const { st, demo, pick } = hero

  // la página toma el color de la hoja (márgenes, rebote del scroll y barra del navegador)
  useEffect(() => {
    const html = document.documentElement
    html.classList.add("lb-on")
    html.classList.toggle("lb-dark", st.night)
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", st.night ? "#131314" : "#F6F5F2")
    return () => html.classList.remove("lb-on", "lb-dark")
  }, [st.night])

  // Enlace directo (para campañas): labortulum.com/#patio, /#p02, /#veta… abren ese lugar al llegar.
  // Sin enlace, en escritorio, si nadie toca nada se abre sola la fila del espacio disponible.
  const linked = useRef(false)
  useEffect(() => {
    const id = window.location.hash.slice(1) as PlaceId
    if (!linked.current && ORDER.includes(id)) {
      linked.current = true
      const t = window.setTimeout(() => pick(id, false), 500)
      return () => window.clearTimeout(t)
    }
    return !linked.current && fit.wide && !window.location.hash ? demo("p02", 1600) : undefined
  }, [fit.wide, demo, pick])

  return (
    <SaidContext.Provider value={said}>
      <main className="lb" lang={said.t.htmlLang} style={{ "--z": fit.z } as CSSProperties}>
        {fit.wide ? <Sheet places={places} hero={hero} z={fit.z} /> : <Stack places={places} hero={hero} />}
      </main>
    </SaidContext.Provider>
  )
}
