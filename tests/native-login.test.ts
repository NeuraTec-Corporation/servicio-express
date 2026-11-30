import {test} from 'node:test';
import assert from 'node:assert/strict';
import {loginReplyFactory} from '../src/lib/access-response';
import {loginFeedback} from '../src/lib/login-feedback';
const request=(accept:string)=>new Request('https://example.test/api/login',{method:'POST',headers:{accept}});
test('native success redirects with no credential query and keeps private response headers',()=>{
 const response=loginReplyFactory(request('text/html'))({ok:true});
 assert.equal(response.status,303);const url=new URL(response.headers.get('location')!);assert.equal(url.pathname,'/');assert.deepEqual([...url.searchParams.keys()],['access_check']);assert.match(response.headers.get('cache-control')!,/no-store/);
 response.cookies.set('se_session','opaque',{httpOnly:true,sameSite:'lax',secure:true});assert.match(response.headers.get('set-cookie')!,/HttpOnly/);
});
test('native error uses finite server feedback while fetch still receives JSON',async()=>{
 const redirect=loginReplyFactory(request('text/html'))({error:'untrusted body must not become a query'},401,'auth.credentials_rejected');const url=new URL(redirect.headers.get('location')!);assert.equal(url.searchParams.get('access_error'),'credentials');assert.equal(url.searchParams.has('error'),false);assert.equal(loginFeedback(Object.fromEntries(url.searchParams)).error,'Cuenta o clave incorrecta');
 const json=loginReplyFactory(request('*/*'))({error:'Cuenta o clave incorrecta'},401);assert.equal(json.status,401);assert.equal((await json.json()).error,'Cuenta o clave incorrecta');
 assert.equal(loginFeedback({access_error:'<script>bad</script>',access_ref:'not-an-id'}).error,'');assert.equal(loginFeedback({access_check:'1'}).error.includes('no se pudo conservar la sesión'),true);
});
