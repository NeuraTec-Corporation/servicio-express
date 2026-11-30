import {db} from '@/lib/db';
export const dynamic='force-dynamic';
export async function GET(){
 const version=(process.env.VERCEL_GIT_COMMIT_SHA??'local').slice(0,8),headers={'Cache-Control':'no-store, max-age=0','X-Robots-Tag':'noindex'};
 try{
  if(!process.env.AUTH_SECRET||process.env.AUTH_SECRET.length<32)throw Error('configuration');
  await db()`SELECT 1`;
  return Response.json({status:'ok',version},{headers});
 }catch{return Response.json({status:'unavailable',version},{status:503,headers})}
}
