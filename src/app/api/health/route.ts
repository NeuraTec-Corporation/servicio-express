import {db} from '@/lib/db';
export const dynamic='force-dynamic';
export async function GET(request:Request){
 const version=(process.env.VERCEL_GIT_COMMIT_SHA??'local').slice(0,8),headers={'Cache-Control':'no-store, max-age=0','X-Robots-Tag':'noindex'};
 try{
  if(!process.env.AUTH_SECRET||process.env.AUTH_SECRET.length<32)throw Error('configuration');
  await db()`SELECT 1`;
  if(new URL(request.url).searchParams.get('readiness')==='1'){const [state]=await db()`SELECT count(*)::int AS overdue FROM client_spaces w WHERE phase='live' AND NOT EXISTS(SELECT 1 FROM external_backups b WHERE b.tenant_id=w.active_tenant AND b.status='verified' AND b.verified_at>now()-interval '26 hours')`;if(state.overdue)return Response.json({status:'attention',version},{status:503,headers});}
  return Response.json({status:'ok',version},{headers});
 }catch{return Response.json({status:'unavailable',version},{status:503,headers})}
}
