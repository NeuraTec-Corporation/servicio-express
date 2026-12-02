import {loginReplyFactory,sessionCookieOptions} from '@/lib/access-response';
import {createHash} from 'node:crypto';
import {passwordMatches,sameOrigin,issueSession} from '@/lib/auth';
import {db,TENANT} from '@/lib/db';
import {ensureIdentity} from '@/lib/identity';
import type {Account} from '@/lib/access';
export async function POST(request:Request){
 const reply=loginReplyFactory(request);
 if(!sameOrigin(request))return reply({error:'Origen no permitido. Abre el enlace oficial de Servicio Express.'},403,'auth.origin_rejected');
 try{
  if(!process.env.AUTH_SECRET)return reply({error:'Acceso pendiente de configuración'},503,'auth.configuration_missing');
  const form=await request.formData(),code=String(form.get('code')??'').trim().toUpperCase().slice(0,20),password=String(form.get('password')??'');
  const key='login-failure:'+createHash('sha256').update((request.headers.get('x-forwarded-for')?.split(',')[0]??'local')+'|'+code).digest('hex');
  const sql=db();const [limit]=await sql`SELECT attempts FROM login_attempts WHERE key=${key} AND reset_at>now()`;
  if(limit?.attempts>=10)return reply({error:'Demasiados intentos incorrectos. Espera 15 minutos.'},429,'auth.rate_limited');
  await ensureIdentity();const [user]=await sql`SELECT * FROM app_users WHERE tenant_id=${TENANT} AND code=${code} AND active=true`;
  if(password.length>1024||!user||!passwordMatches(password,user.password_hash)){
   await sql`INSERT INTO login_attempts(key,attempts,reset_at) VALUES(${key},1,now()+interval '15 minutes') ON CONFLICT(key) DO UPDATE SET attempts=CASE WHEN login_attempts.reset_at<now() THEN 1 ELSE login_attempts.attempts+1 END,reset_at=CASE WHEN login_attempts.reset_at<now() THEN now()+interval '15 minutes' ELSE login_attempts.reset_at END`;
   return reply({error:'Cuenta o clave incorrecta'},401,'auth.credentials_rejected');
  }
  await sql`DELETE FROM login_attempts WHERE key=${key}`;
  const token=await issueSession(user as Account);const response=reply({ok:true},200,'auth.session_issued');response.cookies.set('se_session',token,sessionCookieOptions);return response;
 }catch(e){if(e instanceof Error&&e.message==='ACCOUNT_WITHOUT_SPACE')return reply({error:'Tu cuenta no tiene una empresa asignada. Contacta a IT.'},403,'auth.no_space');return reply({error:'Servicio temporalmente no disponible'},503,'auth.service_unavailable')}
}
