import {chromium,firefox,webkit} from 'playwright';
import {spawn} from 'node:child_process';
import assert from 'node:assert/strict';
import {setTimeout as delay} from 'node:timers/promises';
const base='http://localhost:3110',server=spawn(process.execPath,['node_modules/next/dist/bin/next','start','-p','3110'],{stdio:'ignore'});
const engines=(process.env.LOGIN_ENGINES??'chromium,edge,firefox,webkit').split(',');
try{
 let ready=false;for(let i=0;i<90;i++){try{if((await fetch(base)).ok){ready=true;break}}catch{}await delay(500)}assert.ok(ready,'Login test server did not start');
 for(const name of engines){const engine={chromium,edge:chromium,firefox,webkit}[name];assert.ok(engine,'Unknown browser');const browser=await engine.launch({headless:true,...(name==='edge'?{channel:'msedge'}:{})});
  try{
   const context=await browser.newContext();await context.addInitScript(()=>{Object.defineProperty(window,'localStorage',{get(){throw new DOMException('Storage blocked','SecurityError')}})});
   const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.route('**/api/login',r=>r.fulfill({json:{ok:true},headers:{'x-request-id':'test-reference'}}));
   await page.route('**/api/me',r=>r.fulfill({status:401,json:{error:'session missing'}}));
   await page.goto(base);await page.locator('#code').fill('TEST001');await page.locator('#password').fill('test-password');await page.locator('form button.primary').click();
   await page.getByRole('alert').filter({hasText:'no se pudo conservar la sesión'}).waitFor();assert.equal(new URL(page.url()).search,'');assert.equal(await page.locator('form button.primary').isEnabled(),true);
   await page.getByLabel('Idioma / Language').selectOption('en');assert.equal(await page.locator('html').getAttribute('lang'),'en');await page.getByLabel('Idioma / Language').selectOption('es');
   await page.unroute('**/api/me');await page.route('**/api/me',r=>r.fulfill({json:{user:{code:'TEST001'}}}));
   await page.locator('form button.primary').click();await page.getByRole('alert').filter({hasText:'La sesión no llegó'}).waitFor();assert.equal(new URL(page.url()).search,'');assert.equal(await page.locator('form button.primary').isEnabled(),true);
   await page.unroute('**/api/login');await page.route('**/api/login',r=>r.fulfill({status:503,json:{error:'Servicio temporalmente no disponible'}}));await page.locator('#code').fill('TEST001');await page.locator('#password').fill('test-password');await page.locator('form button.primary').click();await page.getByRole('alert').filter({hasText:'Servicio temporalmente no disponible'}).waitFor();
   assert.deepEqual(errors,[]);await context.close();
   const plain=await browser.newContext({javaScriptEnabled:false});const native=await plain.newPage();
   await native.goto(base);assert.equal(await native.locator('form').getAttribute('method'),'post');assert.equal(await native.locator('form').getAttribute('action'),'/api/login');
   await native.locator('#code').fill('TESTONLY');await native.locator('#password').fill('not-a-real-password');const posted=native.waitForRequest(r=>new URL(r.url()).pathname==='/api/login');await native.locator('#password').press('Enter');assert.equal((await posted).method(),'POST');
   await native.waitForURL(u=>u.pathname==='/'&&u.searchParams.has('access_error'));await native.getByRole('alert').filter({hasText:/Servicio temporalmente no disponible|Acceso pendiente de configuración/}).waitFor();assert.equal(new URL(native.url()).searchParams.has('password'),false);assert.equal(new URL(native.url()).searchParams.has('code'),false);
   await native.goto(base+'/?code=TESTONLY&password=not-a-real-password');await native.waitForURL(base+'/');assert.equal(await native.locator('#code').inputValue(),'');await plain.close();
   console.log(JSON.stringify({browser:name,version:browser.version(),ok:true,checks:['blocked-storage','missing-session','navigation-guard','server-error','native-post-without-javascript','server-error-without-javascript','old-query-removed']}));
  }finally{await browser.close()}
 }
}finally{server.kill()}
