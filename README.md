# Noticias

Lector de noticias RSS con la estética de QuiteRSS: barra de pestañas, panel de feeds,
tabla compacta de titulares y previsualización del artículo, todo actualizado
automáticamente cada minuto.

La referencia visual del proyecto es [`docs/quiterss.png`](docs/quiterss.png).

![Referencia de diseño](docs/quiterss.png)

## Funciones

- Doce feeds RSS importados de la instalación de QuiteRSS del autor, con espejos para
  las cuentas de X, que dependen de instancias de Nitter.
- El navegador descarga y parsea los RSS; las únicas rutas de servidor son el enlace
  web semanal `/api/semana`, que prepara el texto completo para agentes de IA, y el
  proxy `/eventos` de la agenda de verbenas.
- Sección «Semana · eldia + Diario de Avisos + Gomera Verde»: reúne las noticias de los
  últimos 7 días, permite leer el artículo completo de cada fuente y genera un enlace
  web (`/api/semana`, también con `?formato=texto` y `?formato=json`) y un XLS con el
  texto íntegro y la dirección de cada noticia.
- Sección «Verbenas · La Voz de Canarias»: carga como sección propia (no como feed) la
  agenda JSON de `https://lavozdecanarias.com/verbena/eventos.php` a través del proxy
  same-origin `/eventos`, que resuelve el reto JavaScript de acceso del origen cuando es
  necesario. Ordena próximos, pendientes y pasados, permite buscar por municipio, lugar,
  artista u organizador, y muestra los datos del evento y su cartel en la
  previsualización.
- Panel lateral con feeds, categorías, no leídas y destacadas.
- Tabla con título, autor, categoría, fuente y fecha de publicación. El logo del feed
  precede al titular y también alterna entre leída y no leída.
- Previsualización del artículo saneada y aislada en un iframe sin scripts.
- Búsqueda sin acentos en título, resumen, autor, feed y categorías.
- Marcado de leídas y destacadas guardado en `localStorage`, con una acción para marcar
  como leídas todas las noticias de la vista actual.
- Opción persistente «Ocultar leídas» para que las noticias ya leídas dejen de aparecer
  en todas las vistas salvo «Destacados».
- Actualización manual y automática cada 60 segundos con cuenta atrás visible.
- El título de la pestaña muestra entre paréntesis el número de noticias no leídas.
- Barras divisorias arrastrables (ancho del panel y altura de la lista).
- Columnas de la tabla redimensionables a mano (Título, Autor, Categoría, Fuente y
  Publicado): arrastra el borde derecho de la cabecera, usa las flechas del teclado o
  haz doble clic en el tirador para restablecer una columna; el botón «Restablecer el
  ancho de las columnas» de la barra de herramientas borra todos los anchos. Los anchos
  se guardan en `localStorage` (`noticias:columnas`) y solo se aplican en escritorio ancho.
- Atajos de teclado: `↑`/`↓` para moverse, `Enter` para abrir la noticia original.
- Modo oscuro exclusivo del escritorio, activable con el botón de tema de la barra de
  herramientas. La elección se guarda en `localStorage` y la previsualización del
  artículo también cambia de tema; la interfaz móvil conserva siempre la versión clara.
- Interfaz móvil propia (≤ 760 px): cabecera compacta, filtros rápidos, tarjetas con
  imagen, cajón de fuentes y artículo a pantalla completa. El escritorio conserva el
  diseño de QuiteRSS.

## Requisitos

- Node.js 26 o superior (véase `.nvmrc`).
- npm 11 o superior.

## Puesta en marcha

```bash
npm install
npm run dev
```

La aplicación queda disponible en <http://127.0.0.1:5173>. Vite incluye un proxy para
`/feed/<id>` que evita las restricciones CORS de las fuentes durante el desarrollo.

El navegador es quien descarga y parsea los RSS con `DOMParser`. Las fuentes que no
envían cabeceras CORS se piden a una ruta same-origin `/feed/<id>` que en local resuelve
Vite o Express y en producción resuelven los rewrites de Vercel.

El enlace web de la sección semanal vive en `/api/semana`. Descarga en el servidor los
feeds de eldia.es, Diario de Avisos y Gomera Verde, filtra los últimos 7 días y extrae
el texto completo de cada noticia (usa el contenido del feed cuando ya viene entero y
la página original en el resto). En local lo atienden Vite y Express; en Vercel lo
ejecuta la función `api/semana.js`. Si el WAF de eldia.es bloquea la petición directa,
reintenta a través de `r.jina.ai` para devolver el mismo XML o HTML.

La agenda de verbenas se pide al proxy same-origin `/eventos`. Vite y Express, y la
función `api/eventos.js` en Vercel, descargan
`https://lavozdecanarias.com/verbena/eventos.php` por HTTP/2, resuelven el reto
JavaScript de Imunify360 (guardando sus cookies) cuando el origen lo pide, validan el
JSON y lo reenvían. El navegador convierte cada evento en un artículo de la sección
(con su cartel y enlace público) y lo mantiene separado de los feeds RSS.

### Producción

```bash
npm run build
npm start
```

`npm start` levanta Express en el puerto `4173` (configurable con `PORT`), sirve la
carpeta `dist/` y expone los proxies `/feed/<id>` y `/eventos`. Express no descarga ni
cachea noticias: solo reenvía el XML para que lo parsee el navegador y valida el JSON de
la agenda de verbenas.

### Vercel

`vercel.json` fija `dist/` como salida y define un rewrite por feed (`/feed/xataka`,
`/feed/genbeta`, etc.) hacia su URL original, además del rewrite `/eventos` hacia la
función `api/eventos.js`. Para el navegador todas las fuentes son same-origin, así que no
hay problemas de CORS. Las funciones serverless son `api/semana.js`, que sirve el enlace
web con las noticias completas de la semana, y `api/eventos.js`, que valida y reenvía la
agenda de verbenas.

Para desplegar, importa el repositorio en Vercel y deja la configuración detectada
(Vite). No hace falta configurar variables de entorno.

GitHub Pages no sirve para esta aplicación tal cual: solo aloja archivos estáticos y no
puede reescribir `/feed/<id>` hacia las fuentes originales ni ejecutar `/api/semana`.

## Scripts

| Script | Descripción |
| --- | --- |
| `npm run dev` | Servidor de desarrollo con proxy `/feed/<id>`. |
| `npm run build` | Genera la aplicación de producción en `dist/`. |
| `npm start` | Servidor Express de producción con proxy `/feed/<id>`. |
| `npm run lint` | ESLint sobre todo el proyecto. |
| `npm test` | Pruebas con el runner nativo de Node. |
| `npm run check:lines` | Falla si algún archivo de código supera 400 líneas. |
| `npm run check` | Lint + tests + límite de líneas + build. |

## Arquitectura

```text
api/
  semana.js            función serverless del enlace web semanal (/api/semana)
  eventos.js           función serverless de la agenda de verbenas (/eventos)
src/
  App.jsx              estado principal, vistas y atajos
  components/          barra de pestañas, toolbar, sidebar, lista, artículo, estado
  components/SectionBar.jsx  barra de sección, enlace web semanal y XLS
  components/SectionItems.jsx  entradas de secciones en sidebar y cajón móvil
  components/mobile/   cabecera, tarjetas, artículo, cajón y espacio de trabajo móvil
  config/feeds.js      lista de fuentes, espejos, artículos y ruta /feed/<id>
  config/sections.js   definición de las secciones semanal y de verbenas
  hooks/               datos de feeds, estado persistente, lectura, destacados, atajos, secciones y layout
  services/feedLoader.js  descarga concurrente y caché de 55 s en el navegador
  services/feedFetcher.js descarga con failover entre los espejos de una fuente
  services/parseFeed.js   normalización de RSS/Atom con DOMParser
  services/eventsList.js  descarga y caché de la agenda de verbenas
  services/articleLoader.js  extracción del artículo completo en el navegador
  services/api.js         fachada que usa el hook de datos
  services/weeklyExport.js  preparación del texto completo para el XLS
  utils/sanitize.js    limpieza del HTML remoto
  utils/canonicalLink.js  enlace original de los artículos (X)
  utils/weeklySection.js  ventana de 7 días y selección de la sección semanal
  utils/events.js      conversión, orden, búsqueda y HTML de los eventos de verbenas
  utils/weeklyDigestView.js  render HTML, texto y JSON del enlace web semanal
  utils/               filtros, fechas, documento HTML del artículo y XLS
  styles/              global, layout, sidebar, news, columns, section, article y bloques mobile-*
server/
  lib/http.js          descarga HTTP con timeout y user-agent
  lib/feedProxy.js     proxy /feed/<id> con failover entre espejos
  lib/eventsProxy.js   proxy /eventos de la agenda de verbenas
  lib/eventsSource.js  descarga de la agenda por HTTP/2 y resolución del reto de acceso
  lib/articleProxy.js  proxy de páginas completas (El Español, El Hacker y Gomera Verde)
  lib/weeklyDigest.js  descarga y extracción del resumen semanal completo
  index.js             servidor Express con proxy /feed/<id>, /eventos y /api/semana
  vitePlugin.js        proxy /feed/<id>, /eventos y /api/semana para Vite
vercel.json            rewrites /feed/<id>, /eventos y proxies de artículo; funciones /api/semana y /api/eventos
tests/                 pruebas de utilidades, parseo, saneado, secciones y configuración
```

### Carga de feeds

El navegador pide las fuentes a `/feed/<id>`, las parsea con `DOMParser` y guarda una
instantánea en memoria durante 55 segundos. Si una descarga falla, conserva los
últimos artículos de ese feed. El cliente refresca cada 60 segundos y también al
recuperar el foco de la pestaña.

Vite (desarrollo) y Express (producción local) reenvían `/feed/<id>` a la URL real.
En Vercel lo hacen los rewrites de `vercel.json`. No hay caché ni parseo en el servidor.

Una fuente con `mirrors` (las cuentas de X) se descarga por una ruta distinta por
espejo: `/feed/midudev`, `/feed/midudev/1`… Si una falla, el navegador prueba la
siguiente. En local el proxy de Vite y el de Express también recorren los espejos
por su cuenta, así que una instancia caída no vacía la fuente.

Cada petición añade `?t=<marca de tiempo>` a `/feed/<id>`. El edge de Vercel usa la URL
completa como clave de caché, así que cada refresco fuerza una descarga nueva en lugar
de reutilizar una copia de hasta dos minutos. La CDN de cada medio sigue aplicando su
propio `Cache-Control`, que es el límite real de frescura.

`eldia.es` es la excepción: su WAF rechaza las peticiones que llegan desde el proxy de
Vercel, pero el feed envía `Access-Control-Allow-Origin: *`. Por eso lleva `direct: true`
en `src/config/feeds.js` y el navegador lo descarga de la URL original sin pasar por
`/feed/<id>`. El resto de fuentes sigue usando el proxy same-origin.

### Feeds

Las fuentes se definen en `src/config/feeds.js`: Xataka, ADSLZone, Genbeta, eldia.es,
MuyLinux, El Español, Diario de Avisos, Gomera Verde, las tres cuentas de X
(midudev, DotCSV y LLM Master) y El Hacker. Para añadir una fuente hay que incluir una entrada
con `id`, `name`, `url`, `siteUrl`, `icon` y `color`, colocar su icono en
`public/feeds/` y añadir el rewrite correspondiente en `vercel.json`. El test
`tests/feeds.test.js` falla si ambos sitios dejan de estar sincronizados.

Una fuente puede declarar `mirrors`: URL alternativas de la misma fuente. El navegador
las prueba en orden cuando la principal falla y cada espejo tiene su propia ruta
same-origin (`/feed/<id>/1`, `/feed/<id>/2`…), que necesita su rewrite en
`vercel.json`. Las cuentas de X lo usan porque las instancias de Nitter caen con
frecuencia.

Con `canonical` se reconstruye el enlace de cada artículo sobre el sitio original
(`{id}` es el identificador del estado). Las cuentas de X lo necesitan porque los
mirrors de Nitter enlazan a su propio dominio.

### Interfaz móvil

Por debajo de 760 px (`useMediaQuery`) la aplicación cambia a una experiencia propia,
pensada para el pulgar y con menos densidad que la tabla de escritorio:

- Cabecera compacta con acceso al cajón de fuentes, búsqueda plegable, actualización
  manual y filtros rápidos «Todo», «Sin leer» y «Destacadas».
- Tarjetas con imagen, feed, fecha, resumen y etiquetas; un toque abre el artículo y la
  fila inferior permite destacar, marcar como leída o abrir el original.
- Artículo a pantalla completa con navegación anterior/siguiente. El HTML remoto sigue
  en el iframe saneado y con `sandbox`, sin scripts.
- Cajón lateral con todas las fuentes, vistas fijas, categorías y la acción «Marcar
  todas como leídas».
- Barra de estado compacta con la última actualización y la cuenta atrás del refresco.

El layout de escritorio no se modifica: la rama móvil se monta solo cuando la consulta
de medios coincide, y comparte el mismo estado de feeds, lectura y destacados.

### Estado local

| Clave | Contenido |
| --- | --- |
| `noticias:vista` | Vista activa (todo, no leídas, destacadas, feed o categoría). |
| `noticias:leidas` | Identificadores de noticias leídas. |
| `noticias:destacadas` | Identificadores de noticias destacadas. |
| `noticias:ocultar-leidas` | Si está activo, las noticias leídas no se muestran. |
| `noticias:disposicion` | Ancho del panel, altura de la lista y visibilidad del sidebar. |
| `noticias:columnas` | Anchos personalizados de las columnas de la tabla (solo las ajustadas a mano). |
| `noticias:tema` | Tema visual del escritorio: `light` u `dark` (el móvil siempre usa el claro). |

## Mantenimiento automatizado

- `.github/dependabot.yml` revisa a diario las dependencias de npm (04:30 de
  Europa/Madrid) y de GitHub Actions (05:30), y abre las actualizaciones contra
  `main`. Todas las actualizaciones de cada ecosistema se agrupan en un único PR
  (uno de npm y otro de GitHub Actions), con horarios separados para que un solo
  merge compile y despliegue en Vercel cada vez.
- `.github/workflows/auto-merge.yml` fusiona automáticamente los PR de Dependabot
  cuando termina correctamente el flujo de CI (`workflow_run`). Localiza el PR abierto
  cuyo commit y rama coinciden con los de CI, intenta activar el auto-merge de GitHub
  y, si `main` no tiene reglas de protección, espera a que pase CI y hace la fusión
  directa con `gh pr merge --squash`.
- `.github/workflows/update-node.yml` se ejecuta a diario a las 03:00 UTC (madrugada
  en España). Consulta la última versión LTS de Node.js y, si hay una versión mayor
  nueva, actualiza `.nvmrc`, `package.json`, `package-lock.json` y el README y sube
  el cambio directamente a `main` como un commit de `github-actions[bot]`. Antes de
  publicarlo instala las dependencias y ejecuta `npm run check` con la nueva versión.
  Dependabot no admite `.nvmrc`, por eso este flujo lo complementa.
- `.github/workflows/ci.yml` ejecuta lint, tests, el límite de 400 líneas y el build
  en cada push y pull request dirigido a `main`, salvo los pushes de
  `github-actions[bot]`: ese token no dispara otros flujos, por eso el actualizador
  de Node valida con `npm run check` antes de publicar.

## Cambios importantes

### 2027-01-01

- Eliminada la fuente BandaAncha (`https://bandaancha.eu/articulos.rss`), que ya no
  funciona: se quitó de `src/config/feeds.js`, de los rewrites de `vercel.json`, de la
  descripción de `index.html` y su icono `public/feeds/bandaancha.png`. Quedan doce feeds.
- Corregida la carga de la sección «Verbenas · La Voz de Canarias»: el origen bloquea las
  peticiones HTTP/1.1 automatizadas y responde con el reto JavaScript de Imunify360. El
  nuevo módulo `server/lib/eventsSource.js` descarga la agenda por HTTP/2, resuelve el
  reto en un DOM mínimo, conserva las cookies y reintenta la petición hasta obtener el
  JSON válido. `eventsProxy.js` lo usa como descarga por defecto.
- Añadida la función serverless `api/eventos.js` y cambiado el rewrite `/eventos` de
  `vercel.json` para que apunte a `/api/eventos` en lugar de ir directo al origen. La
  respuesta sigue siendo la misma ruta same-origin `/eventos` para el navegador.

### 2026-12-28

- Nueva sección «Verbenas · La Voz de Canarias» en la barra lateral (escritorio) y en el
  cajón de fuentes (móvil). No se añade como feed: la aplicación descarga la agenda JSON
  de `https://lavozdecanarias.com/verbena/eventos.php` por el proxy same-origin
  `/eventos` (Vite y Express lo validan; Vercel usa un rewrite) y convierte cada evento
  en un artículo de la sección con su fecha, municipio, barrio, lugar, artistas,
  organizador, detalles, cartel y enlace público.
- Los eventos se ordenan con los próximos primero (por fecha ascendente), luego los que
  tienen fecha por confirmar y al final los pasados (del más reciente al más antiguo).
  La búsqueda sin acentos y «Ocultar leídas» funcionan igual que en el resto de vistas,
  y la previsualización muestra los datos del evento y su cartel escapados.
- Nuevos módulos `src/utils/events.js`, `src/services/eventsList.js`,
  `src/hooks/useEventsSection.js`, `src/hooks/useSections.js`,
  `src/hooks/useWorkspaceLayout.js`, `src/components/SectionItems.jsx` y
  `server/lib/eventsProxy.js`. La sección semanal conserva su enlace `/api/semana` y su
  descarga XLS; la barra de sección y el historial de vistas admiten ahora ambas
  secciones (`?seccion=eventos`).

### 2026-12-27

- Nueva sección «Semana · eldia + Diario de Avisos + Gomera Verde» en la barra lateral
  (escritorio) y en el cajón de fuentes (móvil): muestra las noticias de los últimos 7
  días de eldia.es, Diario de Avisos y Gomera Verde, con columna de dirección y acceso
  al artículo completo.
- Añadida la fuente Gomera Verde (`https://gomeraverde.es/coverrss`), su icono, el
  rewrite `/feed/gomeraverde` en Vercel y el proxy de artículo `/gomeraverde` para leer
  el cuerpo completo (`.new_text`) desde el navegador. Diario de Avisos ya trae el texto
  íntegro en `content:encoded` y eldia.es mantiene su extracción directa.
- La sección semanal cubre los siete días reales de las tres fuentes: Diario de Avisos
  recorre sus feeds paginados (`/feed/diariodeavisos/pagina/2…13`, con rewrites en
  Vercel) y eldia.es se completa con `sitemapNews.xml` y `sitemapMonth.xml`, porque sus
  RSS generales solo publican las últimas 20 noticias. La expansión se hace en el
  propio navegador (`src/services/weeklyList.js`): Diario de Avisos por el proxy
  same-origin y los sitemaps de eldia.es a través de `r.jina.ai`, que permite CORS.
  Después se mezcla con los artículos ya cargados sin duplicados, de modo que la
  sección no depende de que la función `/api/semana` responda para mostrar la semana
  completa.
- Diario de Avisos añade configuración de artículo completo con el proxy
  `/diariodeavisos`, manteniendo el contenido del feed cuando ya viene íntegro.
- La sección semanal genera un enlace web en `/api/semana` con todas las noticias
  completas de la última semana, pensado para que un agente de IA lo lea de una vez.
  Por defecto devuelve HTML limpio y admite `?formato=texto` y `?formato=json`; el
  botón «Copiar» de la barra copia la dirección completa. La ruta se atiende en Vite,
  Express y la nueva función serverless `api/semana.js` (con `maxDuration` de 60 s).
  Para que quepa en Vercel, la respuesta grande se comprime con gzip si el cliente lo
  acepta y la extracción de eldia.es tiene un presupuesto acotado (25 s) con
  concurrencia limitada, de modo que el endpoint responde completo antes del límite.
  Además, las descargas bloqueadas por el WAF de eldia.es prueban varios lectores
  públicos de respaldo (`r.jina.ai`, AllOrigins y Codetabs) en vez de depender de uno solo.
- El enlace web descarga los feeds en el servidor, filtra los últimos 7 días y extrae
  el texto completo de cada página; si eldia.es bloquea la IP por su WAF, reintenta a
  través de `r.jina.ai` con el formato HTML original. `linkedom` pasa a
  ser dependencia de producción para parsear feeds y artículos en Node.
- La barra de la sección conserva la descarga XLS (`xlsx`) con título, dirección,
  fuente, fecha, autor, categorías, resumen y noticia completa, generada bajo demanda
  en el navegador. La interfaz se adapta al tema oscuro y al móvil.
- Nuevos módulos `src/config/sections.js`, `src/utils/weeklySection.js`,
  `src/utils/weeklyDigestView.js`, `src/utils/articleText.js`, `src/utils/xls.js`,
  `src/hooks/useWeeklySection.js`, `src/hooks/useWeeklyExport.js`,
  `src/hooks/useKeyboardShortcuts.js`, `src/components/SectionBar.jsx`,
  `server/lib/weeklyDigest.js`, `api/semana.js` y `src/styles/section.css`. `App.jsx`
  se divide con hooks para mantenerse por debajo de 400 líneas.

### 2026-12-24

- Restaurado el despliegue automático de actualizaciones en Vercel: GitHub activó una
  política por defecto que bloquea `pull_request_target` en repositorios públicos, de
  modo que `.github/workflows/auto-merge.yml` fallaba al arrancar (`startup_failure`)
  desde el 3 de diciembre y ningún PR de Dependabot llegaba a `main` (último despliegue:
  6 de diciembre). El flujo pasa a dispararse con `workflow_run` al terminar CI, usa el
  workflow de `main` con token de escritura y comprueba el autor, la rama y el SHA del
  PR antes de fusionarlo, sin requerir excepciones en la política de Actions.

### 2026-12-06

- Fuentes de X (midudev, DotCSV y LLM Master): se sustituyen las instancias de Nitter
  caídas (`nitter.ip6arpa.uk`, `nitter.mie.foundation`, `nitter.jaydenha.uk`) por
  `nitter.kareem.one` como principal y `nitter.netbub.com` como espejo, tanto en
  `src/config/feeds.js` como en los rewrites de `vercel.json`. Se verifica que el RSS
  responde y que los enlaces de los tweets se reconstruyen sobre `x.com/<usuario>/status/<id>`
  y abren correctamente.

### 2026-12-03

- Auto-merge de Dependabot siempre activo: se ha habilitado en el repositorio el
  ajuste `allow_auto_merge`, de modo que `.github/workflows/auto-merge.yml` puede
  usar el auto-merge de GitHub (`gh pr merge --auto --squash`) para fusionar los
  PR de Dependabot automáticamente cuando pasan CI, con la espera a CI y fusión
  directa como respaldo.

### 2026-11-16

- Las actualizaciones de Dependabot se agrupan en un único PR por ecosistema
  (npm y GitHub Actions) y se fusionan automáticamente en `main` mediante
  `.github/workflows/auto-merge.yml`, solo después de que pase CI. Así cada
  actualización llega a producción con un solo despliegue de Vercel y se evita que
  varios merges seguidos dejen la penúltima versión publicada.

### 2026-11-13

- Modo oscuro para el escritorio: el botón de tema de la barra de herramientas alterna
  entre claro y oscuro, la preferencia se guarda en `localStorage` (`noticias:tema`) y
  la previsualización del artículo adapta también sus colores. La interfaz móvil
  (≤ 760 px) mantiene siempre el tema claro.
- Columnas de la tabla redimensionables a mano: se puede arrastrar el borde derecho de
  cada cabecera (Título, Autor, Categoría, Fuente y Publicado), ajustar con las flechas
  del teclado (8 px, 32 px con Mayús) y restablecer una columna con doble clic en su
  tirador o todas con el botón «Restablecer el ancho de las columnas» de la barra de
  herramientas. Los anchos se persisten en `localStorage` (`noticias:columnas`) y la
  disposición adaptable se conserva por defecto cuando no hay anchos guardados.
- Nuevo módulo `src/utils/columns.js` con la lógica pura de anchos (columna flexible,
  plan de variables CSS, clase de layout y límites) y el hook `src/hooks/useColumnWidths.js`.
- `NewsHeader.jsx` extrae la cabecera con los tiradores; la tabla mantiene scroll
  horizontal cuando el ancho mínimo supera el panel.

### 2026-11-11

- Las fuentes de X (midudev, DotCSV y LLM Master) apuntaban a `ruf.st`, que ya no
  responde: la conexión con su servidor (el mismo de `nitter.mizuki.st`) agota el
  tiempo de espera. En su lugar, cada fuente de X declara cuatro instancias de
  Nitter (`nitter.ip6arpa.uk`, `nitter.mie.foundation`, `nitter.jaydenha.uk` y
  `nitter.netbub.com`) en `src/config/feeds.js`.
- El navegador recorre los espejos en orden cuando una fuente falla: cada uno tiene
  su propia ruta same-origin (`/feed/midudev`, `/feed/midudev/1`…) con su rewrite en
  `vercel.json`, así que el failover funciona igual en local y en producción. El proxy
  de Vite y el de Express prueban también los espejos por su cuenta.
- Se descarta la respuesta de un espejo que no es un feed (algunos Nitter devuelven
  una página anti-bot con respuesta 200) y se respeta un presupuesto de 25 s por
  fuente para no dejar la interfaz esperando.
- Los enlaces de los tweets se reconstruyen sobre `x.com`: los mirrors de Nitter
  enlazan a su propio dominio, a veces por http. La URL canónica se define con
  `canonical` en `src/config/feeds.js` y se aplica en `src/utils/canonicalLink.js`.

### 2026-11-10

- Los feeds de X (midudev, DotCSV y LLM Master) apuntaban a `nitter.mizuki.st`, que ahora
  responde con un `301` hacia `ruf.st`. Vercel devolvía ese redirect al navegador, que lo
  seguía fuera de nuestro dominio y terminaba en un error de CORS («Failed to fetch»). Las
  fuentes de `src/config/feeds.js` y los rewrites de `vercel.json` usan ya el dominio final
  `ruf.st`, que responde `200` sin redirecciones.
- Las imágenes y vídeos que llegan por `http` se suben a `https` al sanear el artículo, para
  evitar el aviso de contenido mixto en los tweets con foto.

### 2026-11-09

- Node.js actualizado a la LTS 26 (`.nvmrc`, `engines.node` y README).
- El flujo de actualización de Node.js LTS ya no abre un pull request: valida la nueva
  versión con `npm run check` y hace commit directo en `main` con `github-actions[bot]`.
- El marcado como leída en el escritorio ocurre solo al abrir la noticia: doble clic en el
  titular o «Abrir noticia original» (atajo `Enter`). El clic simple solo selecciona la
  noticia para leerla en la previsualización; ya no la marca como leída automáticamente.
- El doble clic ya no abre el enlace original: solo marca la noticia como leída. El salto al
  artículo se hace con el botón «Abrir noticia original» de la barra de herramientas o con el
  atajo `Enter`, que marcan como leída al abrir.
- La previsualización de eldia.es carga el artículo completo desde su página original
  (párrafos y subtítulos), porque su RSS solo incluye el primer párrafo. La descarga es
  directa desde el navegador (el sitio envía CORS) y, si falla, se mantiene el resumen del
  feed. La extracción se configura por fuente en `src/config/feeds.js` y es extensible a
  otras fuentes.
- El Español también muestra el artículo completo: su página no envía CORS, así que el
  artículo se pide por el proxy same-origin `/elespanol/<ruta>` (Vite, Express y Vercel) y
  se extrae el cuerpo `.article-body__content`, descartando resúmenes con IA, publicidad y
  bloques de noticias relacionadas.
- El Hacker puede servirse con la plantilla de escritorio o con la móvil de Blogger según
  el User-Agent. Con UA móvil, Blogger redirigía a `blog.elhacker.net?m=1`, un salto
  cross-origin que el navegador bloquea por CORS; por eso el proxy añade `?m=1` y recibe
  la plantilla móvil same-origin. La extracción admite varios contenedores
  (`.art-PostContent` y `.post-body`), así que el artículo completo también se ve en
  móviles reales, donde antes solo aparecía el resumen del feed.
- El título de la pestaña pasa a «Noticias — AngelRSS», conservando delante el contador de
  noticias no leídas.
- En escritorio, las flechas ↑/↓ siguen moviendo la selección aunque el foco esté dentro
  de la previsualización del artículo. El iframe mantiene `allow-scripts` desactivado,
  añade `allow-same-origin` solo para escuchar las teclas desde la app y refuerza el
  contenido con una CSP que bloquea scripts, formularios y marcos.

### 2026-11-08

- Versión inicial: importación de los ocho feeds de QuiteRSS, proxy Node con caché de
  55 s, actualización automática cada minuto y saneado del HTML de los artículos.
- Diseño reconstruido a partir de `docs/quiterss.png`: sidebar de 449 px, toolbar de
  30 px, filas de 21 px, selección `#308cc6`, tabla con cabecera fija y
  previsualización inferior con el contenido original del artículo.
- Estado de lectura, destacados y disposición persistidos en `localStorage`.
- Añadido el conmutador «Ocultar leídas» (icono de ojo), persistido en
  `noticias:ocultar-leidas`; se aplica a todas las vistas menos «Destacados» y
  mantiene visible la noticia seleccionada hasta cambiar de selección.
- Añadidos tests, comprobación del límite de 400 líneas por archivo, CI, Dependabot
  diario y flujo automático de actualización de Node.js LTS.
- Carga de feeds trasladada al navegador: `DOMParser` para RSS/Atom, saneado con
  `sanitize-html` en el cliente y caché de 55 s en memoria. Se elimina `/api/news`.
- En local, Vite y Express exponen `/feed/<id>` como proxy; en Vercel lo resuelven
  rewrites same-origin, sin funciones serverless.
- Las peticiones a `/feed/<id>` añaden `?t=<timestamp>` para saltarse la caché del edge
  de Vercel y acercar la actualización al minuto real.
- `eldia.es` se descarga directamente desde el navegador (`direct: true`) porque su WAF
  devuelve 406 a los proxies de Vercel; el feed permite CORS, así que funciona sin
  intermediarios.
- Añadidos tests de parseo RSS/Atom y de sincronización entre `feeds.js` y
  `vercel.json`.
- Nueva interfaz móvil (≤ 760 px) independiente del layout de escritorio: cabecera
  compacta, filtros rápidos, tarjetas con imagen, cajón de fuentes y artículo a pantalla
  completa. Comparte estados de carga/error/vacío con el escritorio mediante
  `NewsFeedback` y mantiene el iframe saneado sin scripts. Los estilos se dividen en
  `mobile.css`, `mobile-article.css`, `mobile-drawer.css` y `mobile-status.css` para
  respetar el límite de 400 líneas.
- El título de la pestaña incluye el total de noticias no leídas, por ejemplo
  `(12) Noticias — AngelRSS`, y se actualiza al marcar leídas o al refrescar los feeds.
- La tabla de escritorio añade la columna «Fuente» y muestra el logo del feed en la
  celda de estado; al pulsarlo se alterna leída/no leída. El estado se representa con
  opacidad y escala de grises, con un punto de respaldo si el feed no tiene icono.
- Nuevo botón «Marcar todas como leídas» en la barra de herramientas y en el cajón
  móvil. Marca únicamente las noticias de la vista filtrada actual y se deshabilita
  cuando no quedan no leídas visibles.
- Añadida la fuente «midudev (X)» a la lista de feeds usando FxTwitter, con el
  avatar de midudev como icono y descarga directa por CORS.
- Añadidas las fuentes «Carlos Santana (DotCSV)» y «LLM Master (X)» (FxTwitter)
  y «El Hacker (Blog)» (Blogger), con sus iconos y rewrites en Vercel.
- El artículo completo de las noticias de El Hacker se carga desde su página
  original y se muestra saneado en el panel de previsualización. Se descarta la
  imagen de cabecera (alojada en dominios externos con anti-hotlink) porque en móvil
  se quedaba cargando y empujaba el texto extendido fuera de la vista; la descarga
  del artículo reintenta una vez antes de volver al resumen del feed.
- Los feeds de X (midudev, DotCSV y LLM Master) se limitan a las 10 últimas
  noticias y se refrescan cada 5 minutos.
- Los titulares no leídos de la tabla de escritorio se muestran en negro, en lugar
  del azul de acento, para alinear su apariencia con la interfaz móvil.
- La fila seleccionada de la tabla de escritorio deja de usar el fondo azul de
  selección y pasa a fondo blanco con letras negras.
