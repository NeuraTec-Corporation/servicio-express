import {countLine,validateCount} from './inventory-count';
import {createCipheriv,createDecipheriv,randomBytes,scryptSync} from 'node:crypto';
import {gzipSync,gunzipSync} from 'node:zlib';
import {workflowSchema,validateWorkflow} from './workshop-v2';
import {db,tenantId} from './db';
import {relationalColumns} from './relational-contract';
import {backupSchemasMatch,upgradeIntelligenceArchive,upgradeSupplierArchive,upgradeRelationalArchive} from './backup-schema';
export const backupTables=['device_brands','device_models','part_definitions','dataset_offices','technician_resources','supplier_directory','user_preferences','inventory_counts','operational_signals','customers','workshop_catalog','workshop_suppliers','sources','variants','offers','purchases','sales','management_entries','work_orders','stock_batches','work_order_parts','work_order_quotes','work_order_events','work_order_media','workshop_commands','stock_movements','workshop_ledger_links','stock_reorder_rules','technical_cases','workshop_assessments','order_issues','order_part_requests'] as const;
type Table=typeof backupTables[number];
type Row=Record<string,unknown>;
type Archive={relational_contract?:'enterprise-v1';workspace?:{id:string;name:string;phase:string;kind:string;content_kind?:string};format:'servicio-express-backup-v1';created_at:string;tenant:string;migrations:string[];tables:Record<Table,Row[]>;audit:Row[]};
const magic=Buffer.from('SEB1');
export function encryptBackup(archive:Archive,passphrase:string){
 const salt=randomBytes(16),iv=randomBytes(12),key=scryptSync(passphrase,salt,32),cipher=createCipheriv('aes-256-gcm',key,iv);cipher.setAAD(magic);
 const bytes=gzipSync(Buffer.from(JSON.stringify(archive)));const encrypted=Buffer.concat([cipher.update(bytes),cipher.final()]);
 return Buffer.concat([magic,salt,iv,cipher.getAuthTag(),encrypted]);
}
function decryptBackup(bytes:Buffer,passphrase:string):Archive {
 if(bytes.length<49||bytes.length>128*1024*1024||!bytes.subarray(0,4).equals(magic))throw new Error('Archivo de respaldo no reconocido.');
 let decoded:unknown;try{const key=scryptSync(passphrase,bytes.subarray(4,20),32);const cipher=createDecipheriv('aes-256-gcm',key,bytes.subarray(20,32));cipher.setAAD(magic);cipher.setAuthTag(bytes.subarray(32,48));const compressed=Buffer.concat([cipher.update(bytes.subarray(48)),cipher.final()]);decoded=JSON.parse(gunzipSync(compressed,{maxOutputLength:256*1024*1024}).toString('utf8'))}catch{throw new Error('No se pudo abrir: clave de respaldo incorrecta o archivo dañado.');}
 if(!decoded||typeof decoded!=='object')throw new Error('Respaldo inválido');const a=decoded as Archive;
 if(a.format!=='servicio-express-backup-v1'||!a.tables||!Array.isArray(a.migrations)||!Array.isArray(a.audit))throw new Error('Formato u organización del respaldo incorrectos.');
 upgradeIntelligenceArchive(a);upgradeSupplierArchive(a);upgradeRelationalArchive(a);
 let count=a.audit.length;for(const table of backupTables){const rows=a.tables[table];if(!Array.isArray(rows))throw new Error(`Falta la tabla ${table}`);count+=rows.length;for(const r of rows){if(!r||typeof r!=='object'||Array.isArray(r)||r.tenant_id!==a.tenant)throw new Error('El respaldo contiene registros de otra organización.');}}
 if(a.audit.some(r=>!r||r.tenant_id!==a.tenant||typeof r.actor!=='string'||typeof r.action!=='string'||typeof r.entity_id!=='string'||typeof r.created_at!=='string'||!Number.isFinite(Date.parse(r.created_at))))throw new Error('Auditoría de respaldo inválida.');
 if(count>100000)throw new Error('El respaldo supera el volumen del recuperador del piloto.');return a;
}
export async function createBackup(passphrase:string){return (await captureBackup(passphrase)).bytes}
export async function captureBackup(passphrase:string,tenant?:string){
 const TENANT=tenant??await tenantId();
 return db().begin('isolation level repeatable read read only',async sql=>{
  const columns=await sql`SELECT table_name,column_name,data_type FROM information_schema.columns WHERE table_schema='public' AND table_name IN ${sql([...backupTables])}`;
  const tables={} as Record<Table,Row[]>;let count=0;
  for(const table of backupTables){const rows=await sql`SELECT * FROM ${sql(table)} WHERE tenant_id=${TENANT} ORDER BY 1 LIMIT 100001`;count+=rows.length;if(count>100000)throw new Error('Exporta por el procedimiento de base de datos: el volumen supera el recuperador del piloto.');tables[table]=rows.map(r=>{const copy:Row={...r};for(const c of columns.filter(c=>c.table_name===table&&c.data_type==='bytea'))copy[c.column_name]=Buffer.from(copy[c.column_name] as Uint8Array).toString('base64');return copy});}
  const audit=await sql`SELECT * FROM audit_events WHERE tenant_id=${TENANT} ORDER BY id LIMIT 100001`;if(count+audit.length>100000)throw new Error('El respaldo supera el volumen del recuperador del piloto.');
  const migrations=await sql`SELECT version FROM schema_migrations ORDER BY version`;
  const [workspace]=await sql`SELECT w.id,w.name,w.phase,w.kind,w.content_kind FROM client_spaces w LEFT JOIN space_versions v ON v.space_id=w.id WHERE w.active_tenant=${TENANT} OR v.tenant_id=${TENANT} LIMIT 1`;
  const archive:Archive={relational_contract:'enterprise-v1',workspace:workspace as Archive['workspace'],format:'servicio-express-backup-v1',created_at:new Date().toISOString(),tenant:TENANT,migrations:migrations.map(m=>m.version),tables,audit};
  const bytes=encryptBackup(archive,passphrase);if(bytes.length>128*1024*1024)throw new Error('El respaldo requiere el procedimiento de base de datos por su tamaño.');const [state]=await sql`SELECT revision::text FROM app_data_revision WHERE tenant_id=${TENANT}`;return {bytes,revision:String(state.revision)};
 });
}
const relations:[Table,string,Table,string][]=[['order_issues','order_id','work_orders','id'],['order_part_requests','order_id','work_orders','id'],['order_part_requests','batch_id','stock_batches','id'],['order_part_requests','supplier_link_id','workshop_suppliers','id'],['device_models','brand_id','device_brands','id'],['workshop_assessments','order_id','work_orders','id'],['workshop_assessments','quote_id','work_order_quotes','id'],['work_orders','customer_id','customers','id'],['offers','variant_id','variants','id'],['offers','source_id','sources','id'],['purchases','variant_id','variants','id'],['sales','variant_id','variants','id'],['work_order_parts','order_id','work_orders','id'],['work_order_parts','batch_id','stock_batches','id'],['work_order_quotes','order_id','work_orders','id'],['work_order_events','order_id','work_orders','id'],['work_order_media','order_id','work_orders','id'],['stock_movements','batch_id','stock_batches','id'],['stock_movements','order_id','work_orders','id'],['workshop_ledger_links','entry_id','management_entries','id']];
export async function recoverBackup(bytes:Buffer,passphrase:string,apply:boolean){
 const TENANT=await tenantId();const a=decryptBackup(bytes,passphrase);const {currentUser}=await import('./auth');const user=await currentUser();if(!user?.workspace_id)throw new Error('Espacio requerido.');const [owner]=await db()`SELECT w.id FROM client_spaces w LEFT JOIN space_versions v ON v.space_id=w.id WHERE w.id=${user.workspace_id!} AND (w.active_tenant=${a.tenant} OR v.tenant_id=${a.tenant}) LIMIT 1`;if(!owner||a.workspace&&a.workspace.id!==owner.id)throw new Error('El respaldo pertenece a otro cliente. No se aplicaron cambios.');
 const stockIds=new Set(a.tables.stock_batches.map(r=>r.id)),supplierIds=new Set(a.tables.workshop_suppliers.map(r=>r.id));const workflows=new Map<string,ReturnType<typeof workflowSchema.parse>>();
 for(const row of a.tables.inventory_counts){const lines=countLine.array().parse(row.lines);validateCount(lines);if(lines.some(l=>l.batch_id&&!stockIds.has(l.batch_id)))throw new Error('Conteo con lote inexistente.');}
 for(const row of a.tables.work_orders){const d=row.data as Record<string,unknown>;if(d?.workflow){const w=workflowSchema.parse(d.workflow);validateWorkflow(w);for(const r of w.requests)if(r.batch_id&&!stockIds.has(r.batch_id)||r.supplier_id&&!supplierIds.has(r.supplier_id))throw new Error('Respaldo V2 con referencia de pieza o proveedor incompleta.');if(w.authorization&&!a.tables.work_order_quotes.some(q=>q.id===w.authorization!.quote_id&&q.order_id===row.id))throw new Error('Autorización sin presupuesto de la misma orden.');workflows.set(String(row.id),w);}}
 for(const row of a.tables.work_order_media){const w=workflows.get(String(row.order_id));if(row.issue_id&&!w?.issues.some(i=>i.id===row.issue_id)||row.request_id&&!w?.requests.some(r=>r.id===row.request_id&&(!row.issue_id||r.issue_id===row.issue_id)))throw new Error('Respaldo V2 con evidencia fuera de su orden.');}
 for(const row of a.tables.work_order_quotes){const w=workflows.get(String(row.order_id));for(const l of row.lines as {request_id?:string;issue_id?:string;batch_id?:string}[]){if(l.request_id&&!w?.requests.some(r=>r.id===l.request_id)&&!a.tables.order_part_requests.some(r=>r.id===l.request_id&&r.order_id===row.order_id)||l.issue_id&&!w?.issues.some(i=>i.id===l.issue_id)&&!a.tables.order_issues.some(i=>i.id===l.issue_id&&i.order_id===row.order_id)||l.batch_id&&!stockIds.has(l.batch_id))throw new Error('Respaldo V2 con presupuesto fuera de su alcance.');}}
 for(const r of a.tables.workshop_suppliers){const u=new URL(String(r.url));if(u.protocol!=='https:'||u.username||u.password)throw new Error('Enlace de mayorista no permitido en respaldo.');}

 for(const table of ['order_issues','order_part_requests'] as const){const seen=new Set<string>();for(const r of a.tables[table]){const k=String(r.order_id)+':'+String(r.id);if(seen.has(k))throw Error('Detalle de respaldo duplicado.');seen.add(k)}}
 for(const r of a.tables.order_part_requests)if(!a.tables.order_issues.some(i=>i.order_id===r.order_id&&i.id===r.issue_id)&&!workflows.get(String(r.order_id))?.issues.some(i=>i.id===r.issue_id))throw Error('Solicitud sin falla de su propia orden.');
 const parents:Record<string,Table>={supplier_id:'supplier_directory',office_id:'dataset_offices',brand_id:'device_brands',model_id:'device_models',part_id:'part_definitions',technician_id:'technician_resources'};
 for(const [table,keys]of Object.entries(relationalColumns))for(const key of keys){const parent=parents[key];if(!parent)continue;const ids=new Set(a.tables[parent].map(r=>r.id));if(a.tables[table as Table]?.some(r=>r[key]!=null&&!ids.has(r[key])))throw Error('Referencia relacional incompleta: '+table+'.'+key)}
 for(const [child,key,parent,pk]of relations){const ids=new Set(a.tables[parent].map(r=>r[pk]));if(a.tables[child].some(r=>r[key]!==null&&r[key]!==undefined&&!ids.has(r[key])))throw new Error(`Referencia incompleta en ${child}.${key}`);}
 for(const l of a.tables.workshop_ledger_links){const parent=l.kind==='receive'?a.tables.stock_batches:a.tables.work_orders;if(!parent.some(r=>r.id===l.source_id))throw new Error('Referencia financiera incompleta.');}
 return db().begin(async sql=>{
  await sql`SELECT set_config('se.restoring','on',true)`;
  const current=(await sql`SELECT version FROM schema_migrations ORDER BY version`).map(r=>r.version);
  if(!backupSchemasMatch(current,a.migrations))throw new Error('La versión del respaldo difiere del esquema instalado. Se requiere una migración de recuperación; no se aplicó ningún cambio.');
  let destination=TENANT;
  if(apply){if(user.role!=='it')throw new Error('Recuperación externa reservada a IT.');await sql`SELECT pg_advisory_xact_lock(812622)`;await sql`SELECT pg_advisory_xact_lock(812623)`;await sql`SELECT pg_advisory_xact_lock(812624)`;const [space]=await sql`SELECT * FROM client_spaces WHERE id=${user.workspace_id!} FOR UPDATE`;if(space.active_tenant!==TENANT)throw new Error('El espacio cambió. Actualiza.');const {newDataset}=await import('./spaces');destination=await newDataset(sql,space.name+' · recuperación externa',space.id);}
  const columns=await sql`SELECT table_name,column_name,data_type,is_identity FROM information_schema.columns WHERE table_schema='public' AND table_name IN ${sql([...backupTables])} ORDER BY ordinal_position`;
  const {remapValue}=await import('./spaces-policy');const {randomUUID}=await import('node:crypto');const ids=new Map<string,string>([[a.tenant,destination]]);if(apply)for(const table of backupTables)for(const row of a.tables[table])if(typeof row.id==='string'&&/^[a-f0-9-]{36}$/i.test(row.id))ids.set(row.id,randomUUID());
  const counts:Record<string,number>={};
  for(const table of backupTables){
   const metadata=columns.filter(c=>c.table_name===table);const names=metadata.filter(c=>c.is_identity!=='YES').map(c=>String(c.column_name));
   const target=apply?table:'se_recovery_'+table;
   if(!apply)await sql`CREATE TEMP TABLE ${sql(target)} (LIKE ${sql(table)} INCLUDING ALL) ON COMMIT DROP`;
   const records=a.tables[table].map(row=>{if(Object.keys(row).some(k=>!metadata.some(c=>c.column_name===k)))throw new Error(`Columnas no reconocidas en ${table}`);const result:Row={};for(const c of metadata){if(c.is_identity==='YES')continue;const value=apply?remapValue(row[c.column_name],ids):row[c.column_name];if(value===undefined)throw new Error(`Falta una columna de ${table}`);result[c.column_name]=c.data_type==='bytea'?Buffer.from(String(value),'base64'):c.data_type==='jsonb'?sql.json(value as never):value;}return result;});
   for(let i=0;i<records.length;i+=100){if(apply&&['order_issues','order_part_requests'].includes(table))await sql`INSERT INTO ${sql(target)} ${sql(records.slice(i,i+100),...names)} ON CONFLICT DO NOTHING`;else await sql`INSERT INTO ${sql(target)} ${sql(records.slice(i,i+100),...names)}`;}
   counts[table]=records.length;
  }
  if(apply){const {remember}=await import('./spaces');await remember(sql,user.workspace_id!,TENANT,'Antes de recuperación externa','before_external_restore',user.code);await sql`UPDATE client_spaces SET content_kind=${a.workspace?.content_kind??'mixed'},active_tenant=${destination},revision=revision+1 WHERE id=${user.workspace_id!}`;await sql`INSERT INTO audit_events(tenant_id,actor,action,entity_id,detail) VALUES(${destination},${user.code},'external_restore',${user.workspace_id!},${sql.json({created_at:a.created_at,original:a.tenant,counts})})`;}
  return {ok:true,mode:apply?'restored':'validated',created_at:a.created_at,counts,audit_count:a.audit.length,originalDataUntouched:!apply};
 });
}
