# Acceso y presentaciones — Servicio Express

Acceso oficial: https://servicio-express-eta.vercel.app/

Es una dirección accesible sin cuenta Google o Vercel; el contenido requiere una cuenta propia de Servicio Express. No distribuir como enlace final las URLs por commit, rama o deployment. No compartir la cuenta IT con clientes: utilizar el perfil DEMO acordado. Esta guía no contiene claves.

## Flujo y diagnóstico

El formulario declara POST /api/login también en HTML. Si JavaScript no actúa (desactivado, bloqueado, carga incompleta o envío nativo que omite el manejador), el servidor autentica y responde con redirección303; los errores se muestran desde el servidor, sin depender de React. Nunca autenticar con una query GET. URLs antiguas con campos code/password se redirigen al inicio limpio, sin copiar ni usar sus valores. El cambio de clave también declara POST y, sin la interfaz activa, responde con instrucciones sin modificar la clave.

La captura del titular mostró el formulario enviándose por GET. Se reprodujo con JavaScript desactivado: confirmó el defecto del fallback HTML, no la razón exacta por la que Edge omitió el manejador. Un aviso noscript identifica JavaScript desactivado; un aviso CSS tras12s informa si la interfaz no arrancó aunque JavaScript esté permitido. Permitir scripts para este sitio es necesario para los botones/datos interactivos; el fallback de autenticación no convierte toda la aplicación en una interfaz sin JavaScript. No cambiar políticas de seguridad del navegador automáticamente.

El formulario comprueba credenciales y después consulta una sesión nueva de `/api/me`, sin caché. Navega solo cuando la cuenta coincide. Un límite de 20 segundos evita una espera indefinida. Si la página de destino vuelve a mostrar login, informa el fallo sin entrar en un ciclo de recargas. La ayuda explica enlace, cookies y datos que compartir con IT. La versión visible identifica el código servido.

Las cookies de sesión siguen siendo HttpOnly y Secure en producción. SameSite=Lax permite abrir un enlace de correo/WhatsApp conservando la sesión en una navegación de primer nivel. Las escrituras siguen rechazando orígenes distintos; esto no habilita formularios ni llamadas de terceros. Las sesiones existentes no se revocan por publicar: una cookie antigua Strict conserva su atributo hasta un ingreso nuevo o cambio autorizado de clave.

Los errores del acceso generan una referencia y un evento de servidor con tipo/estado, sin contraseña, token, cuerpo de solicitud, nombre ni teléfono. No volver a cambiar claves por un error de red, cookie o enlace. Las preferencias de idioma no impiden entrar cuando el navegador bloquea localStorage.

## Verificación antes de publicar

CI ejecuta tipos, pruebas, build y regresiones del formulario en Chromium, Edge, Firefox y WebKit. Las regresiones simulan respuestas de sesión perdida, servidor no disponible, almacenamiento bloqueado y retorno incorrecto al login; **no equivalen a autenticación contra Neon**. WebKit tampoco certifica Safari real.

Después de publicar, comprobar en el dominio oficial, sin sesión Vercel: pantalla de acceso, ingreso con cuenta acordada, datos de su perfil/oficina, recarga, reapertura desde un enlace externo y salida. Comprobar rechazo de API sin sesión. Conservar una sesión de antes de publicar cuando se deba verificar continuidad. No insertar ni borrar órdenes como prueba de acceso. Registrar navegador/versión, commit, deployment, fecha y resultado sin credenciales. Una prueba fallida bloquea la declaración de aptitud; READY o HTTP200 de portada no bastan.

## Disponibilidad externa

El workflow `Public access` consulta cada 30 minutos y bajo ejecución manual el enlace oficial, `/api/health` y el rechazo de `/api/me` sin sesión. Comprueba que se sirva la aplicación y no un login de Vercel. El endpoint de salud comprueba configuración mínima y conexión a base sin revelar secretos ni datos del negocio. El workflow no usa cuentas ni modifica datos. Un fallo queda visible en GitHub Actions; los avisos dependen de la configuración de notificaciones del titular en GitHub. Los schedules de GitHub pueden demorarse o deshabilitarse por inactividad; no hay SLA de 24/7 ni proveedor nuevo contratado.

El monitor no certifica login con clave, datos correctos ni todos los navegadores. Estas condiciones requieren la prueba corta de aceptación. Los Avisos internos continúan siendo complementarios y solo funcionan con la aplicación abierta.

## Alcance del incidente

Reporte original: Chrome y teléfono ingresan, Edge/Firefox fallan sin mensaje. Una regresión que pase en perfiles limpios no demuestra la causa del perfil original. Registrar esa diferencia y no exigir al cliente borrar todo el historial ni cambiar de navegador para usar el producto. No tocar ROJAS desde este proyecto: allí se dejó una revisión prioritaria para su próximo ingreso.
