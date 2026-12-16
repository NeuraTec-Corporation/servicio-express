import postgres from 'postgres';
import {databaseScope,resolvingDatabaseScope,type DatabaseScope} from './database-scope';
export const TENANT='00000000-0000-4000-8000-000000000001';
type Sql=ReturnType<typeof postgres>;
const globalDb=globalThis as unknown as {seSql?:Sql;seScopedSql?:Sql};
function raw(){if(!process.env.DATABASE_URL)throw new Error('Base de datos pendiente de configuración');return globalDb.seSql??=postgres(process.env.DATABASE_URL,{ssl:'require',max:3,prepare:false,idle_timeout:20,connect_timeout:15})}
async function scope():Promise<DatabaseScope>{
 const explicit=databaseScope.getStore();if(explicit&&explicit!=='system')return explicit;
 return resolvingDatabaseScope.run(true,async()=>{
  if(explicit==='system'){const rows=await raw()`SELECT id FROM organizations`;const ids=rows.map(r=>String(r.id));return {read:ids,write:ids}}
  try{const {currentUser}=await import('./auth');const user=await currentUser();if(!user||user.must_change)return {read:[],write:[]};
   const rows=user.role==='it'?await raw()`SELECT id AS tenant_id FROM organizations`:await raw()`SELECT d.tenant_id FROM dataset_ownership d JOIN client_spaces w ON w.id=d.company_id WHERE EXISTS(SELECT 1 FROM space_members m WHERE m.space_id=w.id AND m.user_id=${user.id}) OR EXISTS(SELECT 1 FROM group_owners g WHERE g.group_id=w.group_id AND g.user_id=${user.id})`;
   const write=rows.map(r=>String(r.tenant_id));const templates=user.role==='it'?[]:(await raw()`SELECT id FROM demo_templates`).map(r=>String(r.id));return {read:[...new Set([...write,...templates])],write};
  }catch{return {read:[],write:[]}}
 });
}
async function setScope(tx:postgres.TransactionSql,s:DatabaseScope){await tx`SELECT set_config('se.read_tenants',${'{'+s.read.join(',')+'}'},true),set_config('se.write_tenants',${'{'+s.write.join(',')+'}'},true)`}
/** Every statement gets transaction-local scope. A pooled connection never retains another tenant. */
export function db():Sql{
 if(resolvingDatabaseScope.getStore())return raw();
 return globalDb.seScopedSql??=new Proxy(raw(),{
  apply(target,_this,args){
   if(!Array.isArray(args[0])||!Object.hasOwn(args[0],'raw'))return Reflect.apply(target,target,args);
   let pending:Promise<unknown>|undefined;const run=()=>pending??=(async()=>{const s=await scope();return raw().begin(async tx=>{await setScope(tx,s);return Reflect.apply(tx,tx,args)})})();
   return {then:(resolve:unknown,reject:unknown)=>run().then(resolve as never,reject as never),catch:(reject:unknown)=>run().catch(reject as never),finally:(done:()=>void)=>run().finally(done)};
  },
  get(target,key,receiver){
   if(key==='begin')return async(...args:unknown[])=>{const s=await scope();const work=args.at(-1) as (tx:postgres.TransactionSql)=>Promise<unknown>;const options=typeof args[0]==='string'?args[0]:'';return raw().begin(options,async tx=>{await setScope(tx,s);return work(tx)})};
   if(key==='unsafe')return async(...args:unknown[])=>{const s=await scope();return raw().begin(async tx=>{await setScope(tx,s);return Reflect.apply(tx.unsafe,tx,args)})};
   return Reflect.get(target,key,receiver);
  }
 }) as Sql;
}
// Identity remains in the original registry. Business data always uses the authenticated space.
export async function tenantId(){const {currentUser}=await import('./auth');const {headers}=await import('next/headers');const u=await currentUser();if(!u?.tenant_id)throw new Error('Espacio autorizado requerido');const scope=(await headers()).get('x-se-space');if(scope&&scope!==`${u.workspace_id}:${u.tenant_id}:${u.workspace_revision}`)throw new Error('El espacio cambió. Recarga antes de continuar.');return u.tenant_id}
