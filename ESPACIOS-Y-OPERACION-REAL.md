# Espacios por cliente y operación real

Cada cliente dispone de un espacio independiente. La sesión selecciona el espacio; el servidor comprueba su pertenencia y aplica su cargo/oficina en cada petición. IT tiene acceso global. El espacio original se conserva como «Servicio Express · datos existentes», en preparación y con contenido mixto: no se convierte en plantilla demo.

## Presentación y preparación

En **Espacios y datos → Cambiar / crear**, crear un cliente vacío o con la plantilla ficticia NeuraTec. La plantilla protegida contiene 10 ofertas, 10 adquisiciones gerenciales, 7 clientes ficticios y 7 escenarios V2, dos oficinas e inventario ficticio. Los datos de cada espacio persisten entre sesiones; cambiar de cliente no los borra. No se requiere contrato para guardar o reabrir una preparación.

Los responsables con cargo dueño o manager pueden crear sus preparaciones, guardar puntos, cargar una plantilla, iniciar una versión vacía y recuperar puntos de su propio espacio. Técnicos y staff conservan las funciones de su perfil, sin administración de datos. IT asigna las cuentas a cada cliente y define cargo/oficina por espacio. Una cuenta sin asignación no obtiene acceso por conocer un ID o enlace.

El encabezado muestra cliente, contenido (demo / datos del cliente / mixtos) y fase. «Datos del cliente» describe el origen previsto, no certifica que una persona haya introducido información verídica. La plantilla nunca se copia desde las órdenes reales actuales.

## Cargas y versiones

- **Guardar punto completo:** captura consistente e inmutable de los datos del espacio; continuar trabajando no cambia el punto.
- **Completa:** previsualizar, escribir SUSTITUIR y abrir una nueva versión con todos los datos del origen elegido. La versión anterior permanece recuperable.
- **Vacía:** variante de sustitución completa, con directorio genérico y hasta cinco enlaces de mayoristas provisionales; sin órdenes, clientes, ofertas ni existencias.
- **Parcial:** cargar catálogo (con relaciones antiguas de compra/venta de variantes) o taller con sus dependencias, inventario, documentos y registros gerenciales. Se conserva el otro módulo. El destino del módulo debe estar vacío, salvo sus directorios genéricos. No se implementa una fusión automática de dos inventarios o clientes repetidos: se bloquea antes de escribir.
- **Recuperar un punto:** únicamente del cliente activo. Se bifurca una nueva versión y se conserva la que estaba activa.

Las cargas son transaccionales y verifican revisión del espacio y revisión de datos de la vista previa. Se regeneran IDs y referencias relacionadas para evitar colisiones entre organizaciones, incluyendo JSON. Las órdenes se conservan individualmente: el teléfono identifica al cliente, no una orden única. Las versiones conservadas y la plantilla rechazan escrituras también desde la base. La auditoría permanece anexada a su organización original; se registra origen y motivo de cada cambio de versión.

La interfaz muestra hasta los 100 puntos más recientes. Las versiones anteriores no se purgan automáticamente. El clonado piloto admite hasta 100.000 filas / 128 MB estimados por conjunto; superar el volumen cancela la operación sin cambios parciales y requiere tratamiento por IT. La conservación de versiones consume capacidad del plan existente; no se activa una ampliación ni un servicio de pago.

## Inicio real

Preparar los datos del cliente y escribir **INICIAR**. Se guarda un punto completo previo, se marca operación real y se deshabilitan las herramientas de demo/sustitución para las cuentas del cliente. Una demo permanente no puede iniciarse como operación real. Los escenarios conocidos de la plantilla bloquean el inicio: no se convierten datos ficticios en reales.

Solo IT puede reabrir preparación, escribiendo REABRIR; primero se conserva un punto completo de la operación. Restaurar datos no altera automáticamente la fase ni las cuentas. IT conserva la administración de todos los espacios. El borrado físico definitivo queda exclusivamente para IT y mantiene el requisito de copia externa actual, verificada y de un solo uso; no se suprime esta protección.

## Respaldo externo

Los puntos de recuperación están en la misma base y **no son una copia externa ante pérdida de esa base**. Dueño/manager/IT pueden descargar el respaldo completo cifrado del espacio activo con su clave de cuenta y una clave de cifrado de mínimo 12 caracteres; no se incluyen contraseñas ni sesiones de cuentas. La descarga no afirma que se haya subido a Drive y no habilita el borrado definitivo.

La custodia corporativa y la ruta fija de Drive se muestran solo a IT. El equipo del cliente no necesita montar la unidad G:. El agente corporativo existente recoge solicitudes para los espacios activos usando su credencial IT; sigue requiriendo instalación/actividad y verificación de la copia remota. No se activa otro proveedor, OAuth de servidor ni servicio de pago. «Pendiente» no es «respaldado».

La recuperación de un archivo cifrado es de IT: exige que pertenezca al espacio activo o a una de sus versiones y el mismo esquema. Se valida sin escribir datos reales y, al aplicar, se crea un conjunto nuevo, se conserva el actual y se mantienen cuentas/permisos/fase. Los formatos anteriores al esquema instalado requieren una migración de recuperación y no se restauran ciegamente.

## Concurrencia y acceso

La cabecera `X-SE-Space` incluye espacio, conjunto y revisión. Una pantalla desactualizada recibe rechazo y debe recargarse; al recuperar foco se consulta el espacio de sesión. Las escrituras mantienen el control de origen. Catálogo, fuentes, archivos, inventario, taller, reportes, TV y estadísticas filtran por el conjunto autorizado; las cuentas y sesiones se mantienen en un registro de identidad separado.

Acceso oficial: https://servicio-express-eta.vercel.app/ . Se conserva el ingreso propio de Servicio Express, sin autenticación Google ni Vercel. No se cambia Chrome/Firefox/Edge ni se incorpora POS, IA de comunicaciones o ROJAS.
