// ============================================================
// LaBor — marcas: el logo (LaBor + TALLERES, un solo bloque), el
// rótulo de PATIO y el logo del juego en pixeles. Son vectores: no
// dependen de que cargue la tipografía.
// ============================================================

import type { CSSProperties } from "react"

const LA =
  "M84 50H200V518H430C426 425 480 385 570 368L690 350C704 347 704 340 704 330C702 300 675 282 630 282C585 282 562 300 553 333H443C447 250 510 190 622 190C745 190 812 245 812 350V540C812 580 814 605 822 625H716C712 612 711 600 711 584C680 617 635 634 580 634C528 634 485 621 455 593V625H84ZM704 432L612 446C560 456 541 475 541 505C541 532 563 547 600 547C665 547 704 500 704 450Z"
const BOR =
  "M850 50H1094C1214 50 1278 115 1278 207C1278 262 1254 305 1207 331C1262 360 1286 410 1286 465C1286 570 1214 625 1104 625H850ZM964 153V278H1084C1134 278 1160 255 1160 215C1160 175 1134 153 1089 153ZM964 383V520H1089C1144 520 1169 495 1169 452C1169 408 1142 383 1094 383ZM1512 190C1644 190 1732 280 1732 412C1732 544 1644 634 1512 634C1380 634 1292 544 1292 412C1292 280 1380 190 1512 190ZM1513 290C1447 290 1407 335 1407 412C1407 489 1447 534 1513 534C1579 534 1619 489 1619 412C1619 335 1579 290 1513 290ZM1756 198H1860V250C1889 208 1929 194 1993 195V300C1904 292 1869 330 1869 410V625H1756Z"

/** LaBor, solo la palabra */
export function LaBor({ style, title = "LaBor" }: { style?: CSSProperties; title?: string | null }) {
  return (
    <svg viewBox="84 50 1909 584" fill="currentColor" style={{ display: "block", ...style }} {...(title ? { role: "img", "aria-label": title } : { "aria-hidden": true })}>
      <path fillRule="evenodd" d={LA} />
      <path fillRule="evenodd" d={BOR} />
    </svg>
  )
}

/**
 * El logo: LaBor cerrado con TALLERES pegado abajo. No se separa ni se deforma.
 * El tamaño lo da `font-size` del contenedor = ancho del logo (px, vw, clamp…).
 */
export function Lockup({ className = "", style }: { className?: string; style?: CSSProperties }) {
  return (
    <span className={`lb-lockup ${className}`} style={style} role="img" aria-label="LaBor Talleres">
      <LaBor title={null} style={{ width: "1em" }} />
      <span className="lb-lockup__t" aria-hidden="true">
        {"TALLERES".split("").map((l, i) => (
          <span key={i}>{l}</span>
        ))}
      </span>
    </span>
  )
}

/** PATIO: cinco formas, la O es un círculo lleno */
export function PatioMark({ style }: { style?: CSSProperties }) {
  return (
    <svg viewBox="0 -3 424 106" fill="currentColor" style={{ display: "block", ...style }} role="img" aria-label="PATIO">
      <path fillRule="evenodd" d="M0 0H46A30 30 0 0 1 46 60H31V100H0ZM31 22V38H45A8 8 0 0 0 45 22Z" />
      <path transform="translate(83 0)" d="M0 100L37 0H63L100 100H69L50 44L31 100Z" />
      <path transform="translate(184 0)" d="M0 0H88V28H59.5V100H28.5V28H0Z" />
      <path transform="translate(278 0)" d="M0 0H31V100H0Z" />
      <circle cx="371" cy="50" r="52" />
    </svg>
  )
}

// El logo del juego: LaBor en una retícula de 88 × 27. Cada renglón: "x ancho, x ancho…"
const PIXEL_ROWS = [
  "0 5,35 15",
  "0 5,35 17",
  "0 5,35 18",
  "0 5,35 19",
  "0 5,35 20",
  "0 5,35 6,49 6",
  "0 5,35 6,49 6",
  "0 5,20 10,35 6,50 5,61 9,77 5,84 4",
  "0 5,19 12,35 6,49 6,59 13,77 5,83 5",
  "0 5,18 14,35 6,49 6,58 15,77 11",
  "0 5,17 16,35 6,47 7,58 16,77 11",
  "0 5,17 6,28 5,35 19,57 7,68 7,77 11",
  "0 5,17 5,28 5,35 18,56 6,69 6,77 7",
  "0 5,28 6,35 17,56 6,70 6,77 6",
  "0 5,24 10,35 19,56 5,70 6,77 6",
  "0 5,20 14,35 19,56 5,71 5,77 5",
  "0 5,18 16,35 6,49 6,56 5,71 5,77 5",
  "0 5,17 17,35 6,50 5,56 5,71 5,77 5",
  "0 5,17 7,29 5,35 6,50 11,71 5,77 5",
  "0 5,16 6,28 6,35 6,50 5,56 5,70 6,77 5",
  "0 5,16 5,28 6,35 6,50 5,56 6,70 5,77 5",
  "0 5,16 5,28 6,35 6,48 7,57 6,69 6,77 5",
  "0 22,26 8,35 20,57 18,77 5",
  "0 34,35 19,58 16,77 5",
  "0 34,35 18,59 14,77 5",
  "0 28,29 5,35 17,60 12,77 5",
  "0 17,19 8,29 5,35 15,62 8,77 5",
]
const PIXEL_PATH = PIXEL_ROWS.map((row, y) =>
  row
    .split(",")
    .map((run) => {
      const [x, w] = run.split(" ").map(Number)
      return `M${x} ${y}h${w}v1h-${w}z`
    })
    .join(""),
).join("")

/** LaBor en pixeles (el juego) */
export function PixelLogo({ style }: { style?: CSSProperties }) {
  return (
    <svg viewBox="0 0 88 27" fill="currentColor" shapeRendering="crispEdges" style={{ display: "block", ...style }} role="img" aria-label="LaBor">
      <path d={PIXEL_PATH} />
    </svg>
  )
}

/** flecha de enlace dibujada (iOS pinta "↗" como emoji) */
export function Out() {
  return <i className="lb-out" aria-hidden="true" />
}
