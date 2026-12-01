// ============================================================
// LA BOR — personajes del patio (no son la persona de contacto de un
// taller: tienen carácter propio y andan por ahí). Hoy: JUAN, de MANNNO.
// Su rol en el juego va a crecer; por ahora camina frente a MANNNO, se
// detiene cuando te acercas y suelta una de sus frases.
// ============================================================

export interface Character {
  id: string
  name: string
  /** taller para el que trabaja (su WhatsApp es el del taller) */
  spaceId: string
  /** línea corta bajo el nombre */
  role: string
  blurb: string
  /** lo que dice cuando te acercas (rota) */
  lines: string[]
  /** sheet 16×28 (4×3), igual que los avatares */
  sheet: string
}

export const CHARACTERS: Character[] = [
  {
    id: "juan",
    name: "Juan",
    spaceId: "mannno",
    role: "MANNNO · el que todo lo resuelve",
    blurb: "Consigue todo a mejor precio, sabe hacer de todo y siempre trae una solución. Si algo no tiene arreglo, es que Juan todavía no lo ha visto.",
    lines: [
      "¿Qué ocupas? Yo lo consigo.",
      "Eso tiene arreglo. Todo tiene arreglo.",
      "No lo compres todavía. Conozco a alguien.",
      "¿Más barato? Déjame hacer una llamada.",
      "Eso lo saco en una tarde.",
      "Tú dime qué y para cuándo.",
    ],
    sheet: "/assets/characters/avatars/juan.png",
  },
]

export function getCharacter(id: string): Character | undefined {
  return CHARACTERS.find((c) => c.id === id)
}
