// ============================================================
// LaBor — prueba del landing y del juego que vive dentro (Playwright).
//   npm run build && npx vite preview --port 4173 &
//   node tests/landing.mjs
// Recorre la hoja de escritorio (1440×900) y la columna de teléfono
// (390×844): la lista, el plano, día/noche, la sección del videojuego y
// Jugar, caminar, entrar a un lugar, el índice y volver. El sitio abre en
// inglés; el español se pide en el enlace (?lang=es) o se elige en el pie.
// El recorrido completo se hace en español (así se prueban los dos idiomas:
// el inglés en 4c y 4d). También lo que se publica sin JS: metadatos,
// JSON-LD y los archivos del arte.
// Variables: LABOR_URL (default http://localhost:4173), LABOR_SHOTS (carpeta de capturas, opcional)
// ============================================================
import { createRequire } from "node:module"
import fs from "node:fs"
const { chromium } = createRequire(import.meta.url)("playwright")

const URL = process.env.LABOR_URL ?? "http://localhost:4173"
const SHOTS = process.env.LABOR_SHOTS
// un día cualquiera antes del próximo PATIO (14 ene 2027) y uno sin evento anunciado
const BEFORE = "2026-12-29T12:00:00-05:00"
const AFTER = "2027-02-01T12:00:00-05:00"

const browser = await chromium.launch({ executablePath: process.env.LABOR_CHROMIUM ?? "/opt/pw-browsers/chromium" })
const results = []
const check = (name, ok, info = "") => { results.push({ name, ok: !!ok, info }); console.log(`${ok ? "PASS" : "FAIL"} ${name}${info ? " — " + info : ""}`) }
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true })

async function open({ w, h, touch = false, clock = BEFORE, lang = "en-US", ruta = "/?lang=es" }) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: touch, isMobile: touch, deviceScaleFactor: touch ? 2 : 1, timezoneId: "America/Cancun", locale: lang })
  const page = await ctx.newPage()
  const errors = []
  page.on("pageerror", (e) => errors.push(e.message))
  page.on("console", (m) => m.type() === "error" && errors.push("console: " + m.text().slice(0, 200)))
  await page.clock.setFixedTime(new Date(clock))
  await page.goto(URL + ruta, { waitUntil: "load" })
  await page.waitForSelector(".lb-lg")
  const t = {
    page, ctx, errors,
    /** el texto como se lee (respeta saltos de línea y lo oculto no cuenta) */
    text: async (sel) => ((await page.locator(sel).first().innerText()) ?? "").replace(/\s+/g, " ").trim(),
    /** la etiqueta de una fila de la lista */
    tag: async (name) => ((await t.row(name).locator(".lb-rt").textContent()) ?? "").trim(),
    waitFor: async (fn, timeout = 9000, step = 100) => { const t0 = Date.now(); while (Date.now() - t0 < timeout) { if (await fn()) return true; await page.waitForTimeout(step) } return false },
    row: (name) => page.locator(".lb-row", { has: page.locator(".lb-rm", { hasText: new RegExp(`^${name}$`) }) }),
    shot: async (name) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}-${w}x${h}.png` }) },
    /** dónde está parado quien camina (px del mapa): lo delata la placa "Entrar", que lo sigue */
    walker: () => page.evaluate(() => { const el = document.querySelector(".lb-g-in"); const s = Number(getComputedStyle(document.querySelector(".lb-g")).getPropertyValue("--s")); return el ? [parseFloat(el.style.left) / s, parseFloat(el.style.top) / s] : null }),
  }
  return t
}

// ---------- 1 · escritorio: la hoja ----------
{
  const t = await open({ w: 1440, h: 900 })
  const { page } = t
  check("hoja en español (?lang=es): titular, logo y nueve filas", (await t.text(".lb-h1")) === "Talleres alrededor de un patio. Madera, metal y plata en La Veleta, Tulum." && (await page.locator(".lb-lockup").count()) >= 2 && (await page.locator(".lb-row").count()) === 9 && (await page.evaluate(() => document.documentElement.lang)) === "es-MX")
  const sheet = await t.text(".lb")
  check("hoja: sin precios, sin naves en renta y sin emojis de flecha", !/\$\s?\d|MXN|naves\b|Nave 0\d/i.test(sheet) && !/[\u2197\u25B6]/.test(sheet), (sheet.match(/.{0,30}(\$|MXN|naves).{0,30}/i) || [""])[0])
  // solo nombres: ni números de hoja en la lista, ni en los techos, ni en el piso, ni retícula en los márgenes
  const hero = await t.text(".lb-hero")
  const numeros = hero.replace(/Pabellón 02/g, "").match(/\b0\d\b|\bSHEET\b|\bHOJA\b/gi) || []
  const techos = await page.locator(".lb-rf .lb-rl").evaluateAll((els) => els.map((el) => el.textContent.trim()))
  check("hoja: solo nombres (sin números ni estados en los techos)", numeros.length === 0 && (await page.locator(".lb-rnum, .lb-fn, .lb-rs, .lb-gr, .lb-tb").count()) === 0 && techos.join(" | ") === "VETA | VETA | Contraste | Comunal | Disponible | MANNNO | Doggo Care | Bodega | La nave", `${numeros.join(",")} · ${techos.join(" | ")}`)
  const tags = [await t.tag("Comunal"), await t.tag("Doggo Care"), await t.tag("Pabellón 02"), await t.tag("PATIO"), await t.tag("VETA")]
  check("lista: lo que hay que saber de cada quien", tags.join(" | ") === "Próxima apertura | Próxima apertura | Disponible | 14 de enero | Carpintería", tags.join(" | "))
  // sola, la hoja enseña el espacio disponible
  const demo = await t.waitFor(async () => (await t.row("Pabellón 02").locator(".lb-rowh").getAttribute("aria-expanded")) === "true", 6000)
  const wa = await t.row("Pabellón 02").locator("a").first().getAttribute("href")
  check("sola abre el espacio disponible, con WhatsApp ya escrito en español", demo && /^https:\/\/wa\.me\/525530374167\?text=/.test(wa ?? "") && decodeURIComponent(wa).includes("Hola La Bor, me interesa PABELLÓN 02"), wa ?? "")
  check("el techo del 02 se abre y sale la línea de plano", await t.waitFor(async () => (await page.locator(".lb-rf-p02.is-open").count()) === 1 && (await page.locator(".lb-ld .lb-dot").count()) === 1, 6000))
  await t.shot("hoja")
  // un taller: su WhatsApp y su Instagram
  await t.row("VETA").locator(".lb-rowh").click()
  const veta = await t.row("VETA").locator("a").evaluateAll((as) => as.map((a) => a.href))
  check("VETA: WhatsApp del taller e Instagram", veta.length === 2 && veta[0].startsWith("https://wa.me/523333507799") && veta[1].includes("instagram.com/vetatallermx"), veta.join(" | "))
  check("solo una fila abierta a la vez", (await page.locator('.lb-rowh[aria-expanded="true"]').count()) === 1)
  // un techo también elige
  await page.locator(".lb-rf-nave").click()
  check("tocar un techo abre su fila", (await t.row("La nave").locator(".lb-rowh").getAttribute("aria-expanded")) === "true")
  // noche = PATIO
  await page.locator(".lb-sw button", { hasText: "Noche" }).click()
  await page.waitForTimeout(700)
  const patio = await t.text(".lb-row.is-sel")
  check("noche: la hoja se oscurece y abre PATIO con fecha y horario", (await page.locator(".lb-band.is-night").count()) === 1 && patio.includes("Open workshop · Creative bazaar. Jueves 14 de enero, de 6:00 pm a 12:30 am.") && (await page.evaluate(() => document.documentElement.classList.contains("lb-dark"))), patio)
  await t.shot("noche")
  await page.locator(".lb-sw button", { hasText: "Día" }).click()
  check("día: vuelve el papel", await t.waitFor(async () => (await page.locator(".lb-band.is-night").count()) === 0, 3000))
  // el pie
  const foot = await page.locator(".lb-ft a").evaluateAll((as) => as.map((a) => a.getAttribute("href")))
  check("pie: Maps, WhatsApp, correo e Instagram", foot.some((h) => h.startsWith("https://maps.app.goo.gl/")) && foot.some((h) => h.startsWith("https://wa.me/525530374167")) && foot.includes("mailto:labortulum@gmail.com") && foot.some((h) => h.includes("instagram.com/labortulum")), foot.join(" | "))
  check("la hoja cabe a lo ancho", await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))

  // ---------- 2 · el videojuego: su sección, y con Jugar el plano se vuelve mapa ----------
  check("la hoja ya no trae Jugar encima: el juego tiene su sección, enlazada desde el menú", (await page.locator(".lb-hero .lb-play").count()) === 0 && (await page.locator('.lb-nav a[href="#juego"]').count()) === 1 && (await page.locator("#juego .lb-play").count()) === 1)
  await page.locator('.lb-nav a[href="#juego"]').click()
  const llega = await t.waitFor(() => page.evaluate(() => { const r = document.getElementById("juego").getBoundingClientRect(); return r.top < window.innerHeight * 0.5 && window.scrollY > 300 }), 4000)
  const arte = await page.locator("#juego .lb-gs__art img.is-on").evaluate((im) => im.decode().then(() => [im.naturalWidth, im.naturalHeight], () => [0, 0]))
  check("sección del videojuego: su dibujo, qué es y Jugar", llega && arte.join("×") === "480×300" && (await t.text("#juego .lb-gs__dlg")).startsWith("Videojuego LaBor también se camina.") && (await t.text("#juego .lb-play")) === "Jugar", `${arte} · ${await t.text("#juego .lb-gs__dlg")}`)
  await t.shot("juego-seccion")
  await page.locator("#juego .lb-play").click()
  const game = await t.waitFor(async () => (await page.locator(".lb-g").isVisible()) && (await page.locator(".lb-g").evaluate((el) => getComputedStyle(el).opacity)) === "1", 8000)
  check("Jugar: la página sube a la hoja y aparece el juego adentro", game && (await page.locator(".lb-hero.is-game").count()) === 1 && (await page.evaluate(() => window.scrollY)) === 0, `scrollY ${await page.evaluate(() => window.scrollY)}`)
  await page.waitForTimeout(400)
  const pintado = await page.locator(".lb-g-cv").evaluate((cv) => { const d = cv.getContext("2d").getImageData(0, 0, cv.width, cv.height).data; const set = new Set(); for (let i = 0; i < d.length; i += 4 * 97) set.add((d[i] << 16) | (d[i + 1] << 8) | d[i + 2]); return set.size })
  check("el mapa está dibujado (no un lienzo liso)", pintado > 20, `${pintado} colores`)
  const a = await t.walker()
  await page.keyboard.down("ArrowLeft"); await page.waitForTimeout(900); await page.keyboard.up("ArrowLeft")
  const b = await t.walker()
  check("teclado: camina", a && b && a[0] - b[0] > 30 && Math.abs(a[1] - b[1]) < 2, `${a} → ${b}`)
  await page.keyboard.down("ArrowUp"); await page.waitForTimeout(2500); await page.keyboard.up("ArrowUp")
  const c = await t.walker()
  await page.keyboard.down("ArrowUp"); await page.waitForTimeout(500); await page.keyboard.up("ArrowUp")
  const d = await t.walker()
  // contra un muro se queda donde está (libre, en medio segundo avanzaría ~20 px; se tolera 1 px de redondeo)
  check("no atraviesa los edificios", c && d && Math.abs(c[1] - d[1]) <= 1 && c[1] > 60, `${c} → ${d}`)
  // tocar el piso
  const box = await page.locator(".lb-g-cv").boundingBox()
  await page.mouse.click(box.x + box.width * 0.45, box.y + box.height * 0.62)
  await page.waitForTimeout(3500)
  const e = await t.walker()
  check("toque: camina hasta ahí", e && Math.abs(e[0] - 480 * 0.45) < 8, `${e}`)
  // un letrero lleva hasta la puerta y abre la tarjeta
  await page.locator(".lb-g-pl", { hasText: "CONTRASTE" }).click()
  const card = await t.waitFor(() => page.locator(".lb-g-dlg").isVisible(), 9000)
  const dlg = await t.text(".lb-g-dlg")
  const cta = await page.locator(".lb-g-dlg a").first().getAttribute("href")
  check("letrero: camina, entra y abre la tarjeta con su escena", card && dlg.includes("Joyería en plata") && (cta ?? "").startsWith("https://wa.me/525530374167") && (await page.locator(".lb-g-scene img").count()) === 1, dlg)
  await t.shot("juego-tarjeta")
  await page.keyboard.press("Escape")
  check("Esc cierra la tarjeta", await t.waitFor(async () => (await page.locator(".lb-g-dlg").count()) === 0, 2000))
  // el espacio en renta sale como cartel
  await page.locator(".lb-g-pl", { hasText: "Disponible" }).click()
  const poster = await t.waitFor(() => page.locator(".lb-g-paper").isVisible(), 9000)
  check("el espacio disponible: cartel con WhatsApp y visita", poster && (await t.text(".lb-g-paper")).includes("Último espacio.") && (await page.locator(".lb-g-paper a").count()) === 2, await t.text(".lb-g-paper"))
  await page.keyboard.press("Escape")
  // el índice
  await page.locator(".lb-g-hud .lb-plate", { hasText: "Índice" }).click()
  const idx = await t.text(".lb-g-index")
  check("índice: los lugares y el contacto", ["Pabellón 02", "La nave", "PATIO", "Contacto", "VETA", "MANNNO", "CONTRASTE", "Comunal", "Doggo Care"].every((n) => idx.includes(n)), idx)
  await page.locator(".lb-g-index button", { hasText: "PATIO" }).click()
  const night = await t.waitFor(async () => (await page.locator(".lb-g.is-night").count()) === 1 && (await page.locator(".lb-g-dlg").isVisible()), 12000)
  check("PATIO desde el índice: se hace de noche y abre su tarjeta", night && (await t.text(".lb-g-dlg")).includes("Jueves 14 de enero") && (await page.locator(".lb-g-dlg a", { hasText: "Agregar al calendario" }).count()) === 1, await t.text(".lb-g-dlg").catch(() => ""))
  await page.keyboard.press("Escape")
  await page.locator(".lb-g-back").click()
  check("volver al plano: el foco queda en la hoja", (await t.waitFor(async () => (await page.locator(".lb-g").count()) === 0 && (await page.locator(".lb-hero.is-game").count()) === 0, 3000)) && (await t.waitFor(() => page.evaluate(() => document.activeElement?.getAttribute("href") === "#juego"), 2000)))
  check("escritorio: sin errores JS", t.errors.length === 0, t.errors.join(" | "))
  await t.ctx.close()
}

// ---------- 3 · teléfono: en columna ----------
{
  const t = await open({ w: 390, h: 844, touch: true, lang: "es-MX" })
  const { page } = t
  check("teléfono: columna, plano sin números ni letreros y lista completa", (await page.locator(".lb-stack").count()) === 1 && (await page.locator(".lb-rf").evaluateAll((els) => els.map((el) => el.textContent.trim()).join(""))) === "" && (await page.locator(".lb-row").count()) === 9)
  check("teléfono: nada se sale a lo ancho", await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
  const objetivos = await page.locator(".lb-rowh, .lb-sw button, .lb-s-top .lb-cta, .lb-play, .lb-ft__lang, .lb-ft__end a").evaluateAll((els) => Math.min(...els.map((el) => el.getBoundingClientRect().height)))
  check("teléfono: botones de al menos 44 px de alto", objetivos >= 44, `${objetivos}`)
  await page.locator(".lb-rf-p02").tap()
  const fila = await t.waitFor(async () => (await t.row("Pabellón 02").locator(".lb-rowh").getAttribute("aria-expanded")) === "true", 3000)
  const wa = decodeURIComponent((await t.row("Pabellón 02").locator("a").first().getAttribute("href")) ?? "")
  check("teléfono: tocar el techo abre su fila y lo marca; el mensaje va en español", fila && wa.includes("Hola La Bor, me interesa PABELLÓN 02") && (await page.locator(".lb-rf-p02.is-sel").count()) === 1, wa)
  await t.shot("columna")
  await page.locator(".lb-play").tap()
  check("teléfono: el juego abre a pantalla completa", await t.waitFor(() => page.locator(".lb-g--full.is-tall").isVisible(), 6000))
  await page.waitForTimeout(600)
  const a = await t.walker()
  const box = await page.locator(".lb-g-cv").boundingBox()
  await page.touchscreen.tap(box.x + box.width * 0.2, box.y + box.height * 0.6)
  await page.waitForTimeout(2500)
  const b = await t.walker()
  check("teléfono: tocar el piso camina", a && b && Math.hypot(a[0] - b[0], a[1] - b[1]) > 15, `${a} → ${b}`)
  await page.locator(".lb-g-hud .lb-plate", { hasText: "Índice" }).tap()
  check("teléfono: el índice cabe entero", await page.locator(".lb-g-index__sheet").evaluate((el) => { const r = el.getBoundingClientRect(); return r.left >= 0 && r.right <= window.innerWidth && r.bottom <= window.innerHeight }))
  await page.locator(".lb-g-index button", { hasText: "Comunal" }).tap()
  const card = await t.waitFor(() => page.locator(".lb-g-dlg").isVisible(), 14000)
  check("teléfono: tarjeta abajo, con su acción principal a todo lo ancho", card && (await t.text(".lb-g-dlg")).includes("Panadería y café") && (await page.locator(".lb-g-dlg a.is-or").evaluate((el) => el.getBoundingClientRect().width)) > 300, await t.text(".lb-g-dlg").catch(() => ""))
  await t.shot("juego-telefono")
  await page.locator(".lb-g-acts button", { hasText: "Salir" }).tap()
  await page.locator(".lb-g-back").tap()
  check("teléfono: volver al plano", await t.waitFor(async () => (await page.locator(".lb-g").count()) === 0, 3000))
  check("teléfono: sin errores JS", t.errors.length === 0, t.errors.join(" | "))
  await t.ctx.close()
}

// ---------- 4 · sin evento anunciado: PATIO no inventa fecha ----------
{
  const t = await open({ w: 1440, h: 900, clock: AFTER })
  const tag = await t.tag("PATIO")
  const tk = (await t.page.locator(".lb-tk").getAttribute("aria-label")) ?? ""
  await t.row("PATIO").locator(".lb-rowh").click()
  const patio = await t.text(".lb-row.is-sel")
  check("sin evento: PATIO sin fecha, en la lista, la cinta y su fila", tag === "Creative bazaar" && tk.includes("Queda un espacio") && !/enero|14/.test(tk) && patio.includes("La próxima fecha se anuncia aquí") && patio.includes("Avísame del próximo"), `${patio} · ${tk.slice(0, 120)}`)
  await t.ctx.close()
}

// ---------- 4b · enlace directo de campaña ----------
{
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, timezoneId: "America/Cancun", locale: "en-US" })
  const page = await ctx.newPage()
  await page.clock.setFixedTime(new Date(BEFORE))
  await page.goto(URL + "/#patio", { waitUntil: "load" })
  await page.waitForSelector(".lb-lg")
  let ok = false
  for (let i = 0; i < 50 && !ok; i++) { ok = (await page.locator(".lb-band.is-night").count()) === 1 && (await page.locator('.lb-rowh[aria-expanded="true"] .lb-rm').textContent().catch(() => "")) === "PATIO"; if (!ok) await page.waitForTimeout(100) }
  check("enlace directo: /#patio llega de noche con PATIO abierto", ok)
  await ctx.close()
}

// ---------- 4c · el sitio abre en inglés; el español se elige en el pie, y se queda ----------
{
  const t = await open({ w: 1440, h: 900, ruta: "/" })
  const { page } = t
  const tags = [await t.tag("Comunal"), await t.tag("Pabellón 02"), await t.tag("PATIO"), await t.tag("VETA")]
  check("abre en inglés (sin pedirlo): titular, lista y techos", (await t.text(".lb-h1")) === "Workshops around a yard. Wood, metal and silver in La Veleta, Tulum." && tags.join(" | ") === "Opening soon | Available | 14 January | Wood" && (await t.text(".lb-rf-nave")) === "THE HALL" && (await page.evaluate(() => document.documentElement.lang)) === "en", `${await t.text(".lb-h1")} · ${tags.join(" | ")} · ${await t.text(".lb-rf-nave")}`)
  await t.row("Pabellón 02").locator(".lb-rowh").click()
  const wa = decodeURIComponent((await t.row("Pabellón 02").locator("a").first().getAttribute("href")) ?? "")
  check("inglés: el mensaje de WhatsApp va en inglés", wa.includes("Hi LaBor, I am interested in Pabellón 02"), wa)
  const sheet = await t.text(".lb")
  check("inglés: sin precios, sin flechas de texto y la hoja cabe a lo ancho", !/\$\s?\d|MXN/i.test(sheet) && !/[\u2197\u25B6]/.test(sheet) && (await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)))
  await t.shot("hoja-en")
  await page.locator(".lb-ft__lang", { hasText: "Español" }).click()
  check("el pie cambia el idioma", await t.waitFor(async () => (await t.text(".lb-h1")).startsWith("Talleres alrededor de un patio.") && (await page.locator(".lb-ft__lang").textContent()) === "English" && (await page.evaluate(() => document.documentElement.lang)) === "es-MX", 2000))
  await page.goto(URL + "/", { waitUntil: "load" })
  await page.waitForSelector(".lb-lg")
  check("el idioma elegido se queda para la siguiente visita", (await t.text(".lb-h1")).startsWith("Talleres alrededor de un patio."))
  await page.locator(".lb-ft__lang", { hasText: "English" }).click()
  check("y se puede volver al inglés", await t.waitFor(async () => (await t.text(".lb-h1")).startsWith("Workshops around a yard."), 2000))
  check("inglés: sin errores JS", t.errors.length === 0, t.errors.join(" | "))
  await t.ctx.close()
}

// ---------- 4d · teléfono en inglés (como abre): cabe, se toca y se juega ----------
{
  const t = await open({ w: 390, h: 844, touch: true, ruta: "/" })
  const { page } = t
  check("teléfono en inglés: columna, titular y lista completa", (await page.locator(".lb-stack").count()) === 1 && (await t.text(".lb-h1")).startsWith("Workshops around a yard.") && (await page.locator(".lb-row").count()) === 9)
  check("teléfono en inglés: nada se sale a lo ancho", await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
  const objetivos = await page.locator(".lb-rowh, .lb-sw button, .lb-s-top .lb-cta, .lb-play, .lb-ft__lang, .lb-ft__end a").evaluateAll((els) => Math.min(...els.map((el) => el.getBoundingClientRect().height)))
  check("teléfono en inglés: botones de al menos 44 px de alto", objetivos >= 44, `${objetivos}`)
  await page.locator(".lb-rf-p02").tap()
  const fila = await t.waitFor(async () => (await t.row("Pabellón 02").locator(".lb-rowh").getAttribute("aria-expanded")) === "true", 3000)
  const wa = decodeURIComponent((await t.row("Pabellón 02").locator("a").first().getAttribute("href")) ?? "")
  check("teléfono en inglés: el techo abre su fila y el mensaje va en inglés", fila && wa.includes("Hi LaBor, I am interested in Pabellón 02"), wa)
  await t.shot("columna-en")
  await page.locator(".lb-play").tap()
  check("teléfono en inglés: el juego abre a pantalla completa", await t.waitFor(() => page.locator(".lb-g--full.is-tall").isVisible(), 6000))
  await page.waitForTimeout(600)
  await page.locator(".lb-g-hud .lb-plate", { hasText: "Index" }).tap()
  check("teléfono en inglés: el índice cabe entero", await page.locator(".lb-g-index__sheet").evaluate((el) => { const r = el.getBoundingClientRect(); return r.left >= 0 && r.right <= window.innerWidth && r.bottom <= window.innerHeight }))
  await t.shot("juego-telefono-en")
  check("teléfono en inglés: sin errores JS", t.errors.length === 0, t.errors.join(" | "))
  await t.ctx.close()
}

// ---------- 5 · lo que se publica sin JS ----------
{
  const ctx = await browser.newContext()
  const get = async (ruta) => { const r = await ctx.request.get(URL + ruta); return { tipo: r.headers()["content-type"] ?? "", cuerpo: r.status() === 200 ? await r.text().catch(() => "") : "" } }
  const home = (await get("/")).cuerpo
  const ld = JSON.parse(home.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])["@graph"]
  const org = ld.find((n) => [].concat(n["@type"]).includes("Organization"))
  const eventos = ld.filter((n) => n["@type"] === "Event")
  check("JSON-LD: una oferta de pabellón (el 02), sin precios", org.makesOffer.filter((o) => /Pabellón/.test(o.name)).length === 1 && /Pabellón 02/.test(org.makesOffer[0].name) && !/"price/.test(JSON.stringify(org)))
  check("JSON-LD: el próximo PATIO termina pasada la medianoche", eventos.some((e) => e.startDate === "2027-01-14T18:00:00-05:00" && e.endDate === "2027-01-15T00:30:00-05:00"))
  check("inicio: se puede hacer zoom y trae la vista previa nueva", !/user-scalable=no|maximum-scale/.test(home) && home.includes("/og/labor-og-v4.jpg") && (await get("/og/labor-og-v4.jpg")).tipo.includes("image/jpeg"))
  const arte = ["map-day.png", "map-night.png", "map-mosaic-a.png", "map-mosaic-b.png", "key-day.png", "key-night.png", "scene-workshops.png", "scene-pavilions.png", "scene-space.png", "sheet.png", "sheet-tall.png", "paper.webp"]
  const tipos = await Promise.all(arte.map((f) => get("/assets/landing/" + f)))
  check("el arte del landing está publicado", tipos.every((t) => t.tipo.startsWith("image/")), arte.filter((_, i) => !tipos[i].tipo.startsWith("image/")).join(", "))
  const acerca = (await get("/acerca/")).cuerpo
  check("/acerca/: dice lo mismo que el landing", acerca.includes("Comunal") && acerca.includes("Doggo Care") && acerca.includes("jueves 14 de enero de 2027") && !/LA HORA|reloj de sol|RESERVADO/.test(acerca))
  await ctx.close()
}

const fails = results.filter((r) => !r.ok)
console.log(`\n${results.length - fails.length}/${results.length} OK`)
await browser.close()
process.exit(fails.length ? 1 : 0)
