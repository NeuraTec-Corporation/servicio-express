# Contrato preparado para revisión del titular — sin activar IA

La IA de voz es un sistema externo pendiente de repositorio/proveedor y revisión del titular. Este documento define el contrato propuesto; no anuncia una API de voz ya publicada ni permisos otorgados a un proveedor.

El contexto debe incluir empresa, oficina, identificador interno del cliente/orden, teléfono destino, versión del presupuesto y consentimiento/canal permitido. No enviar claves del dispositivo, fotos o datos de otras empresas por defecto.

Eventos previstos: solicitud de diagnóstico, presupuesto listo, autorización adicional requerida, repuesto pendiente/recibido, equipo listo y cita solicitada. Cada evento llevará ID único, fecha, versión y clave de idempotencia. Una respuesta de llamada no equivale automáticamente a autorización técnica: debe identificar persona, presupuesto/alcance exactos, aceptación/rechazo por concepto, canal, fecha y evidencia revisable.

La integración deberá autenticarse con credencial dedicada por proveedor, firma del cuerpo y fecha, defensa contra repetición, alcance por empresa y rotación/revocación. Los reintentos usarán el mismo ID; no podrán duplicar pedidos, cobros ni citas. Un presupuesto cambiado invalida la aprobación anterior. Una llamada fallida conserva el estado pendiente y genera tarea de seguimiento; nunca se inventa consentimiento.

Antes de habilitar llamadas: revisión del código del curso, proveedor/países, consentimiento y grabación, costos por minuto/mensaje, límite de gasto y aprobación del titular. IA no solicita ni compra piezas sin autorización explícita. POS y ROJAS siguen fuera del alcance autorizado actual.
