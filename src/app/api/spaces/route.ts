import {NextResponse} from 'next/server';
import {randomUUID} from 'node:crypto';
import {z} from 'zod';
import {currentUser,sameOrigin,passwordMatches} from '@/lib/auth';
import {db,TENANT} from '@/lib/db';
import {canPrepare,canStart,partialTables} from '@/lib/spaces-policy';
import {businessTables,cloneDataset,counts,newDataset,remember,seedDirectory,spacesFor} from '@/lib/spaces';
export const runtime='nodejs';export const dynamic='force-dynamic';export const maxDuration=300;
const inputSchema=z.object({action:z.enum(['switch','create','save','preview','replace','partial','start','reopen','grant']),space_id:z.uuid().optional(),version_id:z.uuid().optional(),template_id:z.uuid().optional(),revision:z.number().int().positive().optional(),name:z.string().trim().min(1).max(160).optional(),kind:z.enum(['client','demo']).optional(),module:z.enum(['catalog','workshop']).optional(),confirmation:z.string().max(200).optional(),user_id:z.uuid().optional(),role:z.enum(['owner','manager','technician','staff']).optional(),office:z.string().trim().min(1).max(160).optional(),empty:z.boolean().optional(),data_revision:z.string().regex(/^\d+$/).optional()});
export async function GET(){
 const u=await currentUser();if(!u||u.must_change)return new Response(null,{status:401});
 const sql=db();const [spaces,versions,templates,members,accounts]=await Promise.all([spacesFor(u.id,u.role==='it'),sql`SELECT id,label,reason,created_by,created_at::text FROM space_versions WHERE space_id=${u.workspace_id!} ORDER BY created_at DESC LIMIT 100`,sql`SELECT id,name,version FROM demo_templates ORDER BY version DESC`,sql`SELECT m.user_id,m.role,m.office,u.code,u.display_name FROM space_members m JOIN app_users u ON u.id=m.user_id WHERE m.space_id=${u.workspace_id!}`,u.role==='it'?sql`SELECT id,code,display_name,role FROM app_users WHERE tenant_id=${TENANT} AND active=true ORDER BY code`:Promise.resolve([])]);
 return Response.json({active:u.workspace_id,tenant:u.tenant_id,spaces,versions:canPrepare(u)?versions:[],templates:canPrepare(u)?templates:[],members:u.role==='it'?members:members.filter(m=>m.user_id===u.id),accounts,can_prepare:canPrepare(u),is_it:u.role==='it'},{headers:{'Cache-Control':'private, no-store'}});
}
export async function POST(request:Request){
 const u=await currentUser();if(!u||u.must_change)return new Response(null,{status:401});if(!sameOrigin(request))return new Response(null,{status:403});
 try{
 const v=inputSchema.parse(await request.json());const result=await db().begin('isolation level serializable',async sql=>{
  await sql`SELECT pg_advisory_xact_lock(812622)`;await sql`SELECT pg_advisory_xact_lock(812623)`;await sql`SELECT pg_advisory_xact_lock(812624)`;
  const [w]=await sql`SELECT * FROM client_spaces WHERE id=${u.workspace_id!} FOR UPDATE`;if(!w)throw new Error('Espacio no disponible.');
  const isIT=u.role==='it';const prepare=canPrepare({...u,workspace_phase:w.phase});
  if(v.action==='switch'){
   if(!v.space_id)throw new Error('Selecciona un espacio.');const [allowed]=await sql`SELECT w.id FROM client_spaces w LEFT JOIN space_members m ON m.space_id=w.id AND m.user_id=${u.id} WHERE w.id=${v.space_id} AND (${isIT} OR m.user_id IS NOT NULL)`;if(!allowed)throw new Error('Espacio no autorizado.');
   await sql`UPDATE app_sessions SET space_id=${allowed.id} WHERE id=${u.session_id!} AND user_id=${u.id}`;return {ok:true,reload:true};
  }
  if(v.action==='grant'){
   if(!isIT||!v.user_id||!v.role||!v.office)throw new Error('Solo IT asigna accesos por cliente.');const [account]=await sql`SELECT id FROM app_users WHERE id=${v.user_id} AND tenant_id=${TENANT} AND active=true AND role<>'it'`;if(!account)throw new Error('Cuenta no disponible.');
   const [custom]=await sql`SELECT profile_id,permission_overrides,offices FROM space_members WHERE space_id=${w.id} AND user_id=${v.user_id}`;if(custom&&(custom.profile_id||Object.keys(custom.permission_overrides).length||custom.offices.length>1))throw new Error('Usa Empresas y permisos para modificar una cuenta con accesos personalizados.');await sql`INSERT INTO company_offices(id,space_id,name) VALUES(${randomUUID()},${w.id},${v.office}) ON CONFLICT(space_id,name) DO UPDATE SET active=true`;
   await sql`INSERT INTO space_members(space_id,user_id,role,office) VALUES(${w.id},${v.user_id},${v.role},${v.office}) ON CONFLICT(space_id,user_id) DO UPDATE SET role=excluded.role,office=excluded.office,offices=jsonb_build_array(excluded.office),access_version=space_members.access_version+1`;
   await sql`INSERT INTO audit_events(tenant_id,actor,action,entity_id,detail) VALUES(${w.active_tenant},${u.code},'space_access_granted',${v.user_id},${sql.json({space:w.id,role:v.role,office:v.office})})`;return {ok:true};
  }
  if(!prepare)throw new Error('Operación real: las herramientas de demostración y sustitución están reservadas a IT.');
  if(v.action==='create'){
   if(!v.name)throw new Error('Escribe el nombre del cliente o demo.');const id=randomUUID(),tenant=await newDataset(sql,v.name,id);await sql`INSERT INTO business_groups(id,name) VALUES(${id},${v.name})`;if(!isIT)await sql`INSERT INTO group_owners(group_id,user_id) VALUES(${id},${u.id})`;let copied={};
   await sql`INSERT INTO client_spaces(id,name,active_tenant,group_id,kind,content_kind) VALUES(${id},${v.name},${tenant},${id},${v.kind??'client'},${v.template_id?'demo':'client'})`;
   if(v.template_id){const [t]=await sql`SELECT id FROM demo_templates WHERE id=${v.template_id}`;if(!t)throw new Error('Plantilla no disponible.');copied=await cloneDataset(sql,t.id,tenant)}else await seedDirectory(sql,tenant);
   await sql`INSERT INTO company_offices(id,space_id,name) VALUES(${randomUUID()},${id},${u.office}) ON CONFLICT(space_id,name) DO NOTHING`;
   if(!isIT)await sql`INSERT INTO space_members(space_id,user_id,role,office) VALUES(${id},${u.id},${u.role},${u.office})`;
   await sql`UPDATE app_sessions SET space_id=${id} WHERE id=${u.session_id!} AND user_id=${u.id}`;
   await sql`INSERT INTO audit_events(tenant_id,actor,action,entity_id,detail) VALUES(${tenant},${u.code},'space_created',${id},${sql.json({template:v.template_id??null,copied})})`;return {ok:true,reload:true};
  }
  if(v.revision!==w.revision)throw new Error('El espacio cambió. Actualiza antes de continuar.');
  if(v.action==='start'){
   if(!canStart({...u,workspace_kind:w.kind,workspace_phase:w.phase})||w.phase==='live'||v.confirmation!=='INICIAR')throw new Error('Escribe INICIAR en un espacio de cliente en preparación.');
   const accounts=await sql`SELECT u.code,u.password_hash FROM app_users u JOIN space_members m ON m.user_id=u.id WHERE m.space_id=${w.id} AND u.active=true`;if(accounts.some(a=>passwordMatches('1234567',a.password_hash)))throw new Error('Hay cuentas con clave de laboratorio. IT debe asignar claves privadas antes de iniciar operación real.');
   const [demo]=await sql`SELECT 1 FROM sources WHERE tenant_id=${w.active_tenant} AND supplier='Mayorista DEMO ficticio' UNION ALL SELECT 1 FROM work_orders WHERE tenant_id=${w.active_tenant} AND public_code LIKE 'SE-DEMO-%' LIMIT 1`;if(demo||w.content_kind==='demo')throw new Error('Este espacio todavía contiene escenarios DEMO. Conserva un punto e inicia una versión vacía para cargar los datos reales antes del inicio.');
   const tenant=await newDataset(sql,w.name+' · antes de inicio real',w.id);await cloneDataset(sql,w.active_tenant,tenant);await remember(sql,w.id,tenant,'Antes de inicio real','before_live',u.code);
   await sql`UPDATE client_spaces SET content_kind='client',phase='live',started_at=now(),revision=revision+1 WHERE id=${w.id}`;
   await sql`INSERT INTO audit_events(tenant_id,actor,action,entity_id) VALUES(${w.active_tenant},${u.code},'space_operations_started',${w.id})`;return {ok:true,reload:true};
  }
  if(v.action==='reopen'){
   if(!isIT||w.phase!=='live'||v.confirmation!=='REABRIR')throw new Error('Solo IT puede reabrir la preparación; escribe REABRIR.');
   const tenant=await newDataset(sql,w.name+' · antes de reabrir',w.id);await cloneDataset(sql,w.active_tenant,tenant);await remember(sql,w.id,tenant,'Antes de reabrir preparación','before_reopen',u.code);
   await sql`UPDATE client_spaces SET phase='preparation',revision=revision+1 WHERE id=${w.id}`;await sql`INSERT INTO audit_events(tenant_id,actor,action,entity_id) VALUES(${w.active_tenant},${u.code},'space_preparation_reopened',${w.id})`;return {ok:true,reload:true};
  }
  if(v.action==='save'){
   const tenant=await newDataset(sql,w.name+' · punto guardado',w.id);const saved=await cloneDataset(sql,w.active_tenant,tenant);const id=await remember(sql,w.id,tenant,v.name??'Punto de recuperación','manual_full',u.code);await sql`INSERT INTO audit_events(tenant_id,actor,action,entity_id,detail) VALUES(${w.active_tenant},${u.code},'space_point_saved',${id},${sql.json({space:w.id,counts:saved})})`;return {ok:true,id};
  }
  let source:string|null=null;let content='client';
  if(v.version_id){const [version]=await sql`SELECT tenant_id,content_kind FROM space_versions WHERE id=${v.version_id} AND space_id=${w.id}`;if(!version)throw new Error('El punto no pertenece a este cliente.');source=version.tenant_id;content=version.content_kind}
  else if(v.template_id){const [template]=await sql`SELECT id FROM demo_templates WHERE id=${v.template_id}`;if(!template)throw new Error('Plantilla no disponible.');source=template.id;content='demo'}
  else if(!v.empty)throw new Error('Selecciona un punto guardado, una plantilla o un inicio vacío.');
  const tables:readonly string[]=v.module?partialTables(v.module):businessTables;const [state]=await sql`SELECT revision::text FROM app_data_revision WHERE tenant_id=${w.active_tenant}`;if(v.action!=='preview'&&v.data_revision!==state.revision)throw new Error('Los datos cambiaron desde la vista previa. Previsualiza de nuevo.');
  const targetCounts=await counts(sql,w.active_tenant,tables);const sourceCounts=source?await counts(sql,source,tables):{};
  if(v.action==='preview')return {ok:true,source:sourceCounts,current:targetCounts,partial_allowed:!!v.module&&Object.entries(targetCounts).every(([k,n])=>n===0||['workshop_catalog','workshop_suppliers'].includes(k)),space:w.name,revision:w.revision,data_revision:state.revision};
  if(v.action==='partial'){
   if(!v.module||!source||v.confirmation!=='CARGAR PARCIAL')throw new Error('Previsualiza el módulo y escribe CARGAR PARCIAL.');
   // Never overwrite conflicting module records; whole-workshop dependency closure includes costs and evidence.
   if(Object.entries(targetCounts).some(([k,n])=>n>0&&!['workshop_catalog','workshop_suppliers'].includes(k)))throw new Error('El módulo ya contiene datos. Conserva un punto y usa una sustitución completa para evitar duplicados.');
   const target=await newDataset(sql,w.name+' · carga parcial',w.id);await cloneDataset(sql,w.active_tenant,target,businessTables.filter(t=>!tables.includes(t)));await cloneDataset(sql,source,target,tables);
   await remember(sql,w.id,w.active_tenant,'Versión anterior a carga parcial','partial',u.code);await sql`UPDATE client_spaces SET content_kind=${v.action==='partial'&&content!==w.content_kind?'mixed':content},active_tenant=${target},revision=revision+1 WHERE id=${w.id}`;
   await sql`INSERT INTO audit_events(tenant_id,actor,action,entity_id,detail) VALUES(${target},${u.code},'space_partial_loaded',${w.id},${sql.json({source,module:v.module,counts:sourceCounts})})`;return {ok:true,reload:true};
  }
  if(v.action!=='replace'||v.confirmation!=='SUSTITUIR')throw new Error('Previsualiza el alcance y escribe SUSTITUIR.');
  const target=await newDataset(sql,w.name+' · versión activa',w.id);if(source)await cloneDataset(sql,source,target);else await seedDirectory(sql,target);
  await remember(sql,w.id,w.active_tenant,'Antes de sustitución completa','before_replace',u.code);
  await sql`UPDATE client_spaces SET content_kind=${content},active_tenant=${target},revision=revision+1 WHERE id=${w.id}`;
  await sql`INSERT INTO audit_events(tenant_id,actor,action,entity_id,detail) VALUES(${target},${u.code},'space_full_replaced',${w.id},${sql.json({source,previous:w.active_tenant,counts:sourceCounts})})`;return {ok:true,reload:true};
 });return NextResponse.json(result,{headers:{'Cache-Control':'private, no-store'}});
 }catch(e){const serial=typeof e==='object'&&e!==null&&'code'in e&&e.code==='40001';return Response.json({error:serial?'Hubo otro cambio simultáneo. Actualiza y vuelve a intentarlo.':e instanceof Error?e.message:'No se aplicaron cambios.'},{status:409})}
}
