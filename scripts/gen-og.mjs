// ============================================================
// LA BOR — imagen de vista previa (Open Graph / Twitter / WhatsApp).
//   node scripts/gen-og.mjs            → public/og/labor-og-v2.jpg (1200×630)
// Es una hoja HTML con la misma tipografía del sitio, capturada con
// Playwright. Si cambia lo que se ofrece, se edita TAGLINE aquí, se
// regenera y se le sube la versión al nombre del archivo (las redes
// guardan la imagen por URL: mismo nombre = siguen mostrando la vieja).
// Sin precios, sin fechas, sin nada que el dueño no haya dicho.
// ============================================================
import { createRequire } from "node:module"
import path from "node:path"
const { chromium } = createRequire(import.meta.url)("playwright")

const OUT = path.resolve("public/og/labor-og-v2.jpg")
const TAGLINE = "PABELLONES EN RENTA · TALLERES ABIERTOS · RENTA PARA EVENTOS"

const html = `<!doctype html>
<html lang="es"><head><meta charset="utf-8" />
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Archivo:wght@400;500;600;700;800;900&display=swap" />
<style>
  * { margin: 0; padding: 0; box-sizing: border-box }
  html, body { width: 1200px; height: 630px; overflow: hidden }
  body {
    position: relative;
    background-color: #141315;
    background-image: linear-gradient(rgba(255,255,255,.035) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.035) 1px, transparent 1px);
    background-size: 48px 48px;
    font-family: "Archivo", "Helvetica Neue", Helvetica, Arial, sans-serif;
    color: #ecebe9;
    text-transform: uppercase;
  }
  .bar { position: absolute; inset: 0 0 auto 0; height: 14px; background: #9a443d }
  .kicker { position: absolute; left: 80px; top: 95px; font-size: 22px; font-weight: 700; letter-spacing: .32em; color: #9a979e }
  .brand { position: absolute; left: 74px; top: 126px; font-size: 200px; line-height: 1; font-weight: 900; letter-spacing: -.012em; white-space: nowrap }
  .crafts { position: absolute; left: 80px; top: 370px; font-size: 27px; font-weight: 800; letter-spacing: .14em; white-space: nowrap }
  .tagline { position: absolute; left: 80px; top: 424px; font-size: 18px; font-weight: 700; letter-spacing: .11em; color: #86838a; white-space: nowrap }
  .address { position: absolute; left: 80px; top: 553px; font-size: 15px; font-weight: 700; letter-spacing: .14em; color: #77747b; white-space: nowrap }
  .url { position: absolute; right: 80px; top: 546px; font-size: 20px; font-weight: 800; letter-spacing: .22em; color: #b4544b; white-space: nowrap }
</style></head>
<body>
  <div class="bar"></div>
  <p class="kicker">Talleres · Tulum, QRoo.</p>
  <p class="brand">La Bor</p>
  <p class="crafts">Carpintería · Herrería · Joyería</p>
  <p class="tagline">${TAGLINE}</p>
  <p class="address">Calle Cobá esq. Calle 12 Sur · La Veleta</p>
  <p class="url">labortulum.com</p>
</body></html>`

const browser = await chromium.launch({ executablePath: process.env.LABOR_CHROMIUM ?? "/opt/pw-browsers/chromium" })
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 })
await page.setContent(html, { waitUntil: "networkidle" })
await page.evaluate(() => document.fonts.ready)
const fonts = await page.evaluate(() => [...document.fonts].filter((f) => f.status === "loaded").map((f) => f.family))
const width = await page.evaluate(() => Math.max(...[...document.querySelectorAll("p")].map((p) => p.getBoundingClientRect().right)))
if (width > 1120) throw new Error(`el texto se sale del margen derecho (${Math.round(width)} px > 1120): acorta TAGLINE`)
await page.screenshot({ path: OUT, type: "jpeg", quality: 90 })
await browser.close()
console.log(`→ ${OUT} · tipografías cargadas: ${fonts.length ? [...new Set(fonts)].join(", ") : "ninguna (se usó la de respaldo: revisar la imagen)"}`)
