# CLAUDE.md — "Dos lenguas, un juego" · App de cartas con QR

## Contexto del proyecto

Proyecto final de Interacción Humano-Computador (Universidad Icesi, 2026-2).
"Dos lenguas, un juego" es un juego de mesa cooperativo de bajo costo para que un **niño sordo** aprenda español escrito y su **papá o mamá oyente** aprenda Lengua de Señas Colombiana (LSC) al mismo tiempo.

El juego físico tiene tres partes:
1. **Tablero + cartas impresas**, con tres niveles:
   - **N1 Playa:** letras. El adulto usa el alfabeto manual **solo para deletrear nombres**, por recomendación de una docente experta.
   - **N2 Jungla:** palabras.
   - **N3 Cueva:** verbos y acciones.
2. **Cofre con Arduino Mega.** Tiene 3 cajas con servo, LCD, botones ✓/✗ y un teclado. Al pasar un nivel se abre su caja y la LCD dice qué carta-pista sacar. La respuesta de cada pista es un número del 1 al 9. Con los 3 números se arma el código que abre el cofre.
3. **Esta app.** Cada carta trae un QR. Al escanearlo se ve el **video de la seña LSC** de esa carta. Es el "diccionario vivo" del juego.

El firmware del cofre (`sketch.ino`) es independiente de la app: no hay conexión entre los dos.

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

### 1. Vista pública de la carta: `/c/[id]`
- Se abre al escanear el QR con la **cámara nativa** del celular. La app no necesita escáner propio.
- Muestra:
  - El encabezado del nivel, con el color de su tema (Playa, Jungla o Cueva).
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
- Cuadrícula con todas las cartas y su estado: **sin video** o **listo**. Se filtra por nivel y por tipo.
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
| Juego | N1 Playa | `n1-01` … `n1-NN` | Letras |
| Juego | N2 Jungla | `n2-01` … `n2-NN` | Palabras |
| Juego | N3 Cueva | `n3-01` … `n3-NN` | Verbos / acciones |
| Pista | N1 | `p-11` … `p-18` | Nombre deletreado → nº de letras |
| Pista | N2 | `p-21` … `p-28` | Palabra para armar → nº de letras |
| Pista | N3 | `p-31` … `p-38` | Oración en español que el adulto hace en LSC → el número que contiene |

- El QR codifica `https://<dominio>/c/<id>`. **El ID nunca cambia**: el contenido se edita en la app y no hay que reimprimir.
- Las **cartas-pista** usan `show_word = false`, porque la palabra escrita resolvería el reto. En su lugar muestran un botón **Comprobar**, que revela la palabra o la acción para verificar la ortografía después de intentarlo. En N1 y N2 nunca revela el número. La respuesta (`answer`) es solo de referencia para el admin.
- **Pistas N3 (oraciones):**
  - Molde: `[nombre] + verbo + número + cosa`, p. ej. "Dos pájaros vuelan" o "Ana come tres manzanas". Integra los tres niveles: el nombre se deletrea (N1), la cosa sale de las cartas N2 y el verbo de las cartas N3.
  - Solo usa palabras que ya existen en las cartas `n2-*` y `n3-*`. El número va del 1 al 9 y se imprime **en letras** ("tres", no "3").
  - `word` guarda la oración tal como está impresa. `answer` es el número.
  - El video muestra la oración completa en LSC, incluida la seña del número. La vista pública no muestra la oración escrita hasta pulsar **Comprobar**.
  - Excepción: en N3, **Comprobar** revela la oración completa, con el número en letras. Es intencional: se pulsa después de que el niño respondió, y sirve para que lea las palabras que ya conoce.
  - Flujo en el juego: el adulto lee la carta y hace la oración en señas, el niño muestra con los dedos cuántos son, y al final voltean la carta (o pulsan **Comprobar**) para que el niño lea la oración.
- El contenido de las 24 cartas-pista (palabra, respuesta e ilustración) está en `cartas-pista-contenido.csv`. El seed debe cargarlo desde ese archivo. **Las filas N3 (`p-31` … `p-38`) deben reescribirse como oraciones** según las reglas de arriba. La fuente de verdad es el arreglo `RESPUESTA[][]` de `sketch.ino`: si una cambia, hay que actualizar la otra.
- La cantidad de cartas de juego por nivel (`NN`) la define el equipo. Debe ser configurable en el seed.

## Detalles técnicos

- **Stack:** Next.js (App Router) + TypeScript + Tailwind + Supabase (`@supabase/ssr`), con deploy en Vercel.
- **YouTube:**
  - Usar la **IFrame Player API**, no un iframe simple. Los parámetros `loop` + `start` + `end` del iframe no respetan el inicio al repetir, así que el bucle se hace a mano: cuando `currentTime >= end_s` o el estado es `ENDED`, hacer `seekTo(start_s)`.
  - Parámetros: `playsinline=1`, `mute=1` (necesario para autoplay en móvil), `rel=0`, `controls=0` y controles propios.
  - `setPlaybackRate(0.5)` para la cámara lenta.
  - **No descargar ni volver a subir videos.** Solo embeber con inicio y fin.
- **QR:** generarlos en el cliente con `qrcode` (SVG) en `/admin/imprimir`. Hoja A4 con 12–16 por página, cada uno con su ID legible.
- **Rendimiento:**
  - La ruta `/c/[id]` se renderiza en el servidor con los datos de la carta.
  - El iframe de YouTube carga solo después del primer render.
  - Sin librerías de UI pesadas.
- **Accesibilidad:** contraste AA, `lang="es-CO"` y foco visible. La palabra se muestra tal como aparece impresa en la carta.

## Fuera de alcance

- Reconocimiento de señas o de pose (descartado por tiempo).
- Cuentas o progreso para las familias, y analítica.
- Comunicación con el Arduino (no hay ESP32 ni WiFi en el cofre).
- Modo offline.

## Definición de terminado

- [ ] Escanear un QR impreso con la cámara del celular abre `/c/[id]` y reproduce el clip en bucle.
- [ ] Un admin configura una carta nueva (link + inicio + fin) desde el celular en menos de 1 min.
- [ ] Las cartas-pista solo muestran la palabra después de pulsar **Comprobar**, y nunca muestran la respuesta (salvo el número en letras dentro de la oración N3).
- [ ] El campo de texto del admin acepta una oración completa para las pistas N3.
- [ ] Las filas N3 de `cartas-pista-contenido.csv` son oraciones con el molde acordado.
- [ ] `/admin/imprimir` genera la hoja con todos los QR antes de que existan videos.
- [ ] Una carta sin video muestra un estado vacío amable.
- [ ] La escritura está bloqueada por RLS para quien no es admin (verificado con una sesión anónima).
