/** Explicit maintenance command, never run on page visits or a scheduled paid service.
 * npx --no-install tsx scripts/check-repair-guides.ts
 * HTTP success is not editorial validation. A reviewer must also inspect the content.
 */
import {repairGuideCatalog} from '../src/lib/repair-guide-catalog';
import {safeGuideUrl} from '../src/lib/repair-guides';
async function check(url:string){let current=url;for(let redirects=0;redirects<5;redirects++){if(!safeGuideUrl(current))return {ok:false,reason:'unsafe redirect'};const r=await fetch(current,{redirect:'manual',signal:AbortSignal.timeout(15000),headers:{'User-Agent':'ServicioExpress-LinkReview/1.0'}});if([301,302,303,307,308].includes(r.status)){const location=r.headers.get('location');await r.body?.cancel();if(!location)return {ok:false,reason:'missing redirect location'};current=new URL(location,current).toString();continue}await r.body?.cancel();return {ok:r.ok,status:r.status,finalUrl:current}}return {ok:false,reason:'redirect limit'}}
async function main(){let failed=false;for(const g of repairGuideCatalog){try{const result=await check(g.url);if(!result.ok)failed=true;console.log(JSON.stringify({id:g.id,checkedAt:new Date().toISOString(),...result}))}catch(e){failed=true;console.log(JSON.stringify({id:g.id,ok:false,reason:e instanceof Error?e.message:'request failed'}))}}if(failed)process.exitCode=1}
void main();
