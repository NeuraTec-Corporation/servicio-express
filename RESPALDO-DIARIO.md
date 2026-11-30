# Respaldo diario — Servicio Express

## Funcionamiento preparado

La tarea Windows `NeuraTec Servicio Express Backup` arranca al iniciar sesión y todos los días a las 21:00, hora del equipo IT. `StartWhenAvailable` recupera el disparo omitido. Un agente de instancia única permanece activo y reintenta cada 60 segundos cuando vuelve Windows, la red, Drive o el servidor. Cuando ya no hay copias pendientes consulta el servidor como máximo una vez por hora, evitando mantener la base despierta por comprobaciones cada minuto; la comprobación local de las 21:00 adelanta esa consulta. No necesita Codex abierto ni consume modelos de IA para ejecutar las copias. Debe existir una sesión del usuario corporativo con Google Drive conectado; una computadora apagada no puede ejecutar el agente local.

El servidor selecciona cada conjunto activo de cliente que aún no tenga una copia completada en el día de Nueva York. Una ejecución omitida genera una copia del estado actual al recuperar disponibilidad: no inventa estados de los días en que no pudo capturarlos. Se procesan también solicitudes pendientes anteriores, incluso cuando el conjunto se conservó como versión. La caducidad de una captura se calcula desde `captured_at`, no desde la creación de la solicitud. Confirmar una entrega es idempotente y admite recuperar una captura terminada cuyo acuse se perdió por tiempo de espera.

Destino fijo, visible solo para IT: la carpeta corporativa existente `Servicio Express — Respaldos cifrados` en Google Drive. No se cambia la ruta, no se hace pública y no se borran copias anteriores automáticamente.

## Seguridad y comprobación

La credencial limitada sirve para capturar/confirmar respaldos, no para entrar al sistema, borrar datos ni administrar usuarios. Credencial y clave están cifradas con DPAPI del usuario Windows en `private/backup-agent.dpapi`. La clave de recuperación se conserva aparte, en `private/RECOVERY-KEY.txt`; no se publica ni se sube junto a los archivos de respaldo. Debe tener custodia independiente del equipo para recuperación tras pérdida de Windows.

Cada archivo se escribe como `.partial`, se compara con SHA-256 y después se renombra. Los acuses pendientes se conservan y se reintentan antes de pedir otro archivo. `backup-agent-status.json` muestra actividad o reintento sin registrar datos, claves ni respuestas del servidor. No hay cambio de políticas de ejecución, permisos de Windows ni elevación de privilegios.

Una copia en la unidad G: no se presenta como verificación remota de Drive. Google Drive para escritorio realiza la sincronización; para habilitar borrado definitivo IT sigue verificando el archivo remoto y su hash. La instalación de la tarea y una copia remota verificada son estados distintos; no se declara instalación por haber escrito un script.

La migración 010 modifica solo metadatos del planificador de copias. Los archivos completos anteriores, con el mismo esquema de negocio, siguen siendo compatibles; los cambios de tablas de negocio continúan bloqueando recuperación automática sin una migración explícita.

## Activación de la máquina IT

En la máquina Windows con la sesión corporativa de Drive, ejecutar `scripts/install-backup-agent.ps1`. Si IT ya preparó la credencial DPAPI, usar `-Prepared`; no solicita claves ni las rota. La instalación registra/inicia la tarea y escribe `private/backup-installation.json` solo tras recibir éxito del Programador de tareas. No mover la carpeta de instalación después de activar la tarea.

En la entrega local del 30/11/2026, `outputs/ACTIVAR-RESPALDO-DIARIO.cmd` permite una activación con doble clic. Su carpeta hermana `servicio-express` debe permanecer en su ubicación original. Si muestra un error, la tarea no se considera instalada. El entorno aislado de Codex no tiene acceso al CIM/COM del Programador ni a la unidad virtual G:, aunque sí tiene acceso a Drive a través de la conexión aprobada; por eso la activación debe completarse en Windows fuera de ese entorno. No se usa automatización de terminales mediante la interfaz para eludir este límite.

## Estado de esta entrega

Se capturaron los tres espacios activos y las solicitudes anteriores pendientes. Las copias se subieron a la carpeta corporativa, se descargaron de nuevo y se compararon por SHA-256; los archivos también se descifraron para comprobar estructura y relación con el espacio correspondiente. Los identificadores, hashes y comprobaciones están en los registros privados de IT, sin claves.

La programación queda preparada y comprobada sintácticamente. Su registro desde Codex fue rechazado por Windows (`Access to a CIM resource was not available to the client`). Hasta que el instalador termine en la sesión Windows normal y se vea actividad del agente, **no se afirma que el respaldo diario esté activado**. No se contratan servicios ni se modifica ROJAS, POS, datos del negocio o perfiles de navegador.

