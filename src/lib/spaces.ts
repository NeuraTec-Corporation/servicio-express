import {randomUUID} from 'node:crypto';
import type postgres from 'postgres';
import {db} from './db';
import {relationalColumns} from './relational-contract';
import {backupTables} from './recovery';
import {remapValue} from './spaces-policy';
type Tx=postgres.TransactionSql;
// Identities, sessions, access grants, audit and custody are never overwritten by business restores.
export const businessTables=backupTables;
export async function counts(sql:Tx,tenant:string,tables:readonly string[]=businessTables){
 const result:Record<string,number>={};for(const t of tables){const [r]=await sql`SELECT count(*)::int AS n FROM ${sql(t)} WHERE tenant_id=${tenant}`;result[t]=r.n}return result;
}
export async function newDataset(sql:Tx,name:string,companyId:string){const id=randomUUID();await sql`INSERT INTO organizations(id,name) VALUES(${id},${name})`;await sql`SELECT set_config('se.read_tenants',trim(trailing '}' from coalesce(nullif(current_setting('se.read_tenants',true),''),'{}'))||CASE WHEN coalesce(nullif(current_setting('se.read_tenants',true),''),'{}')='{}' THEN '' ELSE ',' END||${id}||'}',true),set_config('se.write_tenants',trim(trailing '}' from coalesce(nullif(current_setting('se.write_tenants',true),''),'{}'))||CASE WHEN coalesce(nullif(current_setting('se.write_tenants',true),''),'{}')='{}' THEN '' ELSE ',' END||${id}||'}',true)`;await sql`SELECT se_register_dataset(${id},${companyId})`;await sql`INSERT INTO app_data_revision(tenant_id) VALUES(${id})`;return id}
export async function cloneDataset(sql:Tx,source:string,target:string,tables:readonly string[]=businessTables){
 await sql`SELECT set_config('se.restoring','on',true)`;
 const metadata=await sql`SELECT table_name,column_name,data_type,is_identity FROM information_schema.columns WHERE table_schema='public' AND table_name IN ${sql([...tables])} ORDER BY ordinal_position`;
 const rows=new Map<string,Record<string,unknown>[]>(),ids=new Map<string,string>([[source,target]]);let total=0,bytes=0;
 for(const t of tables){const records=await sql`SELECT * FROM ${sql(t)} WHERE tenant_id=${source} LIMIT 100001`;total+=records.length;for(const r of records){bytes+=Buffer.byteLength(JSON.stringify(r));if(typeof r.id==='string'&&/^[\da-f-]{36}$/i.test(r.id))ids.set(r.id,randomUUID())}if(total>100000||bytes>128*1024*1024)throw new Error('El volumen requiere recuperación asistida por IT. No se aplicaron cambios.');rows.set(t,records)}
 for(const t of tables){const cols=metadata.filter(c=>c.table_name===t&&c.is_identity!=='YES'&&!(t==='order_part_requests'&&c.column_name==='supplier_id')&&!(tables.length!==businessTables.length&&relationalColumns[t]?.includes(String(c.column_name))&&c.column_name!=='business_code'));const records:Record<string,unknown>[]=rows.get(t)!.map(row=>Object.fromEntries(cols.map(c=>{let v=remapValue(row[c.column_name],ids);if(c.data_type==='jsonb')v=sql.json(v as never);return [c.column_name,v]})));for(let i=0;i<records.length;i+=50){if(['order_issues','order_part_requests'].includes(t))await sql`INSERT INTO ${sql(t)} ${sql(records.slice(i,i+50),...(cols.map(c=>String(c.column_name)) as string[]))} ON CONFLICT DO NOTHING`;else await sql`INSERT INTO ${sql(t)} ${sql(records.slice(i,i+50),...(cols.map(c=>String(c.column_name)) as string[]))}`;}}
 return Object.fromEntries([...rows].map(([t,r])=>[t,r.length]));
}
export async function remember(sql:Tx,space:string,tenant:string,label:string,reason:string,actor:string){const id=randomUUID();await sql`INSERT INTO space_versions(id,space_id,tenant_id,label,reason,created_by,content_kind) SELECT ${id},${space},${tenant},${label},${reason},${actor},content_kind FROM client_spaces WHERE id=${space}`;return id}
export async function seedDirectory(sql:Tx,tenant:string){
 const source='00000000-0000-4000-8000-000000000002';
 await cloneDataset(sql,source,tenant,['workshop_catalog']);
 for(let n=1;n<=5;n++)await sql`INSERT INTO workshop_suppliers(id,tenant_id,slot,name,url) VALUES(${randomUUID()},${tenant},${n},${'Mayorista '+n},${'https://example.com/#mayorista-'+n})`;
}
export async function spacesFor(userId:string,isIT:boolean){return db()`SELECT w.id,w.name,w.phase,w.kind,w.content_kind,w.revision,w.started_at::text,w.created_at::text,CASE WHEN ${isIT} THEN 'it' ELSE m.role END AS role FROM client_spaces w LEFT JOIN space_members m ON m.space_id=w.id AND m.user_id=${userId} WHERE ${isIT} OR m.user_id IS NOT NULL ORDER BY w.created_at,w.id`}
