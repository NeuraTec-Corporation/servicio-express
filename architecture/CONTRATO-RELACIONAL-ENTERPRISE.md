# Contrato relacional enterprise — 2026-12-15

## Alcance aplicado

Migraciones aditivas 015–019 sobre el aplicativo existente. UUID internos preservados. Identificadores de negocio inmutables por empresa (`SE-EMP-000001`), oficina y registros; secuencias seguras bajo concurrencia. Los códigos no conceden acceso. No hay tablas físicas separadas por empresa.

Ownership explícito relaciona cada dataset con su empresa o con una plantilla compartida. Las oficinas operativas, fabricantes, modelos, piezas y técnicos tienen maestros relacionados. Proveedores enlazados por UUID a listas, ofertas, compras, inventario, solicitudes y operaciones. Los teléfonos siguen siendo búsqueda principal dentro de la empresa; las relaciones usan UUID.

Órdenes, fallas, solicitudes de piezas, autorizaciones, decisiones por falla, conceptos de presupuestos, líneas de conteos y compatibilidades disponen de tablas normalizadas. Las colecciones JSON existentes se conservan como contrato de entrada/documento compatible: triggers transaccionales mantienen las tablas de hechos; no constituyen otra fuente editable independiente. No se afirma normalización física estricta de cada documento histórico. Los conceptos históricos retirados permanecen inactivos para conservar las referencias de presupuestos y evidencias.

FK compuestas incluyen tenant y entidad. Los enlaces financieros tienen referencias tipadas a lote u orden, además del identificador histórico. Se rechazan vínculos entre empresas, códigos alterados y ediciones independientes de hechos derivados. La auditoría es de solo anexado.

## Seguridad y permisos

La aplicación utiliza `se_app_runtime`, sin propiedad de tablas, superusuario, BYPASSRLS, creación de bases, roles o esquema. RLS está habilitado en 45 tablas empresariales. El servidor obtiene el alcance desde sesión y membresías y lo instala con SET LOCAL dentro de cada transacción; no queda alcance residual en el pool. Sin contexto se devuelven cero registros de negocio. Las identidades, sesiones y gobierno global conservan sus verificaciones de servidor; no se presentan como tablas de negocio aisladas por tenant.

Catálogo relacional de permisos, valores base por cargo, concesiones de perfil, excepciones individuales y oficinas de membresía. El permiso efectivo conserva denegaciones explícitas. El aislamiento por oficina y acción continúa verificándose en los manejadores; RLS añade una barrera por empresa/dataset.

## Respaldo y compatibilidad

Los archivos nuevos declaran `enterprise-v1`, incluyen los cinco maestros normalizados e historial de fallas/solicitudes. Los hechos restantes se reconstruyen por triggers. La recuperación crea un dataset nuevo: conserva el anterior y no reemplaza identidades ni gobierno. Adaptación explícita de archivos anteriores, sin inventar relaciones: se reconstruyen por etiquetas del mismo dataset. Clonación completa remapea UUID; cargas parciales resuelven referencias en el destino y reciben códigos de su empresa. No interpretar un prefijo de una versión guardada como otro cliente.

Antes de publicar se capturaron y verificaron por descifrado 13 archivos cifrados: 12 datasets y gobierno. Claves y archivos privados quedan fuera del repositorio. La comparación transaccional de los documentos originales antes/después de migrar fue idéntica. La recuperación funcional se ejecutó en la rama aislada, nunca borrando datos de producción.

## Normas obligatorias para siguientes cambios

1. Toda tabla nueva tiene PK y clasificación en `relational-governance.json`.
2. Relaciones empresariales usan FK compuesta; los nombres no sustituyen IDs.
3. Tablas empresariales nuevas instalan `se_install_company_policy` y declaran respaldo o reconstrucción.
4. Nuevas colecciones editables requieren detalle normalizado y sincronización atómica.
5. Permisos nuevos actualizan catálogo y valores base. Nuevas migraciones conservan recuperación, clonación y carga parcial.
6. El usuario de ejecución nunca es propietario. Migraciones se ejecutan con credencial administrativa separada.
7. `scripts/check-relational-contract.mjs` se ejecuta en cada build y bloquea tablas sin clasificación/PK, falta de instalación RLS declarada y permisos sin catálogo.

Vistas `analytics_*` exponen empresa, dataset, versión, real/demo, oficina y moneda, con grano explícito. Las vistas actuales separan datasets activos de versiones históricas y omiten datos personales por defecto. Presupuesto autorizado no equivale a venta ni cobro.

## Verificación y reversión

Tres pases dirigidos autorizados: (1) migración, conservación y restricciones/RLS; (2) circuito aislado multiempresa, permisos, taller, aprobación parcial, consumo, conteo, entrega, cobro y recuperación cifrada actual/anterior/carga parcial; (3) publicación y lectura oficial sin generar datos comerciales de prueba. La compilación valida estructura y tipos. En esta entrega se omite CI repetitivo mediante `[skip ci]` por el límite explícito del titular; CI normal permanece configurado para cambios futuros.

Reversión de aplicación: volver al despliegue previo con su configuración anterior. No eliminar las tablas aditivas ni ejecutar migración destructiva. Ante un fallo de migración, rollback transaccional; ante recuperación, seleccionar el dataset anterior. Las garantías aquí descritas son controles implementados y evidencia dirigida, no certificación de ausencia de cualquier fallo futuro.
