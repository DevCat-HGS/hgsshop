# Arquitectura de DevCat-HGS

Plataforma comercial para presentar, demostrar y vender productos de software. Este documento recoge las
decisiones importantes, el estado real de cada parte y lo que falta. Si el código y este documento no
coinciden, el documento está desactualizado: corrígelo en el mismo cambio.

## Resumen

| Capa | Hoy (MVP, fase 1) | Cuándo cambia |
| :-- | :-- | :-- |
| Interfaz | React 19 + TypeScript + Vite 8, SPA | SSR/prerender si la indexación lo exige (ver SEO) |
| Estilos | Tailwind CSS 4, tokens en `src/index.css` | — |
| Rutas | `react-router-dom` 7, una ruta = un chunk | — |
| Catálogo | Datos tipados en `src/data/`, leídos solo vía `src/lib/catalog.ts` | Fase 2: base de datos + panel |
| Formularios | Admin del portafolio (`admin.hgsportafolio.site/api/shop-form`): guarda y envía correos | Fase 2: backend propio con la misma validación |
| Demos | Registro en `src/demos/registry.ts`; las nueve demos internas corren en la app (ver Demos) | Demos pesadas: subdominio propio |
| Analítica | Capa sin proveedor (`src/lib/analytics.ts`), no envía nada | Al elegir proveedor respetuoso con la privacidad |
| Pagos | **No existen** | Fase 4, con demanda validada |
| Despliegue | Netlify (`netlify.toml`), Base directory `web` | — |

Dependencias de runtime: `react`, `react-dom`, `react-router-dom`, `@fontsource/figtree`,
`@fontsource/league-spartan`. Nada más: iconos en SVG inline (`src/components/icons.tsx`) y animaciones
en CSS. Cada dependencia nueva debe justificarse aquí.

## Estructura de `src/`

```
config/site.ts          marca, dominio, contacto y redes: la única fuente de esos valores
assets/media/           logo y emblema de la marca (webp) y medios de las demos
types/                  modelo de datos (Product, Category)
data/                   contenido del catálogo (productos, categorías, FAQ generales)
lib/catalog.ts          única puerta de entrada al catálogo (async a propósito)
lib/validation.ts       reglas de formularios, puras: reutilizables en un backend
lib/format.ts           etiquetas de estado, línea de vida, formato de precio
lib/formEndpoint.ts     envío de formularios al admin del portafolio
lib/analytics.ts        eventos comerciales, sin proveedor
hooks/                  useDocumentHead (SEO por ruta), useFormSubmission, useReveal
components/ui/          sistema de diseño: Button, StatusBadge, FormField, Accordion…
components/product/     tarjeta, filtros, línea de vida, ilustraciones por categoría
components/home/        secciones de la portada
components/background/  fondo animado (aurora y grano)
components/forms/       formularios de cotización y contacto
demos/                  demos que corren dentro de la app + su registro
boot/                   loader de arranque (CSS + retirada)
pages/                  una página por ruta
router.tsx              rutas; mantener sincronizado con netlify.toml y el sitemap
```

## Modelo de datos

`Product` (`src/types/product.ts`) está pensado para sobrevivir al paso a base de datos sin cambios de forma:

- `status`: `idea` → `prototype` → `in_development` → `available`, más `quote_required` para servicios a
  medida. Las ideas no existen todavía: su ficha no muestra precio ni demo, solo invita a contar el caso, y
  la portada las enlaza aparte en lugar de mezclarlas con lo construido.
  La interfaz se adapta al estado (CTA "Contratar" solo si está disponible, aviso de etapa si no).
- `commercialModels`: `purchase`, `subscription`, `custom`. Un producto puede admitir varios.
- `pricing`: `quote` (sin precio publicado), `fixed` o `from`, con moneda y periodo. `formatPrice` nunca
  muestra una cifra si el tipo es `quote`, aunque exista `amount`.
- `demo` opcional: URL, instrucciones, nivel de aislamiento y limitaciones. Sin `demo`, la interfaz dice
  claramente que no hay demo y ofrece una sesión guiada.
- `examples` opcional: página de ejemplos del producto; añade el botón "Ver ejemplos" a su ficha. Hoy solo
  FlowAuto (`/productos/flowauto/ejemplos`, datos en `src/data/flowExamples.ts`, diagramas en `FlowDiagram`).
- `website` opcional: producto ya en vivo en su propio sitio (un SaaS propio, p. ej. Imeon en imeon.shop). Su
  acción principal (`actionUrl`, "Probar 7 días gratis") reemplaza a "Contratar" en la ficha. Si el sitio exige
  registro y no hay maqueta interna, no hay demo pública aquí y la ficha lo dice (Imeon sí tiene una maqueta, con `demo` además de `website`); los datos de la ficha salen de lo que el propio sitio publica.
- `limitations`: obligatorio y no vacío para todo producto no disponible (lo verifica un test).
- `isSampleContent`: marca contenido ilustrativo que debe revisarse antes del lanzamiento comercial.

Las pruebas de `src/lib/catalog.test.ts` protegen la integridad: slugs únicos, categorías existentes,
relacionados válidos, ninguna demo interna anunciada sin implementar.

## Sistema visual

Dirección de arte tomada con taste-skill (`.claude/skills/design-taste-frontend`): **"product-performs"**, el
producto actúa en la página en lugar de describirse. Hoja guardada en `.taste-skill/direction.json` (local).

- **La idea:** el producto actúa en la página en lugar de describirse. La etapa de cada producto se lee en un
  medidor de cuatro pasos (`StageMeter`: idea, prototipo, en desarrollo, disponible; cada etapa llena un
  segmento más, con su color; un servicio a medida muestra los cuatro en contorno). Hace visible el diferencial
  de la marca: ningún producto aparenta más de lo que es. Sustituyó al hexágono de seis facetas de la identidad
  anterior.
- **Cada demo tiene su propia identidad** (`src/demos/kit/themes.ts`): paleta pastel completa (fondo, superficies,
  tintas y acento), radio de esquinas y, en una, otra tipografía de titulares. StockFlow es crema y ámbar,
  Clientia rosa empolvado con esquinas amplias, RoboAcademy menta y TaskPro lavanda con esquinas casi rectas.
  Se aplican redefiniendo los tokens en el contenedor (`themeStyle`), también en la barra y los diálogos de
  `DemoPage`. El texto de acento usa `text-brand-ink` (el pastel no tendría contraste sobre fondo claro).
  `themes.test.ts` exige AAA para el texto principal y AA para el resto. Una demo nueva define su tema ahí.
- **Paleta** (`docs/marca/paleta.md` en el repositorio privado): Midnight Navy de fondo, Deep Navy y Ocean
  Blue como campos, Ice Blue para las acciones, Emerald Mint solo como detalle. El texto de los botones
  primarios va en navy: el blanco sobre Ice Blue da 2.25:1 y falla WCAG AA.
- **Tipografía:** League Spartan 700 en titulares y Figtree en texto (OFL, autoalojadas por `@fontsource`,
  solo el subconjunto latino). Clash Grotesk, la que proponía la dirección, se descartó: su licencia no deja
  claro que se pueda redistribuir en el espejo público y su CDN rompería la CSP.
- **Excepciones pedidas por el cliente** (identidad DevCat-HGS: titular con degradado, header en píldora con
  sombra, brillo del loader): listadas en `docs/marca/identidad.md` y marcadas con `taste-skill-ignore`.
- **Reglas de la casa:** un solo radio casi recto, superficies separadas por tono en lugar de bordes, sin
  etiquetas en mayúsculas espaciadas, sin monoespaciado, sin vidrio ni sombras en reposo, texto corrido a
  16 px o más en la tinta principal. `node .claude/skills/design-taste-frontend/scripts/lint.mjs web/src` lo
  comprueba; las excepciones intencionales llevan `taste-skill-ignore` con su motivo.
- **Fragmentos de interfaz (`data-ui`):** la portada muestra piezas reales de la plataforma (tablero de
  estado, buscador, TaskPro) con sus propias convenciones de interfaz.
- **Isotipos en lugar de fotos:** cada producto tiene su isotipo (`ProductIcon`): los de las primeras cuatro apps son
  los de sus demos (las cuatro nuevas usan un glifo marcador hasta que lleguen los iconos definitivos); FlowAuto y las ideas tienen el suyo en el mismo idioma. Fuera de las demos solo usan la
  paleta y el color dice qué es: Ice Blue el software que existe, Emerald Mint el servicio a medida, Steel
  Blue las ideas. Dentro de su demo cada app conserva su acento. El sitio no lleva fotografías.
- **Franjas claras (`.tone-paper`):** Cloud White de fondo con la paleta invertida (texto Midnight Navy,
  acción Ocean Blue). Lo usan S4 Productos, S9 Preguntas y el problema de cada ficha.
- **Fondo:** aurora en CSS (solo `transform`) y grano fino de película (ruido SVG incrustado). Las
  partículas del diseño original se retiraron a pedido. Todo quieto con `prefers-reduced-motion`.

### Portada por secciones

S1 Portada es una pantalla de altura completa en dos columnas (promesa y botones + `ServerStack`, una ilustración SVG
animada); ya no tiene escenario fijo ni tira de fotogramas. Detalle en `docs/marca/identidad.md`. Las demás secciones
(`components/home/`, componente `Slide`) tienen **el alto de su contenido**, nombradas para poder referirse a ellas:
S1 Portada, S2 Buscador, S3 Categorías, S4 Productos, S5 Demo, S6 Proceso, S7 Entregados, S8 A medida, S9 Preguntas,
S10 Cierre y S11 Footer.

- **Sin encaje de scroll.** Antes la portada usaba `scroll-snap` (`useSlideDeck`, `snap-start`, `snap-end` en el footer). Se
  retiró: con secciones del alto de su contenido ya no aporta, y el encaje podía dejar el footer "levantado" con espacio
  vacío debajo. Ahora el scroll es libre y el footer es siempre lo último de la página.
- **Footer compacto** (`components/layout/Footer.tsx`): marca, correo, redes (WhatsApp, GitHub, LinkedIn) y tres columnas de enlaces (Producto, Empresa, Legal) en ~190 px en escritorio y ~390 px en móvil. `html` lleva `overscroll-behavior-y: none` (`index.css`): al llegar al footer no hay rebote ni arrastre más allá del final. El botón flotante "Contáctame" se oculta mientras el footer está a la vista.
- S10 Cierre existe solo en la portada. Las páginas interiores tienen un botón Volver (`BackButton`): un paso
  atrás en el historial, o la página padre si se entró directo.

### Movimiento

Criterios de la skill de Emil Kowalski: curvas `ease-out` fuertes, solo `transform` y `opacity`,
respuesta de 0.97 al pulsar (`.press`). Las partes de cada sección entran escalonadas (`useReveal`,
`data-reveal`); la clase que las oculta la pone el propio script, así que sin JavaScript nada queda
oculto, y con movimiento reducido solo hay fundido.

### Contacto siempre a mano e información a un clic

- **Botón flotante "Contáctame"** (`components/layout/ContactFab.tsx`, montado en `Layout`): aparece tras 240 px de
  scroll al borde derecho y abre un panel con las vías rápidas: **WhatsApp primero** (el mensaje lleva el nombre de la
  página desde la que se escribe), cotización y correo. El número vive en `site.contact.whatsapp`; `lib/whatsapp.ts`
  arma el enlace `wa.me`. WhatsApp también está en la ficha de cada producto, en `/contacto` y en el footer. Se oculta en
  `/contacto` y `/desarrollo-a-medida`, y no existe dentro de las demos (usan su propio marco). 
- **Menos texto de entrada:** las fichas muestran el primer párrafo, 3 beneficios, 4 características y 2
  limitaciones, y el resto tras "Ver más" (`InfoList`, `Description`). `/desarrollo-a-medida` pone el formulario
  primero y deja los tipos de proyecto, el proceso y el alcance en un desplegable. Los ejemplos de FlowAuto
  muestran un nivel a la vez. Criterio: el visitante decide cuánto lee; nada importante queda enterrado.
- **Teléfonos:** se revisó a 360 y 390 px (13 páginas): ninguna tiene scroll horizontal. Las zonas táctiles
  pequeñas (footer, migas de pan, "Ver más", barra de las demos) se agrandan con la variante `pointer-coarse:` de Tailwind,
  que solo actúa en pantallas táctiles: en escritorio no cambia nada. `Btn` del kit de las demos sube a 40–44 px de alto en
  táctil. Las tarjetas son un solo enlace (`after:absolute after:inset-0`), así que toda la tarjeta es zona táctil.
- **Sin huecos:** las portadas de página usan altura natural (antes algunas ocupaban toda la pantalla y dejaban
  vacíos). Las cuadrículas se llenan por completo (p. ej. 3 + 2 tarjetas con `col-span`) y las columnas cortas
  junto a un formulario largo son `sticky`.

## Loader de arranque

Tres rasguños de garra que se dibujan en bucle (`docs/marca/recursos/loader-rasgunos.md`; el del ciervo low-poly
quedó retirado). Está como HTML estático en `index.html` para verse desde el primer pintado;
`src/boot/dismissBootLoader.ts` lo retira cuando la app montó y las fuentes cargaron, con un mínimo de 1,3 s
medido desde el inicio de la navegación (en conexiones lentas no añade espera). Si el JavaScript falla, una
animación CSS lo retira a los 12 s; sin JavaScript no se muestra. Se genera con
`design/scripts/generar-rasgunos.py`.

Coste: su CSS es ahora de pocos KB (el del ciervo pesaba ~27 KB) y viaja en la hoja principal, que es
render-blocking. Si el LCP lo resiente, la primera palanca es bajar `MIN_VISIBLE_MS`.

## Ejemplos de FlowAuto

Seis flujos ilustrativos en tres niveles (básico, intermedio, avanzado), dibujados como módulos conectados al
estilo de las herramientas de automatización visual: cinco tipos de módulo (disparador, acción, condición, datos,
aviso), cada uno con su color e icono, y al tocar un módulo se explica qué hace. **No son demos ni casos de
clientes** y la página lo dice. `FlowDiagram` coloca los módulos en una cuadrícula y las conexiones son curvas SVG;
cada módulo es un botón (teclado y lector de pantalla) y la lista ordenada de pasos va oculta visualmente. La ruta
está en `router.tsx` y en el sitemap (`scripts/generate-sitemap.ts`); `netlify.toml` ya la cubre con `/productos/*`.

## Formularios

Cotización (`/desarrollo-a-medida`) y contacto (`/contacto`). Flujo:

0. **La cotización es un formulario de tres pasos** (qué necesitas / presupuesto y plazo / a dónde responderte;
   `QuoteForm`). "Continuar" valida solo los campos del paso, Enter equivale a "Continuar", "Atrás" conserva lo
   escrito y el foco pasa al título del paso nuevo. El contacto (cuatro campos) sigue siendo de una pantalla.
1. Validación en cliente con `src/lib/validation.ts` (longitudes, correo, valores de lista cerrada,
   consentimiento). Un valor de `<select>` manipulado se rechaza.
2. Envío por `fetch` (JSON) al admin del portafolio, `https://admin.hgsportafolio.site/api/shop-form` (repo
   DevCat-HGS, `admin/netlify/lib/shopForm.ts`). El admin valida otra vez lo esencial, guarda el envío en su
   bandeja "Mensajes" (filtrable por origen) y manda dos correos con Resend: el aviso para Harol, con todos los
   campos, y la confirmación para quien escribe, que no repite lo escrito. Los campos extra viajan ya con su
   etiqueta legible (`[etiqueta, valor]`), así el admin no necesita conocer cada formulario.
3. Antispam: campo trampa `bot-field`, tiempo mínimo de llenado (`elapsed`) y límites por dirección (3 cada 10
   minutos) y por día (40), compartidos con el formulario del portafolio. Un 429 se le explica a la persona.
4. Estados: validación por campo, envío con botón bloqueado (sin dobles envíos), éxito con el siguiente
   paso explicado, error sin perder lo escrito y con el correo como alternativa.

**Limitación:** el admin valida correo, nombre, mensaje y el tamaño de cada campo, no las listas cerradas de
cada formulario; esas siguen en `src/lib/validation.ts`, que son funciones puras para un backend propio. La CSP
permite `connect-src` hacia el admin y nada más.

## Demos

`src/demos/registry.ts` asocia un slug de producto con una demo que corre dentro de la app (cargada bajo
demanda). Una demo desplegada aparte no se registra: basta con que `product.demo.url` sea absoluta.

Criterio para elegir: demos ligeras y sin backend → dentro de la app (como TaskPro). Demos con backend,
base de datos o autenticación → despliegue propio en un subdominio (`demo-<producto>.…`), con su propia
base de datos de prueba que se reinicia, nunca compartiendo datos ni credenciales con producción.

Hay nueve demos internas: StockFlow, Clientia, RoboAcademy y TaskPro, más Cotizador, Cartera, Comanda y Pase (primeras versiones, en estado prototipo) e Imeon (maqueta ilustrativa de un SaaS que ya existe en imeon.shop: la ficha conserva su CTA "Probar 7 días gratis" y aclara que la prueba real se hace allí con cuenta propia). Cada una es la aplicación completa,
a pantalla completa en `/demos/<slug>` (fuera del `Layout`, con una barra de entorno de prueba). Comparten
`src/demos/kit/`: `AppShell` (navegación), `useView` (pantalla en `?vista=`), `usePersistentState`
(localStorage con el prefijo `hgs-demo:<slug>:`, con respaldo en memoria si no hay almacenamiento) y piezas
de interfaz. Sin red: nada sale del navegador, y "Reiniciar datos" borra el prefijo y vuelve a montar la
app. Lo que la demo simula (los recordatorios de Clientia, Cartera y Pase; la impresora de comandas de Comanda; el envío de cotizaciones) lo dice en pantalla y en la ficha (Imeon, además, deja claro que es una maqueta con datos ficticios y que su verificación de IMEI no consulta fuentes oficiales). Cada demo trae su recorrido (`kit/tours.ts`), su tema (`kit/themes.ts`) y su `e2e/demo-<slug>.spec.ts`.
Para una demo nueva: `npm run demo:nueva -- <slug> "Nombre"` crea la base y la registra; los pasos siguientes están en `docs/crear-demo.md`.

Encima de las apps, la página de demo agrega:

- **Recorrido** de 4 pasos en la primera visita (`kit/tours.ts`), que se puede volver a abrir desde "Acerca
  de la demo". Que ya se vio se guarda con el prefijo `hgs-demo-ui:`, que "Reiniciar datos" no borra. Las
  e2e lo marcan como visto con `e2e/fixtures.ts`; `e2e/demo-shell.spec.ts` prueba la primera visita.
- **Invitación a cotizar** tras 5 cambios guardados (evento `hgs-demo:change` que emite
  `usePersistentState` solo cuando el contenido cambia de verdad), una sola vez por demo. Eventos de
  analítica sin datos personales: `demo_action`, `demo_cta_shown`, `demo_cta_clicked`, `demo_tour_finished`.
- **Exportar CSV** (`kit/csv.ts`): `;` como separador, BOM UTF-8 y CRLF, para que Excel en es-CO lo abra
  bien; se genera en el navegador.
- **Búsqueda global** Ctrl+K o Cmd+K (`kit/CommandPalette.tsx`): pantallas y registros de cada app. Es un
  combobox accesible. Incrustada en la portada no registra el atajo, que chocaría con el del navegador.

Para que se sientan como productos reales y no como plantillas:

- **Identidad propia** (`kit/themes.ts`): cada app redefine los tokens `--color-brand*` en su contenedor
  (ámbar, rosa, verde, violeta) y trae su isotipo. Los acentos son claros, así que el texto encima sigue en
  navy (AA). La barra de la demo conserva la marca HGS.
- **Tus datos** (barra de la demo): volver a los datos de ejemplo, **empezar vacío** (flag `blank:<slug>`,
  que las semillas consultan con `isBlankStart`) y **copia de seguridad** en JSON (descargar o restaurar,
  validando que sea del mismo producto).
- **Importar desde Excel o CSV** (`kit/ImportDialog.tsx` y `kit/csvImport.ts`): detecta `;` o `,`, quita el
  BOM, mapea columnas por nombre (editable), valida cada fila con las reglas de la app e importa solo las
  válidas, con una plantilla descargable.

FlowAuto no tiene demo a propósito: es un servicio a medida sin un flujo genérico que mostrar. La sección S5
de la portada incrusta TaskPro con `embedded` (pantalla en estado local, sin tocar la URL). Las
páginas `/demos/*` llevan `noindex` (meta y cabecera `X-Robots-Tag`) y están fuera del sitemap.

## SEO

- Título, descripción, canonical y Open Graph por ruta con `useDocumentHead`. `index.html` trae valores
  por defecto para quien no ejecuta JavaScript. La imagen para compartir es `public/og.jpg` (1200×630, ~77 KB;
  WhatsApp exige < 300 KB).
- `robots.txt` estático; `sitemap.xml` generado en el build desde `src/data` (`scripts/generate-sitemap.ts`),
  así no puede listar un producto que no existe.
- **404 reales:** `netlify.toml` solo sirve la app con 200 en las rutas conocidas; cualquier otra URL recibe
  `404.html` (copia de `index.html`) con estado 404 real.

- **Vista previa propia por página (prerender de las cabeceras):** `scripts/prerender-routes.ts`, en el build, escribe una copia de `dist/index.html` por cada ruta indexable (el catálogo, cada ficha y las páginas fijas) con su título, descripción, canonical y Open Graph. Los textos salen de `src/data/seo.ts`, que usan también las páginas (`useDocumentHead`), así que build y navegador no se desincronizan. Resultado: compartir `/productos/imeon` en WhatsApp o LinkedIn muestra el título y la descripción de Imeon y no los de la portada. Netlify sirve un archivo existente antes que una regla 200, por eso `netlify.toml` ya no tiene regla para `/productos/*`: una ficha inexistente da un 404 real. Si falta alguna ruta, el build falla.

**Limitaciones abiertas:**
- **Imagen para compartir por producto:** `scripts/generate-og.ts` (antes del prerender) rasteriza con `@resvg/resvg-js` una tarjeta 1200x630 por ficha en `dist/og/<slug>.png` (nombre, lema, color de su demo y estado; ~45 KB cada una, WhatsApp exige < 300 KB). Usa League Spartan y Figtree de `@fontsource`, cuyos WOFF se descomprimen a TTF en el propio script. El prerender apunta `og:image` y `twitter:image` a esa imagen (`PageSeo.image`) y el build falla si falta alguna. Las páginas fijas siguen con `og.jpg`.
- **Datos estructurados por ficha:** el prerender agrega a cada `/productos/<slug>` un JSON-LD (`SoftwareApplication` + `BreadcrumbList`, de `productJsonLd` en `src/data/seo.ts`), junto al de la organización de `index.html`. Sin precios ni valoraciones; `<` se escapa para que ningún texto cierre la etiqueta; el build falla si alguna ficha no lo lleva o no se puede parsear.
- **Presupuesto de peso:** `npm run budget` (paso del CI tras el build) falla si el JS inicial pasa de 160 KB gzip, el CSS de 20 KB, o si el código de una demo entra en la carga inicial. Mediciones y pendientes en `docs/rendimiento.md`. Mientras carga una página lazy o una ficha, el fallback ocupa al menos una pantalla (`min-h-dvh`): si fuera más bajo, el footer subía a la vista y el contenido lo empujaba (CLS 0,5).
- Sigue siendo una SPA sin SSR: el prerender solo reescribe las cabeceras (título, descripción, Open Graph), no el cuerpo. Google ejecuta JavaScript y ve el contenido; los rastreadores sociales ven las cabeceras propias. Las fichas de producto tienen su propia imagen para compartir (ver arriba); las páginas fijas usan la de la marca (`og.jpg`).
- Un slug inexistente bajo `/demos/*` responde 200 (las demos no se prerenderizan: llevan `noindex`); la app muestra la página 404.
- No hay datos estructurados (schema.org) de producto: se añadirán solo cuando haya precios y disponibilidad reales en todos (Imeon ya los tiene).

## Seguridad

- CSP estricta en `netlify.toml`: scripts y estilos del propio origen, sin `unsafe-inline` en scripts,
  fuentes autoalojadas (por eso Figtree y League Spartan van por `@fontsource` y no por Google Fonts).
  Además HSTS, `X-Frame-Options: DENY`, `nosniff`, `Permissions-Policy` y `Referrer-Policy`.
- No hay secretos en el cliente ni variables de entorno todavía; por eso no existe `.env.example`. El
  día que haya backend, sus secretos van en variables de entorno del proveedor, nunca con prefijo `VITE_`
  (todo lo `VITE_*` acaba en el bundle público).
- Los formularios piden consentimiento explícito y enlazan el aviso de privacidad, que describe lo que se
  recoge de verdad.
- El espejo público solo publica `web/` (allowlist en `.github/mirror/build.sh`) y falla si aparece un
  `server/`, `.env*`, `.pem` o `.key`.

Riesgos abiertos: validación solo de cliente; sin rate limiting propio; los textos legales son un borrador
que debe revisar un profesional antes del lanzamiento comercial.

## Analítica

`trackEvent` ya se llama en `product_viewed`, `demo_opened` y `form_submitted`, sin datos personales. Hoy
solo escribe en consola en desarrollo. Para activarla: elegir un proveedor sin cookies (Plausible, Umami…),
implementarlo en `src/lib/analytics.ts` y ampliar `script-src`/`connect-src` en la CSP solo para su dominio.

## Pruebas

- `node .claude/skills/design-taste-frontend/scripts/inspect.mjs <url>`: inspector de la skill en navegador real
  (1440, 768 y 390 px). Ejecutarlo sobre el build (`npm run build && npm run preview`), no sobre el servidor de
  desarrollo.

- `npm test`: Vitest, unitarias de validación, catálogo y formato (`src/**/*.test.ts`).
- `npm run test:e2e`: Playwright en escritorio y móvil (`e2e/`): búsqueda, filtros en la URL, estado
  vacío, ficha de servicio sin demo fingida, 404 con `noindex`, las nueve demos (`e2e/demo-*.spec.ts`), salto de contenido con
  teclado, y los dos formularios (validación, envío con etiquetas legibles, error del servidor y límite). El
  POST al admin se intercepta: el envío real se comprueba en producción.

## Fases

1. **Fundamentos y MVP — hecho.** Catálogo, búsqueda, filtros, fichas por estado, demo de TaskPro,
   formularios reales, SEO base, diseño responsive y accesible, pruebas.
2. **Administración y persistencia — pendiente.** Propuesta: Supabase (PostgreSQL + Auth + Storage) por
   cubrir base de datos, autenticación y archivos con políticas RLS sin operar un servidor. El panel
   `/admin` debe autorizar en el servidor (RLS + rol de administrador), no ocultando botones. Al migrar,
   solo cambian `src/lib/catalog.ts` y el destino de los formularios. No se construyó un panel en el MVP
   porque sin backend sería un panel ficticio.
3. **Validación y lanzamiento — parcial.** Pendiente: enviar un formulario real desde producción y verlo
   llegar al admin y al correo, revisión legal, medición de Core Web Vitals en producción, capturas reales.
4. **Monetización — no iniciada.** Requiere elegir proveedor de pago. Regla: ninguna compra o suscripción
   se marca como pagada sin confirmación verificable del proveedor (webhook firmado procesado en el
   servidor). El modelo `commercialModels` + `pricing` ya admite licencia, suscripción y a medida.

## Despliegue y dominio

Ver `README.md` de la raíz. El dominio vive en `src/config/site.ts` (y en `index.html`, `robots.txt` y
`security.txt`, que son estáticos); al migrar a un dominio propio hay que cambiarlo en esos cuatro sitios.
