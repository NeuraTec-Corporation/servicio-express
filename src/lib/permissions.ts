import type {Account,Role} from './access';

export const permissionLabels={
 'suppliers.read':['Consultar proveedores','View suppliers'],'suppliers.manage':['Crear y corregir proveedores','Create and edit suppliers'],

 'knowledge.read':['Consultar conocimiento técnico','View technical knowledge'], 'knowledge.manage':['Incorporar y revisar conocimiento','Import and review knowledge'], 'knowledge.assess':['Evaluar y emitir proformas preliminares','Assess and issue preliminary estimates'],

 'spaces.prepare':['Preparar demo, cargar y recuperar versiones','Prepare demo, load and recover versions'],

 'catalog.read':['Consultar catálogo','View catalog'], 'catalog.import':['Importar y publicar listas','Import and publish lists'], 'catalog.price':['Modificar recargos','Edit markups'],

 'management.read':['Consultar dashboard gerencial','View management dashboard'], 'management.write':['Registrar operaciones gerenciales','Record business operations'],

 'workshop.read':['Consultar taller y TV','View workshop and TV'], 'workshop.receive':['Recibir y editar órdenes','Receive and edit orders'], 'workshop.technical':['Diagnóstico y reparación','Diagnosis and repair'],

 'inventory.read':['Consultar inventario','View inventory'], 'inventory.manage':['Administrar inventario y proveedores','Manage inventory and suppliers'],

 'system.diagnostics':['Consultar diagnóstico del sistema','View system diagnostics'],

 'reports.read':['Estadísticas del taller','Workshop statistics'], 'files.read':['Consultar evidencias','View evidence'], 'files.write':['Adjuntar evidencias','Attach evidence'],

 'customers.read':['Buscar clientes por teléfono','Find customers by phone'], 'backups.request':['Solicitar respaldo externo','Request external backup'],

 'recovery.export':['Exportar respaldo cifrado','Export encrypted backup'], 'scope.all_offices':['Ver todas las oficinas de esta empresa','View all offices in this company'],

 'workshop.all_orders':['Ver órdenes de otros técnicos de oficinas autorizadas','View other technicians in authorized offices']

} as const;

export type Permission=keyof typeof permissionLabels;

export type PermissionOverrides=Partial<Record<Permission,boolean>>;

const management=new Set<Permission>(['suppliers.manage','spaces.prepare','system.diagnostics','catalog.import','catalog.price','management.read','management.write','inventory.manage','backups.request','recovery.export','scope.all_offices','workshop.all_orders']);

export function defaultPermissions(role:Role):Record<Permission,boolean>{return Object.fromEntries(Object.keys(permissionLabels).map(key=>[key,['workshop.technical','knowledge.manage','knowledge.assess'].includes(key)?role!=='staff':management.has(key as Permission)?['it','owner','manager'].includes(role):true])) as Record<Permission,boolean>}

export function canUse(user:Pick<Account,'role'|'permissions'>,key:Permission){if(user.role==='it')return true;return user.permissions?.[key]??defaultPermissions(user.role)[key]}

export function canExportCompany(user:Pick<Account,'role'|'permissions'>){return (['knowledge.read','recovery.export','scope.all_offices','files.read','workshop.read','inventory.read','catalog.read','management.read'] as Permission[]).every(p=>canUse(user,p))}

export function officeAllowed(user:Account,office?:string){return canUse(user,'scope.all_offices')||!!office&&(user.offices?.length?user.offices:[user.office]).includes(office)}

export function routePermission(path:string,method:string,action=''):Permission|null{

 const read=['GET','HEAD','OPTIONS'].includes(method);
 if(path==='/api/suppliers')return read?'suppliers.read':'suppliers.manage';

 if(path==='/api/workshop/guides')return 'knowledge.read';

 if(path==='/api/workshop/intelligence')return read?'knowledge.read':['case','review','archive'].includes(action)?'knowledge.manage':'knowledge.assess';

 if(path==='/api/offers'||path==='/api/history'||path.startsWith('/api/source/'))return 'catalog.read';

 if(path==='/api/import'||path==='/api/publish')return 'catalog.import';

 if(path.startsWith('/api/policy'))return 'catalog.price';

 if(path==='/api/management')return read?'management.read':'management.write';

 if(path==='/api/directory')return 'workshop.read';

 if(path==='/api/customers')return 'customers.read';

 if(path==='/api/workshop/history')return 'workshop.read';

 if(path==='/api/workshop/insights')return 'reports.read';

 if(path==='/api/workshop/media')return read?'files.read':'files.write';

 if(path==='/api/workshop/counts'||path==='/api/workshop/inventory-controls')return read?'inventory.read':'inventory.manage';

 if(path==='/api/workshop/operations'){if(read)return action==='inventory'?'inventory.read':'workshop.read';if(action==='settle')return 'management.write';if(['batch','receive','transfer','supplier_return'].includes(action))return 'inventory.manage';if(action==='decide')return 'workshop.receive';return 'workshop.technical'}

 if(path==='/api/workshop/v2'){if(read)return 'workshop.read';if(['supplier','inspect'].includes(action))return 'inventory.manage';if(['catalog','adopt','issue','settings','receive_part'].includes(action))return 'workshop.receive';return 'workshop.technical'}

 if(path==='/api/workshop/handoff')return 'workshop.receive';

 if(path==='/api/workshop')return read?'workshop.read':'workshop.receive';

 if(path==='/api/admin/recovery')return 'recovery.export';

 if(path==='/api/backups')return 'backups.request';

 return null;

}

