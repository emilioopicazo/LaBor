// ============================================================
// LaBor — el juego dentro del landing: caminar el mapa.
// Lógica pura (sin DOM): dónde se puede parar alguien, cómo llega de
// un punto a otro y cómo se mueve cada cuadro. Unidades: px nativos
// del mapa (480 × 300).
// ============================================================

import { BLOCK, BLOCK_NIGHT, MAP_H, MAP_W, WALK, type Rect } from "./world"

export type Point = readonly [number, number]
export type Facing = "front" | "back" | "right" | "left"

/** radio de los pies */
const FOOT = 3
/** celda de la retícula de rutas */
const CELL = 2
/** velocidad, px nativos por segundo: la vista es oblicua, así que el norte-sur rinde menos en pantalla */
export const SPEED_X = 62
export const SPEED_Y = 42

const inside = (r: Rect, x: number, y: number) => x >= r[0] && x <= r[2] && y >= r[1] && y <= r[3]

export interface World {
  /** ¿caben los pies en este punto? */
  canStand(x: number, y: number): boolean
  /** el punto pisable más cercano */
  nearest(x: number, y: number): Point
  /** ruta de `from` a `to` (sin el punto de partida); vacía si no hay cómo */
  route(from: Point, to: Point): Point[]
}

export function makeWorld(night: boolean): World {
  const blocks = night ? [...BLOCK, ...BLOCK_NIGHT] : BLOCK
  const free = (x: number, y: number) => WALK.some((r) => inside(r, x, y)) && !blocks.some((r) => inside(r, x, y))
  const canStand = (x: number, y: number) => free(x - FOOT, y) && free(x + FOOT, y) && free(x, y - 1.5) && free(x, y + 1.5)

  const cols = Math.ceil(MAP_W / CELL)
  const rows = Math.ceil(MAP_H / CELL)
  const open = new Uint8Array(cols * rows)
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) open[j * cols + i] = canStand((i + 0.5) * CELL, (j + 0.5) * CELL) ? 1 : 0
  const cell = (x: number, y: number): [number, number] => [Math.min(cols - 1, Math.max(0, Math.floor(x / CELL))), Math.min(rows - 1, Math.max(0, Math.floor(y / CELL)))]
  const center = (i: number, j: number): Point => [(i + 0.5) * CELL, (j + 0.5) * CELL]

  const nearest = (x: number, y: number): Point => {
    if (canStand(x, y)) return [x, y]
    const [ci, cj] = cell(x, y)
    let best: Point | null = null
    let bestD = Infinity
    for (let radius = 1; radius < 60 && !best; radius++) {
      for (let j = cj - radius; j <= cj + radius; j++) {
        for (let i = ci - radius; i <= ci + radius; i++) {
          if (i < 0 || j < 0 || i >= cols || j >= rows || !open[j * cols + i]) continue
          if (Math.max(Math.abs(i - ci), Math.abs(j - cj)) !== radius) continue
          const p = center(i, j)
          const d = (p[0] - x) ** 2 + (p[1] - y) ** 2
          if (d < bestD) {
            bestD = d
            best = p
          }
        }
      }
    }
    return best ?? [x, y]
  }

  /** ¿línea recta libre entre a y b? */
  const clear = (a: Point, b: Point) => {
    const steps = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]))
    for (let s = 1; s < steps; s++) {
      const f = s / steps
      if (!canStand(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f)) return false
    }
    return true
  }

  const route = (from: Point, target: Point): Point[] => {
    const to = nearest(target[0], target[1])
    if (clear(from, to)) return [to]
    // A* sobre la retícula, 8 vecinos, sin cortar esquinas
    const [si, sj] = cell(...nearest(from[0], from[1]))
    const [ti, tj] = cell(to[0], to[1])
    const start = sj * cols + si
    const goal = tj * cols + ti
    const g = new Float32Array(cols * rows).fill(Infinity)
    const came = new Int32Array(cols * rows).fill(-1)
    const closed = new Uint8Array(cols * rows)
    const heap: Array<[number, number]> = [[0, start]]
    g[start] = 0
    const h = (n: number) => {
      const dx = Math.abs((n % cols) - ti)
      const dy = Math.abs(Math.floor(n / cols) - tj)
      return Math.max(dx, dy) + 0.414 * Math.min(dx, dy)
    }
    let found = false
    while (heap.length) {
      // montículo chico: basta con sacar el menor
      let m = 0
      for (let k = 1; k < heap.length; k++) if (heap[k][0] < heap[m][0]) m = k
      const [, n] = heap.splice(m, 1)[0]
      if (closed[n]) continue
      closed[n] = 1
      if (n === goal) {
        found = true
        break
      }
      const i = n % cols
      const j = Math.floor(n / cols)
      for (let dj = -1; dj <= 1; dj++) {
        for (let di = -1; di <= 1; di++) {
          if (!di && !dj) continue
          const ni = i + di
          const nj = j + dj
          if (ni < 0 || nj < 0 || ni >= cols || nj >= rows) continue
          const nn = nj * cols + ni
          if (!open[nn] || closed[nn]) continue
          if (di && dj && (!open[j * cols + ni] || !open[nj * cols + i])) continue
          const cost = g[n] + (di && dj ? 1.414 : 1)
          if (cost < g[nn]) {
            g[nn] = cost
            came[nn] = n
            heap.push([cost + h(nn), nn])
          }
        }
      }
    }
    if (!found) return []
    const cells: Point[] = []
    for (let n = goal; n !== -1 && n !== start; n = came[n]) cells.push(center(n % cols, Math.floor(n / cols)))
    cells.reverse()
    cells.push(to)
    // se estira la ruta: de cada punto se salta al más lejano que se ve
    const path: Point[] = []
    let at: Point = from
    let k = 0
    while (k < cells.length) {
      let far = k
      for (let q = cells.length - 1; q > k; q--) {
        if (clear(at, cells[q])) {
          far = q
          break
        }
      }
      path.push(cells[far])
      at = cells[far]
      k = far + 1
    }
    return path
  }

  return { canStand, nearest, route }
}

export interface Walker {
  x: number
  y: number
  facing: Facing
  moving: boolean
  /** segundos caminando (para el cuadro de la animación) */
  clock: number
  /** ruta pendiente (toque o destino) */
  path: Point[]
}

export function makeWalker(at: Point): Walker {
  return { x: at[0], y: at[1], facing: "front", moving: false, clock: 0, path: [] }
}

function face(dx: number, dy: number, was: Facing): Facing {
  if (Math.abs(dx) < 0.01 && Math.abs(dy) < 0.01) return was
  // la vista aplasta el eje norte-sur: se compara en pantalla
  if (Math.abs(dx) >= Math.abs(dy) * 1.2) return dx > 0 ? "right" : "left"
  return dy > 0 ? "front" : "back"
}

/**
 * Avanza un cuadro. `dir` es el teclado (−1..1 por eje); si viene en cero
 * se sigue la ruta pendiente. Devuelve true cuando acaba de llegar al final de su ruta.
 */
export function step(w: Walker, world: World, dt: number, dir: Point): boolean {
  let arrived = false
  let dx = 0
  let dy = 0
  if (dir[0] || dir[1]) {
    w.path = []
    const len = Math.hypot(dir[0], dir[1])
    dx = (dir[0] / len) * SPEED_X * dt
    dy = (dir[1] / len) * SPEED_Y * dt
  } else if (w.path.length) {
    const [tx, ty] = w.path[0]
    const ex = tx - w.x
    const ey = ty - w.y
    // distancia en "tiempo": cada eje tiene su velocidad
    const need = Math.hypot(ex / SPEED_X, ey / SPEED_Y)
    if (need <= dt) {
      dx = ex
      dy = ey
      w.path.shift()
      arrived = w.path.length === 0
    } else {
      dx = (ex / need) * dt
      dy = (ey / need) * dt
    }
  }
  const before: Point = [w.x, w.y]
  // por ejes: quien choca con un muro se desliza por él
  if (dx && world.canStand(w.x + dx, w.y)) w.x += dx
  if (dy && world.canStand(w.x, w.y + dy)) w.y += dy
  const mx = w.x - before[0]
  const my = w.y - before[1]
  w.moving = Math.abs(mx) + Math.abs(my) > 0.001
  if (w.moving) {
    w.facing = face(mx, my, w.facing)
    w.clock += dt
  } else {
    w.clock = 0
    // atorado en una ruta: se suelta para no caminar contra el muro
    if (w.path.length && !(dir[0] || dir[1])) {
      w.path = []
      arrived = true
    }
  }
  return arrived
}

/** columna de la hoja de sprites: 0 quieto, 1-2-3-2 al caminar (8 cuadros por segundo) */
export function frameOf(w: Walker): number {
  if (!w.moving) return 0
  return [1, 2, 3, 2][Math.floor(w.clock * 8) % 4]
}
