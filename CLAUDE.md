# CLAUDE.md — LaBor (labortulum.com)

Instrucciones para cualquier sesión de Claude Code que toque este repo.
Antes de cambiar algo, lee `README.md` (qué es cada archivo) y `lessons.md`
(errores que ya pasaron y no se repiten). Este repo es **público**: nada de
llaves, contraseñas ni datos privados en ningún archivo.

## Estado (31 dic 2026)

| | Rama | Qué sirve | Dónde se ve |
|---|---|---|---|
| **Producción** | `claude/new-session-ikpkr4` (la rama por defecto) | El recorrido anterior (commit `c8fd1c2`, 2 dic 2026) | https://www.labortulum.com |
| **Sitio nuevo** | `landing-2027` | El landing (`src/landing/`): el plano, quién está, PATIO de noche y el videojuego adentro | https://la-bor-git-landing-2027-emiliopicazo.vercel.app (la vista previa de la rama; pide sesión de Vercel) |

- Vercel (proyecto `la-bor`, equipo `emiliopicazo`) está conectado a GitHub:
  **cada push a la rama de producción se publica solo** en labortulum.com;
  cada push a cualquier otra rama genera una vista previa y no toca producción.
- `landing-2027` está terminada, probada y **lista para salir**. El pull
  request #1 (en borrador) va de `landing-2027` a la rama de producción:
  fusionarlo **es** desplegar.
- El sitio nuevo está **en pausa**: sale cuando Emilio lo diga.

## Regla de oro

**Nada llega a `claude/new-session-ikpkr4` sin que Emilio lo pida con todas sus
letras ("despliega", "súbelo a producción").** Ni push, ni merge, ni un arreglo
chiquito. Un "se ve bien" o un "avanza" no es permiso para desplegar.

- Si tu sesión está parada en la rama de producción (las sesiones de Claude Code
  en la web suelen nacer ahí), **no hagas commit ni push** hasta pasarte a
  `landing-2027`:
  `git fetch origin landing-2027:landing-2027 && git switch landing-2027`
- Si tu sesión solo puede empujar a su propia rama y esa rama es la de
  producción, trabaja sin empujar y díselo a Emilio.
- El trabajo nuevo va en `landing-2027` (o en una rama que salga de ella). Se
  prueba ahí y se mira en su vista previa. A producción solo llega lo que ya se
  vio en una vista previa.

## Antes de dar algo por terminado

```bash
npm ci
npm run build                 # tsc -b + vite build (es el chequeo de tipos real)
# servidor del build, en una llamada aparte (ver lessons.md: setsid nohup ... &)
npx vite preview --port 4173
node tests/landing.mjs        # 58 comprobaciones: el landing y el juego, inglés y español, escritorio y teléfono
node tests/smoke.mjs          # 73: el recorrido anterior (?classic) y lo que se publica sin JS
```

Las dos suites en verde, y mirar capturas en escritorio y teléfono
(`LABOR_SHOTS=/ruta node tests/landing.mjs`). No se dice "funciona" sin haberlo
visto.

## Desplegar (solo cuando Emilio lo diga)

1. Repasar con él la lista de **Pendiente de Emilio** (abajo). Lo que no esté
   confirmado se corrige antes, en `landing-2027`.
2. Comprobar que `landing-2027` contiene todo lo de producción (sirve en
   cualquier clon, también en los que solo traen una rama):
   ```bash
   git fetch origin claude/new-session-ikpkr4:refs/remotes/origin/claude/new-session-ikpkr4 landing-2027:refs/remotes/origin/landing-2027
   git merge-base --is-ancestor origin/claude/new-session-ikpkr4 origin/landing-2027 && echo "avance directo"
   ```
   Si no dice "avance directo", alguien empujó a producción: trae esa rama a
   `landing-2027`, resuelve, vuelve a probar y sigue.
3. Pruebas en verde sobre ese commit exacto.
4. Publicar, de una de dos maneras (las dos hacen lo mismo):
   - En GitHub: abrir el pull request #1, **Ready for review** y **Merge**.
   - Desde la terminal, después del `fetch` del paso 2:
     ```bash
     git push origin refs/remotes/origin/landing-2027:refs/heads/claude/new-session-ikpkr4
     ```
     Publica exactamente el commit que se probó. No lleva `--force`: si no es
     un avance directo, git lo rechaza y se vuelve al paso 2. Si la sesión
     está parada en la rama de producción, después `git pull --ff-only`.
5. Esperar a Vercel (en GitHub, el estado del commit: contexto "Vercel") y
   comprobar producción:
   ```bash
   LABOR_URL=https://www.labortulum.com node tests/landing.mjs
   ```
   y a ojo, en computadora y en teléfono: el plano y la lista, Day / Night,
   Play y caminar, los botones de WhatsApp, el pie, `/?lang=es`, `/acerca/` y
   `/?classic`.
6. Avisar a Emilio qué quedó publicado, con la hora.

### Volver atrás

- Lo más rápido: en Vercel → proyecto `la-bor` → Deployments → el despliegue de
  producción anterior (`c8fd1c2`) → **Instant Rollback**. No toca el código.
- Por código: `git revert` de lo que se fusionó, en la rama de producción, y
  push (eso vuelve a desplegar).

## Reglas de contenido (son de Emilio; no se negocian)

- **Solo datos que él dio.** Sin precios. Sin fechas, horarios ni detalles de
  un espacio que él no haya dicho. Lo que no se sabe, no se escribe.
- **Inglés primero.** El sitio abre en inglés, como toda la comunicación de la
  marca; el español se elige en el pie (`DEFAULT_LANG` en `src/landing/copy.ts`).
  Lo que leen los buscadores (`<title>`, descripción, JSON-LD, `/acerca/`)
  sigue en español a propósito.
- **Menos es más.** Solo nombres: sin números de hoja, sin etiquetas obvias, sin
  adjetivos, sin pastillas de color. Si un adorno no dice nada, no va.
- **El logo** es el candado cerrado LaBor + TALLERES. No se le agrega nada, no
  se gira ni se deforma.
- **Inquilinos**: solo nombres (VETA, MANNNO, CONTRASTE, Comunal, Doggo Care),
  sin sus logos.
- **Rojo primer y verde máquina casi nunca juntos** ("se ven como de navidad").
- **Botones sin flechas ni triángulos de texto** (iOS los pinta como emoji): van
  dibujados en CSS (`.lb-out`, `.lb-tri`).
- **Nada de "naves" en renta** ni "Nave 0N" en lo que se sirve.
- **El videojuego** vive dentro del landing y lo apoya; no es la entrada y es
  otro universo visual. Sus personajes no llevan protagonismo.
- **PATIO** conserva su fórmula publicada: *Open workshop · Creative bazaar*.

## Dónde se cambia lo que más cambia

| Qué | Dónde |
|---|---|
| Un inquilino, un estado, una línea de la lista | `src/landing/copy.ts` (los dos idiomas) y `src/landing/links.ts` (su botón); además `public/acerca/index.html` y el JSON-LD de `index.html` |
| La fecha de PATIO | `src/data/events.ts` (`EVENTS`); además `public/acerca/index.html` y el JSON-LD de `index.html`. Pasada la fecha, el sitio deja de decirla solo |
| Teléfonos y contacto | `src/data/spaces.ts` |
| El idioma con el que abre | `DEFAULT_LANG` en `src/landing/copy.ts` (una palabra) y las pruebas |
| La vista previa al compartir | `node scripts/gen-og.mjs` con el preview corriendo, subiendo la versión del nombre del archivo |

## Pendiente de Emilio (antes de salir)

1. **La fecha de PATIO.** El sitio anuncia jueves 14 de enero de 2027, de 6 pm a
   12:30 am (lista, cinta, plano de noche, juego, `/acerca/` y JSON-LD). Salió
   de "un jueves cercano al 15 de enero" y "el horario de siempre, de 6:00 a
   12:30"; falta que la confirme.
   Si no está firme, se quita el evento y el sitio dice que la próxima fecha se
   anuncia ahí.
2. **La dirección de marca.** Hay tres propuestas en revisión (01 Paper,
   02 Machine, 03 Paper × Machine). El sitio hoy es papel de día y negro con
   PATIO en naranja de noche. Cuando elija, se ajustan color, textura y
   tipografía; no cambia la estructura.
3. **Comunal y Doggo Care** aparecen como "Opening soon". Cuando abran: su
   oficio en una línea, su Instagram y su WhatsApp.
