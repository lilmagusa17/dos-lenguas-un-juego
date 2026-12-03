# CLAUDE.md — "Dos lenguas, un juego" · App de cartas con QR

## Contexto del proyecto

Proyecto final de Interacción Humano-Computador (Universidad Icesi, 2026-2).
"Dos lenguas, un juego" es un juego de mesa cooperativo de bajo costo para que un **niño sordo** aprenda español escrito y su **papá o mamá oyente** aprenda Lengua de Señas Colombiana (LSC) al mismo tiempo.

El juego físico tiene tres partes:
1. **Tablero + cartas impresas.** El tablero tiene **3 niveles de 10 casillas cada uno (30 en total)**, cada nivel con su color:
   - **N1 Playa (naranja):** letras. El adulto usa el alfabeto manual **solo para deletrear nombres**, por recomendación de una docente experta.
   - **N2 Jungla (verde):** palabras.
   - **N3 Cueva (morado):** verbos y acciones.
2. **Cofre con Arduino Mega.** Tiene **un solo servo, que abre la tapa del cofre**, más LCD, botones ✓/✗ y un teclado 4×4. Adentro hay 3 compartimentos **sin servo**, uno por nivel, y cada uno guarda el mazo de cartas-pista de su nivel. Al pasar un nivel, la LCD dice qué pista sacar ("Saca la PISTA 2"). La respuesta de cada pista es un número del 1 al 9. Con los 3 números se arma el código que se teclea para que el servo abra el cofre.
3. **Esta app.** Cada carta de juego trae un QR. Al escanearlo se ve el **video de la seña LSC** de esa carta. Es el "diccionario vivo" del juego.

El firmware del cofre (`sketch.ino`) es independiente de la app: no hay conexión entre los dos.

## Identidad visual de los niveles

Estos son los colores oficiales: son los del tablero, las cartas impresas y la app. Úsalos como tokens de Tailwind (`theme.extend.colors.level`), nunca escritos a mano en los componentes.

| Nivel | Tema | Color base | Texto sobre el color base | Variante oscura (texto o ícono sobre blanco) |
|---|---|---|---|---|
| N1 | Playa | `#ED843A` naranja | `#1D1D1D` (6.4:1) | `#A9531A` (5.3:1) |
| N2 | Jungla | `#93AD2D` verde | `#1D1D1D` (6.6:1) | `#5C6E14` (5.7:1) |
| N3 | Cueva | `#8E5E8F` morado | `#FFFFFF` (5.1:1) | `#8E5E8F` (5.1:1) |

- **Contraste AA:** el blanco sobre el naranja o el verde no pasa (≈2.6:1). En la app, el texto sobre N1 y N2 va oscuro. El reverso impreso de las cartas-pista usa blanco porque es un rótulo grande y decorativo, pero la app no debe copiarlo.
- El color base va en fondos, bordes y encabezados. Para texto pequeño o íconos sobre blanco se usa la variante oscura.
- El color nunca es la única señal: siempre va acompañado del nombre del nivel ("Nivel 1 · Playa").

## Usuarios y restricciones de diseño

- **Familias** (el usuario principal). Usan la app desde el celular. El adulto no sabe LSC. El niño no sabe leer.
- **Admins** (el equipo, 2–3 personas). Configuran el video de cada carta desde el celular.
- Diseño centrado en el usuario:
  - **La primera pantalla es el video.** Nada de menús, login ni onboarding para las familias.
  - Texto grande y alto contraste. Todo el sonido es opcional: el niño es sordo.
  - Botones de al menos 48 px y operables con una mano.
  - Responsive, pensada primero para celular.
  - Interfaz en **español de Colombia**. El código (identificadores y commits) va en inglés.

## Qué construir (MVP)

### 0. Inicio: `/`
- Las cartas **ya impresas** traen un QR que apunta directo a `youtu.be`, a videos que no son la seña. La tinta no se edita y no se puede reimprimir, así que el QR impreso **no sirve** y la app necesita una puerta que no sea la cámara.
- `/` lista las 67 cartas de juego por nivel, cada una con su **palabra impresa**. El adulto tiene la carta en la mano, busca esa palabra y la toca. Las cartas-pista no se listan: su palabra es el reto.
- Desde `/c/[id]` siempre hay un **← Buscar otra carta** de vuelta.

### 1. Vista pública de la carta: `/c/[id]`
- Pensada para abrirse al escanear el QR con la **cámara nativa** del celular; con el mazo actual se llega desde `/`. La app no necesita escáner propio.
- Muestra:
  - El encabezado del nivel, con su color y su nombre (ver "Identidad visual de los niveles").
  - El **clip de YouTube** recortado con inicio y fin, repitiéndose en bucle.
  - La **palabra escrita en grande**, salvo en las cartas-pista (ver abajo).
- Controles:
  - **Repetir** (botón grande).
  - **Velocidad 0.5× / 1×.** Ver la seña en cámara lenta ayuda a aprenderla.
- Si la carta todavía no tiene video, muestra un mensaje amable ("Esta carta aún no tiene video") en vez de un error.

### 2. Edición admin, sobre la misma ruta `/c/[id]`
- Si quien abre la carta tiene sesión de admin, ve un panel **Editar** debajo de la vista previa:
  - Pegar un link de YouTube en cualquier formato (`watch?v=`, `youtu.be/`, `shorts/`, `embed/`). La app extrae el `videoId`.
  - Botones **"Marcar inicio"** y **"Marcar fin"**, que toman el tiempo actual del reproductor. Así se recorta mirando el video, sin escribir segundos a mano. Los campos numéricos quedan como ajuste fino.
  - Texto de la palabra (o de la oración completa, en las pistas N3) y casilla "mostrar texto".
  - Vista previa del bucle y botón **Guardar**.
- El flujo completo del admin es: escanear la carta física → editar → guardar, en menos de 1 minuto por carta.

### 3. Panel admin: `/admin`
- Cuadrícula con todas las cartas y su estado: **sin video** o **listo**. Se filtra por nivel y por tipo. Cada tarjeta lleva el borde del color de su nivel.
- **`/admin/imprimir`**: hoja imprimible con el QR de cada ID y su número. Así se imprime **antes** de tener los videos.

### 4. Login de admin: `/login`
- Supabase Auth con magic link o email + contraseña.
- Solo los correos de la tabla `admins` pueden editar.

## Modelo de datos (Supabase / Postgres)

```sql
create table cards (
  id           text primary key,        -- ej. 'n2-05' o 'p-23' (ver "IDs de cartas")
  level        smallint not null check (level between 1 and 3),
  kind         text not null check (kind in ('game','clue')),
  word         text,                    -- palabra / letra / verbo; en pistas N3, la oración completa
  show_word    boolean not null default true,  -- false en cartas-pista
  youtube_id   text,
  start_s      numeric(7,2),
  end_s        numeric(7,2),
  answer       smallint check (answer between 1 and 9), -- solo pistas; NUNCA en vista pública
  illustration text,                    -- emoji de la carta impresa (pistas N2)
  notes        text,
  updated_at   timestamptz not null default now()
);

create table admins (email text primary key);
```

- **RLS:** lectura pública de `cards` excepto la columna `answer`. Exponer una vista `cards_public` sin `answer`. Escritura solo para usuarios cuyo email esté en `admins`.
- Un script de seed crea **todas las filas** con su `id`, `level` y `kind` antes de que exista algún video.

## IDs de cartas (deben coincidir con las cartas impresas y el firmware)

| Tipo | Nivel | IDs | Notas |
|---|---|---|---|
| Juego | N1 Playa | `n1-01` … `n1-27` | El alfabeto manual completo, con Ñ |
| Juego | N2 Jungla | `n2-01` … `n2-20` | Palabras: 10 animales, 5 personas, 5 cosas del colegio |
| Juego | N3 Cueva | `n3-01` … `n3-20` | Verbos / acciones |
| Pista | N1 | `p-11` … `p-13` | Nombre deletreado → nº de letras |
| Pista | N2 | `p-21` … `p-23` | Palabra para armar → nº de letras |
| Pista | N3 | `p-31` … `p-33` | Oración que el adulto hace en LSC → el número que contiene |

- **Cartas de juego:** 67 en total, tal como salieron impresas: 27 en N1, 20 en N2 y 20 en N3 (`GAME_CARDS_PER_LEVEL` en `src/lib/seed.ts`). El mazo es más grande que el tablero a propósito: cada nivel tiene 10 casillas y el mazo tiene más cartas, así caer dos veces en la misma casilla no repite la seña. La lista de palabras vive en `data/vocabulario.ts` y se leyó de los PDF impresos con `scripts/extract-qr.py`.
- El QR codifica `https://<dominio>/c/<id>`. **El ID nunca cambia**: el contenido se edita en la app y no hay que reimprimir.

### Cartas-pista (mini retos)

Son **3 por nivel, 9 en total**. El contenido está en `cartas-pista-contenido.csv`, y el seed debe cargarlo desde ese archivo. La fuente de verdad es el arreglo `RESPUESTA[3][3]` de `sketch.ino`: si una cambia, hay que actualizar la otra.

| ID | Nº en LCD | Reto | Respuesta |
|---|---|---|---|
| `p-11` | 1 | ANA | 3 |
| `p-12` | 2 | LUIS | 4 |
| `p-13` | 3 | SOFÍA | 5 |
| `p-21` | 1 | 🐟 PEZ | 3 |
| `p-22` | 2 | 🐱 GATO | 4 |
| `p-23` | 3 | 🐶 PERRO | 5 |
| `p-31` | 1 | Luis busca dos gatos | 2 |
| `p-32` | 2 | Ana ayuda a tres mujeres | 3 |
| `p-33` | 3 | Sofía camina con cuatro perros | 4 |

- **Diseño impreso.** Las cartas son rectangulares y horizontales (85×60 mm), con esquinas redondeadas:
  - **Frente:** blanco con borde grueso del color del nivel. Lleva **solo el reto** y un número pequeño (1–3) en la esquina superior izquierda. En N2 es el dibujo, con la palabra pequeña, gris y al revés para comprobarla.
  - **Reverso:** color sólido del nivel con la palabra "PISTA".
  - Las cartas-pista impresas **no llevan QR**. Las rutas `/c/p-*` existen por si se agregan después, y en la app se ven con ese mismo estilo: tarjeta blanca con borde del color del nivel.
- Las cartas-pista usan `show_word = false`, porque la palabra escrita resolvería el reto. En su lugar muestran un botón **Comprobar**, que revela la palabra o la oración después de intentarlo. En N1 y N2 nunca revela el número. La respuesta (`answer`) es solo de referencia para el admin.
- **Pistas N3 (oraciones):**
  - Molde: `[nombre] + verbo + número + cosa`. Integra los tres niveles: el nombre viene de N1, la cosa de N2 y el verbo de N3.
  - Solo usa nombres de las pistas N1 y palabras que existan en las cartas `n2-*` y `n3-*`. El número va del 1 al 9 y se imprime **en letras** ("tres", no "3").
  - `word` guarda la oración tal como está impresa. `answer` es el número.
  - **Comprobar** en N3 revela la oración completa, con el número en letras. Es intencional: se pulsa después de que el niño respondió, y sirve para que lea las palabras que ya conoce.
  - Flujo en el juego: el adulto lee la carta y hace la oración en señas, el niño muestra con los dedos cuántos son, y al final voltean la carta para que el niño lea la oración.

## Detalles técnicos

- **Stack:** Next.js (App Router) + TypeScript + Tailwind + Supabase (`@supabase/ssr`), con deploy en Vercel.
- **YouTube:**
  - Usar la **IFrame Player API**, no un iframe simple. Los parámetros `loop` + `start` + `end` del iframe no respetan el inicio al repetir, así que el bucle se hace a mano: cuando `currentTime >= end_s` o el estado es `ENDED`, hacer `seekTo(start_s)`.
  - Parámetros: `playsinline=1`, `mute=1` (necesario para autoplay en móvil), `rel=0`, `controls=0` y controles propios.
  - `setPlaybackRate(0.5)` para la cámara lenta.
  - **No descargar ni volver a subir videos.** Solo embeber con inicio y fin.
- **QR:** generarlos en el cliente con `qrcode` (SVG) en `/admin/imprimir`. Hoja A4 con 12–16 por página, cada uno con su ID legible y el borde del color del nivel.
- **Videos (`data/videos.csv`):** qué seña de YouTube va en cada carta. Las 40 palabras de N2 y N3 vienen del canal *Lengua de Señas Colombiana - LSC*, que publica un video de ~22 s por palabra; por eso no necesitan recorte y `start_s`/`end_s` quedan vacíos. Las 27 letras salen del *Abecedario (Abc) en LSC* de **SEÑANTES**, que trae capítulos de YouTube letra por letra: el recorte de cada carta es su capítulo. Una nota que empieza con `REVISAR:` marca la carta cuya seña se tomó prestada de una palabra vecina.
- **`scripts/extract-qr.py`:** lee los QR de los PDF impresos de las cartas y los vuelca a CSV. Es la única forma de recuperar qué quedó impreso en el papel; necesita `pip install pymupdf opencv-python-headless`.
- **Rendimiento:**
  - La ruta `/c/[id]` se renderiza en el servidor con los datos de la carta.
  - El iframe de YouTube carga solo después del primer render.
  - Sin librerías de UI pesadas.
- **Accesibilidad:** contraste AA (ver la tabla de colores), `lang="es-CO"` y foco visible. La palabra se muestra tal como aparece impresa en la carta.

## Fuera de alcance

- Reconocimiento de señas o de pose (descartado por tiempo).
- Cuentas o progreso para las familias, y analítica.
- Comunicación con el Arduino (no hay ESP32 ni WiFi en el cofre).
- Modo offline.

## Definición de terminado

- [ ] Escanear un QR impreso con la cámara del celular abre `/c/[id]` y reproduce el clip en bucle.
- [ ] Un admin configura una carta nueva (link + inicio + fin) desde el celular en menos de 1 min.
- [ ] Los colores de nivel salen de los tokens de Tailwind y todo texto sobre ellos pasa AA.
- [ ] El seed crea las 67 cartas de juego (27 + 20 + 20) y las 9 cartas-pista del CSV, con el video de `data/videos.csv` donde lo haya.
- [ ] Las cartas-pista solo muestran la palabra después de pulsar **Comprobar**, y nunca muestran la respuesta (salvo el número en letras dentro de la oración N3).
- [ ] El campo de texto del admin acepta una oración completa para las pistas N3.
- [ ] `/admin/imprimir` genera la hoja con todos los QR antes de que existan videos.
- [ ] Una carta sin video muestra un estado vacío amable.
- [ ] La escritura está bloqueada por RLS para quien no es admin (verificado con una sesión anónima).
