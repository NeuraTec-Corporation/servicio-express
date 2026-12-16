import {randomUUID,randomBytes} from 'node:crypto';
import {z} from 'zod';
import {currentUser,sameOrigin} from '@/lib/auth';
import {db,TENANT} from '@/lib/db';
import {hashPassword} from '@/lib/identity';
import {newDataset,seedDirectory} from '@/lib/spaces';
import {permissionLabels,type Permission} from '@/lib/permissions';
import {rolePrefixes} from '@/lib/access';
export const runtime='nodejs';export const dynamic='force-dynamic';
const role=z.enum(['owner','manager','technician','staff']),name=z.string().trim().min(1).max(160);
const overrides=z.partialRecord(z.enum(Object.keys(permissionLabels) as [Permission,...Permission[]]),z.boolean());
const input=z.discriminatedUnion('action',[
 z.object({action:z.literal('group'),name}),
 z.object({action:z.literal('rename_group'),group_id:z.uuid(),name}),
 z.object({action:z.literal('rename_company'),space_id:z.uuid(),name}),
 z.object({action:z.literal('owner'),group_id:z.uuid(),user_id:z.uuid(),active:z.boolean(),confirmation:z.literal('CONFIRMAR ACCESO')}),
 z.object({action:z.literal('company'),name,group_id:z.uuid(),office:name}),
 z.object({action:z.literal('office'),space_id:z.uuid(),name}),
 z.object({action:z.literal('revoke'),space_id:z.uuid(),user_id:z.uuid(),version:z.number().int().positive(),confirmation:z.literal('REVOCAR ACCESO')}),
 z.object({action:z.literal('profile'),space_id:z.uuid(),name,role,permissions:overrides,id:z.uuid().optional(),version:z.number().int().positive().optional()}),
 z.object({action:z.literal('member'),space_id:z.uuid(),user_id:z.uuid(),role,office:name,offices:z.array(name).min(1).max(50),profile_id:z.uuid().nullable(),permissions:overrides,version:z.number().int().nonnegative()}),
 z.object({action:z.literal('user'),space_id:z.uuid(),name,role,office:name}),
]);
async function owner(user:{id:string;role:string},group:string){if(user.role==='it')return true;return !!(await db()`SELECT 1 FROM group_owners WHERE group_id=${group} AND user_id=${user.id}`).length}
export async function GET(){
 const u=await currentUser();if(!u||u.must_change)return new Response(null,{status:401});
 const sql=db(),it=u.role==='it';const groups=await sql`SELECT g.id,g.name FROM business_groups g WHERE ${it} OR EXISTS(SELECT 1 FROM group_owners o WHERE o.group_id=g.id AND o.user_id=${u.id}) ORDER BY g.name`;
 if(!groups.length)return Response.json({groups:[],companies:[],offices:[],profiles:[],members:[],accounts:[],is_it:false});
 const ids=groups.map(g=>g.id);const companies=await sql`SELECT id,name,group_id,phase,revision FROM client_spaces WHERE group_id IN ${sql(ids)} ORDER BY name`;
 const spaces=companies.map(w=>w.id);if(!spaces.length)return Response.json({groups,companies,offices:[],profiles:[],members:[],accounts:[],is_it:it});
 const [offices,profiles,members,accounts,owners]=await Promise.all([
 sql`SELECT id,space_id,name,active FROM company_offices WHERE space_id IN ${sql(spaces)} ORDER BY name`,
 sql`SELECT id,space_id,name,base_role,permissions,version FROM permission_profiles WHERE space_id IN ${sql(spaces)} ORDER BY name`,
 sql`SELECT m.space_id,m.user_id,m.role,m.office,m.offices,m.profile_id,m.permission_overrides,m.access_version,u.code,u.display_name FROM space_members m JOIN app_users u ON u.id=m.user_id WHERE m.space_id IN ${sql(spaces)} ORDER BY u.code`,
 sql`SELECT id,code,display_name FROM app_users u WHERE tenant_id=${TENANT} AND active=true AND role<>'it' AND (${it} OR EXISTS(SELECT 1 FROM space_members m WHERE m.user_id=u.id AND m.space_id IN ${sql(spaces)})) ORDER BY code`,sql`SELECT g.group_id,g.user_id,u.code,u.display_name FROM group_owners g JOIN app_users u ON u.id=g.user_id WHERE g.group_id IN ${sql(ids)} ORDER BY u.code`]);
 return Response.json({groups,companies,offices,profiles,members,accounts,owners,is_it:it},{headers:{'Cache-Control':'private, no-store'}});
}
export async function POST(request:Request){
 const u=await currentUser();if(!u||u.must_change)return new Response(null,{status:401});if(!sameOrigin(request))return new Response(null,{status:403});
 try{const v=input.parse(await request.json());const result=await db().begin(async sql=>{
  await sql`SELECT pg_advisory_xact_lock(812630)`;await sql`SELECT pg_advisory_xact_lock(812626)`;let space:string|undefined,group:string;
  if(v.action==='rename_group'){if(!await owner(u,v.group_id))throw Error('Grupo no autorizado.');const [g]=await sql`UPDATE business_groups SET name=${v.name} WHERE id=${v.group_id} RETURNING id`;if(!g)throw Error('Grupo inexistente.');await sql`INSERT INTO audit_events(tenant_id,actor,action,entity_id,detail) VALUES(${u.tenant_id!},${u.code},'business_group_renamed',${v.group_id},${sql.json({name:v.name})})`;return {ok:true};}
  if(v.action==='owner'){
   if(!await owner(u,v.group_id))throw Error('Grupo no autorizado.');if(u.id===v.user_id&&u.role!=='it')throw Error('Solicita a IT modificar tu propia custodia.');
   const [a]=await sql`SELECT id FROM app_users WHERE tenant_id=${TENANT} AND id=${v.user_id} AND active=true AND role<>'it'`;if(!a)throw Error('Selecciona una cuenta de cliente activa.');
   if(v.active)await sql`INSERT INTO group_owners(group_id,user_id) VALUES(${v.group_id},${v.user_id}) ON CONFLICT DO NOTHING`;else await sql`DELETE FROM group_owners WHERE group_id=${v.group_id} AND user_id=${v.user_id}`;
   await sql`INSERT INTO audit_events(tenant_id,actor,action,entity_id,detail) VALUES(${u.tenant_id!},${u.code},'group_custody_changed',${v.group_id},${sql.json({user_id:v.user_id,active:v.active})})`;return {ok:true};
  }
  if(v.action==='group'){
   if(u.role!=='it'&&u.role!=='owner')throw Error('Solo IT o un dueño puede crear un grupo.');
   const id=randomUUID();await sql`INSERT INTO business_groups(id,name) VALUES(${id},${v.name})`;await sql`INSERT INTO group_owners(group_id,user_id) VALUES(${id},${u.id})`;
   await sql`INSERT INTO audit_events(tenant_id,actor,action,entity_id,detail) VALUES(${u.tenant_id!},${u.code},'business_group_created',${id},${sql.json({name:v.name})})`;return {ok:true,id};
  }
  if(v.action==='company'){group=v.group_id;if(!await owner(u,group))throw Error('Grupo no autorizado.');const [g]=await sql`SELECT id FROM business_groups WHERE id=${group}`;if(!g)throw Error('Grupo inexistente.');
   const id=randomUUID(),tenant=await newDataset(sql,v.name,id);await seedDirectory(sql,tenant);
   await sql`INSERT INTO client_spaces(id,name,active_tenant,group_id,kind,content_kind) VALUES(${id},${v.name},${tenant},${group},'client','client')`;
   await sql`INSERT INTO company_offices(id,space_id,name) VALUES(${randomUUID()},${id},${v.office})`;
   await sql`INSERT INTO space_members(space_id,user_id,role,office,offices) SELECT ${id},o.user_id,'owner',${v.office},${sql.json([v.office])} FROM group_owners o JOIN app_users a ON a.id=o.user_id WHERE o.group_id=${group} AND a.role<>'it'`;
   await sql`INSERT INTO audit_events(tenant_id,actor,action,entity_id,detail) VALUES(${tenant},${u.code},'company_created',${id},${sql.json({group_id:group})})`;return {ok:true,id};
  }
  space=v.space_id;const [w]=await sql`SELECT * FROM client_spaces WHERE id=${space} FOR UPDATE`;if(!w||!await owner(u,w.group_id))throw Error('Empresa no autorizada.');
  let previous:Parameters<typeof sql.json>[0]=null;
  if(v.action==='rename_company'){previous={name:w.name};await sql`UPDATE client_spaces SET name=${v.name} WHERE id=${space}`;}
  if(v.action==='revoke'){if(v.user_id===u.id&&u.role!=='it')throw Error('Solicita a IT retirar tu propio acceso.');const [prior]=await sql`SELECT * FROM space_members WHERE space_id=${space} AND user_id=${v.user_id} FOR UPDATE`;if(!prior||prior.access_version!==v.version)throw Error('El acceso cambió. Actualiza.');previous=prior;await sql`DELETE FROM space_members WHERE space_id=${space} AND user_id=${v.user_id}`;}
  if(v.action==='office'){await sql`INSERT INTO company_offices(id,space_id,name) VALUES(${randomUUID()},${space},${v.name}) ON CONFLICT(space_id,name) DO UPDATE SET active=true`;}
  if(v.action==='profile'){
   const id=v.id??randomUUID();if(v.id){const [p]=await sql`SELECT * FROM permission_profiles WHERE space_id=${space} AND id=${id} FOR UPDATE`;if(!p||p.version!==v.version)throw Error('El perfil cambió. Actualiza antes de guardar.');previous=p;await sql`UPDATE permission_profiles SET name=${v.name},base_role=${v.role},permissions=${sql.json(v.permissions)},version=version+1 WHERE space_id=${space} AND id=${id}`;}else await sql`INSERT INTO permission_profiles(id,space_id,name,base_role,permissions) VALUES(${id},${space},${v.name},${v.role},${sql.json(v.permissions)})`;
  }
  if(v.action==='member'){
   const [account]=await sql`SELECT id,role FROM app_users WHERE id=${v.user_id} AND tenant_id=${TENANT} AND active=true`;if(!account||account.role==='it')throw Error('Cuenta no disponible.');
   if(u.role!=='it'){const [known]=await sql`SELECT 1 FROM space_members m JOIN client_spaces c ON c.id=m.space_id JOIN group_owners g ON g.group_id=c.group_id WHERE m.user_id=${v.user_id} AND g.user_id=${u.id}`;if(!known)throw Error('Cuenta fuera de tus empresas.');}
   const [prior]=await sql`SELECT * FROM space_members WHERE space_id=${space} AND user_id=${v.user_id} FOR UPDATE`;previous=prior??null;if((prior?.access_version??0)!==v.version)throw Error('El acceso cambió. Actualiza antes de guardar.');
   if(v.user_id===u.id&&u.role!=='it')throw Error('Solicita a IT modificar tus propios permisos.');
   const offices=[...new Set(v.offices)];if(!offices.includes(v.office))throw Error('La oficina principal debe estar seleccionada.');
   const found=await sql`SELECT name FROM company_offices WHERE space_id=${space} AND active=true AND name IN ${sql(offices)}`;if(found.length!==offices.length)throw Error('Selecciona oficinas activas de esta empresa.');
   if(v.profile_id){const [p]=await sql`SELECT base_role FROM permission_profiles WHERE space_id=${space} AND id=${v.profile_id}`;if(!p||p.base_role!==v.role)throw Error('El perfil no corresponde a la empresa o cargo.');}
   await sql`INSERT INTO space_members(space_id,user_id,role,office,offices,profile_id,permission_overrides) VALUES(${space},${v.user_id},${v.role},${v.office},${sql.json(offices)},${v.profile_id},${sql.json(v.permissions)}) ON CONFLICT(space_id,user_id) DO UPDATE SET role=excluded.role,office=excluded.office,offices=excluded.offices,profile_id=excluded.profile_id,permission_overrides=excluded.permission_overrides,access_version=space_members.access_version+1`;
  }
  let credential:undefined|{code:string;password:string};
  if(v.action==='user'){
   if(!(await sql`SELECT 1 FROM company_offices WHERE space_id=${space} AND name=${v.office} AND active=true`).length)throw Error('Oficina no disponible.');
   const prefix='SE'+rolePrefixes[v.role];const [last]=await sql`SELECT coalesce(max(substring(code from ${prefix.length+1}::int)::int),0) AS n FROM app_users WHERE tenant_id=${TENANT} AND code ~ ${'^'+prefix+'[0-9]+$'}`;
   const code=prefix+String(Number(last.n)+1).padStart(3,'0'),password=randomBytes(15).toString('base64url'),id=randomUUID();
   await sql`INSERT INTO app_users(id,tenant_id,code,role,display_name,office,password_hash,must_change) VALUES(${id},${TENANT},${code},${v.role},${v.name},${v.office},${hashPassword(password)},true)`;
   await sql`INSERT INTO space_members(space_id,user_id,role,office,offices) VALUES(${space},${id},${v.role},${v.office},${sql.json([v.office])})`;credential={code,password};
  }
  // Access is loaded afresh on each request; dataset revision changes only for dataset operations.
  await sql`INSERT INTO audit_events(tenant_id,actor,action,entity_id,detail) VALUES(${w.active_tenant},${u.code},${'company_'+v.action+'_updated'},${space},${sql.json(v.action==='user'?{name:v.name,role:v.role,office:v.office}:{before:previous,after:v})})`;
  return {ok:true,...(credential?{credential}:{})};
 });return Response.json(result);
 }catch(e){if(e&&typeof e==='object'&&'code'in e)console.error('Company administration failed',{code:e.code,constraint:'constraint_name' in e?e.constraint_name:undefined});return Response.json({error:e instanceof z.ZodError?'Revisa los campos y permisos seleccionados.':e instanceof Error&&!('code'in e)?e.message:'No se guardó. Comprueba nombres duplicados y vuelve a consultar.'},{status:400})}
}
