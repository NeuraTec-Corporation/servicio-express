# Referencias técnicas por falla

## Flujo
En Taller, cada fila de falla de una orden nueva y cada falla V2 existente tiene **Consultar guías**. También está dentro de la edición del daño y en Taller inteligente junto a los síntomas. Abre un diálogo centrado, con Escape/Cerrar/Volver y retorno al mismo formulario, sin guardar. No abre ventanas al marcar o escribir. Las guías externas se abren solo por clic explícito en otra pestaña.

Cada referencia lleva título, fuente fabricante/especialista, **dos frases breves en dos renglones** (pueden envolver en móvil), alcance, dominio y fecha de revisión. Interfaz/descripciones ES/EN; los destinos pueden estar en inglés. No son diagnósticos, causas confirmadas ni autorización de reparación, borrado, restauración, compras o gastos.

## Selección y límites
Catálogo editorial inicial de13 artículos públicos: Apple4, Samsung3, iFixit3, Dell1, Microsoft2. Familias: iPhone, iPad (táctil), Galaxy, Dell PC y PC Windows (audio/cámara). No se promete cobertura de todo equipo ni modelo exacto. El modelo ayuda a inferir familia; no se inventa una guía específica. Para otras familias/síntomas se muestra ausencia de coincidencias. El operador puede ajustar familia/síntoma solo en la consulta; no modifica la orden. Para Windows debe confirmar el sistema instalado. La referencia de humedad de Apple es para alerta de conector, no diagnóstico de daño de placa; el artículo de reinicios iFixit no prueba la causa del caso tequila ni que su ciclo equivalga al de otros equipos.

## Verificación
Fecha editorial inicial:2026-12-10. Se abrió y leyó cada URL mediante consulta web; se descartaron direcciones con contenido incorrecto o no accesible en esa consulta. Se guardan enlaces canónicos sin datos de cliente ni búsquedas. Una fecha de revisión no garantiza disponibilidad perpetua. La interfaz señala revisión pendiente tras90días o fecha inválida/futura. No hay consulta web automática por visita ni cron nuevo. Mantenimiento explícito: ejecutar `npx --no-install tsx scripts/check-repair-guides.ts`; revisar HTTP/redirecciones y volver a leer el contenido antes de actualizar fecha/descripción en el catálogo mediante revisión de código. HTTP200 por sí solo no certifica pertinencia. Los bloqueos antirobot no se sortean; se revisa con navegación normal y se documenta la evidencia.

## Arquitectura y permisos
GET `/api/workshop/guides` exige sesión vigente y `knowledge.read` en proxy y handler, devuelve catálogo público con Cache-Control private/no-store. El filtro de marca/familia/síntoma se hace localmente; ningún dato de orden es enviado a esa API ni a terceros. No se admiten URLs del usuario, no hay fetch externo en servidor de aplicación, embeds, scripts, imágenes externas ni búsqueda remota. Enlaces HTTPS con dominios exactos permitidos, sin credenciales/puertos/query; `noopener noreferrer` y referrerPolicy no-referrer. Al abrir el sitio externo este recibe la conexión normal del navegador, pero no el contenido de la orden ni su URL como referente.

No nuevas tablas/migraciones/servicios/dependencias/credenciales/proveedores IA. El catálogo se versiona con el repositorio y es portable. No toca órdenes, inventario, presupuestos, respaldos ni datos comerciales. El popup carga diferido; aborta peticiones al cerrarse y permite reintento ante fallo. Las órdenes V1 conservan su flujo anterior; las fallas estructuradas individuales corresponden a V2.

## Aceptación
Probar falla no carga vs cámara, iPhone tequila/reinicio, Samsung táctil, Dell arranque, desconocido sin coincidencias, teclado/Escape, reapertura y formulario intacto, ES/EN, móvil y permisos401/403. Suite pura verifica catálogo y filtros, no sustituye la comprobación funcional aislada. Publicar solo tras suite/tipos/build y validación aislada; verificar versión/URL oficial después. No insertar casos de QA en producción.
