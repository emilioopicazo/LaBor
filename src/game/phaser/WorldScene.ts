// ============================================================
// LA BOR — escena base de mundo (patio y cuartos)
// Aquí vive lo que comparten todas las escenas jugables: visitante,
// input (joystick / teclado / toque), colisión por pies, cámara con
// zona muerta, profundidad, interactuables y el puente con React.
// Las subclases solo construyen su geometría y su arte.
// ============================================================

import Phaser from "phaser"
import { AVATARS, DEFAULT_AVATAR, NPC_SHEETS } from "../../data/avatars"
import { gameEvents, registerController, type GameCommands, type Interactable, type MarkerState } from "../bridge"
import type { Facing, Rect, Vec } from "../map/tiled"
import { buildNavGraph, canStand, dist, findPath, moveWithSliding, nearestStandable, type Geometry, type NavGraph } from "../world/collision"
import {
  CAM_LERP,
  DEADZONE_H,
  DEADZONE_W,
  FAST_TRAVEL_MULT,
  FOCUS_ZOOM_MULT,
  JOY_ZONE_TOP,
  JOY_ZONE_X,
  LOOK_AHEAD,
  LOOK_LERP,
  TAP_BOOST_MIN_PX,
  TAP_BOOST_MULT,
  PLAYER_RADIUS,
  PLAYER_SCALE,
  PLAYER_SPEED,
  TAP_MAX_MOVE,
  TAP_MAX_MS,
  WALK_FPS,
  baseZoomFor,
  clampUserZoom,
  isMapDebug,
  TALK_DISTANCE_PX,
} from "./config"
import { Joystick } from "./Joystick"

/** paleta del mundo: grises + un acento tenue rosado/morado solo en detalles */
export const PALETTE = {
  ink: 0x141315,
  paper: 0xecebe9,
  accent: 0xb4544b,
  accent2: 0x9a443d,
  accent3: 0xd9928a,
  gray: 0x9a979e,
} as const

export interface WorldBuild {
  geo: Geometry
  interactables: Interactable[]
  spawn: Vec
  facing: Facing
  /** límites de cámara (px de mundo) */
  bounds: Rect
  zoomMult: number
}

interface TapCandidate {
  id: number
  x: number
  y: number
  t: number
}

const NOTICE_STYLE: Phaser.Types.GameObjects.Text.TextStyle = {
  fontFamily: '"Archivo", "Helvetica Neue", Arial, sans-serif',
  fontSize: "34px",
  fontStyle: "900",
  color: "#d9928a",
  stroke: "#141315",
  strokeThickness: 6,
}

interface PinchState {
  /** distancia inicial entre los dos dedos (px de pantalla) */
  d0: number
  /** zoom del usuario al empezar el pellizco */
  z0: number
}

export abstract class WorldScene extends Phaser.Scene implements GameCommands {
  /** id lógico de la escena (overworld / veta-room…) y espacio al que pertenece */
  sceneId = "overworld"
  spaceId: string | null = null

  protected geo!: Geometry
  protected nav!: NavGraph
  protected interactables: Interactable[] = []
  protected bounds!: Rect
  protected zoomMult = 1

  protected player!: Phaser.GameObjects.Sprite
  protected shadow!: Phaser.GameObjects.Ellipse
  protected px = 0
  protected py = 0
  protected facing: Facing = "down"
  protected moving = false
  protected avatarId: string = DEFAULT_AVATAR

  protected joystick = new Joystick()
  private keys!: Record<string, Phaser.Input.Keyboard.Key>
  private tap: TapCandidate | null = null
  private path: Vec[] = []
  private fastTravel: string | null = null
  /** trayecto largo por toque: se camina a paso vivo */
  private tapBoost = false
  /** adelanto actual de la cámara hacia la dirección de marcha (px de mundo) */
  private lookX = 0
  private lookY = 0
  private marker!: Phaser.GameObjects.Graphics
  protected paused = false
  private hasMoved = false
  private current: Interactable | null = null
  protected worldFlags: string[] = []
  protected baseZoom = 1
  private focused = false
  private lastEmit = 0
  protected debugGfx: Phaser.GameObjects.Graphics | null = null
  protected mapDebug = isMapDebug()
  /** balizas por id de interactuable */
  private beacons = new Map<string, Phaser.GameObjects.Image>()
  /** "!" que rebota sobre un letrero con novedad (estado "notice") */
  private notices = new Map<string, Phaser.GameObjects.Text>()
  private markers: Record<string, MarkerState> = {}
  private guideTarget: string | null = null
  private guideGfx!: Phaser.GameObjects.Graphics
  private sparks!: Phaser.GameObjects.Particles.ParticleEmitter
  private sparksOchre!: Phaser.GameObjects.Particles.ParticleEmitter
  /** balizas que se completaron con un panel abierto: saltan al cerrarlo */
  private pendingPops: string[] = []
  private fxLog: string[] = []
  private resizes = 0
  private lastArrive = -Infinity
  /** zoom elegido por el visitante (multiplicador sobre el base); vive en el registry entre escenas */
  protected userZoom = 1
  private pinch: PinchState | null = null
  /** dónde y cuándo bajó el dedo del joystick: un toque corto sin arrastre cuenta como tap */
  private joyDown: { x: number; y: number; t: number } | null = null

  protected abstract buildWorld(data: Record<string, unknown>): WorldBuild
  /** las subclases reaccionan a banderas de mundo (etapas de la escultura) */
  protected onWorldFlags(_flags: string[]) {}

  init(data: Record<string, unknown>) {
    const avatar = this.registry.get("avatarId") as string | undefined
    this.avatarId = avatar && AVATARS.some((a) => a.id === avatar) ? avatar : DEFAULT_AVATAR
    this.worldFlags = (this.registry.get("worldFlags") as string[] | undefined) ?? []
    this.paused = false
    this.path = []
    this.fastTravel = null
    this.current = null
    this.tap = null
    this.pinch = null
    this.joyDown = null
    this.joystick.end()
    this.userZoom = clampUserZoom((this.registry.get("userZoom") as number | undefined) ?? 1)
    this.sceneData = data
  }
  private sceneData: Record<string, unknown> = {}

  create() {
    const build = this.buildWorld(this.sceneData)
    this.geo = build.geo
    this.interactables = build.interactables
    this.bounds = build.bounds
    this.zoomMult = build.zoomMult
    this.nav = buildNavGraph(this.geo, PLAYER_RADIUS)

    const spawn = nearestStandable(build.spawn.x, build.spawn.y, PLAYER_RADIUS, this.geo)
    this.px = spawn.x
    this.py = spawn.y
    this.facing = build.facing

    this.shadow = this.add.ellipse(this.px, this.py, 30, 11, 0x000000, 0.28)
    this.player = this.add.sprite(this.px, this.py, `avatar-${this.avatarId}`, 0)
    this.player.setOrigin(0.5, 1)
    this.player.setScale(PLAYER_SCALE)
    this.marker = this.add.graphics()
    this.marker.setDepth(1)
    this.applyIdleFrame()

    this.setupCamera()
    this.setupInput()
    this.setupFx()
    this.createBeacons()
    this.guideGfx = this.add.graphics()
    this.guideGfx.setDepth(9500)
    this.markers = (this.registry.get("markers") as Record<string, MarkerState> | undefined) ?? {}
    this.guideTarget = (this.registry.get("guide") as string | null | undefined) ?? null
    this.applyMarkers()
    // cuartos y regresos al patio: la llegada se ve tras el fundido (el primer patio la repite al abrirse el portón)
    this.arrive()

    if (this.mapDebug) {
      this.debugGfx = this.add.graphics()
      this.debugGfx.setDepth(9000)
    }

    this.cameras.main.fadeIn(260, 20, 19, 21)
    registerController(this)
    gameEvents.emit("ready", { sceneId: this.sceneId, spaceId: this.spaceId })
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      registerController(null)
      this.scale.off(Phaser.Scale.Events.RESIZE, this.onResize, this)
    })
  }

  // ---- cámara -------------------------------------------------------------
  private setupCamera() {
    const cam = this.cameras.main
    cam.setBounds(this.bounds.x, this.bounds.y, this.bounds.width, this.bounds.height)
    cam.setRoundPixels(true)
    this.applyZoom()
    cam.startFollow(this.player, true, CAM_LERP, CAM_LERP, 0, 36)
    cam.centerOn(this.px, this.py - 36)
    this.scale.on(Phaser.Scale.Events.RESIZE, this.onResize, this)
  }

  /** llegada: el visitante "aterriza" con un pop y la cámara asienta desde un poco más lejos */
  arrive() {
    if (this.reducedMotion) return
    // create() y el portón pueden pedirla casi juntas: una sola llegada por segundo
    if (this.time.now - this.lastArrive < 1000) return
    this.lastArrive = this.time.now
    const cam = this.cameras.main
    const rest = this.restZoom()
    cam.setZoom(rest * 0.86)
    cam.zoomTo(rest, 900, "Sine.easeOut", true)
    this.logFx("arrive")
    this.player.setScale(PLAYER_SCALE * 0.5)
    this.tweens.add({ targets: this.player, scaleX: PLAYER_SCALE, scaleY: PLAYER_SCALE, duration: 460, delay: 180, ease: "Back.easeOut" })
    this.time.delayedCall(220, () => this.ringPulse(this.px, this.py - 6, 24, PALETTE.paper, 520))
  }

  // ---- efectos ----------------------------------------------------------------
  private setupFx() {
    const cfg = {
      speed: { min: 60, max: 190 },
      angle: { min: 0, max: 360 },
      gravityY: 220,
      lifespan: { min: 450, max: 900 },
      scale: { start: 1.6, end: 0 },
      alpha: { start: 1, end: 0.2 },
      emitting: false,
    }
    this.sparks = this.add.particles(0, 0, "spark-paper", cfg)
    this.sparks.setDepth(7000)
    this.sparksOchre = this.add.particles(0, 0, "spark-accent", cfg)
    this.sparksOchre.setDepth(7000)
  }

  /** ráfaga de chispas en un punto del mundo */
  protected burst(x: number, y: number, count = 18, ochre = false) {
    if (this.reducedMotion) return
    ;(ochre ? this.sparksOchre : this.sparks).explode(count, x, y)
    this.logFx(`burst:${Math.round(x)},${Math.round(y)}`)
  }

  private logFx(entry: string) {
    this.fxLog.push(entry)
    if (this.fxLog.length > 40) this.fxLog.shift()
  }

  /** anillo que se expande y se desvanece (instalar, completar, entrar) */
  protected ringPulse(x: number, y: number, radius = 40, color: number = PALETTE.accent, duration = 700, silent = false) {
    if (this.reducedMotion) return
    const g = this.add.graphics()
    g.lineStyle(4, color, 0.9)
    g.strokeCircle(0, 0, radius)
    g.setPosition(x, y).setDepth(6500).setScale(0.3)
    this.tweens.add({ targets: g, scaleX: 1.6, scaleY: 1.6, alpha: 0, duration, ease: "Cubic.easeOut", onComplete: () => g.destroy() })
    // los anillos periódicos (avisos) no cuentan como efecto de juego
    if (!silent) this.logFx(`ring:${Math.round(x)},${Math.round(y)}`)
  }

  protected get reducedMotion(): boolean {
    return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches
  }

  private onResize() {
    this.resizes++
    this.applyZoom()
  }

  protected applyZoom(animate = false) {
    const cam = this.cameras.main
    const w = this.scale.width
    const h = this.scale.height
    let z = baseZoomFor(w, h) * this.zoomMult * this.userZoom
    // el viewport nunca debe ser mayor que los límites (sin vacío fuera del predio)
    z = Math.max(z, w / this.bounds.width, h / this.bounds.height)
    this.baseZoom = z
    // si hay un zoom animado en curso, se le cambia el destino; si no, se aplica directo (o con una transición corta)
    if (cam.zoomEffect.isRunning) cam.zoomEffect.destination = this.restZoom()
    else if (animate && !this.reducedMotion) cam.zoomTo(this.restZoom(), 220, "Sine.easeOut", true)
    else cam.setZoom(this.restZoom())
    cam.setDeadzone((w * DEADZONE_W) / z, (h * DEADZONE_H) / z)
  }

  /** zoom del usuario (botones +/− o pellizco): se acota, se guarda en el registry y se avisa a React */
  setZoom(level: number) {
    const next = clampUserZoom(level)
    if (Math.abs(next - this.userZoom) < 0.001) return
    this.userZoom = next
    this.registry.set("userZoom", next)
    this.applyZoom(true)
    gameEvents.emit("zoom", { level: next })
  }

  // ---- pellizco (dos dedos) ---------------------------------------------------
  private touchPointers(): Phaser.Input.Pointer[] {
    return this.input.manager.pointers.filter((pt) => pt.isDown && pt.wasTouch && pt.id !== this.joystick.pointerId)
  }

  private beginPinchIfPossible() {
    const pts = this.touchPointers()
    if (pts.length < 2) return
    const d0 = dist(pts[0].x, pts[0].y, pts[1].x, pts[1].y)
    if (d0 < 20) return
    this.pinch = { d0, z0: this.userZoom }
    // un pellizco nunca es un toque
    this.tap = null
    this.cancelPath()
  }

  private updatePinch() {
    if (!this.pinch) return
    const pts = this.touchPointers()
    if (pts.length < 2) {
      this.pinch = null
      return
    }
    const d = dist(pts[0].x, pts[0].y, pts[1].x, pts[1].y)
    const target = clampUserZoom(this.pinch.z0 * (d / this.pinch.d0))
    if (Math.abs(target - this.userZoom) < 0.01) return
    this.userZoom = target
    this.registry.set("userZoom", target)
    this.applyZoom(false)
  }

  private endPinch() {
    if (!this.pinch) return
    this.pinch = null
    gameEvents.emit("zoom", { level: this.userZoom })
  }

  /** zoom "en reposo": el base, o un poco más cerca si hay algo enfocado */
  protected restZoom() {
    return this.focused ? this.baseZoom * FOCUS_ZOOM_MULT : this.baseZoom
  }

  // ---- input --------------------------------------------------------------
  private setupInput() {
    this.input.addPointer(2)
    this.input.on(Phaser.Input.Events.POINTER_DOWN, this.onPointerDown, this)
    this.input.on(Phaser.Input.Events.POINTER_MOVE, this.onPointerMove, this)
    this.input.on(Phaser.Input.Events.POINTER_UP, this.onPointerUp, this)
    this.input.on(Phaser.Input.Events.POINTER_UP_OUTSIDE, this.onPointerUp, this)
    // rueda del ratón / trackpad: acercar y alejar (escritorio)
    this.input.on(Phaser.Input.Events.POINTER_WHEEL, (_p: Phaser.Input.Pointer, _o: unknown[], _dx: number, dy: number) => {
      if (this.paused || dy === 0) return
      this.setZoom(this.userZoom * (dy > 0 ? 0.9 : 1.1))
    })
    const kb = this.input.keyboard
    if (kb) {
      this.keys = kb.addKeys("W,A,S,D,UP,DOWN,LEFT,RIGHT,E,ENTER,ESC,SPACE") as Record<string, Phaser.Input.Keyboard.Key>
      kb.on("keydown-E", () => this.triggerAction())
      kb.on("keydown-ENTER", () => this.triggerAction())
      kb.on("keydown-SPACE", () => this.triggerAction())
      kb.on("keydown-ESC", () => gameEvents.emit("escape", {}))
    }
  }

  private inJoystickZone(p: Phaser.Input.Pointer): boolean {
    const w = this.scale.width
    const h = this.scale.height
    return p.x < w * JOY_ZONE_X && p.y > h * JOY_ZONE_TOP && p.y < h - 4
  }

  private onPointerDown(p: Phaser.Input.Pointer) {
    if (this.paused) return
    const touch = p.wasTouch
    if (touch && this.inJoystickZone(p)) {
      // si el dedo dueño del joystick ya no está abajo (touchcancel, gesto del
      // navegador), el joystick se libera y el nuevo dedo lo toma
      if (this.joystick.active && !this.joystickOwnerDown()) this.releaseJoystick()
      if (!this.joystick.active) {
        this.joystick.begin(p.id, p.x, p.y)
        this.joyDown = { x: p.x, y: p.y, t: this.time.now }
        this.cancelPath()
        this.emitJoystick()
        return
      }
    }
    this.tap = { id: p.id, x: p.x, y: p.y, t: this.time.now }
    // segundo dedo fuera del joystick: pellizco para acercar / alejar
    if (touch) this.beginPinchIfPossible()
  }

  private joystickOwnerDown(): boolean {
    const id = this.joystick.pointerId
    if (id === null) return false
    const owner = this.input.manager.pointers.find((pt) => pt.id === id)
    return Boolean(owner && owner.isDown)
  }

  private releaseJoystick() {
    this.joystick.end()
    this.emitJoystick()
  }

  private onPointerMove(p: Phaser.Input.Pointer) {
    if (this.joystick.active && this.joystick.pointerId === p.id) {
      this.joystick.move(p.id, p.x, p.y)
      this.emitJoystick()
      // el dedo arrastró: ya no es un toque
      if (this.joyDown && dist(this.joyDown.x, this.joyDown.y, p.x, p.y) > TAP_MAX_MOVE) this.joyDown = null
      return
    }
    if (this.pinch) this.updatePinch()
  }

  private onPointerUp(p: Phaser.Input.Pointer) {
    if (this.pinch) this.endPinch()
    if (this.joystick.active && this.joystick.pointerId === p.id) {
      this.joystick.end(p.id)
      this.emitJoystick()
      // toque corto sin arrastre en la zona del joystick: también camina hacia donde se tocó
      const jd = this.joyDown
      this.joyDown = null
      if (jd && !this.paused && dist(jd.x, jd.y, p.x, p.y) <= TAP_MAX_MOVE && this.time.now - jd.t <= TAP_MAX_MS) {
        const world = this.cameras.main.getWorldPoint(p.x, p.y)
        this.handleTap(world.x, world.y)
      }
      return
    }
    const tap = this.tap
    this.tap = null
    if (!tap || tap.id !== p.id || this.paused) return
    const moved = dist(tap.x, tap.y, p.x, p.y)
    if (moved > TAP_MAX_MOVE || this.time.now - tap.t > TAP_MAX_MS) return
    const world = this.cameras.main.getWorldPoint(p.x, p.y)
    this.handleTap(world.x, world.y)
  }

  /**
   * Toque en el mundo: un interactuable cercano al toque gana sobre el piso.
   * Si está al alcance → se activa; si no → el visitante camina hasta él.
   * Piso libre → tap-to-walk (secundario al joystick).
   */
  private handleTap(wx: number, wy: number) {
    const hitR = 40 / this.cameras.main.zoom + 8
    let best: Interactable | null = null
    let bestD = Infinity
    for (const it of this.interactables) {
      const d = dist(wx, wy, it.x, it.y)
      if (d < Math.max(hitR, it.radius * 0.6) && d < bestD) {
        best = it
        bestD = d
      }
    }
    if (!best) {
      // un letrero pintado en el mundo (p. ej. el del techo de la nave) lleva a su punto de información
      const id = this.signTargetAt(wx, wy)
      if (id) best = this.interactables.find((i) => i.id === id) ?? null
    }
    if (best) {
      if (this.current && this.current.id === best.id) {
        this.triggerAction()
        return
      }
      this.walkTo(this.approachPoint(best), best.id)
      return
    }
    const target = nearestStandable(wx, wy, PLAYER_RADIUS, this.geo, 140)
    if (!canStand(target.x, target.y, PLAYER_RADIUS, this.geo)) return
    this.walkTo(target, null)
  }

  /** las subclases declaran letreros tocables: devuelve el id del interactuable al que llevan */
  protected signTargetAt(_wx: number, _wy: number): string | null {
    return null
  }

  protected approachPoint(it: Interactable): Vec {
    const spawn = (this.registry.get("approach") as Record<string, Vec> | undefined)?.[it.id]
    if (spawn) return spawn
    return nearestStandable(it.x, it.y, PLAYER_RADIUS, this.geo, it.radius + 60)
  }

  private walkTo(target: Vec, fastTravelId: string | null) {
    const path = findPath({ x: this.px, y: this.py }, target, PLAYER_RADIUS, this.geo, this.nav)
    if (path.length === 0) return
    let length = 0
    let from = { x: this.px, y: this.py }
    for (const p of path) {
      length += dist(from.x, from.y, p.x, p.y)
      from = p
    }
    this.tapBoost = fastTravelId === null && length > TAP_BOOST_MIN_PX
    this.path = path
    this.fastTravel = fastTravelId
    this.drawMarker(target)
  }

  private cancelPath() {
    this.path = []
    this.tapBoost = false
    this.fastTravel = null
    this.marker.clear()
  }

  /** destino del viaje rápido en curso (los personajes lo esperan quietos) */
  protected get travelTargetId(): string | null {
    return this.fastTravel
  }

  /**
   * Fin del viaje rápido. El destino manda: si quedó a su alcance, la acción es
   * suya aunque haya otro interactuable más cerca (p. ej. una carta junto a Juan).
   */
  private finishTravel() {
    const id = this.fastTravel
    this.fastTravel = null
    if (!id) return
    const goal = this.interactables.find((i) => i.id === id)
    if (goal && goal.id !== this.current?.id && dist(this.px, this.py, goal.x, goal.y) <= goal.radius + 12) {
      this.current = goal
      gameEvents.emit("action", { target: goal })
      this.applyMarkers()
    }
    gameEvents.emit("arrived", { targetId: id })
  }

  private drawMarker(t: Vec) {
    this.marker.clear()
    this.marker.lineStyle(2, PALETTE.paper, 0.9)
    this.marker.strokeCircle(t.x, t.y, 10)
    this.marker.fillStyle(PALETTE.paper, 0.6)
    this.marker.fillCircle(t.x, t.y, 3)
  }

  private emitJoystick() {
    gameEvents.emit("joystick", this.joystick.state())
  }

  // ---- ciclo ----------------------------------------------------------------
  update(time: number, deltaMs: number) {
    const dt = Math.min(deltaMs, 50) / 1000
    let vx = 0
    let vy = 0
    let mult = 1
    // vigilante: un joystick sin dedo abajo (evento perdido) se suelta solo
    if (this.joystick.active && !this.joystickOwnerDown()) this.releaseJoystick()
    if (!this.paused) {
      if (this.joystick.active && this.joystick.mag > 0) {
        vx = this.joystick.x * this.joystick.mag
        vy = this.joystick.y * this.joystick.mag
        this.cancelPath()
      } else {
        const k = this.keys
        let kx = 0
        let ky = 0
        if (k) {
          if (k.A.isDown || k.LEFT.isDown) kx -= 1
          if (k.D.isDown || k.RIGHT.isDown) kx += 1
          if (k.W.isDown || k.UP.isDown) ky -= 1
          if (k.S.isDown || k.DOWN.isDown) ky += 1
        }
        if (kx !== 0 || ky !== 0) {
          const l = Math.hypot(kx, ky)
          vx = kx / l
          vy = ky / l
          this.cancelPath()
        } else if (this.path.length > 0) {
          const goal = this.fastTravel ? this.interactables.find((i) => i.id === this.fastTravel) : undefined
          const next = this.path[0]
          const d = dist(this.px, this.py, next.x, next.y)
          if (goal?.kind === "person" && dist(this.px, this.py, goal.x, goal.y) <= TALK_DISTANCE_PX) {
            // llegó a distancia de plática: se detiene frente al personaje, no encima
            this.path = []
            this.marker.clear()
            this.finishTravel()
          } else if (d < 4) {
            this.path.shift()
            if (this.path.length === 0) {
              this.marker.clear()
              this.finishTravel()
            }
          } else {
            vx = (next.x - this.px) / d
            vy = (next.y - this.py) / d
            mult = this.fastTravel !== null ? FAST_TRAVEL_MULT : this.tapBoost ? TAP_BOOST_MULT : 1
            const step = PLAYER_SPEED * mult * dt
            if (step > d) {
              vx *= d / step
              vy *= d / step
            }
          }
        }
      }
    }

    const step = PLAYER_SPEED * mult * dt
    let moved = false
    if (vx !== 0 || vy !== 0) {
      const next = moveWithSliding(this.px, this.py, vx * step, vy * step, PLAYER_RADIUS, this.geo)
      moved = Math.abs(next.x - this.px) > 0.01 || Math.abs(next.y - this.py) > 0.01
      // si el paso completo se bloqueó pero hay camino, no atorarse: nada más
      this.px = next.x
      this.py = next.y
      if (Math.abs(vx) > Math.abs(vy)) this.facing = vx > 0 ? "right" : "left"
      else this.facing = vy > 0 ? "down" : "up"
      if (!this.hasMoved && (this.joystick.active || this.keys)) {
        this.hasMoved = true
        gameEvents.emit("moved", {})
      }
      if (this.path.length > 0 && !moved) this.cancelPath()
    }
    const wasMoving = this.moving
    this.moving = moved
    if (this.moving !== wasMoving || moved) this.applyAnimation()

    this.updateLookAhead(moved ? vx : 0, moved ? vy : 0, dt)

    this.player.setPosition(Math.round(this.px), Math.round(this.py))
    this.player.setDepth(this.py)
    this.shadow.setPosition(Math.round(this.px), Math.round(this.py))
    this.shadow.setDepth(this.py - 0.5)

    this.updateNearest()

    if (time - this.lastEmit > 100) {
      this.lastEmit = time
      gameEvents.emit("player", { x: this.px, y: this.py, moving: this.moving, sceneId: this.sceneId })
    }
    this.drawGuide()
    if (this.debugGfx) this.drawDebug()
  }

  private updateNearest() {
    let best: Interactable | null = null
    let bestD = Infinity
    for (const it of this.interactables) {
      const d = dist(this.px, this.py, it.x, it.y)
      const r = it.radius + (this.current && this.current.id === it.id ? 12 : 0)
      if (d <= r && d < bestD) {
        best = it
        bestD = d
      }
    }
    if ((best?.id ?? null) !== (this.current?.id ?? null)) {
      this.current = best
      gameEvents.emit("action", { target: best })
      this.applyMarkers()
    }
  }

  private applyAnimation() {
    const dir = this.facing === "left" || this.facing === "right" ? "side" : this.facing
    this.player.setFlipX(this.facing === "left")
    if (this.moving) {
      const key = `${this.avatarId}-walk-${dir}`
      if (this.player.anims.currentAnim?.key !== key || !this.player.anims.isPlaying) this.player.play(key, true)
    } else {
      this.player.anims.stop()
      this.applyIdleFrame()
    }
  }

  private applyIdleFrame() {
    const row = this.facing === "up" ? 1 : this.facing === "down" ? 0 : 2
    this.player.setFlipX(this.facing === "left")
    this.player.setFrame(row * 4)
  }

  /** las subclases pintan su geometría extra en modo ?mapdebug=1 */
  protected drawExtraDebug(_g: Phaser.GameObjects.Graphics) {}

  private drawDebug() {
    const g = this.debugGfx!
    g.clear()
    this.drawExtraDebug(g)
    g.lineStyle(2, 0x00ff66, 0.9)
    g.strokePoints(this.geo.walkable.map((p) => new Phaser.Math.Vector2(p.x, p.y)), true)
    g.lineStyle(2, 0xff8800, 0.9)
    this.geo.obstacles.forEach((o) => g.strokeCircle(o.x, o.y, o.r))
    this.geo.blocked.forEach((b) => g.strokeRect(b.x, b.y, b.width, b.height))
    g.lineStyle(2, 0x66ccff, 0.9)
    this.interactables.forEach((it) => g.strokeCircle(it.x, it.y, it.radius))
    g.lineStyle(2, 0xffffff, 1)
    g.strokeCircle(this.px, this.py, PLAYER_RADIUS)
  }

  // ---- balizas de interacción ------------------------------------------------
  /** altura de la baliza sobre el punto de interacción, por tipo */
  private beaconLift(it: Interactable): number {
    switch (it.kind) {
      case "door":
        return 54
      case "poi":
        return it.id === "pieza-central" ? 150 : 92
      case "station":
        return 110
      case "sign":
        // letreros de los cuartos van alto (están en la pared); las placas INFO de los interiores, a ras
        return it.spaceId && it.id.endsWith("-info") ? 40 : 96
      case "exit":
        return 44
      case "person":
        return 116
      case "card":
        return 40
    }
  }

  /** Sin balizas: el mundo se lee solo (puertas, placas, letreros). Solo queda el "!" de novedad. */
  private createBeacons() {
    this.beacons.forEach((b) => b.destroy())
    this.beacons.clear()
    this.notices.clear()
  }

  private applyMarkers() {
    this.interactables.forEach((it) => {
      if (this.markers[it.id] === "notice") this.showNotice(it.id, it.x, it.y - this.beaconLift(it))
      else this.hideNotice(it.id)
    })
  }

  /** novedad en un letrero: "!" ocre que entra con pop, rebota y manda un anillo cada rato */
  private showNotice(id: string, x: number, y: number) {
    if (this.notices.has(id)) return
    const t = this.add.text(x, y + 2, "!", NOTICE_STYLE)
    t.setOrigin(0.5, 1).setDepth(7100).setResolution(2)
    this.notices.set(id, t)
    if (this.reducedMotion) return
    // solo un pop de entrada: nada que rebote ni lance anillos (minimal)
    t.setScale(0)
    this.tweens.add({ targets: t, scaleX: 1, scaleY: 1, duration: 420, ease: "Back.easeOut" })
  }

  private hideNotice(id: string) {
    const t = this.notices.get(id)
    if (!t) return
    this.notices.delete(id)
    this.tweens.killTweensOf(t)
    if (this.reducedMotion) {
      t.destroy()
      return
    }
    // visto: se disuelve con chispas ocres
    this.burst(t.x, t.y - 12, 12, true)
    this.tweens.add({ targets: t, scaleX: 1.6, scaleY: 1.6, alpha: 0, duration: 260, ease: "Quad.easeIn", onComplete: () => t.destroy() })
  }

  /** chevrón en el borde de la pantalla hacia el objetivo cuando queda fuera de vista */
  private drawGuide() {
    const g = this.guideGfx
    g.clear()
    if (!this.guideTarget) return
    const it = this.interactables.find((i) => i.id === this.guideTarget)
    if (!it) return
    const cam = this.cameras.main
    const view = cam.worldView
    const margin = 34 / cam.zoom
    const inside = it.x > view.x + margin && it.x < view.right - margin && it.y > view.y + margin * 2.4 && it.y < view.bottom - margin * 2.6
    if (inside) return
    // punto del objetivo proyectado al borde del viewport (con margen y sin tapar el HUD)
    const cx = view.centerX
    const cy = view.centerY
    const dx = it.x - cx
    const dy = it.y - cy
    const halfW = view.width / 2 - margin
    const halfH = view.height / 2 - margin * 2.5
    const k = Math.min(halfW / Math.max(Math.abs(dx), 1e-6), halfH / Math.max(Math.abs(dy), 1e-6))
    const px = cx + dx * k
    const py = cy + dy * k
    const angle = Math.atan2(dy, dx)
    const size = 11 / cam.zoom
    const tip = { x: px + Math.cos(angle) * size, y: py + Math.sin(angle) * size }
    const left = { x: px + Math.cos(angle + 2.5) * size, y: py + Math.sin(angle + 2.5) * size }
    const right = { x: px + Math.cos(angle - 2.5) * size, y: py + Math.sin(angle - 2.5) * size }
    g.fillStyle(PALETTE.ink, 0.9)
    g.fillCircle(px, py, size * 1.35)
    g.fillStyle(PALETTE.accent, 0.9)
    g.fillPoints([new Phaser.Math.Vector2(tip.x, tip.y), new Phaser.Math.Vector2(left.x, left.y), new Phaser.Math.Vector2(right.x, right.y)], true)
  }

  // ---- comandos (React → mundo) --------------------------------------------
  setMarkers(states: Record<string, MarkerState>) {
    const previous = this.markers
    this.markers = states
    this.registry.set("markers", states)
    this.applyMarkers()
    if (Object.keys(previous).length === 0) return
    // algo se acaba de completar: chispas discretas en el punto (con un panel abierto, al cerrarlo)
    Object.entries(states).forEach(([id, st]) => {
      if (st !== "done" || previous[id] === "done") return
      if (this.paused) this.pendingPops.push(id)
      else this.popBeacon(id)
    })
  }

  private popBeacon(id: string) {
    const it = this.interactables.find((i) => i.id === id)
    if (!it) return
    this.burst(it.x, it.y - this.beaconLift(it), 14)
  }

  setGuide(targetId: string | null) {
    this.guideTarget = targetId
    this.registry.set("guide", targetId)
  }

  enterRoom(sceneId: string) {
    this.transitionTo("room", { roomId: sceneId })
  }

  exitRoom() {
    // solo aplica en cuartos; el patio lo ignora
  }

  protected transitionTo(key: string, data: Record<string, unknown>) {
    this.paused = true
    this.joystick.end()
    this.emitJoystick()
    gameEvents.emit("action", { target: null })
    const door = this.current
    this.current = null
    const cam = this.cameras.main
    // cruzar la puerta: la cámara se acerca mientras funde
    cam.zoomTo(cam.zoom * 1.18, 240, "Sine.easeIn", true)
    if (door) this.ringPulse(door.x, door.y, 30, PALETTE.paper, 420)
    cam.fadeOut(220, 20, 19, 21)
    cam.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      this.scene.start(key, data)
    })
  }

  goTo(targetId: string) {
    const it = this.interactables.find((i) => i.id === targetId)
    if (!it) return
    this.walkTo(this.approachPoint(it), targetId)
  }

  teleport(x: number, y: number) {
    const p = nearestStandable(x, y, PLAYER_RADIUS, this.geo)
    this.px = p.x
    this.py = p.y
    this.cancelPath()
    this.player.setPosition(Math.round(this.px), Math.round(this.py))
    this.lookX = 0
    this.lookY = 0
    this.cameras.main.setFollowOffset(0, 36)
    this.cameras.main.centerOn(this.px, this.py - 36)
  }

  /**
   * La cámara se adelanta hacia donde caminas: ves lo que viene, no lo que dejas.
   * Al detenerte conserva el encuadre (no regresa sola: sin vaivén).
   */
  private updateLookAhead(vx: number, vy: number, dt: number) {
    if (this.reducedMotion || (vx === 0 && vy === 0)) return
    const cam = this.cameras.main
    const l = Math.hypot(vx, vy) || 1
    const tx = (vx / l) * LOOK_AHEAD * (cam.width / cam.zoom)
    const ty = (vy / l) * LOOK_AHEAD * (cam.height / cam.zoom)
    const k = 1 - Math.exp(-dt * LOOK_LERP)
    this.lookX += (tx - this.lookX) * k
    this.lookY += (ty - this.lookY) * k
    cam.setFollowOffset(-this.lookX, 36 - this.lookY)
  }

  setAvatar(avatarId: string) {
    if (!AVATARS.some((a) => a.id === avatarId)) return
    this.avatarId = avatarId
    this.registry.set("avatarId", avatarId)
    this.player.setTexture(`avatar-${avatarId}`, 0)
    this.player.anims.stop()
    this.applyIdleFrame()
  }

  setPaused(paused: boolean) {
    this.paused = paused
    if (!paused && this.pendingPops.length > 0) {
      const ids = this.pendingPops.splice(0)
      this.time.delayedCall(160, () => ids.forEach((id) => this.popBeacon(id)))
    }
    if (paused) {
      this.joystick.end()
      this.emitJoystick()
      this.cancelPath()
      this.moving = false
      this.applyAnimation()
    }
  }

  setWorldFlags(flags: string[]) {
    this.worldFlags = flags
    this.registry.set("worldFlags", flags)
    this.onWorldFlags(flags)
  }

  triggerAction() {
    if (this.paused || !this.current) return
    gameEvents.emit("interact", { target: this.current })
  }

  focus(target: { x: number; y: number } | null) {
    this.focused = target !== null
    const cam = this.cameras.main
    // force = true: si el zoom anterior sigue animando, el nuevo lo sustituye (si no, se ignora)
    cam.zoomTo(this.focused ? this.baseZoom * FOCUS_ZOOM_MULT : this.baseZoom, 320, "Sine.easeInOut", true)
  }

  // ---- hooks de prueba ---------------------------------------------------------
  debugState() {
    const cam = this.cameras.main
    return {
      sceneId: this.sceneId,
      spaceId: this.spaceId,
      fps: Math.round(this.game.loop.actualFps),
      player: { x: this.px, y: this.py, facing: this.facing, moving: this.moving, avatarId: this.avatarId },
      camera: { scrollX: cam.scrollX, scrollY: cam.scrollY, zoom: cam.zoom, baseZoom: this.baseZoom, userZoom: this.userZoom, width: cam.width, height: cam.height, deadzone: cam.deadzone ? { w: cam.deadzone.width, h: cam.deadzone.height } : null },
      current: this.current,
      paused: this.paused,
      interactables: this.interactables.map((i) => ({ id: i.id, x: i.x, y: i.y, radius: i.radius, action: i.action })),
      joystick: this.joystick.state(),
      markers: this.markers,
      guide: this.guideTarget,
      beacons: [...this.beacons.entries()].map(([id, b]) => ({ id, texture: b.texture.key, scale: b.scaleX })),
      guideVisible: this.guideGfx ? this.guideGfx.commandBuffer.length > 0 : false,
      fx: this.fxLog.slice(-20),
      notices: [...this.notices.keys()],
      clock: { now: Math.round(this.time.now), paused: this.time.paused },
      resizes: this.resizes,
    }
  }

  debugCanStand(x: number, y: number) {
    return canStand(x, y, PLAYER_RADIUS, this.geo)
  }
}

/** registra animaciones de los 5 avatares y de los personajes no jugables (una vez, en Boot) */
export function createAvatarAnimations(anims: Phaser.Animations.AnimationManager) {
  ;[...AVATARS.map((a) => ({ id: a.id as string })), ...NPC_SHEETS].forEach((a) => {
    const key = `avatar-${a.id}`
    const rows: Array<[string, number]> = [
      ["down", 0],
      ["up", 4],
      ["side", 8],
    ]
    rows.forEach(([dir, start]) => {
      const animKey = `${a.id}-walk-${dir}`
      if (anims.exists(animKey)) return
      anims.create({
        key: animKey,
        frames: [start + 1, start + 2, start + 3, start + 2].map((frame) => ({ key, frame })),
        frameRate: WALK_FPS,
        repeat: -1,
      })
    })
  })
}
