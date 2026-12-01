// ============================================================
// LA BOR — personajes del patio (no son la persona de contacto de un
// taller: tienen carácter propio y andan por ahí). Cada uno camina su
// ronda (la ronda es geometría: vive en OverworldScene), se detiene
// cuando te acercas y suelta una de sus frases.
//
// Para agregar a alguien: una entrada aquí + su hoja de sprites en
// scripts/gen-avatar-placeholders.mjs (paleta) + NPC_SHEETS en
// avatars.ts + su ronda en ROUNDS (OverworldScene.ts).
// Emilio va a mandar foto y personalidad de cada persona: los perfiles
// marcados PROVISIONAL se afinan con eso (no inventar carácter).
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
  /** botón de su ficha y mensaje de WhatsApp ya escrito (llega al número del taller) */
  cta: string
  ask: string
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
    cta: "PREGUNTAR POR JUAN · WHATSAPP",
    ask: "Hola, vengo del recorrido de La Bor (labortulum.com). Me dijeron que Juan lo resuelve todo. Necesito: ___.",
  },
  {
    // PROVISIONAL: socio de Emilio en CONTRASTE. Falta su foto y su personalidad;
    // hasta entonces el perfil solo dice lo que es cierto del taller.
    id: "adrian",
    name: "Adrián",
    spaceId: "contraste",
    role: "CONTRASTE · socio",
    blurb: "Socio de CONTRASTE ATELIER: joyería en plata, producción y talleres presenciales.",
    lines: ["Bienvenido a CONTRASTE.", "¿Buscas una pieza o un taller? Pásale."],
    sheet: "/assets/characters/avatars/adrian.png",
    cta: "ESCRIBIR A CONTRASTE · WHATSAPP",
    ask: "Hola, vengo del recorrido de La Bor (labortulum.com). Quiero hablar con Adrián de CONTRASTE sobre: ___.",
  },
]

export function getCharacter(id: string): Character | undefined {
  return CHARACTERS.find((c) => c.id === id)
}
