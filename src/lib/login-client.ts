/** Verify the usable session, not just the credential response. Never persist credentials. */
export class LoginFailure extends Error {
 constructor(public code:string,message:string,public reference=''){super(message)}
}
type LoginOptions={fetcher?:typeof fetch;timeoutMs?:number};
async function json(response:Response):Promise<Record<string,unknown>>{
 try{return await response.json()}catch{throw new LoginFailure('RESPONSE','La respuesta de acceso no es válida. Abre el enlace oficial y vuelve a intentarlo.')}
}
export async function loginWithSession(form:FormData,{fetcher=fetch,timeoutMs=20000}:LoginOptions={}){
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),timeoutMs);let reference='';
 try{
  const response=await fetcher('/api/login',{method:'POST',body:form,credentials:'same-origin',cache:'no-store',signal:controller.signal});
  reference=response.headers.get('x-request-id')??'';const result=await json(response);
  if(!response.ok)throw new LoginFailure(`HTTP_${response.status}`,typeof result.error==='string'?result.error:'No se pudo completar el acceso. Vuelve a intentarlo.',reference);
  if(result.ok!==true)throw new LoginFailure('RESPONSE','La respuesta de acceso no es válida. Abre el enlace oficial y vuelve a intentarlo.',reference);
  const session=await fetcher('/api/me',{credentials:'same-origin',cache:'no-store',signal:controller.signal});
  if(session.status===401)throw new LoginFailure('SESSION','La clave fue aceptada, pero no se pudo conservar la sesión. Permite las cookies de este sitio y vuelve a intentarlo.',reference);
  if(!session.ok)throw new LoginFailure('SESSION_SERVICE','La clave fue aceptada, pero el servidor no pudo comprobar la sesión. Vuelve a intentarlo.',reference);
  const data=await json(session),user=data.user as {code?:unknown}|undefined;
  if(!user||user.code!==String(form.get('code')??'').trim().toUpperCase())throw new LoginFailure('SESSION_MISMATCH','No se pudo confirmar la cuenta solicitada. Cierra esta pestaña y abre el enlace oficial.',reference);
 }catch(error){
  if(error instanceof LoginFailure)throw error;
  if(controller.signal.aborted)throw new LoginFailure('TIMEOUT','El acceso está tardando demasiado. Comprueba tu conexión y vuelve a intentarlo.',reference);
  throw new LoginFailure('NETWORK','No se pudo conectar. Comprueba tu conexión y vuelve a intentarlo.',reference);
 }finally{clearTimeout(timer)}
}
