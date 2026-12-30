// ============================================================
// LA BOR — prueba de humo del recorrido anterior (Phaser), que ahora
// se abre con ?classic, y de /acerca/. El landing tiene la suya:
// tests/landing.mjs. Viven en el repo para sobrevivir a reinicios del contenedor.
//   npm run build && npx vite preview --port 4173 &
//   node tests/smoke.mjs [ANCHOxALTO]      (default 390x844)
// Variables: LABOR_URL (default http://localhost:4173), LABOR_SHOTS (carpeta de capturas, opcional)
// ============================================================
import { createRequire } from "node:module"
import fs from "node:fs"
const { chromium } = createRequire(import.meta.url)("playwright")

const URL = process.env.LABOR_URL ?? "http://localhost:4173"
const SHOTS = process.env.LABOR_SHOTS ?? ""
const [vp = "390x844"] = process.argv.slice(2)
const [W, H] = vp.split("x").map(Number)
const M = 48
const GL = ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"]
// perfil como lo tiene guardado quien ya había visitado el sitio: SIN los campos nuevos (cards, met)
const PROFILE = { version: 1, avatarId: "creativa", completed: {}, seenControls: true, visited: [] }

const browser = await chromium.launch({ executablePath: process.env.LABOR_CHROMIUM ?? "/opt/pw-browsers/chromium", args: GL })
const results = []
const check = (name, ok, info = "") => { results.push({ name, ok: !!ok, info }); console.log(`${ok ? "PASS" : "FAIL"} ${name}${info ? " — " + info : ""}`) }
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true })

async function open({ seen = true, clock = null } = {}) {
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, hasTouch: true, isMobile: true, deviceScaleFactor: 2, timezoneId: "America/Cancun", locale: "es-MX" })
  const page = await ctx.newPage()
  const errors = []
  page.on("pageerror", (e) => errors.push(e.message))
  page.on("console", (m) => m.type() === "error" && errors.push("console: " + m.text().slice(0, 200)))
  if (clock) await page.clock.setFixedTime(new Date(clock))
  if (seen) await page.addInitScript((p) => { localStorage.setItem("labor.profile.v1", JSON.stringify(p)); localStorage.setItem("labor.intro.v2", "1") }, PROFILE)
  await page.goto(URL + "/?classic", { waitUntil: "domcontentloaded" })
  const api = {
    page, ctx, errors,
    waitFor: async (fn, timeout = 12000, step = 100) => { const t0 = Date.now(); while (Date.now() - t0 < timeout) { if (await fn()) return true; await page.waitForTimeout(step) } return false },
    state: () => page.evaluate(() => window.__LABOR__?.getState() ?? null),
    canStand: (x, y) => page.evaluate(([x, y]) => window.__LABOR__.canStand(x, y), [x, y]),
    teleport: async (x, y, wait = 700) => { await page.evaluate(([x, y]) => window.__LABOR__.game.scene.getScene("overworld").teleport(x, y), [x, y]); await page.waitForTimeout(wait) },
    goTo: (id) => page.evaluate((id) => window.__LABOR__.game.scene.getScene("overworld").goTo(id), id),
    tap: async (sel) => { const loc = page.locator(sel).first(); await loc.scrollIntoViewIfNeeded(); const b = await loc.boundingBox({ timeout: 5000 }); await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2) },
    shot: async (name) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}-${vp}.png` }) },
    sheet: async () => { await api.waitFor(() => page.locator(".overlay__panel").isVisible(), 20000); await page.waitForTimeout(600); return (await page.locator(".overlay__panel").textContent()) ?? "" },
    closeSheet: async () => { await api.tap(".overlay__close"); await page.waitForTimeout(450) },
    enter: async () => { await page.waitForTimeout(700); await page.mouse.click(60, 120); await api.waitFor(() => page.locator(".hud").isVisible(), 25000); await api.waitFor(async () => (await api.state()) !== null, 10000); await page.waitForTimeout(1400) },
  }
  return api
}

// ---------- 1 · intro (primera visita) ----------
{
  const t = await open({ seen: false })
  await t.page.waitForTimeout(2400)
  const plan = (await t.page.locator(".plan").textContent()) ?? ""
  check("intro: plano y sin precios/fechas/obra", (await t.page.locator(".plan__svg").count()) === 1 && !/\$|NOV|EN OBRA/i.test(plan))
  const intro = (await t.page.locator(".entrance").textContent()) ?? ""
  check("intro: un solo letrero de eventos, sin naves", plan.includes("RENTA PARA EVENTOS") && !/NAVE/i.test(intro) && intro.includes("PABELLONES · EVENTOS"), intro.replace(/\s+/g, " ").slice(0, 220))
  check("intro: estados en el plano (2 por abrir, 1 reservado)", (plan.match(/POR ABRIR/g) || []).length === 2 && (plan.match(/RESERVADO/g) || []).length === 1, plan.replace(/\s+/g, " ").slice(0, 160))
  await t.shot("intro")
  await t.page.locator(".plan__enter").click()
  check("selector tras ENTRAR", await t.waitFor(() => t.page.locator(".selector").isVisible(), 8000))
  await t.tap(".selector__confirm")
  check("HUD visible (primera visita)", await t.waitFor(() => t.page.locator(".hud").isVisible(), 25000))
  check("sin errores JS (primera visita)", t.errors.length === 0, t.errors.join(" | "))
  await t.ctx.close()
}

// ---------- 2 · mundo ----------
const t = await open()
await t.enter()
let st = await t.state()
check("carga sin errores", t.errors.length === 0, t.errors.join(" | "))
check("sin balizas", st.beacons.length === 0)
const ids = st.interactables.map((i) => i.id)
check("interiores sin botón de puerta; cerrados con puerta", !ids.includes("pabellon-02-door") && !ids.includes("pabellon-04-door") && ids.includes("pabellon-01-door") && ids.includes("pabellon-03-door"), ids.join(","))
check("techos de interiores registrados", ["pabellon-04", "pabellon-02", "nave"].every((k) => st.roofs.some((r) => r.key === k && r.alpha === 1)) && !st.roofs.some((r) => r.key === "pabellon-03"), JSON.stringify(st.roofs))
check("nave: un solo letrero (sin módulos NAVE 01–03)", ids.includes("nave-info") && !ids.some((i) => /^nave-0\d/.test(i)) && st.interactables.find((i) => i.id === "nave-info").action === "MÁS INFO", ids.filter((i) => i.startsWith("nave")).join(","))
// con un PATIO anunciado hay dos personas montando el bazar; lo que no debe volver es la obra
check("sin obra ni albañiles", !st.npcs.some((n) => n.worker) && st.workers === undefined, JSON.stringify(st.npcs))
await t.shot("ingreso")

// geometría
check("P02 y P04 se pisan por dentro", (await t.canStand(28 * M, 14.8 * M)) && (await t.canStand(8.5 * M, 8.4 * M)))
check("P03 cerrado (por abrir)", !(await t.canStand(31.4 * M, 21.5 * M)) && !(await t.canStand(28.6 * M, 19 * M)))
check("P01 y CONTRASTE cerrados", !(await t.canStand(28 * M, 8 * M)) && !(await t.canStand(14.5 * M, 8 * M)))
check("calle caminable y con límite", (await t.canStand(37 * M, 20 * M)) && !(await t.canStand(40 * M, 20 * M)))
check("muro este de P02 cerrado", !(await t.canStand(34.9 * M, 14.8 * M)))
check("nave abierta al patio en todo el frente", (await t.canStand(8.5 * M, 29.9 * M)) && (await t.canStand(13 * M, 29.9 * M)) && (await t.canStand(24 * M, 29.9 * M)) && (await t.canStand(30 * M, 29.9 * M)))
check("nave: muro sur bloquea", !(await t.canStand(20 * M, 42.09 * M)))

// zoom
const z0 = st.camera.userZoom
await t.tap(".zoom__button >> nth=0"); await t.page.waitForTimeout(400)
st = await t.state()
check("zoom + acerca", st.camera.userZoom > z0, `${z0} → ${st.camera.userZoom}`)
await t.tap(".zoom__button >> nth=1"); await t.page.waitForTimeout(250); await t.tap(".zoom__button >> nth=1"); await t.page.waitForTimeout(400)
st = await t.state()
const saved = await t.page.evaluate(() => JSON.parse(localStorage.getItem("labor.profile.v1")).zoom)
check("zoom − aleja y se guarda", st.camera.userZoom < 1 && Math.abs(saved - st.camera.userZoom) < 0.001, `${st.camera.userZoom}`)
await t.shot("zoom-alejado")
await t.tap(".zoom__button >> nth=0"); await t.page.waitForTimeout(400)

// P02 disponible
await t.teleport(28 * M, 14.8 * M, 1000)
st = await t.state()
check("P02: dentro y techo transparente", st.inside.spaceId === "pabellon-02" && (st.roofs.find((r) => r.key === "pabellon-02")?.alpha ?? 1) < 0.12, JSON.stringify(st.inside))
check("sin aviso al entrar", (await t.page.locator(".toast").count()) === 0)
await t.shot("p02-dentro")
await t.goTo("pabellon-02-info")
let txt = await t.sheet()
check("ficha P02: disponible, ME INTERESA, sin precio", txt.includes("ESPACIO DISPONIBLE") && txt.includes("ME INTERESA") && !txt.includes("$") && !/BAÑO|SUBDIVISI|SALIDA PROPIA/i.test(txt))
check("ficha P02: escasez real", txt.includes("QUEDA 1 PABELLÓN DISPONIBLE · 1 RESERVADO · 2 POR ABRIR"), txt.replace(/\s+/g, " ").slice(0, 200))
await t.shot("ficha-p02")
await t.closeSheet()

// P04 reservado (se recorre)
await t.teleport(8.5 * M, 8.4 * M, 1000)
st = await t.state()
check("P04: se entra y el techo se abre", st.inside.spaceId === "pabellon-04" && (st.roofs.find((r) => r.key === "pabellon-04")?.alpha ?? 1) < 0.12)
await t.goTo("pabellon-04-info")
txt = await t.sheet()
check("ficha P04: reservado + lista de espera", txt.includes("RESERVADO · LISTA DE ESPERA") && txt.includes("AVISARME SI SE LIBERA") && txt.includes("VER 1 ESPACIO DISPONIBLE") && !txt.includes("ME INTERESA") && !txt.includes("$"), txt.replace(/\s+/g, " ").slice(0, 300))
await t.shot("ficha-p04")
await t.closeSheet()

// P01 y P03 por abrir
for (const id of ["pabellon-01", "pabellon-03"]) {
  await t.teleport(20 * M, 20 * M, 300)
  await t.goTo(`${id}-door`)
  txt = await t.sheet()
  check(`ficha ${id}: próxima apertura, sin obra/fecha/precio`, txt.includes("PRÓXIMA APERTURA") && txt.includes("AVISARME CUANDO ABRA") && !txt.includes("ME INTERESA") && !/EN OBRA|NOVIEMBRE|\$/.test(txt), txt.replace(/\s+/g, " ").slice(0, 160))
  if (id === "pabellon-01") await t.shot("ficha-p01")
  await t.closeSheet()
}

// nave + carpa
await t.teleport(970, 1727, 1000)
st = await t.state()
check("nave: bajo la carpa, doble techo transparente", st.inside.spaceId === "nave" && st.inside.underTent && (st.roofs.find((r) => r.key === "nave")?.alpha ?? 1) < 0.12 && st.tentAlpha < 0.2)
await t.shot("nave-carpa")
// tocar el letrero del techo desde el patio (pastilla MÁS INFO y título) camina a la placa y abre la ficha
{
  const info = st.interactables.find((i) => i.id === "nave-info")
  const toScreen = ([wx, wy]) => t.page.evaluate(([wx, wy]) => { const c = window.__LABOR__.game.scene.getScene("overworld").cameras.main; const r = document.querySelector("canvas").getBoundingClientRect(); return { x: r.left + (wx - c.worldView.x) * c.zoom, y: r.top + (wy - c.worldView.y) * c.zoom } }, [wx, wy])
  for (const [nombre, dy] of [["la pastilla MÁS INFO", 0], ["el título", -60]]) {
    // parado en el frente de la nave, todavía afuera (en horizontal solo se ven ~140 px de mundo hacia abajo)
    // (a un lado del tablero de EVENTOS, que estorba justo enfrente)
    await t.teleport(info.x - 130, 29.5 * M, 900)
    st = await t.state()
    const p = await toScreen([info.x, info.y + dy])
    const visible = p.x > 8 && p.x < W - 8 && p.y > 8 && p.y < H - 8
    await t.page.touchscreen.tap(p.x, p.y)
    const abre = await t.waitFor(() => t.page.locator(".overlay__panel").isVisible(), 12000)
    const hoja = abre ? ((await t.page.locator(".overlay__panel").textContent()) ?? "") : ""
    check(`nave: tocar ${nombre} del techo abre la ficha`, visible && st.inside.spaceId === null && abre && hoja.includes("RENTA PARA") && hoja.includes("MÁS INFO · WHATSAPP"), `pantalla ${Math.round(p.x)},${Math.round(p.y)} · ${hoja.slice(0, 60)}`)
    if (nombre.includes("pastilla")) await t.shot("nave-techo")
    if (abre) { await t.page.waitForTimeout(500); await t.closeSheet() }
  }
}
// la nave ya no se renta por módulos: un letrero "MÁS INFO" abre la ficha de renta para eventos
{
  const info = st.interactables.find((i) => i.id === "nave-info")
  await t.teleport(info.x + 10, info.y + 34, 800)
  st = await t.state()
  const btn = ((await t.page.locator(".action__button").textContent()) ?? "").trim()
  check("nave: junto al letrero aparece MÁS INFO", st.current?.id === "nave-info" && btn.includes("MÁS INFO"), `${st.current?.id} · ${btn}`)
  await t.shot("nave-letrero")
  await t.tap(".action__button")
  txt = await t.sheet()
  const wa = await t.page.locator(".overlay__panel a.overlay__cta--wa").first().getAttribute("href")
  check("ficha de la nave: renta para eventos, MÁS INFO y contacto", txt.includes("RENTA PARA") && txt.includes("EVENTOS") && txt.includes("activaciones") && txt.includes("MÁS INFO · WHATSAPP") && txt.includes("+52 55 3037 4167") && wa.includes("wa.me/525530374167") && decodeURIComponent(wa).includes("evento"), txt.replace(/\s+/g, " ").slice(0, 240))
  check("ficha de la nave: sin módulos, medidas, usos ni precios", !/NAVE 0|MÓDULO|M²|\$|ME INTERESA|PARA QUÉ LO USARÍAS|DISPONIBLE|QUEDA/i.test(txt), txt.replace(/\s+/g, " ").slice(0, 240))
  await t.shot("ficha-nave")
  await t.closeSheet()
}

// ---------- 3 · Juan ----------
await t.teleport(20 * M, 20 * M, 300)
st = await t.state()
check("Juan y Adrián existen y no hablan de lejos", !!st.characters.juan && !!st.characters.adrian && !st.characters.juan.talking && !st.characters.adrian.talking && ids.includes("juan") && ids.includes("adrian"), JSON.stringify(st.characters))
const j0 = st.characters.juan
// hace pausas en cada parada de su ronda: se le da hasta 8 s para moverse
let jMoved = 0
for (let i = 0; i < 16 && jMoved <= 20; i++) {
  await t.page.waitForTimeout(500)
  st = await t.state()
  jMoved = Math.hypot(st.characters.juan.x - j0.x, st.characters.juan.y - j0.y)
}
check("Juan camina su ronda", jMoved > 20, `${j0.x},${j0.y} → ${st.characters.juan.x},${st.characters.juan.y}`)
await t.teleport(st.characters.juan.x + 62, st.characters.juan.y + 14, 700)
st = await t.state()
const line1 = st.characters.juan.line
check("Juan se detiene y habla al acercarte", st.characters.juan.talking && st.characters.juan.bubbleAlpha === 1 && line1.length > 8, JSON.stringify(st.characters.juan))
const jx = st.characters.juan.x
await t.page.waitForTimeout(900)
st = await t.state()
check("Juan se queda quieto mientras platica", st.characters.juan.x === jx && st.current?.id === "juan", JSON.stringify(st.current))
check("botón HABLAR junto a Juan", ((await t.page.locator(".action__button").textContent()) ?? "").includes("HABLAR"))
await t.shot("juan-patio")
await t.tap(".action__button")
txt = await t.sheet()
const wa = await t.page.locator(".overlay__panel a.overlay__cta--wa").getAttribute("href")
check("ficha de Juan: carácter + WhatsApp de MANNNO", txt.includes("JUAN") && txt.includes("MANNNO") && txt.includes("todo lo resuelve") && txt.includes("PREGUNTAR POR JUAN") && (await t.page.locator(".person__quote").count()) === 1 && wa.includes("wa.me/523312663462") && decodeURIComponent(wa).includes("Juan") && !txt.includes("$"), wa)
await t.shot("ficha-juan")
await t.closeSheet()
await t.teleport(20 * M, 20 * M, 900)
st = await t.state()
check("Juan sigue su ronda cuando te vas", st.characters.juan.talking === false && st.characters.juan.bubbleAlpha === 0)
await t.teleport(st.characters.juan.x + 62, st.characters.juan.y + 14, 700)
st = await t.state()
check("Juan dice otra frase la siguiente vez", st.characters.juan.talking && st.characters.juan.line !== line1, `${line1} → ${st.characters.juan.line}`)

// ---------- 3b · Adrián (CONTRASTE) ----------
st = await t.state()
await t.teleport(st.characters.adrian.x + 60, st.characters.adrian.y + 16, 800)
st = await t.state()
check("Adrián se detiene y saluda", st.characters.adrian.talking && st.characters.adrian.bubbleAlpha === 1 && st.current?.id === "adrian", JSON.stringify(st.characters.adrian))
await t.shot("adrian-patio")
await t.tap(".action__button")
txt = await t.sheet()
const waA = await t.page.locator(".overlay__panel a.overlay__cta--wa").getAttribute("href")
check("ficha de Adrián: socio de CONTRASTE + WhatsApp de CONTRASTE", txt.includes("ADRIÁN") && txt.includes("CONTRASTE · socio") && waA.includes("wa.me/525530374167") && decodeURIComponent(waA).includes("Adrián"), waA)
await t.closeSheet()

// ---------- 3c · cartas escondidas ----------
st = await t.state()
check("5 cartas en el mapa, sin leer", st.cards.length === 5 && st.cards.every((c) => !c.read), JSON.stringify(st.cards.map((c) => c.id)))
const readCard = async (id) => { const c = (await t.state()).cards.find((k) => k.id === id); await t.teleport(c.x + 24, c.y + 18, 700); return (await t.state()).current?.id }
check("junto a la carta aparece LEER", (await readCard("arbol")) === "card-arbol" && ((await t.page.locator(".action__button").textContent()) ?? "").includes("LEER"))
await t.shot("carta-en-el-piso")
await t.tap(".action__button")
await t.waitFor(() => t.page.locator(".letter__paper").isVisible(), 5000); await t.page.waitForTimeout(500)
txt = (await t.page.locator(".letter__paper").textContent()) ?? ""
check("carta abierta: título, cuenta y guardado en perfil", txt.includes("LA ENCONTRASTE") && txt.includes("CARTA 1 DE 5") && txt.includes("1 DE 5 ENCONTRADAS") && (await t.page.evaluate(() => JSON.parse(localStorage.getItem("labor.profile.v1")).cards)).includes("arbol"), txt.slice(0, 140))
await t.shot("carta-abierta")
await t.tap(".letter__close"); await t.page.waitForTimeout(500)
st = await t.state()
check("carta leída queda atenuada en el piso", st.cards.find((c) => c.id === "arbol").read === true)
// música
await readCard("musica"); await t.tap(".action__button")
await t.waitFor(() => t.page.locator(".letter__paper").isVisible(), 5000); await t.page.waitForTimeout(400)
check("carta de música: botón para prenderla", ((await t.page.locator(".letter__paper").textContent()) ?? "").includes("PRENDER LA MÚSICA"))
await t.tap(".letter__cta"); await t.page.waitForTimeout(400)
await t.tap(".letter__close"); await t.page.waitForTimeout(400)
// encargo: ya platicaste con Juan en la sección anterior
await readCard("encargo-juan"); await t.tap(".action__button")
await t.waitFor(() => t.page.locator(".letter__paper").isVisible(), 5000); await t.page.waitForTimeout(400)
txt = (await t.page.locator(".letter__paper").textContent()) ?? ""
check("encargo: ya conoces a Juan → HECHO", txt.includes("ENCARGO") && txt.includes("HECHO") && txt.includes("Ya conoces a Juan"), txt.slice(0, 160))
await t.tap(".letter__close"); await t.page.waitForTimeout(400)

// ---------- 4 · controles ----------
await t.teleport(30 * M, 27 * M)
st = await t.state()
const before = { ...st.player }
await t.page.touchscreen.tap(W * 0.25, H * 0.62)
await t.page.waitForTimeout(1200)
st = await t.state()
check("tap-to-walk en la mitad izquierda", Math.hypot(st.player.x - before.x, st.player.y - before.y) > 20)
const zb = st.camera.userZoom
await t.page.evaluate(({ W, H }) => {
  const canvas = document.querySelector("canvas")
  const mk = (id, x, y) => new Touch({ identifier: id, target: canvas, clientX: x, clientY: y, pageX: x, pageY: y, radiusX: 2, radiusY: 2, force: 1 })
  const fire = (type, touches) => canvas.dispatchEvent(new TouchEvent(type, { touches, targetTouches: touches, changedTouches: touches, bubbles: true, cancelable: true }))
  const cx = W * 0.7, cy = H * 0.5
  fire("touchstart", [mk(11, cx - 40, cy), mk(12, cx + 40, cy)])
  return new Promise((res) => { let k = 0; const iv = setInterval(() => { k++; const d = 40 + k * 12; fire("touchmove", [mk(11, cx - d, cy), mk(12, cx + d, cy)]); if (k >= 8) { clearInterval(iv); fire("touchend", []); res(true) } }, 30) })
}, { W, H })
await t.page.waitForTimeout(500)
st = await t.state()
check("pellizco acerca", st.camera.userZoom > zb + 0.1, `${zb} → ${st.camera.userZoom}`)

// ---------- 5 · menú ----------
await t.tap(".hud__menu-button"); await t.waitFor(() => t.page.locator(".menu__panel").isVisible(), 3000); await t.page.waitForTimeout(600)
txt = (await t.page.locator(".menu__panel").textContent()) ?? ""
check("menú: estados y sin precios", txt.includes("ESPACIOS") && txt.includes("80 M² · DISPONIBLE") && txt.includes("42 M² · RESERVADO") && (txt.match(/PRÓXIMA APERTURA/g) || []).length === 2 && !/\$|EN OBRA|NOV/.test(txt), txt.slice(0, 260))
check("menú: la nave es un solo renglón de eventos", txt.includes("RENTA PARA EVENTOSMÁS INFO") && !/NAVE 0|117 M²|95 M²/.test(txt) && (txt.match(/M² · DISPONIBLE/g) || []).length === 1, txt.slice(0, 260))
check("menú: cartas encontradas y música desbloqueada por la carta", txt.includes("CARTAS · 3 DE 5") && txt.includes("PRENDE LA MÚSICA") && !txt.includes("SE DESBLOQUEA AL TERMINAR"), txt.slice(txt.indexOf("CARTAS"), txt.indexOf("CARTAS") + 160))
await t.shot("menu")
await t.tap(".menu__close"); await t.page.waitForTimeout(300)
check("sin errores JS al final del recorrido", t.errors.length === 0, t.errors.join(" | "))
await t.ctx.close()

// ---------- 5b · cartas: se llega caminando a todas, carta final, IR CON JUAN, techos al volver de un cuarto ----------
{
  const c = await open(); await c.enter()
  let s = await c.state()
  const ids = s.cards.map((k) => k.id)
  const abiertas = []
  for (const id of ids) {
    // desde el ingreso, por ruta real: al llegar se abre sola (LEER)
    await c.teleport(32.7 * M, 27.35 * M, 400)
    await c.goTo(`card-${id}`)
    if (await c.waitFor(() => c.page.locator(".letter__paper").isVisible(), 20000)) {
      abiertas.push(id)
      await c.page.waitForTimeout(350)
      await c.tap(".letter__close"); await c.page.waitForTimeout(350)
    }
  }
  check("se llega caminando a todas las cartas y se abren", abiertas.length === ids.length && ids.length === 5, `abiertas: ${abiertas.join(",")} de ${ids.join(",")}`)
  // carta final en el menú
  await c.tap(".hud__menu-button"); await c.waitFor(() => c.page.locator(".menu__panel").isVisible(), 3000); await c.page.waitForTimeout(500)
  let m = (await c.page.locator(".menu__panel").textContent()) ?? ""
  check("menú con todas las cartas: 5 DE 5 y carta final", m.includes("CARTAS · 5 DE 5") && m.includes("LAS TIENES TODAS") && m.includes("CARTA FINAL"), m.slice(m.indexOf("CARTAS"), m.indexOf("CARTAS") + 200))
  // IR CON JUAN desde lejos (el visitante quedó en la última carta; Juan sigue en su ronda)
  await c.page.locator(".menu__item", { hasText: "ENCARGO" }).first().click()
  await c.waitFor(() => c.page.locator(".letter__paper").isVisible(), 5000); await c.page.waitForTimeout(400)
  s = await c.state()
  const lejos = Math.hypot(s.player.x - s.characters.juan.x, s.player.y - s.characters.juan.y)
  await c.page.locator(".letter__cta", { hasText: "IR CON JUAN" }).click()
  const fichaJuan = await c.waitFor(async () => (await c.page.locator(".person__panel").isVisible()) && ((await c.page.locator(".person__panel").textContent()) ?? "").includes("JUAN"), 25000)
  s = await c.state()
  const cerca = Math.hypot(s.player.x - s.characters.juan.x, s.player.y - s.characters.juan.y)
  check("IR CON JUAN desde lejos: llega y abre su ficha, sin encimarse", fichaJuan && lejos > 400 && cerca > 30 && cerca < 92, `de ${Math.round(lejos)} px a ${Math.round(cerca)} px`)
  if (fichaJuan) { await c.closeSheet() }
  check("encargo cumplido al platicar con Juan", (await c.page.evaluate(() => JSON.parse(localStorage.getItem("labor.profile.v1")).met)).includes("juan"))
  // entrar a un taller y volver: los techos del patio se vuelven a dibujar
  await c.page.evaluate(() => window.__LABOR__.game.scene.getScene("overworld").enterRoom("veta-room"))
  const enCuarto = await c.waitFor(async () => { const k = await c.state(); return !!k && !Array.isArray(k.roofs) }, 10000)
  await c.page.waitForTimeout(700)
  await c.page.evaluate(() => window.__LABOR__.game.scene.getScene("room").exitRoom())
  const dePatio = await c.waitFor(async () => { const k = await c.state(); return !!k && Array.isArray(k.roofs) }, 10000)
  await c.page.waitForTimeout(900)
  s = await c.state()
  check("al volver de un taller los techos siguen ahí", enCuarto && dePatio && s.roofs.length === 3 && s.roofs.every((r) => r.alive && r.alpha === 1) && s.tentAlpha === 1 && !!s.characters.juan && s.cards.length === 5, JSON.stringify({ enCuarto, dePatio, roofs: s.roofs, tent: s.tentAlpha }))
  await c.shot("patio-tras-taller")
  // el JS público no trae beneficios sin definir
  const js = await c.page.evaluate(async () => { const src = [...document.scripts].map((x) => x.src).find((x) => /assets\/index-.*\.js/.test(x)); return src ? await (await fetch(src)).text() : "" })
  check("el JS público no trae plantillas de beneficio", js.length > 1000 && !js.includes("CARTA CON SORPRESA") && !js.includes("MI CÓDIGO: LABOR") && !/code:"LABOR"/.test(js))
  check("sin errores JS (cartas y taller)", c.errors.length === 0, c.errors.join(" | "))
  await c.ctx.close()
}

// ---------- 6 · ciclo de vida del evento (reloj fijo) ----------
{
  const a = await open({ clock: "2026-09-18T12:00:00-05:00" }); await a.enter()
  let s = await a.state()
  check("antes del bazar: montaje + '!' en el letrero", s.bazaar.stage === "setup" && s.notices.includes("eventos-board") && s.npcs.length === 2 && !!s.characters.juan, JSON.stringify({ stage: s.bazaar.stage, notices: s.notices, npcs: s.npcs.length }))
  await a.ctx.close()
  const b = await open({ clock: "2026-09-20T18:00:00-05:00" }); await b.enter()
  s = await b.state()
  check("día del bazar: montado con 8 puestos", s.bazaar.stage === "mounted" && s.bazaar.stalls.length === 8 && s.npcs.length === 3, JSON.stringify({ stage: s.bazaar.stage, stalls: s.bazaar.stalls.length, npcs: s.npcs.length }))
  await b.ctx.close()
  const c = await open({ clock: "2027-02-01T12:00:00-05:00" }); await c.enter()
  s = await c.state()
  check("sin evento próximo: sin bazar ni '!'", s.bazaar.stage === "none" && s.notices.length === 0)
  await c.ctx.close()
}

// ---------- 7 · visitante que regresa y /acerca/ ----------
{
  const r = await open()
  const t0 = Date.now()
  await r.waitFor(() => r.page.locator(".hud").isVisible(), 15000)
  check("regreso: entra solo en < 8 s", Date.now() - t0 < 8000, `${Date.now() - t0} ms`)
  await r.page.goto(URL + "/acerca/", { waitUntil: "load" })
  const body = (await r.page.locator("body").innerText()) ?? ""
  const html = await r.page.content()
  check("/acerca/: la nave solo como renta para eventos", body.includes("RENTA PARA EVENTOS") && body.includes("MÁS INFO · WHATSAPP") && !/Nave 0\d|módulos? de nave|naves/i.test(html) && !/"name": "Nave/.test(html), (html.match(/[^.>]{0,40}naves?[^.<]{0,40}/gi) || []).slice(0, 4).join(" | "))
  const home = await (await r.page.request.get(URL + "/")).text()
  check("inicio: metadatos sin naves en renta", !/naves|Nave 0\d|nave en renta/i.test(home) && home.includes("Renta para eventos y activaciones"), (home.match(/[^.>]{0,40}naves?[^.<]{0,40}/gi) || []).slice(0, 4).join(" | "))
  const tipo = async (ruta) => ((await r.page.request.get(URL + ruta)).headers()["content-type"] ?? "")
  check("vista previa: imagen nueva en inicio y /acerca/, la vieja ya no se sirve", home.includes("/og/labor-og-v4.jpg") && html.includes("/og/labor-og-v4.jpg") && !home.includes("labor-og.jpg") && !html.includes("labor-og.jpg") && (await tipo("/og/labor-og-v4.jpg")).includes("image/jpeg") && !(await tipo("/og/labor-og-v3.jpg")).includes("image/jpeg") && !(await tipo("/og/labor-og-v2.jpg")).includes("image/jpeg") && !(await tipo("/og/labor-og.jpg")).includes("image"))
  check("planos de origen fuera del sitio público", !(await tipo("/assets/reference/labor-master-plan.png")).includes("image") && !(await tipo("/assets/reference/labor-plan-48px.png")).includes("image") && !(await tipo("/assets/reference/260823_TRAMA-layout.pdf")).includes("pdf") && !(await tipo("/reference/labor-master-plan.png")).includes("image"))
  check("/acerca/: estados de hoy (02 disponible, 04 de VETA, Comunal y Doggo Care por abrir), Juan y sin precios", (body.match(/PRÓXIMA APERTURA/g) || []).length === 2 && body.includes("Comunal") && body.includes("Doggo Care") && !body.includes("RESERVADO") && body.includes("Juan") && !/\$\s?\d|EN OBRA|noviembre/i.test(body))
  await r.ctx.close()
}

const fails = results.filter((r) => !r.ok)
console.log(`\n${results.length - fails.length}/${results.length} OK`)
await browser.close()
process.exit(fails.length ? 1 : 0)
