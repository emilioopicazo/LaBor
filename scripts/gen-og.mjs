// ============================================================
// LaBor — imagen de vista previa (Open Graph / Twitter / WhatsApp).
//   npm run build && npx vite preview --port 4173 &
//   node scripts/gen-og.mjs            → public/og/labor-og-v3.jpg (1200×630)
// Es el sitio mismo: el logo y el plano del predio con números, tal como
// salen en el landing (composición de teléfono), sin nombres ni estados
// para que no caduque. Si cambia el plano o el logo se regenera y se le
// sube la versión al nombre del archivo (las redes guardan la imagen por
// URL: mismo nombre = siguen mostrando la vieja).
// Sin precios, sin fechas, sin nada que el dueño no haya dicho.
// ============================================================
import { createRequire } from "node:module"
import path from "node:path"
const { chromium } = createRequire(import.meta.url)("playwright")

const URL = process.env.LABOR_URL ?? "http://localhost:4173"
const OUT = path.resolve("public/og/labor-og-v3.jpg")

// La composición: logo arriba a la izquierda, plano a la derecha, dos datos abajo.
// Se dibuja a 1000 × 525 (así el sitio usa la composición de teléfono, que lleva
// números en los techos) y se captura a 1.2×: 1200 × 630.
const CSS = `
  .lb-s-top .lb-cta, .lb-s-h1, .lb-s-in, .lb-lg, .lb-s-acts, .lb-tb, .lb-tk, .lb-ft { display: none !important }
  html, body { width: 1000px; height: 525px; overflow: hidden }
  .lb-stack { position: relative; height: 525px; padding: 0 !important }
  .lb-s-col { display: block !important; max-width: none !important; margin: 0 !important }
  .lb-s-top { position: absolute; left: 54px; top: 52px }
  .lb-s-top .lb-lockup { font-size: 316px !important }
  .lb-s-plan { position: absolute !important; left: 378px; top: 100px; width: 584px; margin: 0 !important }
  .og-data { position: absolute; left: 55px; bottom: 50px; font: 600 16px/1.7 Archivo, sans-serif; letter-spacing: .16em; text-transform: uppercase; color: #1b1b1c; white-space: nowrap }
  *, *::before, *::after { animation: none !important; transition: none !important }
`

const browser = await chromium.launch({ executablePath: process.env.LABOR_CHROMIUM ?? "/opt/pw-browsers/chromium" })
const page = await browser.newPage({ viewport: { width: 1000, height: 525 }, deviceScaleFactor: 1.2 })
await page.goto(URL + "/", { waitUntil: "networkidle" })
await page.addStyleTag({ content: CSS })
await page.evaluate(() => {
  const data = document.createElement("p")
  data.className = "og-data"
  data.innerHTML = "La Veleta, Tulum<br>labortulum.com"
  document.querySelector(".lb-stack").appendChild(data)
})
await page.evaluate(() => document.fonts.ready)
await page.waitForTimeout(400)
const fonts = await page.evaluate(() => [...document.fonts].filter((f) => f.status === "loaded").map((f) => f.family))
if (!fonts.some((f) => /Archivo/.test(f))) throw new Error("no cargó Archivo: la imagen saldría con otra letra")
const right = await page.evaluate(() => Math.max(...[...document.querySelectorAll(".lb-s-plan, .og-data, .lb-lockup")].map((el) => el.getBoundingClientRect().right)))
if (right > 966) throw new Error(`algo se sale del margen derecho (${Math.round(right)} px > 966)`)
await page.screenshot({ path: OUT, type: "jpeg", quality: 90 })
await browser.close()
console.log(`${path.relative(process.cwd(), OUT)} · tipografías: ${[...new Set(fonts)].join(", ")}`)
