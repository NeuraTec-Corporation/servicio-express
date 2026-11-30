import {test} from 'node:test';
import assert from 'node:assert/strict';
import {loginWithSession,LoginFailure} from '../src/lib/login-client';
function form(){const f=new FormData();f.set('code',' test001 ');f.set('password','test-password');return f}
function fixture(responses:Response[]){const calls:{url:string;options?:RequestInit}[]=[];const fetcher=(async(url,options)=>{calls.push({url:String(url),options});return responses.shift()!}) as typeof fetch;return {calls,fetcher}}
test('login requires a matching usable session and explicitly bypasses caches',async()=>{
 const f=fixture([Response.json({ok:true}),Response.json({user:{code:'TEST001'}})]);await loginWithSession(form(),f);
 assert.deepEqual(f.calls.map(c=>c.url),['/api/login','/api/me']);assert.ok(f.calls.every(c=>c.options?.credentials==='same-origin'&&c.options?.cache==='no-store'));
});
test('accepted credentials without a session explain the failure instead of navigating',async()=>{
 const f=fixture([Response.json({ok:true},{headers:{'x-request-id':'safe-reference'}}),Response.json({error:'session'},{status:401})]);
 await assert.rejects(loginWithSession(form(),f),(e:unknown)=>e instanceof LoginFailure&&e.code==='SESSION'&&e.reference==='safe-reference');
});
test('wrong credentials, unavailable service, HTML protection page and another account remain distinct',async()=>{
 for(const [responses,code] of [
  [[Response.json({error:'Cuenta o clave incorrecta'},{status:401})],'HTTP_401'],
  [[Response.json({ok:true}),Response.json({error:'unavailable'},{status:503})],'SESSION_SERVICE'],
  [[new Response('<html>Sign in</html>')],'RESPONSE'],
  [[Response.json({ok:true}),Response.json({user:{code:'OTHER'}})],'SESSION_MISMATCH'],
 ] as [Response[],string][]){await assert.rejects(loginWithSession(form(),fixture(responses)),(e:unknown)=>e instanceof LoginFailure&&e.code===code)}
});
test('hanging login is aborted and becomes an actionable timeout',async()=>{
 const fetcher=((_:unknown,options:RequestInit)=>new Promise((_,reject)=>options.signal!.addEventListener('abort',()=>reject(new Error('aborted'))))) as typeof fetch;
 await assert.rejects(loginWithSession(form(),{fetcher,timeoutMs:5}),(e:unknown)=>e instanceof LoginFailure&&e.code==='TIMEOUT');
});
