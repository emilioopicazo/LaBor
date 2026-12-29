// ============================================================
// LaBor — landing: el plano del predio en axonometría.
// Los techos son botones; el piso, los muros y la herrería son caras
// HTML. Con `flat`, techos y piso se acuestan sobre el mapa del juego.
// ============================================================

import { Fragment, type CSSProperties, type ReactNode } from "react"
import { faceStyle, type Ax, type Face } from "./ax"
import { LaBor, PatioMark } from "./marks"
import { BOXES, IRON, ROOF, STALLS, TERRACE, YARD, YARDLET, type Place, type PlaceId } from "./places"

interface PlanProps {
  ax: Ax
  places: Record<PlaceId, Place>
  /** techos y piso aplanados sobre el mapa (paso al juego) */
  flat?: boolean
  /** números en los techos en vez de nombres (teléfono) */
  numbered?: boolean
  /** textos del canto de la losa (dirección, entrada, logo) */
  edge?: boolean
  sel: PlaceId | ""
  open: PlaceId | ""
  hot: PlaceId | ""
  onPick(id: PlaceId): void
  onHot(id: PlaceId | ""): void
}

/** alto del canto de la losa */
const EDGE = 84

function Pf({ face, flat, cls = "", style, children }: { face: Face; flat?: boolean; cls?: string; style?: CSSProperties; children?: ReactNode }) {
  return (
    <div className={`lb-pf ${cls}`} style={faceStyle(face, flat, style)}>
      {children}
    </div>
  )
}

export function Plan({ ax, places, flat = false, numbered = false, edge = true, sel, open, hot, onPick, onHot }: PlanProps) {
  const out: ReactNode[] = []
  let key = 0
  const add = (node: ReactNode) => out.push(<Fragment key={key++}>{node}</Fragment>)
  const wall = (face: Face, cls = "lb-pw lb-wall") => add(<Pf face={face} cls={cls} />)

  // la losa
  add(<Pf face={ax.top(0, 0, 1020, 1220, 0)} flat={flat} cls="lb-gd" />)
  add(
    <Pf face={ax.front(0, 1020, 0, 0, EDGE)} cls="lb-pw lb-wall">
      {edge && <div className="lb-edge lb-edge--front">CALLE COBÁ ESQ. CALLE 12 SUR &nbsp;·&nbsp; LA VELETA, TULUM</div>}
    </Pf>,
  )
  add(
    <Pf face={ax.side(1020, 0, 1220, 0, EDGE)} cls="lb-pw lb-wall">
      {edge && (
        <div className="lb-edge lb-edge--side" aria-hidden="true">
          <span className="lb-edge__in">↑ ENTRANCE</span>
          <span className="lb-edge__logo">
            <LaBor title={null} style={{ height: 50 }} />
            <span>TALLERES</span>
          </span>
        </div>
      )}
    </Pf>,
  )

  // el patio: PATIO pintado en el piso
  add(
    <button
      type="button"
      className={`lb-pf lb-nl lb-yd${sel === "patio" ? " is-sel" : ""}`}
      style={faceStyle(ax.top(YARD.x0, YARD.y0, YARD.x1, YARD.y1, 0))}
      onClick={() => onPick("patio")}
      aria-label={`PATIO, ${places.patio.craft}, ${places.patio.tag}`}
      aria-pressed={sel === "patio"}
    >
      <span className="lb-pl lb-yd__m">
        <PatioMark style={{ width: 410 }} />
      </span>
    </button>,
  )

  // el patiecito de Comunal: piso, ceiba, mesitas y muros a media altura
  {
    const { x0, y0, x1, y1, gap, ceiba, tables } = YARDLET
    const hz = 24
    const th = 7
    const [cx, cy, cr] = ceiba
    add(<Pf face={ax.top(x0, y0, x1, y1, 0)} cls="lb-pw lb-dots" />)
    add(<Pf face={ax.top(cx - cr, cy - cr, cx + cr, cy + cr, 0)} cls="lb-pw lb-round" />)
    add(<Pf face={ax.top(cx - 12, cy - 12, cx + 12, cy + 12, 0)} cls="lb-pw lb-round lb-nl lb-trunk" />)
    tables.forEach(([x, y]) => add(<Pf face={ax.top(x - 11, y - 11, x + 11, y + 11, 0)} cls="lb-pw lb-round" />))
    const lowX = (xa: number, xb: number, y: number) => {
      wall(ax.front(xa, xb, y, hz, hz))
      wall(ax.side(xb, y, y + th, hz, hz))
      wall(ax.top(xa, y, xb, y + th, hz))
    }
    wall(ax.front(x0, x0 + th, y0, hz, hz))
    wall(ax.side(x0 + th, y0, y1, hz, hz))
    wall(ax.top(x0, y0, x0 + th, y1, hz))
    lowX(x0, gap[0], y0)
    lowX(gap[1], x1, y0)
  }

  // los edificios
  const seen = new Set<string>()
  for (const [id, X0, Y0, X1, Y1, Z] of BOXES) {
    const first = !seen.has(id)
    seen.add(id)
    const place = places[id]
    const [label, size, state] = ROOF[id]
    const w = X1 - X0
    const h = Y1 - Y0
    const terrace = TERRACE.of === id
    if (terrace) {
      add(<Pf face={ax.top(TERRACE.x0, TERRACE.y0, TERRACE.x1, TERRACE.y1, 0)} cls={`lb-pw lb-tr${sel === id || open === id ? " is-on" : ""}`} />)
      wall(ax.side(TERRACE.x0, TERRACE.y0, TERRACE.y1, Z, Z), "lb-pw lb-irono")
    }
    // por dentro: muros del fondo y piso con su número
    wall(ax.front(X0, X1, Y1, Z, Z), "lb-pw lb-inw")
    wall(ax.side(X0, Y0, Y1, Z, Z), "lb-pw lb-inw")
    add(
      <Pf face={ax.top(X0, Y0, X1, Y1, 0)} cls={`lb-pw lb-fl${place.available ? " is-av" : ""}`}>
        {first && (
          <span className="lb-fn" style={{ paddingTop: Math.round(h * 0.1), fontSize: Math.round(Math.min(w, h) * 0.46) }} aria-hidden="true">
            {place.n}
          </span>
        )}
      </Pf>,
    )
    // por fuera: frente (sur), costado (oriente) y techo
    wall(ax.front(X0, X1, Y0, Z, Z), IRON.has(id) ? "lb-pw lb-ironf" : "lb-pw lb-wall")
    wall(ax.side(X1, Y0, Y1, Z, Z), "lb-pw lb-wall")
    const cls = ["lb-pf", "lb-rf", `lb-rf-${id}`, place.available ? "is-av" : "", sel === id ? "is-sel" : "", open === id ? "is-open" : "", hot === id ? "is-hot" : ""].filter(Boolean).join(" ")
    add(
      <button
        type="button"
        className={cls}
        style={faceStyle(ax.top(X0, Y0, X1, Y1, Z), flat)}
        onClick={() => onPick(id)}
        onMouseEnter={() => onHot(id)}
        onMouseLeave={() => onHot("")}
        aria-label={`${place.name}, ${place.craft}, ${place.tag}`}
        aria-pressed={sel === id}
        tabIndex={first ? 0 : -1}
      >
        {numbered ? (
          <span className="lb-pl lb-rn" style={{ fontSize: Math.round(Math.min(w, h) * 0.5) }}>
            {first ? place.n : ""}
          </span>
        ) : (
          <>
            <span className="lb-pl lb-rl" style={{ fontSize: size }}>
              {label}
            </span>
            {first && state && (
              <span className="lb-pl lb-rs" style={{ fontSize: Math.round(Math.max(13, size * 0.5)) }}>
                {state}
              </span>
            )}
          </>
        )}
      </button>,
    )
    if (terrace) wall(ax.front(TERRACE.x0, TERRACE.x1, TERRACE.y0, Z, Z), "lb-pw lb-irono")
  }

  // de noche: los puestos de PATIO, una lona cada uno
  STALLS.forEach(([x, y, c], n) => {
    const delay: CSSProperties = { transitionDelay: `${(0.25 + n * 0.09).toFixed(2)}s` }
    add(<Pf face={ax.front(x, x + 64, y, 30, 30)} cls="lb-pw lb-nt lb-wall" style={delay} />)
    add(<Pf face={ax.side(x + 64, y, y + 56, 30, 30)} cls="lb-pw lb-nt lb-wall" style={delay} />)
    add(<Pf face={ax.top(x, y, x + 64, y + 56, 30)} cls={`lb-pw lb-nt ${c === "r" ? "lb-tarp-r" : "lb-tarp-p"}`} style={delay} />)
  })

  return <>{out}</>
}

/** tres tiras de luces sobre el patio, colgadas de poste a poste (solo de noche) */
export function Lights({ ax }: { ax: Ax }) {
  const bulbs: ReactNode[] = []
  let n = 0
  const strings: Array<[[number, number], [number, number]]> = [
    [
      [200, 430],
      [700, 700],
    ],
    [
      [200, 700],
      [620, 440],
    ],
    [
      [330, 880],
      [640, 430],
    ],
  ]
  for (const [[xa, ya], [xb, yb]] of strings) {
    for (let t = 1; t < 12; t++) {
      const f = t / 12
      const sag = Math.sin(Math.PI * f) * 22
      const [x, y] = ax.point(xa + (xb - xa) * f, ya + (yb - ya) * f, 58 - sag)
      n++
      bulbs.push(<i key={n} className="lb-lt" style={{ left: x - 3, top: y - 3, animationDelay: `${((n * 37) % 19) / 10}s` }} />)
    }
  }
  return (
    <div className="lb-nt lb-lts" aria-hidden="true">
      {bulbs}
    </div>
  )
}
