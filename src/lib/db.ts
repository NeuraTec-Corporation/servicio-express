import postgres from 'postgres';
export const TENANT='00000000-0000-4000-8000-000000000001';
const globalDb=globalThis as unknown as {seSql?:ReturnType<typeof postgres>};
export function db(){if(!process.env.DATABASE_URL)throw new Error('Base de datos pendiente de configuración');return globalDb.seSql??=postgres(process.env.DATABASE_URL,{ssl:'require',max:3,prepare:false,idle_timeout:20,connect_timeout:15})}
// Identity remains in the original registry. Business data always uses the authenticated space.
export async function tenantId(){const {currentUser}=await import('./auth');const {headers}=await import('next/headers');const u=await currentUser();if(!u?.tenant_id)throw new Error('Espacio autorizado requerido');const scope=(await headers()).get('x-se-space');if(scope&&scope!==`${u.workspace_id}:${u.tenant_id}:${u.workspace_revision}`)throw new Error('El espacio cambió. Recarga antes de continuar.');return u.tenant_id}
