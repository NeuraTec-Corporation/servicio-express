# Costos y capacidad — 2 de diciembre de 2026

Precios de infraestructura en USD, mensuales salvo indicación. No se activó facturación. Son costos del proveedor, separados de instalación, capacitación, soporte y licencia/servicio de NeuraTec. Una cuenta de trabajador dentro de Servicio Express no equivale a un asiento de desarrollador de Vercel o GitHub.

| Producto | Alternativa | Cargo publicado / criterio |
|---|---|---|
| Vercel | Pro | Desde USD20/mes; crédito de uso incluido de USD20. Consumo y asientos de desarrollo adicionales pueden aumentar el total. Hobby se limita a uso personal no comercial. |
| Neon | Free | USD0 dentro de sus cuotas; la base sigue protegida por credenciales. No hace públicos los datos por ser gratuita. |
| Neon | Launch | Uso: USD0.106 por CU-h y USD0.35 por GB-mes de almacenamiento. No es una tarifa plana de USD15: ese importe es un ejemplo típico del proveedor. Otros conceptos de uso/retención pueden aplicar. |
| GitHub | Free | USD0, repositorios públicos o privados ilimitados; cuotas de Actions para privados. El repositorio actual conserva la visibilidad pública solicitada. |
| GitHub | Team | USD4 por usuario desarrollador/mes; opcional para controles de colaboración adicionales. No se necesita una cuenta GitHub por técnico del taller. |
| Google Drive | Custodia existente | Se usa la capacidad ya contratada. No se añade una cuota por usuario de la aplicación. Cualquier ampliación se presupuestará aparte. |
| Dominio | Opcional | Precio anual según dominio, dividido entre 12 solo para presupuesto. El enlace vercel.app no exige comprar dominio. |
| IA de voz | Externa | Excluida: llamadas, mensajes y proveedor se cotizarán después de revisar el repositorio y aprobar la integración. |

## Escenarios orientativos, no cotizaciones ni topes

Un despliegue con un desarrollador, sin extras y 1 GB en Neon Launch:

- Carga intermitente supuesta: 0.25 CU × 8 h/día × 22 días = 44 CU-h. Neon: 44 × 0.106 + 0.35 = USD5.014. Vercel20 + Neon5.014 + GitHubFree0 = aproximadamente **USD25.01/mes**.
- Conexión activa todo el mes (por ejemplo, TV y consultas que impidan suspender): 0.25 CU × 730 h = 182.5 CU-h. Neon: 182.5 × 0.106 + 0.35 = USD19.695. Total aproximado **USD39.70/mes**.
- GitHub Team con dos desarrolladores sumaría USD8/mes; los empleados del negocio no multiplican ese cargo.

No se garantiza que Neon permanezca en 0.25 CU bajo cualquier carga. Transferencia, historial de restauración, ramas adicionales, cómputo superior, consumo Vercel que exceda créditos, impuestos y cambio de divisa pueden modificar la factura. Configurar límites/avisos antes de contratar. Multiempresa en un despliegue comparte la infraestructura; no significa una cuota fija por empresa ni aislamiento físico de infraestructura.

## Capacidad explícita de esta versión

Histórico de entregas consultado con paginación de servidor de 50 registros y búsqueda por teléfono. El tablero descarga únicamente órdenes activas; las entregadas no crecen dentro de esa consulta. Índices por empresa/oficina/fecha y relaciones de eventos.

Los reportes masivos actuales conservan límites explícitos: 2.000 órdenes/lotes en consultas heredadas y 10.000 movimientos/filas según endpoint. Al superar un límite se rechaza el informe; no se inventan totales parciales. Las evidencias admiten hasta 4 MB por archivo, 12 por orden y 100 MB por conjunto activo. Los respaldos de aplicación tienen límite de 128 MB cifrados y 100.000 registros. Cambiar estas cuotas exige medir y ampliar almacenamiento/recuperación conjuntamente, no solo ocultar el aviso. Los diagnósticos avisan antes del umbral.

Fuentes consultadas: https://vercel.com/pricing , https://vercel.com/legal/terms , https://neon.com/pricing , https://github.com/pricing . Revalidar al contratar; no son precios perpetuos.
