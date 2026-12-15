import {randomUUID} from 'node:crypto';
import {db,tenantId} from '@/lib/db';
import {currentUser,sameOrigin} from '@/lib/auth';
import {canUse} from '@/lib/permissions';
import {supplierCommand} from '@/lib/supplier-schema';
export const runtime='nodejs';export const dynamic='force-dynamic';
export async function GET(request:Request){
 const u=await currentUser();if(!u||u.must_change)return Response.json({error:'Inicia sesión'},{status:401});if(!canUse(u,'suppliers.read'))return Response.json({error:'Sin permiso de proveedores'},{status:403});
 const tenant=await tenantId(),details=new URL(request.url).searchParams.has('details'),sql=db();
 const suppliers=details&&canUse(u,'suppliers.manage')?await sql`SELECT * FROM supplier_directory WHERE tenant_id=${tenant} ORDER BY active DESC,lower(name) LIMIT 2001`:await sql`SELECT id,name,active,pending,category,version FROM supplier_directory WHERE tenant_id=${tenant} ORDER BY active DESC,lower(name) LIMIT 2001`;
 const sources=details&&canUse(u,'suppliers.manage')?await sql`SELECT id,supplier,filename,status,received_at FROM sources WHERE tenant_id=${tenant} ORDER BY received_at DESC LIMIT 100`:[];
 return Response.json({suppliers,sources,can_manage:canUse(u,'suppliers.manage'),truncated:suppliers.length>2000},{headers:{'Cache-Control':'private, no-store'}});
}
export async function POST(request:Request){
 const u=await currentUser();if(!u||u.must_change)return Response.json({error:'Inicia sesión'},{status:401});if(!sameOrigin(request)||!canUse(u,'suppliers.manage'))return Response.json({error:'No tienes permiso para administrar proveedores'},{status:403});
 try{const tenant=await tenantId(),v=supplierCommand.parse(await request.json());const result=await db().begin(async sql=>{
  // Same order as catalog/reset writers: edits are atomic with publication.
  await sql`SELECT pg_advisory_xact_lock(812622)`;await sql`SELECT pg_advisory_xact_lock(812623)`;await sql`SELECT pg_advisory_xact_lock(812624)`;
  if(v.action==='assign_source'){
   const [source]=await sql`SELECT * FROM sources WHERE tenant_id=${tenant} AND id=${v.source_id} FOR UPDATE`;
   const [supplier]=await sql`SELECT * FROM supplier_directory WHERE tenant_id=${tenant} AND id=${v.supplier_id} AND active FOR UPDATE`;
   if(!source||!supplier)throw Error('Lista o proveedor no disponible en esta empresa.');
   if(source.status!=='published')throw Error('La lista sigue en revisión. Corrige su proveedor en las filas y publícala antes de reasignarla desde aquí.');
   if(source.supplier!==v.previous_supplier)throw Error('La lista cambió. Actualiza antes de continuar.');
   const changed=await sql`UPDATE offers SET supplier=${supplier.name} WHERE tenant_id=${tenant} AND source_id=${source.id} AND lower(trim(supplier))=lower(trim(${source.supplier})) RETURNING id`;
   await sql`UPDATE sources SET supplier=${supplier.name} WHERE tenant_id=${tenant} AND id=${source.id}`;
   await sql`INSERT INTO audit_events(tenant_id,actor,action,entity_id,detail) VALUES(${tenant},${u.code},'source_supplier_assigned',${source.id},${sql.json({before:source.supplier,after:supplier.name,supplier_id:supplier.id,offers:changed.length})})`;
   return {ok:true,offers:changed.length};
  }
  const id=v.id??randomUUID();let prior;
  if(v.id){[prior]=await sql`SELECT * FROM supplier_directory WHERE tenant_id=${tenant} AND id=${id} FOR UPDATE`;if(!prior||prior.version!==v.version)throw Error('El proveedor cambió. Actualiza antes de guardar.');}
  const [duplicate]=await sql`SELECT id FROM supplier_directory WHERE tenant_id=${tenant} AND lower(trim(name))=lower(trim(${v.name})) AND id<>${id}`;if(duplicate)throw Error('Ese proveedor ya existe. Selecciónalo; no se fusionan historiales automáticamente.');
  if(prior&&prior.name!==v.name&&(await sql`SELECT id FROM sources WHERE tenant_id=${tenant} AND status='draft' AND lower(trim(supplier))=lower(trim(${prior.name})) LIMIT 1`).length)throw Error('Termina de revisar y publicar las listas pendientes de este proveedor antes de cambiar su nombre. Puedes guardar sus demás datos.');
  if(prior){await sql`UPDATE supplier_directory SET name=${v.name},contact=${v.contact},phone=${v.phone},email=${v.email},website=${v.website},notes=${v.notes},category=${v.category},pending=${v.pending},active=${v.active},version=version+1,updated_at=now() WHERE tenant_id=${tenant} AND id=${id}`;
   if(prior.name!==v.name){for(const table of ['sources','offers','purchases','stock_batches','management_entries'])await sql`UPDATE ${sql(table)} SET supplier=${v.name} WHERE tenant_id=${tenant} AND lower(trim(supplier))=lower(trim(${prior.name}))`;await sql`UPDATE workshop_suppliers SET name=${v.name} WHERE tenant_id=${tenant} AND lower(trim(name))=lower(trim(${prior.name}))`;}
  }else await sql`INSERT INTO supplier_directory(id,tenant_id,name,contact,phone,email,website,notes,category,pending,active) VALUES(${id},${tenant},${v.name},${v.contact},${v.phone},${v.email},${v.website},${v.notes},${v.category},${v.pending},${v.active})`;
  await sql`INSERT INTO audit_events(tenant_id,actor,action,entity_id,detail) VALUES(${tenant},${u.code},'supplier_saved',${id},${sql.json({before:prior?.name??null,after:v.name,pending:v.pending,active:v.active})})`;
  return {ok:true,id};
 });return Response.json(result)}catch(e){const code=(e as {code?:string}).code;return Response.json({error:code==='23505'?'La corrección produciría ofertas duplicadas. No se aplicó ningún cambio.':e instanceof Error&&e.name!=='ZodError'?e.message:'Revisa nombre, correo, enlace y campos del proveedor.'},{status:409})}
}
