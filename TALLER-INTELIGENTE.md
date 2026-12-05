# Ampliación del taller inteligente

## Alcance

El taller existente incorpora conocimiento técnico por empresa, búsqueda local determinista de casos revisados, evaluación económica, proformas preliminares versionadas y retroalimentación. No se conectó IA, POS, telefonía ni otro servicio de pago. No crea otra aplicación, órdenes ni inventario paralelo.

## Datos y permisos

Migración aditiva 013: technical_cases conserva contenido anónimo, fuente única, estado, revisión humana y versión; workshop_assessments tiene una evaluación por orden y enlace a la proforma. work_order_quotes añade proposal nullable y conserva su sistema de versiones. Las hipótesis nunca se convierten por similitud en causa del equipo actual. Confirmar una causa exige resultado y verificación registrados por una persona.

Permisos por casilla: knowledge.read, knowledge.manage y knowledge.assess. Lectura disponible según perfil; edición/evaluación excluidas de staff por defecto y delegables. La evaluación de una orden exige además workshop.read y alcance de oficina/técnico. Las rutas comprueban tenant, origen, contexto activo, permisos y versiones. Documentos imprimibles también exigen sesión y alcance. La base de conocimiento es compartida dentro de una empresa porque sus fichas deben ser anónimas; no se comparte automáticamente entre empresas.

Solo una incorporación explícita crea el borrador. Revisar y anonimizar no equivale a confirmar diagnóstico. La revisión humana independiente habilita búsqueda; archivar retira una ficha sin borrarla. Los antecedentes recuperados quedan identificados por fuente, ID y versión, con una copia en la evaluación. La exportación JSON y el archivo cifrado permiten portabilidad. El piloto admite 200 fichas; antes de superar ese número requiere paginación.

## Economía y autorización

Costo = repuestos + consumibles + gastos directos + horas × costo interno/hora. Precio propuesto = máximo entre tarifa comercial y costo / (1 − margen objetivo). Margen es sobre venta, no recargo. Se calculan escenarios favorable, intermedio y desfavorable; parámetros o costos desconocidos conservan null. El presupuesto del cliente no equivale a un cobro ni aprobación.

Se advierte si el cliente no cubre el costo, falta autorización de importe/tiempo o componentes de prueba. La proforma no se emite si supera el máximo del cliente o si faltan costos. Sus conceptos separan diagnóstico/mano de obra, repuestos, consumibles y servicios especializados/gastos directos. El PDF se prepara mediante imprimir/guardar PDF en español o inglés; los textos libres mantienen el idioma escrito por el operador.

La respuesta del cliente se registra en los metadatos de esa proforma, con persona, canal, evidencia y fecha. No cambia la autorización operativa: reservar, consumir, reparar o cobrar requiere el presupuesto operativo vigente y sus controles originales. Una proforma no reemplaza un presupuesto operativo existente. No se cotiza una orden ya entregada.

## Retroalimentación

Tiempo, costos e ingreso reales se registran explícitamente. Si cualquiera de los costos o el ingreso es desconocido, la utilidad efectiva permanece desconocida. Guardar resultado no crea cobros ni movimientos financieros. Preparar un caso anónimo para revisión no lo publica automáticamente. No se envían claves del equipo, teléfono, nombre ni fotos privadas a ningún proveedor.

## Respaldo y compatibilidad

Las dos tablas nuevas se integran en exportación, validación, restauración, clonado de empresa y carga parcial del módulo taller. Se eliminan antes de órdenes durante el borrado autorizado para respetar referencias; los borrados siguen reservados a IT y sujetos a respaldo. Archivos anteriores a 013 se adaptan con tablas nuevas vacías y proposal null; las demás migraciones continúan exigiendo compatibilidad. No se usa metadataOnly para ignorar una modificación de negocio. Se conserva conjunto anterior al restaurar.

No volver a una aplicación que exporte sin estas tablas después de registrar conocimiento/evaluaciones. Corregir hacia delante o usar recuperación asistida de esquema compatible. Se mantienen cuotas generales de evidencias y respaldos del piloto.

## Aceptación inicial

Caso E de Notion: iPhone 15 Pro expuesto a tequila, cambios previos reportados de pantalla y batería, Boot Loop de 2–5 segundos y Recovery Mode estable. Cliente retiró sin reparación completa; causa no determinada. No constan pruebas eléctricas ni cobro. El techo USD60 es presupuesto de diagnóstico, no ingreso. Las hipótesis provienen de la documentación y requieren validación, no son diagnóstico nuevo.

Fixture económico ficticio: USD30/h interno, USD60/h comercial y 30/60/120min, otros costos explícitamente cero. Da precios30/60/120; solo los escenarios dentro del máximo pueden producir proforma. No son tarifas aprobadas. Evidencia aislada: VERIFICACION-TALLER-INTELIGENTE.json; interfaz y documento: VERIFICACION-TALLER-INTELIGENTE-UI.json cuando termine esa comprobación.

## Puerta de publicación

Respaldo verificado de la revisión actual por espacio, restauración real aislada, conservación de registros, tipos/suite/build/regresiones de login, aceptación aislada y CI aprobados antes de aplicar 013/publicar. La existencia de este documento no acredita publicación. El checklist canónico está en Notion, página09 del proyecto Servicio Express.
