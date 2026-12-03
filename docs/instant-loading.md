# Carga instantánea

Ninguna pantalla de Alia espera detrás de un spinner ni de un «Loading...». Lo que una pantalla
espera tiene forma (filas, una cabecera, un hilo) y se dibuja con el esqueleto de Bloom, así que
la pantalla ocupa su sitio desde el primer fotograma y nada se mueve cuando llegan los datos.

## Reglas

1. **Un esqueleto con la forma del contenido**, nunca un spinner ni un texto de espera. Los
   esqueletos son compartidos: `src/shared/ui/skeletons` (filas de lista, filas de ajustes, detalle,
   estado de tarjeta de acceso, tarjetas) y `ThreadSkeleton` del SDK (un hilo de
   conversación). Se componen con `@oxy.so/bloom/skeleton`; no se copian por pantalla.
2. **El spinner es para acciones**: un paso que se está ejecutando, una llamada que conecta, un
   mensaje que se está contestando. Nunca para una pantalla ni para una lista. Las excepciones
   están enumeradas, con su motivo, en `__tests__/no-loading-screens.test.ts`; una nueva es una
   afirmación de que la espera es una acción y se dice allí.
3. **La pantalla se pinta antes de saber qué es.** Una conversación abierta (`/c/:id`) dibuja su
   cabecera y el esqueleto del hilo desde el primer fotograma; el compositor solo espera para
   enviar.
4. **Nada de textos de carga**: no existen claves `*.loading` ni cadenas «Loading»/«Cargando» sobre
   pantallas. El esqueleto se anuncia a los lectores de pantalla con la etiqueta localizada de
   Bloom.
5. **Los datos de una pantalla son una consulta** (React Query), nunca un `fetch` desde un
   `useEffect` a un `useState`: la consulta sirve lo que ya hay (esta sesión o la caché de la
   cuenta) y lo refresca detrás. Una consulta que dibuja una pantalla no lleva `gcTime: 0`, que la
   tiraría al desmontarse, y una pantalla que espera dibuja su esqueleto, nunca `null`.

## Por qué es rápido de verdad

- **Persistido por cuenta en `@gemies/sdk`**: las conversaciones y sus listas, las colecciones
  (carpetas, proyectos, fijados, favoritos) y el perfil de un gemie viven en el almacén de la cuenta
  (`@oxy.so/bloom-data`: un fichero SQLite por cuenta en el dispositivo, una base IndexedDB en web),
  que abre `OxyProvider`. De los mensajes se guardan, acotados, los de las 20 conversaciones escritas
  más recientemente: sus últimos 40 mensajes terminados, solo texto y como mucho 150 KB por
  conversación. Al cambiar de cuenta se abre el almacén de la nueva; cerrar sesión borra el de la que
  sale.
- **Caché persistida de Alia** (`ALIA_ACCOUNT_QUERIES`, `src/shared/api/query-keys.ts`): las skills,
  lo único de React Query que se guarda. `src/shared/api/account-query-cache.ts` las escribe por
  cuenta, las restaura al abrir y, al cambiar de cuenta, las saca de memoria antes de que se pinte
  la siguiente; cerrar sesión borra lo guardado y vacía el cliente. No se persisten la facturación
  ni nada firmado, y `useAccountLifecycle` reinicia el resto de consultas.
- **El cliente de React Query es de la app** (`AliaQueryProvider`,
  `src/shared/api/query-provider.tsx`, por encima de `OxyProvider`): `@oxy.so/services` 15 ya no usa
  React Query.
- **La caché sobrevive a los despliegues**: su sello es `PERSISTED_DATA_STAMP`
  (`src/shared/api/persisted-data-version.ts`, la versión de la forma de lo persistido) y solo se
  tira cuando cambia. Si cambia un tipo de lo persistido, `__tests__/persisted-data-version.test.ts`
  falla hasta que se sube la versión: un olvido es un test rojo, no una pantalla rota.
- **Prefetch por intención**: pasar el ratón o pulsar una fila del sidebar lee su conversación
  (`usePrefetchConversation`).
- **Resultados previos a la vista** (`placeholderData: keepPreviousData`) al cambiar de búsqueda o
  categoría en el catálogo de skills.
- **La caché vive tanto en memoria como en disco**: las raíces persistidas tienen
  `gcTime: Infinity`, o saldrían de memoria a la media hora sin mirarlas y, con ella, del siguiente
  snapshot.
- **Facturación, créditos y derechos** se piden de nuevo en cada montaje (`staleTime: 0`) y nunca
  se escriben a disco (un estado de pago no se muestra de la semana pasada), pero la última
  respuesta de esta sesión se dibuja mientras tanto, en vez de un esqueleto en cada visita.
- **Conectores, Seguridad y Estilo de escritura** son consultas (`queryKeys.mcp`, `.audit`,
  `.writingStyle`), en memoria: la lista de conectores la leen el compositor de cada chat y
  Ajustes, y se pide una vez.

## Comprobación

`__tests__/no-loading-screens.test.ts` lee el código y falla ante un `ActivityIndicator`, un
`<Loading text=…>`, una clave `*.loading`, una cadena «Loading» en los idiomas o un import de
`Loading` fuera de la lista de acciones. `__tests__/screens-draw-from-cache.test.ts` falla ante un
`useEffect` que pide datos, un `gcTime: 0` o un `return null` mientras carga, salvo las excepciones
que enumera con su motivo.
