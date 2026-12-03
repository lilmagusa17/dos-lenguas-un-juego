# Dos lenguas, un juego — app de cartas con QR

Proyecto final de Interacción Humano-Computador, Universidad Icesi, 2026-2.

Un juego de mesa cooperativo donde un **niño sordo** aprende español escrito y su
**papá o mamá oyente** aprende Lengua de Señas Colombiana (LSC) al mismo tiempo.
Esta app es el "diccionario vivo": cada carta impresa trae un QR que, al
escanearlo con la cámara del celular, abre el video de su seña.

**Producción:** <https://dos-lenguas.vercel.app> (alias corto, el que se teclea en el celular; <https://dos-lenguas-un-juego.vercel.app> sigue sirviendo lo mismo)

## Cómo funciona

Una familia escanea el QR de una carta y cae directo en `/c/<id>`: el clip de
YouTube recortado repitiéndose en bucle, la palabra en grande, **Repetir** y
**0.5×** para ver la seña en cámara lenta. Sin menús, sin login, sin onboarding.

Las **cartas-pista** esconden su texto detrás de **Comprobar**, porque la
palabra escrita resolvería el reto. La respuesta numérica que abre el cofre
(`answer`) nunca viaja al navegador: la vista pública lee `cards_public`, que no
tiene esa columna.

Un admin que abra la misma `/c/<id>` con sesión ve debajo un panel para pegar el
link de YouTube, marcar inicio y fin desde el reproductor, y guardar.

## Rutas

| Ruta | Para quién | Qué hace |
|---|---|---|
| `/c/[id]` | Familias | La carta: video en bucle, Repetir, 0.5×, Comprobar en pistas |
| `/` | Familias | Todas las cartas de juego por nivel: se busca la palabra impresa y se toca |
| `/admin` | Equipo | Cuadrícula de las 76 cartas con su estado (sin video / listo) |
| `/admin/imprimir` | Equipo | Hoja A4 con los QR de las 67 cartas de juego, para imprimir antes de tener videos |
| `/login` | Equipo | Magic link de Supabase; solo correos en la tabla `admins` |

## El mazo

76 cartas, y sus ids están impresos en papel: **nunca cambian**.

| Tipo | Nivel | IDs | Cantidad |
|---|---|---|---|
| Juego | N1 Playa (letras) | `n1-01` … `n1-10` | 10 |
| Juego | N2 Jungla (palabras) | `n2-01` … `n2-10` | 10 |
| Juego | N3 Cueva (verbos) | `n3-01` … `n3-10` | 10 |
| Pista | N1 | `p-11` … `p-13` | 3 |
| Pista | N2 | `p-21` … `p-23` | 3 |
| Pista | N3 | `p-31` … `p-33` | 3 |

Diez cartas de juego por nivel, una por casilla del tablero
(`GAME_CARDS_PER_LEVEL` en [`src/lib/seed.ts`](src/lib/seed.ts)), y tres
cartas-pista por nivel. Las cartas-pista impresas **no llevan QR**: la hoja de
`/admin/imprimir` trae solo las 30 de juego.

Las pistas N3 son oraciones con el molde `[nombre] + verbo + número + cosa`
("Luis busca dos gatos"), armadas solo con palabras que ya existen en las cartas
`n2-*` y `n3-*`. Su respuesta debe coincidir con el arreglo `RESPUESTA[3][3]` del
firmware del cofre ([`juego/juego.ino`](juego/juego.ino)); `npm run check:clues`
lo verifica.

### Colores de nivel

| Nivel | Color base | Texto encima | Variante oscura (sobre blanco) |
|---|---|---|---|
| N1 Playa | `#ED843A` | `#1D1D1D` | `#A9531A` |
| N2 Jungla | `#93AD2D` | `#1D1D1D` | `#5C6E14` |
| N3 Cueva | `#8E5E8F` | `#FFFFFF` | `#8E5E8F` |

Salen de los tokens `--level-*` de [`globals.css`](src/app/globals.css) y de
`LEVEL_THEME` en [`src/lib/levels.ts`](src/lib/levels.ts); nunca se escriben a
mano en un componente. `src/lib/a11y.test.ts` falla si alguna combinación deja
de pasar AA.

## Arranque local

```bash
npm install
cp .env.example .env.local   # y llenar con los datos del proyecto Supabase
npm run dev
```

`.env.local` necesita `NEXT_PUBLIC_SUPABASE_URL` y
`NEXT_PUBLIC_SUPABASE_ANON_KEY`. `SUPABASE_SERVICE_ROLE_KEY` solo hace falta
para correr el seed; nunca llega al navegador ni está en Vercel.

### Base de datos

El esquema, las políticas RLS y la vista `cards_public` están en
[`supabase/schema.sql`](supabase/schema.sql); se corre una vez en el SQL editor
de Supabase. Después:

```bash
npm run seed      # crea las 76 filas, con el video de data/videos.csv donde lo haya
```

El seed es idempotente: hace upsert por id y **no toca** `youtube_id`, `start_s`
ni `end_s`, así que volver a sembrar no borra el trabajo del equipo. Sí reescribe
`word` desde `data/vocabulario.ts` y `data/cartas-pista-contenido.csv`, que son
la fuente de verdad de lo que está impreso.

Para sembrar sin la service role key (por ejemplo desde una conexión MCP),
`npx tsx scripts/seed-sql.ts` imprime el mismo seed como SQL.

Al final, añadir el primer admin:

```sql
insert into admins (email) values ('tu-correo@icesi.edu.co');
```

## Scripts

| Comando | Qué hace |
|---|---|
| `npm run dev` | Servidor de desarrollo |
| `npm run seed` | Siembra las 76 cartas |
| `npm run check:clues` | Verifica el CSV de pistas contra `RESPUESTA[3][3]` de `juego/juego.ino` |
| `npm run test` | 125 pruebas unitarias (Vitest) |
| `npm run test:e2e` | 20 pruebas e2e en viewport de celular (Playwright, Supabase falso) |
| `npm run test:rls` | Prueba RLS contra el proyecto real con la anon key |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run test:all` | Todo lo anterior salvo el seed y RLS |

`npm run test:e2e` levanta un Supabase falso y la app contra él: no necesita
cuenta, red ni proyecto en la nube.

## Seguridad

- RLS cerrado: un visitante anónimo lee `cards_public` y nada más. No puede
  escribir, no puede listar `admins`, y no puede leer `answer` por ninguna ruta
  (no hay grant de esa columna). `npm run test:rls` lo comprueba con la misma
  anon key que va en el bundle del navegador.
- Escribir exige un correo presente en `admins`, vía la función `is_admin()`.
- Nadie puede borrar cartas: no hay política de delete, porque los 76 ids ya
  están impresos.
- **Mantener `next` parcheado.** Vercel rechaza el build con una versión
  vulnerable, y el middleware es justo lo que protege `/admin`.

## Stack

Next.js (App Router) · TypeScript · Tailwind · Supabase (`@supabase/ssr`) ·
Vercel. Los videos se embeben con la IFrame Player API de YouTube y el bucle se
hace a mano (`seekTo(start_s)` al llegar al fin), porque los parámetros `loop` +
`start` del iframe no respetan el inicio al repetir. No se descarga ni se
re-sube ningún video.

## Fuera de alcance

Reconocimiento de señas, cuentas o progreso para las familias, analítica,
comunicación con el Arduino y modo offline.
