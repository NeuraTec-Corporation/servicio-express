import {randomUUID} from 'node:crypto';
import {NextResponse} from 'next/server';
/** A correlation ID is safe to share; do not log names, passwords, cookies or request bodies. */
export function accessReplyFactory(){
 const requestId=randomUUID();
 return (body:Record<string,unknown>,status=200,event='')=>{
  if(event)console.info(JSON.stringify({event,requestId,status}));
  return NextResponse.json(body,{status,headers:{'Cache-Control':'private, no-store, max-age=0','Vary':'Cookie','x-request-id':requestId}});
 };
}
// Lax includes the session on top-level navigation from email/WhatsApp. All writes
// still require an exact same-origin check; no cross-site POST is authorized.
export const sessionCookieOptions={httpOnly:true,secure:process.env.NODE_ENV==='production',sameSite:'lax' as const,maxAge:8*3600,path:'/'};
