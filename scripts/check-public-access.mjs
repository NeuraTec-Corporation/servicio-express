import assert from 'node:assert/strict';
const base='https://servicio-express-eta.vercel.app';
const get=path=>fetch(base+path,{redirect:'manual',cache:'no-store',signal:AbortSignal.timeout(25000)});
const home=await get('/');assert.equal(home.status,200,'Official link did not serve the application');const html=await home.text();assert.ok(html.includes('name="code"')&&html.includes('Servicio Express'),'Application sign-in not found; check protection or alias');
const health=await get('/api/health');assert.equal(health.status,200,'Readiness check failed');const status=await health.json();assert.equal(status.status,'ok');
const readiness=await get('/api/health?readiness=1');assert.equal(readiness.status,200,'Live-company external backup readiness failed');
const privateRoute=await get('/api/me');assert.equal(privateRoute.status,401,'Anonymous session must be rejected');assert.match(privateRoute.headers.get('cache-control')??'',/no-store/);
console.log(JSON.stringify({ok:true,url:base,version:status.version,checks:['public-sign-in','database-readiness','anonymous-api-denied','live-backup-readiness'],at:new Date().toISOString()}));
