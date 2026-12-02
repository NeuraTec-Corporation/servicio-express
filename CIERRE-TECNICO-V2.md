# Cierre técnico V2 — criterios y evidencia

## Alcance implementado

1. Administración multiempresa: grupo propietario, empresas aisladas usando los espacios existentes, oficinas, perfiles y excepciones por usuario, custodia del grupo, alta con clave temporal, retiro de acceso sin borrar trabajo y exportación de configuración. Los permisos se comprueban en el servidor. IT conserva las funciones exclusivas de custodia, recuperación externa y borrado definitivo; no se concede IT mediante una casilla.
2. Integridad: teléfono como búsqueda principal de la empresa y UUID estable para relaciones. Alta de orden con identificador de solicitud y comprobación del contenido para impedir duplicados por reintento. Se conservan versiones, reservas, aprobaciones, bloqueo de stock negativo y auditoría. Cobro final exige permiso gerencial propio; administrar inventario no concede cobros implícitamente.
3. Recuperación: exportación cifrada, validación temporal y restauración real a un conjunto nuevo comprobadas en rama aislada. Los permisos y credenciales no se retroceden con un archivo de negocio. La configuración administrativa se exporta por separado. Recuperar una instancia completa requiere además custodia/recuperación del proveedor.
4. Capacidad: índices y paginación de servidor del histórico, tablero separado de las entregas, límites explícitos y diagnóstico de umbrales. Las consultas heredadas masivas conservan los límites publicados en COSTOS-Y-CAPACIDAD.md; no se certifica volumen ilimitado.
5. Diagnóstico: nueve comprobaciones deterministas de integridad, vínculos, costos/inspección pendientes, respaldo, errores y capacidad; lectura manual y fotografía diaria por empresa con el agente. Monitor externo de acceso/base/respaldo de empresas en fase real. No se afirma haber probado todos los fallos posibles ni se envían SMS/llamadas.
6. Datos: política documentada de frecuencia, conservación propuesta, aislamiento, recuperación y publicación. No se activa purga de datos del cliente sin acordar retención contractual/legal. Carga parcial sobre módulos poblados sigue bloqueando conflictos; no se fusionan automáticamente órdenes, inventarios o costos.
7. Revisión visual: reservada al titular. El resultado de una compilación no equivale a su aprobación visual.
8. IA: contrato de eventos, autorización, idempotencia y seguridad preparado para revisión. No se conectó proveedor ni se activaron llamadas o costos.
9. Publicación: rama de datos aislada para pruebas, migraciones aditivas, comprobaciones de tipos/pruebas/build y aceptación breve del dominio oficial. Registrar commit, deployment y resultado en Notion al publicar; no considerar la ampliación publicada por existir este documento.

## Evidencia de esta entrega

VERIFICACION-ENTERPRISE-AISLADA.json del workspace registra: empresas/oficinas/perfil/usuario, permiso adicional de lectura con denegaciones de inventario/evidencia/escritura, separación de otros dueños, reenvío de orden sin duplicado, rechazo de contenido distinto y restauración cifrada conservando el conjunto anterior. El taller inicial quedó idéntico. Las pruebas fueron contra br-sparkling-pond-bdelxung, nunca contra producción como destino de restauración.

La suite local incluye 72 pruebas y tipos. La compilación de producción terminó correctamente. Una comprobación visual local posterior no pudo terminar al perder conexión la sesión; no se registra como aprobada. CI y aceptación del enlace público siguen siendo la puerta de publicación de la versión candidata.

## Condiciones de inicio real

El titular define nombres, usuarios/oficinas y datos reales. Las cuentas con clave conocida de laboratorio deben recibir claves privadas antes de activar inicio real; las actuales no se cambian silenciosamente. Revisar costo/plan de alojamiento comercial sin activar cargos por este documento. Confirmar custodia externa de RECOVERY-KEY.txt y revisar visual e integración IA con el titular.

No se interviene ROJAS ni se integra POS. Los hallazgos del piloto se registran como correcciones con evidencia, no se confunden con cierre previo de toda posibilidad de error.
