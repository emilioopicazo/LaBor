// ============================================================
// LaBor — el mapa del juego: qué se pisa y dónde están las puertas.
// Unidades: px nativos del mapa (480 × 300). Los rectángulos son
// [x0, y0, x1, y1]. Se trazaron sobre el arte (map-day.png y
// map-night.png); si el arte cambia, se vuelven a trazar aquí.
// ============================================================

export type Rect = readonly [number, number, number, number]

export const MAP_W = 480
export const MAP_H = 300

/** grava pisable: patio, pasillo poniente, franja oriente, portón y calle */
export const WALK: Rect[] = [
  [90.7, 116.7, 445.3, 204],
  [90.7, 204, 108.7, 284],
  [424, 71.3, 445.3, 116.7],
  [425.3, 204, 445.3, 287.3],
  [445.3, 178.7, 452, 201.3],
  [452, 36.7, 478.7, 298.7],
]

/** lo que estorba dentro de la grava: terraza y pabellones, camión, bancas y macetas */
export const BLOCK: Rect[] = [
  [286.7, 96.7, 344.7, 148.7],
  [343.3, 116.7, 424, 186.7],
  [166, 136.7, 223.3, 172],
  [232.7, 118.7, 247.3, 131.3],
  [139.3, 172, 154.7, 184.7],
  [210, 108.7, 224.7, 122.7],
  [158, 106, 170, 121.3],
  [280, 106.7, 288, 119.3],
  [104.7, 262, 110.7, 271.3],
]

/** de noche, además: los puestos de PATIO */
export const BLOCK_NIGHT: Rect[] = [
  [112.7, 126, 142.7, 156],
  [106.7, 157.3, 131.3, 185.3],
  [160, 180.7, 193.3, 204],
  [221.3, 180.7, 251.3, 204],
  [275.3, 182, 301.3, 204],
  [302.7, 182.7, 328, 204],
  [250.7, 142, 279.3, 172],
  [282.7, 150.7, 312.7, 178.7],
]

/** dónde se para el visitante frente a cada lugar (pies) */
export const DOORS = {
  veta: [122.7, 121.3],
  mannno: [100.0, 185.7],
  contraste: [191.0, 120.7],
  p01: [265.0, 120.7],
  p02: [282.7, 139.3],
  p03: [336.0, 166.7],
  nave: [270.3, 200.0],
  soon: [100.0, 233.3],
  patio: [204.0, 188.7],
  ent: [439.3, 190.7],
} as const
