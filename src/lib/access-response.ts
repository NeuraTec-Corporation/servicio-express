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
/** Native HTML forms must receive a document response, including when React never starts. */
export function loginReplyFactory(request:Request){
 const jsonReply=accessReplyFactory();
 const document=request.headers.get('accept')?.includes('text/html')??false;
 return (body:Record<string,unknown>,status=200,event='')=>{
  const response=jsonReply(body,status,event);
  if(!document)return response;
  const destination=new URL('/',request.url);
  if(status===200)destination.searchParams.set('access_check','1');
  else{
   const code=status===401?'credentials':status===403?'origin':status===429?'limited':event==='auth.configuration_missing'?'configuration':'unavailable';
   destination.searchParams.set('access_error',code);
   destination.searchParams.set('access_ref',response.headers.get('x-request-id')!);
  }
  const redirect=NextResponse.redirect(destination,303);
  for(const key of ['cache-control','vary','x-request-id'])redirect.headers.set(key,response.headers.get(key)!);
  return redirect;
 };
}
// Lax includes the session on top-level navigation from email/WhatsApp. All writes
// still require an exact same-origin check; no cross-site POST is authorized.
export const sessionCookieOptions={httpOnly:true,secure:process.env.NODE_ENV==='production',sameSite:'lax' as const,maxAge:8*3600,path:'/'};
