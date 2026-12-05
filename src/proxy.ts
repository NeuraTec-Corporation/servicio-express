import {canUse,routePermission} from './lib/permissions';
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
  const scope=request.headers.get('x-se-space');const expected=`${user.workspace_id}:${user.tenant_id}:${user.workspace_revision}`;
  if(scope&&scope!==expected||!['GET','HEAD','OPTIONS'].includes(request.method)&&!scope)return reply({error:'El espacio activo cambió. Recarga antes de continuar.'},409,'space.context_changed');
  if(path==='/api/admin/reset'&&user.role!=='it')return reply({error:'El borrado definitivo está reservado a IT. Usa Espacios y datos para iniciar una versión vacía conservando la anterior.'},403);
  if(path==='/api/workshop/v2'&&request.method==='POST'&&user.workspace_phase==='live'&&user.role!=='it'){const body=await request.clone().json();if(body.payload?.demo===true)return reply({error:'La demostración está deshabilitada en operación real.'},403)}
  let action='';if(['/api/workshop/operations','/api/workshop/v2','/api/workshop/intelligence'].includes(path)&&request.method==='POST'){try{action=(await request.clone().json()).action}catch{return new Response(null,{status:400})}}
  if(request.method==='DELETE'&&!routeAllowed(user.role,path,request.method,action))return reply({error:'Administración requerida para eliminar registros.'},403,'access.delete_denied');
  if(path==='/api/workshop/operations'&&request.method==='GET'&&!request.nextUrl.searchParams.has('orderId'))action='inventory';
  const permission=routePermission(path,request.method,action);
  if(path==='/api/workshop/operations'&&request.method==='GET'&&!request.nextUrl.searchParams.has('orderId')&&!canUse(user,'inventory.read'))return reply({error:'No tienes acceso al inventario.'},403,'access.inventory_denied');
  if(permission&&!canUse(user,permission))return reply({error:'No tienes permiso para esta acción en la empresa activa.'},403,'access.permission_denied');
  if(path==='/api/company-admin'||path==='/api/system-status')return NextResponse.next();
  if(!permission&&!routeAllowed(user.role,path,request.method,action))return NextResponse.json({error:'Tu perfil no permite esta operación.'},{status:403});
  return NextResponse.next();
 }catch{return reply({error:'No se pudo comprobar el acceso.'},503,'auth.session_check_failed')}
}
export const config={matcher:['/','/api/:path*']};
