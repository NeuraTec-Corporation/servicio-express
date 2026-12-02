import {db} from '@/lib/db';
import {canUse} from '@/lib/permissions';
import {currentUser} from '@/lib/auth';import {systemDiagnostics} from '@/lib/system-diagnostics';
export const dynamic='force-dynamic';export const runtime='nodejs';
export async function GET(){const u=await currentUser();if(!u||u.must_change||(!canUse(u,'system.diagnostics')||!canUse(u,'scope.all_offices')||!canUse(u,'inventory.read')||!canUse(u,'workshop.read')))return new Response(null,{status:403});try{const report=await systemDiagnostics(u.tenant_id!),history=await db()`SELECT day::text,report->>'status' AS status,report->'usage'->>'orders' AS orders,report->'usage'->>'batches' AS batches FROM daily_health_reports WHERE tenant_id=${u.tenant_id!} ORDER BY day DESC LIMIT 14`;return Response.json({...report,history},{headers:{'Cache-Control':'private, no-store'}})}catch{return Response.json({error:'No se pudo completar el diagnóstico. No se modificaron datos.'},{status:503})}}
