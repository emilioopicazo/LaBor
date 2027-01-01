# lessons.md — errores operativos que no hay que repetir

- **`pkill -f "<texto>"` se mata a sí mismo** si el texto aparece en el propio
  comando (heredocs incluidos). Usar `pkill -f "[v]ite preview"` o `pgrep` +
  `kill` por PID. Ya pasó dos veces (chrome, vite preview).
- **Poda de CSS por prefijo**: un bloque con selectores mixtos
  (`.overlay, .station {}`) no se borra completo; se quita solo el selector
  obsoleto. Verificar con la lista de clases antes de construir.
- **Phaser `setDeadzone` está en unidades de mundo**: dividir el porcentaje
  del viewport entre el zoom, y recalcular en `resize`.
- **Chromium headless sin GPU** rinde pocos fps con WebGL en canvas grandes;
  para pruebas usar `?renderer=canvas` y medir `fps` en `__LABOR__.getState()`
  antes de culpar al movimiento.
- **Playwright + Phaser**: los eventos de `page.mouse` en contexto móvil no son
  touch (`pointer.wasTouch` = false); el joystick se prueba con CDP
  `Input.dispatchTouchEvent`. `locator.boundingBox()` sin timeout espera 30 s.
- **Geometría**: no derivar del mockup; el PDF vectorial (pdftocairo -svg) da
  segmentos exactos y se calibra con una cota conocida.
- **Nunca poner un patrón de `pkill`/`pgrep -f` en la misma llamada que otros comandos**: el shell de la herramienta acaba matándose (exit 144), aunque el patrón lleve `[p]`. Comprobar con `ps | grep "[p]atrón"` y dejar que los procesos terminen solos, o matarlos en una llamada aparte sin ningún otro texto.
- **Phaser se monta detrás de la intro**: cualquier animación lanzada en
  `create()` del primer patio corre tapada por el portón; la llegada visible se
  dispara desde React al abrirse el portón (`gameCommands.arrive()`), con guarda
  de 1 s para no duplicarla. En pruebas, `getState()` solo se ve tras el segundo
  toque, así que el muestreo de zoom empieza ahí.
- **Renderer canvas dibuja los `Text` con `setResolution(2)` al doble** (medido
  con `renderer.snapshot`: 66 px vs 33 px en WebGL). Para juzgar tamaños de
  texto usar WebGL headless con `--use-gl=angle --use-angle=swiftshader
  --enable-unsafe-swiftshader`; el canvas solo sirve para lógica y fps.
- **`→ PIEZA` instala sola al llegar** (`arrived` → `triggerAction`): una prueba
  no debe contar toques de INSTALAR; hay que leer `installed.length` y no tocar
  "VER" después de completar, porque abre el overlay y pausa la escena.
- **El servidor `vite preview` no sobrevive entre días de sesión**: antes de
  correr pruebas, comprobar `curl -s -o /dev/null -w "%{http_code}" :4173` y
  relanzarlo con `nohup` si no responde (la primera prueba del día falló con
  `ERR_CONNECTION_REFUSED`).
- **Capturas de overlays**: esperar ≥ 500 ms tras abrirlos; si no, salen a
  media animación de entrada (opacidad parcial) y parecen translúcidos sin serlo.
- **iOS pinta "↗" (U+2197) como emoji** en botones; también "▶"/"❚❚" pueden
  salir como emoji. En botones: texto sin glifos; iconos con CSS (chevrón,
  triángulo de play, barras de pausa).
- **Orden de hojas CSS**: `game.css` se importa después de `experience.css`;
  una regla en un `@media` de `experience.css` no gana a una regla normal de
  `game.css` con la misma especificidad. Las anulaciones de móvil van al final
  de `game.css`.
- **No reconstruir `dist/` mientras corre el gate de 6 viewports**: vite
  preview sirve archivos con hash y las páginas abiertas fallarían al cargar
  chunks viejos. Editar código sí; `npm run build` solo cuando termine.
- **El servidor de preview hay que lanzarlo con `setsid nohup … &`**; con
  `nohup` a secas muere al cerrar la llamada de la herramienta.
- **Las `@keyframes` que animan `transform` pisan el `transform` inline**: el
  marcador INGRESO del intro apareció en (0,0) porque su `translate` iba en
  `style` y la animación de "sello" animaba `transform`. En SVG, la posición va
  en un `<g transform="translate()">` padre y la animación en un `<g>` hijo.
- **Al mover NPCs decorativos (obra) hay que filtrar en las pruebas**: el test
  del ciclo de eventos contaba `npcs.length` y falló al aparecer el albañil;
  `debugState()` ahora marca `worker: true` y las pruebas cuentan solo los del bazar.
- **Un favicon SVG no se anima en Chrome/Safari**: solo Firefox respeta SMIL.
  Para animarlo en los demás hay que cambiar el `href` del `<link rel="icon">`
  por frames (data URI), poco frecuente y respetando `prefers-reduced-motion`.
- **La paleta se cambia en cuatro lugares**: tokens CSS (`experience.css`),
  constantes de Phaser (`PALETTE` en `WorldScene.ts` + `roofStyle`), tokens
  inline de `/acerca/` y el generador del OG en el scratchpad. Mantener los
  alias (`--ochre*`, `--teal`, `--rust`) evitó tocar cien reglas.
- **No publicar precios ni inventar detalles del espacio**: Emilio quitó los
  precios de todo el sitio (la renta es la razón para escribir) y los detalles
  "baño y bodega" / "salida propia a la calle" que yo había inventado. Regla:
  en lo comercial, solo datos que él dio; lo demás, ambiguo. Tampoco fechas de
  entrega ("abre en noviembre") si no las pidió públicas.
- **Menos señalética**: las balizas (rombos / palomitas) y los textos extra en
  techos e interiores confundían y amontonaban. Minimal: nombre + estado en el
  techo, interior liso, se entra caminando sin botón.
- **Las pruebas viven en el repo** (`tests/smoke.mjs`): el scratchpad y
  `node_modules` se pierden cuando el contenedor se reinicia entre sesiones; dos
  veces se perdieron las suites. Playwright global se importa con
  `createRequire(import.meta.url)("playwright")` (el `import` ESM no lo resuelve).
- **Un edificio cerrado dentro del polígono caminable** no se puede recortar sin
  hueco: se bloquea con un rectángulo `solid` en OBSTACLES (P03). El parser lo
  separa de los muros para que no se dibuje como muro.
- **Cambiar el estado de un espacio toca**: `spaces.ts`, el generador del mapa
  (`interior` / `solid` + muros + POI INFO), JSON-LD de `index.html`, y la tabla,
  el párrafo y el FAQ de `/acerca/`. La prueba de humo verifica los cuatro.
- **Una prueba de "se mueve" no puede medir una sola ventana corta**: Juan hace
  pausas en cada parada de su ronda y la prueba falló por 0.1 px. Se sondea hasta
  8 s y pasa en cuanto se movió.
- **"Alcanzable" no es "pisable en un punto fijo"**: la carta junto al muro del
  P02 se podía leer (radio 46 px) pero el punto de prueba caía dentro del muro.
  La prueba busca cualquier punto pisable dentro del radio de lectura.
- **Los beneficios se definen antes de publicarse, y lo apagado también se
  publica**: dejé una plantilla de descuento con `enabled: false` y un código de
  ejemplo; no salía en el juego pero viajaba en el JS público. Lo que no está
  definido no se escribe en los datos, ni apagado.
- **Los perfiles de personas reales no se inventan**: Adrián entró con aspecto y
  frases neutros, marcado como provisional, hasta tener foto y personalidad.

- **Estado de instancia de una escena Phaser sobrevive a `scene.start`**: el
  `Map` de contenedores de techo no se limpiaba y, al volver de un taller, los
  techos nuevos se agregaban a contenedores ya destruidos: el patio quedaba sin
  techos. Todo lo que guarde objetos de juego se reinicia al construir el mundo,
  y la prueba de humo ahora entra y sale de un taller.
- **Un viaje rápido hacia algo que se mueve apunta a donde estaba**: "IR CON
  JUAN" llegaba al punto viejo y no abría su ficha. El personaje espera mientras
  es el destino, y al llegar la acción es del destino aunque haya otra cosa más
  cerca.
- **La prueba tiene que usar el perfil que tiene la gente**: el fixture llevaba
  los campos nuevos y dejó de probar la migración de perfiles guardados. El
  perfil de prueba es el viejo, sin `cards` ni `met`.
- **Quitar una oferta toca diez lugares**: al dejar de rentar las naves por
  módulos hubo que cambiar `spaces.ts`, el generador del mapa (edificio + POI),
  el letrero del techo, la ficha, el menú, el intro, `rooms.ts`, las tres
  descripciones meta, palabras clave, ofertas y FAQ del JSON-LD (duplicado en
  `index.html` y `/acerca/`), la tabla y el FAQ visibles de `/acerca/`. La
  prueba de humo busca "naves" en el HTML servido para que no quede ninguna.
- **Un conteo con plural fijo se rompe cuando queda uno**: "VER 4 ESPACIOS
  DISPONIBLES" pasó a "VER 1 ESPACIOS…" al salir las naves de la lista.
- **La imagen de vista previa también es texto publicado**: al quitar las naves
  limpié metas y JSON-LD, pero `og/labor-og.jpg` seguía diciendo "PABELLONES Y
  NAVES EN RENTA" y no había generador. Ahora `scripts/gen-og.mjs` la genera; si
  cambia el texto, se sube la versión del nombre (las redes la guardan por URL).
- **Lo que parece botón tiene que serlo**: la pastilla MÁS INFO del techo se
  veía tocable y no hacía nada (o abría la carta de música que quedaba cerca).
  El letrero completo es tocable y lleva a la ficha; la pastilla cae sobre la
  placa del piso.
- **Todo lo que está en `public/` es público**: los planos de origen (con
  "Nave 01–03" y sus m²) se servían sin estar enlazados. Viven en `reference/`
  y el modo `?mapdebug=1` solo los carga en desarrollo.
- **`npx tsc --noEmit -p .` no revisa nada aquí** (el tsconfig raíz solo tiene
  referencias): el chequeo de tipos real es `npm run build` (`tsc -b`).

## Landing (dic 2026)

- **Un reinicio con clase + etiqueta le gana a una clase sola**: `.lb h2 { margin: 0 }`
  anuló los márgenes de `.lb-g-paper__h` y `.lb a { color: inherit }` dejó negro
  sobre negro el texto de una placa. Los reinicios van con `:where()` (peso cero).
- **`hidden` pierde contra cualquier `display` de una clase**: la placa "Walk in"
  seguía a la vista. Lo que se esconde con el atributo lleva `.clase[hidden] { display: none }`.
- **`textContent` pega los `<span>` y se come los `<br>`**: "ComunalOpening soon",
  "One spaceleft.". En pruebas, `innerText` o el texto de cada elemento por separado.
- **Un evento que cruza la medianoche** (6 pm a 12:30 am) tenía el fin antes que el
  inicio: nunca era "próximo". `eventEnd` suma un día cuando `end` ≤ `start`; el
  rótulo de horario ya no asume PM en las dos puntas.
- **Anunciar un evento cambia el "hoy" de las pruebas**: las comprobaciones de
  "día sin evento" (sin montaje, sin "!") llevan reloj fijo en un día sin anuncio.
- **La vista previa se saca del sitio mismo**, no de una hoja aparte: así no se
  desfasa del logo ni del plano. Va con el plano limpio (sin nombres ni estados)
  para que no caduque, y por eso se captura a menos de 1060 px de ancho
  (composición de teléfono) con `deviceScaleFactor` 1.2.
- **El arte en pixeles se guarda a su tamaño nativo** (480 × 300) y se agranda en
  pantalla; subirlo ya agrandado ×3 pesaba 15 veces más sin verse distinto.
- **El recorrido anterior no se borra para cambiar la entrada**: quedó detrás de
  `?classic` con sus hojas de estilo cargadas solo ahí. Sus pruebas apuntan a esa
  dirección.
- **"Se ve un poco AI"** (Emilio, 30 dic): lo delataban las versalitas espaciadas
  en todo, las pastillas de color por estado, la caja de "SHEET 01 / NOT TO
  SCALE", la retícula de letras y números en los márgenes y los números de hoja
  en lista, techos y piso. Fino es: solo nombres, una familia en pocas medidas,
  gris para lo secundario, líneas de un pixel, un solo acento (el punto naranja
  del espacio disponible). Si un adorno no dice nada, no va.
- **La comunicación de la marca va en inglés** (Emilio lo corrigió la noche del
  30 dic: "los textos están terribles todos en español... ya te había dicho").
  Horas antes yo había pasado el sitio y los posts a español por leer al pie de
  la letra un mensaje que citaba ejemplos en inglés. El sitio abre en inglés
  (`DEFAULT_LANG` en `copy.ts`); el español queda a elección en el pie, no por
  idioma del navegador: quien abre el sitio ve lo mismo que Emilio. PATIO conserva
  su fórmula publicada (*Open workshop · Creative bazaar*). Si un mensaje
  contradice una instrucción anterior sobre el idioma, se pregunta antes de
  traducir todo.
- **El videojuego se presenta en su propio lugar**: un botón "Play" suelto sobre
  el plano no se entendía. Tiene su franja (dibujo, qué es, Jugar) y el menú la
  enlaza; el plano ya no lleva nada del juego encima salvo quien lo camina.
- **Un `position: absolute` dentro de una caja de ancho 0 parte el texto palabra
  por palabra**: el titular nuevo (sin `nowrap`) salió en columna. En la hoja,
  los textos sueltos llevan `white-space: nowrap` o un ancho.
- **Contra un muro, quien camina se acerca de a poquito** (cada cuadro prueba su
  paso completo; uno corto sí cabe): una prueba que exigía 0 px de diferencia
  falló por redondeo. Se compara con 1 px de tolerancia.

## Despliegue (dic 2026)

- **La rama por defecto es producción** (`claude/new-session-ikpkr4`): Vercel
  publica en labortulum.com cada push que recibe. Una sesión que nace en esa
  rama no hace commit ahí "para ir guardando". El sitio nuevo se trabajó en
  `landing-2027` y se propuso con un pull request en borrador; los pasos para
  salir y para volver atrás están en `CLAUDE.md`.
- **El estado de un despliegue se lee en GitHub** (`gh api repos/<dueño>/<repo>/commits/<sha>/status`,
  contexto "Vercel", y `/deployments`): el conector de Vercel de la sesión no
  tenía permiso sobre el proyecto `la-bor`. GraphQL de GitHub tampoco está
  disponible en estas sesiones: `gh pr ...` falla; se usa `gh api` (REST).
- **Las vistas previas de Vercel piden sesión**: `curl` y los lectores de
  páginas reciben una redirección al inicio de sesión. Para comprobar que la
  vista previa es el mismo build, se abre en el navegador de Emilio y se
  comparan los nombres con hash de `/assets/index-*.js` con los de `dist/`.
