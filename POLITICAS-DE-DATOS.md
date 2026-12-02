# Política de datos y continuidad

## Empresa, acceso y teléfono

Cada empresa es un espacio estable con su propio conjunto de datos activo. Su dueño/grupo y oficinas son configuración administrativa; una misma cuenta puede estar asignada a varias empresas con perfiles diferentes. El acceso al grupo para administrarlo y la pertenencia a una empresa para ver sus datos se conceden por separado. Una oficina que requiera separación completa se configura como empresa de una sola oficina bajo el mismo dueño.

El teléfono normalizado es la búsqueda principal dentro de la empresa; nombre y teléfono se reutilizan para nuevas órdenes. Los vínculos usan un UUID interno, nunca un número que pueda cambiar. No se fusionan automáticamente clientes entre empresas ni números ambiguos con/sin prefijo internacional. Las cuentas de empleados, contraseñas y permisos no se almacenan en el código público.

## Frecuencia y conservación

Respaldo operativo cifrado diario de cada conjunto activo, solicitudes adicionales antes de borrado definitivo y comprobación del agente cada cinco minutos cuando Windows está disponible. Si la máquina, Drive o Internet están caídos, se reintenta cuando regresan; no se garantiza copia mientras no están disponibles. Verificación real mediante descarga de Drive, longitud y SHA-256. Coincidencia de revisión actual y verificación dentro de 15 minutos para borrado definitivo.

Diagnóstico diario derivado por empresa, una fila por día de Nueva York, generado por las pasadas del agente; si se omite un día, se registra el estado del día en que vuelve, sin inventar una fotografía histórica de datos que ya cambiaron. Consulta manual disponible cuando se necesite. Los gráficos operativos existentes reflejan registros actuales; no se reemplazan por estos diagnósticos.

Propuesta de retención para aprobar al iniciar el contrato: 30 copias diarias, 12 semanales y 12 mensuales; fotos/documentos de órdenes durante 24 meses desde cierre, o el plazo contractual/legal aplicable; auditoría durante 24 meses como mínimo propuesto; diagnósticos durante 12 meses. Una retención legal o reclamación impide purgar evidencias. **No hay purga automática activada:** no se borran archivos ni datos históricos por estas cifras sin configurar y aprobar alcance/obligaciones del cliente. La retención acumula almacenamiento hasta esa decisión.

## Recuperación

1. IT abre la empresa correcta y Recuperación. Usa el archivo .sebackup y su clave externa; la clave no se recupera desde el cifrado.
2. Validar primero. El sistema comprueba autenticación del archivo, migraciones compatibles, empresa, relaciones, piezas, presupuestos y evidencias, y reconstruye tablas temporales sin sustituir los datos activos.
3. Restaurar exige clave IT y RESTAURAR. Se crea otro conjunto de datos, se conservan los existentes como punto anterior y se cambia el conjunto activo dentro de una transacción. Las sesiones, identidades, permisos y custodia no se retroceden desde un archivo de negocio.
4. Volver a consultar órdenes, inventario y estadísticas, confirmar la empresa/version activa y solicitar otra copia del nuevo estado.

Una restauración completa de datos de una empresa se comprobó el 02/12/2026 en la rama Neon aislada: exportación cifrada, validación, restauración real a un conjunto nuevo, conservación del anterior y comprobación de que los registros iniciales permanecieron iguales. No se restauró ni borró producción para ensayar.

La copia de negocio no es una imagen de las cuentas de Google/Vercel, secretos, identidades o toda la instancia PostgreSQL. Un desastre de plataforma también requiere la custodia de esas cuentas, configuración administrativa y recuperación del proveedor. No describir la recuperación de una empresa como reconstrucción automática de toda la infraestructura. Exportar la configuración administrativa y custodiarla junto al inventario de infraestructura en cada cambio de permisos/estructura.

## Publicación y mantenimiento

Cambios con tipos/pruebas/build y verificación breve del enlace oficial. Desarrollo con rama de datos aislada, sin usar los datos productivos como destino de pruebas. Migraciones aditivas antes de publicar; no se elimina la rama anterior ni archivos privados para hacer una entrega. No volver a una versión que ignore permisos personalizados una vez que estos se configuran: aplicar corrección hacia delante o suspender accesos afectados antes de una reversión asistida por IT.

La supervisión externa comprueba acceso, base, rechazo anónimo y antigüedad del respaldo de empresas en operación real. Los avisos de GitHub dependen de la configuración de notificaciones del titular; no se contrataron SMS, correo transaccional ni llamadas. Estado crítico es una solicitud de revisión, nunca permiso para borrar ni modificar registros automáticamente.
