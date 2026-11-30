import {NextRequest,NextResponse} from 'next/server';
import {userFromToken,sameOrigin} from './lib/auth';
import {routeAllowed} from './lib/access';
import {accessReplyFactory} from './lib/access-response';
export async function proxy(request:NextRequest){
 const path=request.nextUrl.pathname;
 if(path==='/'){
  if(request.nextUrl.searchParams.has('code')||request.nextUrl.searchParams.has('password')){
   const response=NextResponse.redirect(new URL('/',request.url),303);response.headers.set('Referrer-Policy','no-referrer');response.headers.set('Cache-Control','private, no-store');return response;
  }
  return NextResponse.next();
 }
 if(path==='/api/health'&&(request.method==='GET'||request.method==='HEAD'))return NextResponse.next();
 if(path==='/api/backups/agent')return NextResponse.next();
 if(['/api/login','/api/logout'].includes(path))return NextResponse.next();
 const reply=accessReplyFactory();
 try{
  const user=await userFromToken(request.cookies.get('se_session')?.value??'');
  if(!user)return reply({error:'Inicia sesión con tu cuenta.'},401);
  if(!['GET','HEAD','OPTIONS'].includes(request.method)&&!sameOrigin(request))return new Response(null,{status:403});
  if(path==='/api/me'||path==='/api/password')return NextResponse.next();
  if(user.must_change)return NextResponse.json({error:'Cambia tu clave inicial para continuar.'},{status:403});
  let action='';if(path==='/api/workshop/operations'&&request.method==='POST'){try{action=(await request.clone().json()).action}catch{return new Response(null,{status:400})}}
  if(!routeAllowed(user.role,path,request.method,action))return NextResponse.json({error:'Tu perfil no permite esta operación.'},{status:403});
  return NextResponse.next();
 }catch{return reply({error:'No se pudo comprobar el acceso.'},503,'auth.session_check_failed')}
}
export const config={matcher:['/','/api/:path*']};
