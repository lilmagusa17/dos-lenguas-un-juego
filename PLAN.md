# Plan de desarrollo — 1 día · "Dos lenguas, un juego"

Objetivo: cerrar todos los puntos de **Definición de terminado** de `CLAUDE.md` en una jornada
de ~9 horas, con pruebas automatizadas que respalden cada punto.

Estado inicial: repositorio con `CLAUDE.md` y `sketch.ino`. Sin código todavía.

> **Actualizado el 2026-12-01** con el nuevo alcance: botón **Comprobar** en las cartas-pista,
> pistas N3 convertidas en oraciones, y seed cargado desde `cartas-pista-contenido.csv`.
> La paleta se rehízo en claro (§5.2): la anterior estaba demasiado oscura para un niño.

## 0. Decisiones ya tomadas (no gastar tiempo discutiéndolas)

| Tema | Decisión |
|---|---|
| Stack | Next.js 15 (App Router) + TypeScript + Tailwind + `@supabase/ssr`, deploy en Vercel |
| Pruebas unitarias | Vitest (lógica pura, sin DOM donde sea posible) |
| Pruebas E2E | Playwright, con el reproductor de YouTube **simulado** (ver §2) |
| Pruebas de RLS | script Node con cliente anónimo (`anon key`) |
| Cartas de juego | el mazo impreso real: 27 letras (`n1-01..27`), 20 palabras (`n2-01..20`), 20 verbos (`n3-01..20`), leídos de `CARDS2d.pdf`, `CARDS3hopefuly.pdf` y la lámina del alfabeto; el orden vive en `data/vocabulario.ts` y **el orden es el id** |
| Cartas-pista | 8 por nivel, igual que `CARTAS_POR_NIVEL = 8` → `p-11..18`, `p-21..28`, `p-31..38` |
| Total de filas del seed | 67 de juego + 24 de pista = **91 cartas** |
| Contenido de las pistas | se carga de `cartas-pista-contenido.csv`; las respuestas se validan contra `RESPUESTA[][]` |

`RESPUESTA[][]` actual (`sketch.ino:77`), que es la fuente de verdad:

```
p-11..18 → 3 4 5 4 6 3 5 4
p-21..28 → 3 4 5 7 4 4 8 3
p-31..38 → 3 5 2 4 6 2 4 3
```

### ⚠ `cartas-pista-contenido.csv` todavía no existe

`CLAUDE.md` dice que el seed lo carga de ahí, pero el archivo no está en el repositorio. El Bloque A
lo crea. Columnas:

```csv
id,word,answer,illustration,notes
p-11,ANA,3,nina-saludando,
p-31,"Ana come tres manzanas",3,nina-comiendo,
```

Para N1 y N2 el contenido sale de los comentarios de `sketch.ino` (ANA, LUIS, MARÍA… / SOL, CASA,
PERRO…), que ya cuadran con `RESPUESTA[][]`. **Las 8 filas N3 hay que escribirlas**: son oraciones
nuevas, y para eso hace falta la lista real de palabras de las cartas `n2-*` y `n3-*` del equipo.
El validador del Bloque B las revisa una por una; lo que no se puede automatizar es inventarlas.

**Molde de las pistas N3:** `[nombre] + verbo + número + cosa`.
"Dos pájaros vuelan", "Ana come tres manzanas". El nombre se deletrea (N1), la cosa sale de las
cartas N2 y el verbo de las N3. El número va **en letras** y tiene que coincidir con `answer`.

## 1. Cronograma

### Bloque A — 0:00 → 1:00 · Cimientos y contenido
- `create-next-app` con TS + Tailwind + ESLint. Instalar `@supabase/ssr`, `@supabase/supabase-js`,
  `qrcode`, `vitest`, `@testing-library/react`, `@playwright/test`.
- Crear proyecto en Supabase. Guardar `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` y
  `SUPABASE_SERVICE_ROLE_KEY` en `.env.local` (y en Vercel al final).
- `supabase/schema.sql`: tablas `cards` y `admins` como están en `CLAUDE.md`, más:
  - vista `cards_public` = todas las columnas de `cards` **menos `answer`**;
  - RLS en `cards`: `select` público, `insert`/`update` solo si `auth.jwt() ->> 'email'` está en `admins`;
  - `grant` **por columna** para `anon`, sin `answer`: Postgres no tiene RLS por columna, así que la
    única forma de que un anónimo no lea el dígito del cofre es no otorgárselo nunca;
  - `grant select on cards_public to anon, authenticated`.
- **`cartas-pista-contenido.csv`**: 24 filas. N1 y N2 salen de `sketch.ino`; las 8 de N3 se escriben
  con el molde, usando el vocabulario real de las cartas del equipo.
- `scripts/seed.ts`: 67 filas de juego con su palabra impresa, tomadas de `data/vocabulario.ts`
  (cambiar una palabra o el orden del mazo es editar ese archivo, nada más) + 24 filas leídas del
  CSV. `show_word = false` en todas las pistas.
- Deploy vacío a Vercel para tener dominio desde temprano (los QR lo necesitan).

**Salida del bloque:** `npm run dev` levanta, base con 91 filas, pistas con su texto y su respuesta.

### Bloque B — 1:00 → 2:15 · Lógica pura + sus pruebas (TDD)
Todo en `src/lib/`, sin React. La prueba primero, la función después.

| Archivo | Función | Pruebas |
|---|---|---|
| `youtube.ts` | `parseYouTubeId(url)` | los 4 formatos (`watch?v=`, `youtu.be/`, `shorts/`, `embed/`) + basura → `null` |
| `youtube.ts` | `shouldLoop(currentTime, endS)` | antes / justo en / después del fin; `endS` nulo |
| `youtube.ts` | `clampClip({startS, endS, duration})` | fin menor que inicio, negativos, fin nulo |
| `cards.ts` | `parseCardId(id)` | `n2-05` → `{level:2, kind:'game'}`; `p-31` → `{level:3, kind:'clue'}`; ids inválidos |
| `cards.ts` | `cardStatus(card)` | `'sin-video'` / `'listo'` |
| `levels.ts` | `levelTheme(level)` | Playa / Jungla / Cueva, con color e ícono |
| `clues.ts` | `parseClueCsv(text)` | 24 filas, ids correctos, `answer` entre 1 y 9, columnas faltantes → error con el número de línea |
| `clues.ts` | **`validateN3Sentence(word, answer)`** | ver abajo |
| `seed.ts` | `buildSeedRows(n, clues)` | total correcto, ids sin repetir, `show_word` correcto, `answer` solo en pistas |

**`validateN3Sentence`** es la pieza nueva y la que más barato sale automatizar. Comprueba que:
1. la oración contiene exactamente **un** número escrito en letras (`uno`…`nueve`, con sus plurales
   y femeninos: "dos", "tres", "una");
2. ese número, convertido a dígito, es igual a `answer`;
3. **no** aparece ningún dígito (`3` en vez de "tres" reprueba);
4. cada palabra de contenido existe en el vocabulario de las cartas `n2-*` / `n3-*` que se le pasa,
   ignorando el nombre propio inicial (que es N1, deletreado) y las palabras funcionales;
5. la oración tiene entre 3 y 7 palabras.

Y una prueba de integridad que vale por media revisión a mano: **las 24 respuestas del CSV, en
orden, son iguales al arreglo `RESPUESTA[][]`** escrito como literal en el propio test. Si alguien
cambia el firmware y no el CSV, falla CI.

**Salida:** `npm run test` verde, ~30 pruebas unitarias.

### Bloque C — 2:15 → 3:45 · Vista pública `/c/[id]`
- Server Component: lee de `cards_public` (nunca de `cards`, así `answer` no puede filtrarse por error).
- `CardPlayer.tsx` (client): carga la IFrame Player API después del primer render, con `playsinline=1`,
  `mute=1`, `rel=0`, `controls=0`; bucle manual con `setInterval` + `seekTo(startS)` cuando
  `shouldLoop()` es verdadero o el estado es `ENDED`.
- Controles propios: **Repetir** y **0.5× / 1×**, botones de 56 px.
- Encabezado con el color del nivel; palabra en grande solo si `show_word`.
- **`RevealButton` ("Comprobar")**, lo nuevo de este alcance:
  - Aparece solo en las cartas-pista (`show_word === false`).
  - Cerrado: el niño no ve texto. Abierto: ve `word` — la palabra en N1 y N2, la **oración completa**
    en N3, con el número en letras.
  - Es un `<button aria-expanded>` que alterna un bloque ya renderizado en el servidor pero oculto;
    no pide nada a la red. El texto ya venía en `cards_public`: lo que nunca viaja es `answer`.
  - Se puede volver a cerrar ("Ocultar"). Se pulsa **después** de responder, así que el estado
    inicial siempre es cerrado, incluso al volver atrás.

**Pruebas del bloque** (Vitest + Testing Library, con `window.YT` simulado):
1. `show_word: true` → la palabra se ve y no hay botón Comprobar.
2. `show_word: false` → al cargar no aparece la palabra por ningún lado del DOM.
3. `show_word: false` → al pulsar **Comprobar** aparece `word`; al pulsar otra vez, desaparece.
4. Carta N3 → lo revelado es la oración completa y contiene el número en letras, no en dígito.
5. `youtube_id: null` → estado vacío amable, no un error.
6. Repetir → llama `seekTo(startS)`. 0.5× → llama `setPlaybackRate(0.5)`.

### Bloque D — 3:45 → 4:15 · Login y sesión
- `/login` con Supabase Auth (magic link; email + contraseña como respaldo, más rápido en el celular).
- Helper `getAdminEmail()` en el servidor: sesión válida **y** email presente en `admins`.
- `middleware.ts` refresca la sesión y protege `/admin*`.

**Pruebas:** unitaria de `isAdmin(session, adminsList)` — sin sesión, email no listado, email listado,
diferencia de mayúsculas.

### Bloque E — 4:15 → 5:45 · Panel de edición sobre `/c/[id]`
- Visible solo si `getAdminEmail()` devuelve algo; las familias nunca lo ven.
- Campo de link → `parseYouTubeId` al pegar, con aviso si no se reconoce el formato.
- **Marcar inicio** / **Marcar fin** = `player.getCurrentTime()` redondeado a 2 decimales; los campos
  numéricos quedan editables para el ajuste fino.
- **Texto:** `<textarea>` de dos líneas, no `<input>`. En N1 y N2 recibe una palabra; en las pistas N3
  recibe la **oración completa**, que no cabe cómoda en una sola línea de celular.
  Debajo, en vivo, el resultado de `validateN3Sentence` cuando la carta es `p-3x`: un aviso suave,
  no un bloqueo — el admin puede guardar igual, porque a veces la carta impresa manda.
- Casilla "mostrar texto", vista previa del bucle y **Guardar** (Server Action que escribe en `cards`).
- Revalidar la ruta después de guardar.

### Bloque F — 5:45 → 6:45 · `/admin` y `/admin/imprimir`
- `/admin`: cuadrícula de las 91 cartas con insignia **sin video** / **listo**, filtros por nivel, por
  tipo y por estado (los filtros son enlaces: cada combinación es una URL y la página funciona sin
  JavaScript), enlace a `/c/[id]`.
- `/admin/imprimir`: QR en SVG generados en el cliente con `qrcode`, contenido `<origin>/c/<id>` tomado
  de `window.location.origin` (nada que configurar; `NEXT_PUBLIC_SITE_URL` lo sobrescribe), 16 por
  página A4, ID y palabra legibles debajo, guías de corte y una franja con el color del nivel.

**Pruebas:** unitarias de `admin-view` (filtros, orden del mazo, paginación, URL del QR) y de
`AdminCardGrid`/`QrSheet` con Testing Library. E2E — la hoja renderiza 91 `<svg>` y el ID impreso
coincide con el de cada QR.

### Bloque G — 6:45 → 8:15 · E2E, RLS y despliegue

**20 specs de Playwright, viewport de celular (412×915), sin red y sin proyecto en la nube.**
`npm run test:e2e` levanta dos servidores por sí solo: `e2e/fake-supabase.ts` (un PostgREST y un
GoTrue falsos, sembrados con el mismo `buildSeedRows` del seed real) y la app apuntando a él. La
IFrame API de YouTube se reemplaza en el navegador (`e2e/fake-youtube.ts`), así que ninguna prueba
toca la red: un embed de terceros haría la suite inestable, y una suite inestable sobre el clip de
un niño sordo es peor que no tenerla.

En una máquina sin el Chromium de Playwright: `E2E_CHANNEL=chrome npm run test:e2e` usa el Chrome
o el Edge ya instalados.

- `familia.spec.ts` (6): el clip arranca donde lo marcó el admin y **vuelve solo al inicio** al pasar
  el fin; Repetir; 0.5× con `aria-pressed`; carta sin video con mensaje amable y sin botones muertos;
  un id que no está impreso da 404; la familia nunca ve el panel de admin.
- `pistas.spec.ts` (4): la palabra no se ve hasta pulsar **Comprobar** — medido por la altura real del
  panel, porque el texto está dentro de un contenedor recortado; en N3 revela la oración completa y
  **sin dígitos**; el HTML servido no contiene la palabra `answer`; la pista siempre abre cerrada,
  también al recargar.
- `admin.spec.ts` (10): sin sesión, `/admin` y `/admin/imprimir` mandan al login; el enlace mágico
  entra de verdad (pasa por `/auth/callback`, con las cookies que escribe `@supabase/ssr`); los
  filtros recortan la cuadrícula; **el flujo cronometrado** escanear → pegar link → marcar inicio →
  marcar fin → guardar, que **falla si pasa de 60 s** y verifica lo que quedó escrito, no lo que dice
  la pantalla; un fin antes del inicio se guarda como "sin fin"; la oración N3 se guarda y la pista
  nunca queda con `show_word = true`; el aviso del molde no bloquea; la hoja imprime 91 QR en 6
  páginas; salir cierra la sesión.

Lo que la suite **no** prueba: RLS. Un servidor falso no puede. Eso lo prueba `scripts/test-rls.ts`
contra el proyecto real, con la `anon key`: `update` e `insert` sobre `cards` deben fallar, `select`
sobre `cards_public` debe funcionar, y leer la columna `answer` debe fallar tanto en la vista como
en la tabla.

Luego: variables de entorno en Vercel, deploy a producción, imprimir una hoja de QR de verdad y
**escanear 3 cartas con la cámara nativa del celular** (una de juego con video, una sin video y una
pista N3, para ver el botón Comprobar en la mano del niño).

### Bloque H — 8:15 → 9:15 · Colchón y accesibilidad
- Revisión: contraste AA en los tres temas, `lang="es-CO"`, foco visible, objetivos ≥48 px, todo
  alcanzable con una mano.
- `README.md` corto: cómo correr el seed, cómo agregar un admin, cómo reimprimir los QR, cómo editar
  el CSV de pistas.
- Arreglar lo que salga del escaneo real.

## 2. Riesgos y cómo se neutralizan

| Riesgo | Mitigación |
|---|---|
| La IFrame API hace las pruebas lentas e inestables | En Vitest y Playwright se inyecta un `window.YT` falso que registra `seekTo` y `setPlaybackRate`. Ninguna prueba depende de la red de YouTube; el video real se valida a mano en el Bloque G. |
| **Las 8 oraciones N3 no están escritas** | Es trabajo humano, no de código, y bloquea el seed. Se hace al principio del Bloque A, con la lista de cartas `n2-*`/`n3-*` a la vista. `validateN3Sentence` revisa cada una al cargarlas. |
| **El vocabulario de las oraciones se sale de las cartas** | El validador compara contra la lista real de palabras y falla nombrando la palabra intrusa. Sin eso, el niño ve en la oración una palabra que nunca ha visto en una carta. |
| **Comprobar revela algo que no debía** | `answer` no sale de la base: la vista pública lee `cards_public`, que no tiene esa columna. El botón solo alterna un texto que ya estaba permitido. Tres pruebas lo vigilan (componente #2 y #3, E2E #3). |
| Autoplay bloqueado en móvil | `mute=1` siempre. El sonido es opcional por diseño: el niño es sordo. |
| El magic link consume tiempo en el celular | Habilitar también email + contraseña y crear la cuenta del equipo en el Bloque D. |
| Las respuestas se desincronizan del firmware | Una prueba unitaria compara las 24 respuestas del CSV contra `RESPUESTA[][]` escrito como literal en el test. |
| No alcanza el día | Orden de recorte: primero los filtros de `/admin`, luego el ajuste fino numérico, luego la vista previa del bucle en el panel. **No se recortan:** `/c/[id]`, el bucle, **Comprobar**, `/admin/imprimir` ni las pruebas de RLS. |

## 3. Trazabilidad: Definición de terminado → prueba

| Criterio de `CLAUDE.md` | Prueba que lo cubre |
|---|---|
| Escanear un QR abre `/c/[id]` y reproduce en bucle | E2E #1 + escaneo manual del Bloque G |
| Un admin configura una carta en < 1 min desde el celular | E2E #5 (con aserción de tiempo) |
| Las pistas solo muestran la palabra tras **Comprobar**, nunca la respuesta | Componente #2 y #3 + E2E #2 y #3 |
| El campo del admin acepta una oración completa | E2E #6 |
| Las filas N3 del CSV son oraciones con el molde | `validateN3Sentence` sobre las 8 filas, en CI |
| `/admin/imprimir` funciona antes de tener videos | E2E #7 (corre sobre la base recién sembrada) |
| Una carta sin video muestra un estado vacío amable | Componente #5 + E2E #4 |
| La escritura está bloqueada por RLS para quien no es admin | `scripts/test-rls.ts` |

## 4. Comandos

```
npm run dev
npm run test          # Vitest: unitarias + componentes
npm run test:e2e      # Playwright (levanta el Supabase falso y la app)
npm run test:all      # typecheck + unitarias + CSV + e2e
npm run test:rls      # cliente anónimo contra Supabase
npm run seed          # 91 cartas (67 del vocabulario + 24 del CSV)
npm run check:clues   # valida el CSV contra RESPUESTA[][] y el molde N3
```

---

## 5. Sistema de diseño — "Búsqueda del tesoro"

Los colores salen de los artefactos físicos que ya existen (tablero, cartas impresas, cofre impreso
en 3D), muestreados pixel a pixel, **y luego subidos de luz y de saturación** hasta que parecen de un
niño y no de un informe. La forma en que se logró eso está en §5.2.

Sistema vivo, con previsualizaciones que se renderizan:
**https://claude.ai/artifact/J5zkvVk75hR925UHb337g1**

### 5.1 Concepto

> La carta es el mapa. El celular es el catalejo.

El niño apoya el celular sobre la carta, escanea y la seña aparece. La pantalla no compite con el
juego de mesa: lo amplía. De ahí tres reglas que mandan sobre cualquier decisión estética:

1. **Una sola cosa por pantalla.** El video. Todo lo demás es borde.
2. **El color dice en qué nivel estás** antes de que nadie lea nada. El borde de la carta impresa y
   el encabezado de la pantalla son de la misma familia de color.
3. **Nada depende del sonido.** El niño es sordo. Todo estado es visual, y opcionalmente háptico
   (`navigator.vibrate`), nunca sonoro.

**Dúo de usuarios.** El adulto lee; el niño no. Cada control lleva ícono grande **y** etiqueta: el
ícono es para el niño, la etiqueta para el adulto. Ningún control se explica solo con texto.

### 5.2 Color

La primera paleta era fiel al tablero y demasiado oscura: granate, azul marino y morado profundo
leen como una app de banco, no como un juego. La regla que la destrabó es esta:

> **Fondo brillante, texto azul tinta.** No texto blanco sobre color oscuro.

Así se puede subir el color todo lo que haga falta sin perder contraste, porque quien carga el
contraste es la tinta oscura encima, no el fondo. Es además como se ven los libros infantiles.

#### Primitivas

| Token | Hex | Qué es |
|---|---|---|
| `--sky-50` | `#EAF6FF` | fondo de toda la app; el mar del tablero, muy aclarado |
| `--sky-100` | `#D9ECFF` | superficie hundida, fondo de nivel 2 |
| `--sky-300` | `#8FD0FF` | olas y separadores |
| `--sand-50` | `#FFF3DA` | arena clara; fondo del estado vacío y de la hoja impresa |
| `--sand-200` | `#FFE2A8` | arena; bordes suaves de 2 px |
| `--ink` | `#22285C` | **todo el texto.** 13.8:1 sobre blanco |
| `--ink-soft` | `#5B63A0` | texto secundario, 5.6:1 |
| `--gold-400` | `#FFC24D` | **color de acción.** Es el oro del cofre, no su cobre |
| `--gold-600` | `#E09112` | sombra dura de los botones y anillo de foco |
| `--mint-400` | `#5FD9A6` | estado "listo" |
| `--paper` | `#FFFFFF` | tarjetas |

El cobre apagado del cofre impreso (`#8A6147` en las fotos) se reinterpreta como **oro** `#FFC24D`.
Es el mismo objeto del juego, en su versión de tesoro y no en su versión de filamento.

#### Color por nivel

Cada nivel tiene tres tokens, y cada uno tiene un trabajo:

| Nivel | `--level-N` (relleno) | contraste con `--ink` | `--level-N-soft` (fondo) | `--level-N-ink` (texto sobre blanco) |
|---|---|---|---|---|
| N1 Playa | `#FF7A4D` coral | **5.34:1** | `#FFE3D8` | `#C9381A` (5.2:1) |
| N2 Jungla | `#3DA9FC` cielo | **5.43:1** | `#D9ECFF` | `#1557A5` (7.2:1) |
| N3 Cueva | `#C77DFF` uva | **5.11:1** | `#F0E1FF` | `#7524A8` (8.2:1) |

Los tres son la versión brillante de lo impreso: el granate `#601818` de las casillas 1–7 se vuelve
coral, el azul marino `#18246C` de las 8–20 se vuelve cielo, el morado `#6C1884` de las 21–30 se
vuelve uva. **El tono se conserva; solo cambian luz y saturación.** El niño sigue emparejando el
borde de la carta con el encabezado de la pantalla sin pensarlo.

Colores de ambiente, solo para ilustración, nunca para texto:
`--jungla-ilu #4E9E5F`, `--cueva-ilu #9B86C9`, `--mar-ilu #8FD0FF`.

**Regla de daltonismo:** el color nunca va solo. Cada nivel lleva además nombre ("Nivel 2 · Jungla")
e ícono propio (palmera / hoja / cueva), distinguibles por silueta.

#### Semánticas

```
--bg            : var(--sky-50)
--surface       : var(--paper)
--text          : var(--ink)         /* 13.8:1 sobre blanco; nunca texto blanco sobre color */
--text-muted    : var(--ink-soft)
--action        : var(--gold-400)    /* 8.6:1 con --ink encima */
--action-ink    : var(--ink)
--focus         : var(--gold-600)
--ok            : var(--mint-400)    /* 7.8:1 con --ink encima */
--level         : lo inyecta data-level en el <main> de /c/[id]
```

**El oro es sagrado.** Es el color del cofre, o sea el de la recompensa. Solo lo usan los controles
con los que la familia actúa (Repetir, Comprobar, Guardar). Si todo es oro, nada es oro.

### 5.3 Tipografía

Una sola familia: **Nunito** (Google Fonts, vía `next/font` con subset latino). Redondeada y cálida
como la ilustración del tablero, con formas de letra muy abiertas — que es lo que importa cuando
quien lee apenas está aprendiendo a leer.

| Rol | Tamaño | Peso | Uso |
|---|---|---|---|
| `word-hero` | `clamp(2.75rem, 12vw, 4.5rem)` | 900 | la palabra de la carta |
| `sentence` | `clamp(1.5rem, 6vw, 2.25rem)` | 800, `line-height: 1.35` | **la oración revelada en las pistas N3** |
| `title` | `1.5rem` | 800 | encabezado de nivel, títulos de admin |
| `body` | `1.125rem` (18 px mínimo) | 400 | textos, estados vacíos |
| `label` | `1rem` | 700 | etiquetas de botón |
| `meta` | `0.875rem`, `letter-spacing: .08em`, mayúsculas | 700 | "CARTA PISTA", ids |
| `mono` | `0.875rem` | 500 | ids bajo los QR (`ui-monospace`) |

Reglas:
- Nada por debajo de 16 px. En la vista pública, nada por debajo de 18 px.
- **La palabra y la oración se muestran exactamente como están impresas en la carta**, tildes y
  mayúsculas incluidas. `text-transform: none`, sin normalizar.
- `sentence` existe porque una oración de seis palabras en `word-hero` no cabe en un celular, y
  partirla a mitad de palabra arruina justo lo que el niño está tratando de leer.
- `line-height` 1.2 en titulares, 1.5 en texto corrido. Ancho máximo 60 caracteres.

### 5.4 Espaciado, forma y profundidad

- **Escala de 4:** 4 · 8 · 12 · 16 · 24 · 32 · 48 · 64. Nada fuera de la escala.
- **Radios:** `sm 10` (chips), `md 18` (campos), `lg 28` (tarjetas y marco de video), `pill 999`.
  Más redondo que la versión anterior: la forma también es parte de lo infantil.
- **Estilo sticker,** igual que las casillas del tablero: borde sólido de 2–4 px + sombra dura de
  3 px hacia abajo (`0 3px 0 var(--gold-600)` en los botones de acción). Nada de sombras difusas;
  el tablero es papel recortado y la pantalla también.
- **Objetivos táctiles:** mínimo **56 px** (CLAUDE.md pide 48; subimos porque hay un niño y un
  celular en una mano). Acción principal 64 px. Separación mínima 12 px.
- **Una mano:** toda acción de la vista pública vive en el tercio inferior, con
  `padding-bottom: max(16px, env(safe-area-inset-bottom))`. La zona de arriba es solo para mirar.

### 5.5 Iconografía

Contorno de 2.5 px, esquinas redondeadas, 32 px en controles, 48 px en estados vacíos. SVG a mano o
`lucide-react` con tree-shaking: nada de librerías de íconos completas.

| Significado | Ícono | Por qué así |
|---|---|---|
| Repetir | flecha circular | gesto universal, el niño ya lo conoce de los videos |
| 0.5× | **tortuga** | un niño que no lee entiende "tortuga = lento"; "0.5×" no |
| 1× | **conejo** | mismo razonamiento |
| **Comprobar** | **ojo** | "mirar la respuesta". Cerrado: ojo; abierto: ojo tachado y la etiqueta "Ocultar" |
| Nivel 1 | palmera | igual que la isla del tablero |
| Nivel 2 | hoja de selva | igual que la zona verde |
| Nivel 3 | boca de cueva | igual que las rocas moradas |
| Carta pista | cofre con candado | es literalmente lo que la pista abre |
| Sin video | mapa con una X | "el tesoro aún no está aquí" |
| Listo | cofre abierto | cierra el ciclo con el cofre físico |

### 5.6 Movimiento

- Transiciones de 150–200 ms, `ease-out`. Nada dura más de 250 ms.
- **Comprobar** abre con un desplegado de 180 ms (`grid-template-rows: 0fr → 1fr`), que es lo más
  cercano a voltear la carta física. Sin rebote, sin confeti.
- El bucle del video no se anima ni se anuncia con parpadeos: basta un chip estático "en bucle".
  Prohibido cualquier parpadeo entre 3 y 50 Hz.
- `@media (prefers-reduced-motion: reduce)` → todas las transiciones a 0 ms. El video en bucle se
  mantiene (es el contenido, no decoración).

### 5.7 Componentes

Cada uno con su archivo en `src/components/`, sin librerías de UI.

#### `LevelHeader`
Barra de 56 px, fondo `--level` (brillante), **texto e ícono en `--ink`**. `Nivel 2 · Jungla`.
`position: sticky` para que el color siga visible mientras se ve el video.

#### `VideoFrame`
16:9, `border-radius: 28px`, borde de 4 px en `--level`, `overflow: hidden`. Antes de que cargue la
IFrame API: placeholder con degradado de arena y el ícono del nivel, del mismo tamaño exacto para
que no haya salto de layout (CLS = 0). Chip "en bucle" abajo a la izquierda, dentro del marco.

#### `WordPlate`
Placa blanca bajo el video, `word-hero` en `--ink`, con una línea de 4 px en `--level` debajo.
**Solo si `show_word`.**

#### `RevealButton` ("Comprobar") — nuevo
Lo que ve una carta-pista en lugar de la palabra.

- **Cerrado por defecto, siempre.** También al volver atrás o recargar: el botón se pulsa después de
  que el niño respondió, así que un estado recordado sería un error, no una comodidad.
- Botón de 64 px, fondo `--gold-400`, texto `--ink` (8.6:1), ícono de ojo, etiqueta "Comprobar".
- Al abrirse, debajo aparece una tarjeta `--level-N-soft` con el texto en `--ink`:
  - **N1 y N2:** la palabra, en `word-hero`.
  - **N3:** la oración completa, en `sentence`, con el número en letras. El número **no** se resalta
    ni se pinta distinto: resaltarlo sería soplarle la respuesta a quien todavía no respondió.
- El botón cambia a "Ocultar" con el ojo tachado. `aria-expanded` en los dos estados.
- El texto ya viene renderizado del servidor, oculto. No hay petición al pulsar.
- **Lo que nunca llega al navegador es `answer`**, porque la vista lee de `cards_public`, que no
  tiene esa columna. En N1 y N2 el número no está en ningún lado del DOM; en N3 está escrito en
  letras dentro de la oración, y eso es intencional.

#### `ClueBadge`
Encabezado de la carta-pista mientras está cerrada: cofre con candado, `CARTA PISTA` en `meta` y el
número impreso de la carta (`p-31` → "31"). Nunca la palabra, nunca la respuesta — el componente ni
siquiera las recibe como props.

#### `ControlBar`
Pegada abajo, fondo `--paper`, borde superior de 2 px `--sand-200`, respeta `safe-area-inset`.
- **Repetir** — ancho completo, 64 px, fondo `--gold-400`, texto `--ink`, sombra dura `--gold-600`.
- **Velocidad** — segmentado de dos, 56 px cada mitad, tortuga / conejo. El activo lleva fondo
  `--level` y texto `--ink`; el inactivo, borde de 2 px. `aria-pressed`.

#### `EmptyState`
Fondo `--sand-50`, mapa con X a 48 px, "Esta carta aún no tiene video" en `body`, y debajo el id de
la carta en `mono` para que un admin sepa cuál configurar. Sin botones, sin cara de error.

#### `AdminDrawer`
Cajón colapsado al pie de `/c/[id]`, con el cofre como asa: "Editar esta carta". Abierto: campo de
link (pegar → se extrae el `videoId` y aparece una marca de verificación), **Marcar inicio** /
**Marcar fin** como dos botones de 56 px lado a lado, campos numéricos de ajuste fino en `mono`,
**`<textarea>` de dos líneas** para la palabra o la oración, interruptor "mostrar texto", y
**Guardar** pegado abajo.
En las cartas `p-3x`, bajo el `<textarea>` aparece en vivo el resultado de `validateN3Sentence`:
verde si cuadra, ámbar con el motivo si no ("'manzanas' no está en las cartas n2-*"). Avisa, no
bloquea.
Invisible para quien no es admin: no se renderiza, no solo se oculta por CSS.

#### `StatusChip`
`sin video` — borde 2 px `--sand-200`, texto `--ink`, fondo transparente.
`listo` — fondo `--mint-400`, texto `--ink`, cofre abierto. Los dos llevan ícono + texto.

#### `CardGridItem` (`/admin`)
Cuadrado con tick del color del nivel en la esquina superior izquierda, id en `mono`, palabra (o "—"),
`StatusChip` abajo. Toda la tarjeta es enlace, 96 px de alto mínimo.

#### `QrTag` (`/admin/imprimir`)
Blanco puro, **QR negro puro** (nada de QR de colores: arruinan el escaneo con cámara nativa). Bajo
cada QR, el id en `mono` de 10 pt. Tick del color del nivel de 4 mm en la esquina, para separar
mazos a ojo después de cortar. Guías de corte punteadas de 0.25 pt.
`@page { size: A4; margin: 10mm }`, 3 × 4 por hoja, `print-color-adjust: exact`.

### 5.8 Accesibilidad — reglas que fallan la revisión

1. Contraste ≥ 4.5:1 en todo texto, ≥ 3:1 en bordes y estados. **Ningún texto blanco sobre color**:
   la tinta es `--ink` y punto.
2. Foco visible siempre: `outline: 3px solid var(--gold-600); outline-offset: 2px`. Prohibido
   `outline: none`.
3. Objetivos ≥ 56 px, separados ≥ 12 px.
4. Ninguna información solo por color (nivel = color **+** nombre **+** ícono).
5. `<html lang="es-CO">`.
6. Video siempre `muted`.
7. Orden de tabulación: encabezado → video → Repetir → Velocidad → Comprobar → (admin).
8. `aria-expanded` en Comprobar, y el texto revelado dentro de la misma región que el botón controla.
9. Textos alternativos en español, descriptivos: `alt="Seña de la palabra casa en LSC"`.
10. Sin tema oscuro. La app se usa junto a cartas de papel blanco bajo luz de sala; un fondo oscuro
    obliga al ojo a reajustarse entre la carta y la pantalla en cada escaneo. Decisión, no omisión.

### 5.9 Implementación

`src/app/globals.css`:

```css
:root{
  --sky-50:#EAF6FF; --sky-100:#D9ECFF; --sky-300:#8FD0FF;
  --sand-50:#FFF3DA; --sand-200:#FFE2A8;
  --ink:#22285C; --ink-soft:#5B63A0;
  --gold-400:#FFC24D; --gold-600:#E09112; --mint-400:#5FD9A6;
  --paper:#FFFFFF;
  --level-1:#FF7A4D; --level-1-soft:#FFE3D8; --level-1-ink:#C9381A;
  --level-2:#3DA9FC; --level-2-soft:#D9ECFF; --level-2-ink:#1557A5;
  --level-3:#C77DFF; --level-3-soft:#F0E1FF; --level-3-ink:#7524A8;
  --radius-lg:28px; --tap:56px; --tap-lg:64px;
}
[data-level="1"]{ --level:var(--level-1); --level-soft:var(--level-1-soft); --level-ink:var(--level-1-ink) }
[data-level="2"]{ --level:var(--level-2); --level-soft:var(--level-2-soft); --level-ink:var(--level-2-ink) }
[data-level="3"]{ --level:var(--level-3); --level-soft:var(--level-3-soft); --level-ink:var(--level-3-ink) }
```

El atributo `data-level` lo pone el Server Component en el `<main>` de `/c/[id]`. De ahí para abajo,
todo componente usa `var(--level)` y ninguno recibe el color por props.

`src/lib/levels.ts`:

```ts
export const LEVEL_THEME = {
  1: { name: 'Playa',  color: '#FF7A4D', soft: '#FFE3D8', ink: '#C9381A', icon: 'palm'  },
  2: { name: 'Jungla', color: '#3DA9FC', soft: '#D9ECFF', ink: '#1557A5', icon: 'leaf'  },
  3: { name: 'Cueva',  color: '#C77DFF', soft: '#F0E1FF', ink: '#7524A8', icon: 'cave'  },
} as const;
```

### 5.10 Pruebas que trae el diseño

Se suman a las de los Bloques B y G; ≈20 min, caben en el colchón del Bloque H.

| # | Prueba | Tipo |
|---|---|---|
| D1 | `levelTheme(n)` devuelve nombre, colores e ícono para 1, 2, 3; lanza error fuera de rango | unitaria |
| D2 | **Contraste:** `contrastRatio(levelColor, '#22285C') >= 4.5` para los tres niveles, y lo mismo para `--gold-400` y `--mint-400` con `--ink` | unitaria |
| D3 | `contrastRatio(levelInk, '#FFFFFF') >= 4.5` para los tres: el token de texto sobre blanco sí es legible | unitaria |
| D4 | Todo botón de la vista pública mide ≥ 56 px de alto y ≥ 56 px de ancho | E2E (`boundingBox()`) |
| D5 | `ClueBadge` no recibe `word` ni `answer`: el tipo `CardPublic` no los declara | compilación (`tsc --noEmit`) |
| D6 | Con `prefers-reduced-motion: reduce`, ninguna transición supera 0 ms | E2E (`emulateMedia`) |
| D7 | `<html lang="es-CO">` y foco visible al tabular tres veces | E2E |

`contrastRatio()` son diez líneas en `src/lib/a11y.ts`. Una prueba que falla sale más barata que una
revisión de accesibilidad a mano, y así el criterio AA de `CLAUDE.md` queda amarrado a CI.

### 5.11 Lo que este sistema **no** incluye

- Tema oscuro (§5.8.10).
- Ilustraciones nuevas: la app reusa el lenguaje del tablero, no dibuja islas propias.
- Animación del cofre abriéndose. Tentador; no aporta a ningún criterio de terminado.
- Mascota o personaje. Agrega carga cognitiva y tiempo de ilustración que no tenemos.
