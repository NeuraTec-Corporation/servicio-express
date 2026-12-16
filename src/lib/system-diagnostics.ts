import {db} from './db';
export async function systemDiagnostics(tenant:string){
 const sql=db();const [[stock],[links],[backup],[signals],[usage],[relational]]=await Promise.all([
 sql`SELECT count(*) FILTER(WHERE on_hand<0 OR reserved<0 OR reserved>on_hand OR received_quantity>ordered_quantity)::int AS invalid_stock,count(*) FILTER(WHERE on_hand>0 AND NOT cost_known)::int AS unknown_cost,count(*) FILTER(WHERE on_hand>0 AND NOT inspected)::int AS unverified_stock FROM stock_batches WHERE tenant_id=${tenant} AND NOT cancelled`,
 sql`SELECT count(*)::int AS orphan_parts FROM work_order_parts p LEFT JOIN work_orders w ON w.id=p.order_id AND w.tenant_id=p.tenant_id LEFT JOIN stock_batches b ON b.id=p.batch_id AND b.tenant_id=p.tenant_id WHERE p.tenant_id=${tenant} AND (w.id IS NULL OR b.id IS NULL)`,
 sql`SELECT max(verified_at)::text AS verified_at,count(*) FILTER(WHERE status='pending' AND created_at<now()-interval '15 minutes')::int AS stale_pending,count(*) FILTER(WHERE status='copied')::int AS waiting_cloud FROM external_backups WHERE tenant_id=${tenant}`,
 sql`SELECT coalesce(sum(occurrences) FILTER(WHERE last_seen>now()-interval '24 hours'),0)::int AS recent_errors FROM operational_signals WHERE tenant_id=${tenant}`,
 sql`SELECT (SELECT count(*)::int FROM work_orders WHERE tenant_id=${tenant}) AS orders,(SELECT count(*)::int FROM stock_batches WHERE tenant_id=${tenant}) AS batches,(SELECT coalesce(sum(octet_length(original)),0)::float8 FROM work_order_media WHERE tenant_id=${tenant}) AS evidence_bytes`,
 sql`SELECT NOT r.rolsuper AND NOT r.rolbypassrls AND NOT r.rolcreatedb AND NOT r.rolcreaterole AND current_user<>pg_get_userbyid(c.relowner) AS restricted_runtime,(SELECT count(*)::int FROM work_orders w LEFT JOIN order_facts f ON f.tenant_id=w.tenant_id AND f.order_id=w.id WHERE w.tenant_id=${tenant} AND f.order_id IS NULL) AS missing_facts FROM pg_roles r JOIN pg_class c ON c.relname='work_orders' AND c.relnamespace='public'::regnamespace WHERE r.rolname=current_user`
 ]);
 const checks=[
 {key:'relational_runtime',level:relational?.restricted_runtime?'ok':'critical',count:relational?.restricted_runtime?0:1,es:'Conexión restringida y aislamiento de empresas',en:'Restricted connection and company isolation'},
 {key:'relational_facts',level:relational?.missing_facts?'critical':'ok',count:relational?.missing_facts??0,es:'Correspondencia de órdenes y datos normalizados',en:'Order and normalized fact consistency'},
 {key:'stock_integrity',level:stock.invalid_stock?'critical':'ok',count:stock.invalid_stock,es:'Integridad de existencias y reservas',en:'Stock and reservation integrity'},
 {key:'part_links',level:links.orphan_parts?'critical':'ok',count:links.orphan_parts,es:'Vínculos de piezas, lotes y órdenes',en:'Part, batch and order links'},
 {key:'unknown_cost',level:stock.unknown_cost?'warning':'ok',count:stock.unknown_cost,es:'Piezas sin costo confirmado',en:'Parts without confirmed cost'},
 {key:'inspection',level:stock.unverified_stock?'warning':'ok',count:stock.unverified_stock,es:'Piezas pendientes de inspección',en:'Parts awaiting inspection'},
 {key:'external_backup',level:!backup.verified_at||Date.now()-Date.parse(backup.verified_at)>26*3600000?'critical':'ok',count:backup.waiting_cloud,es:'Respaldo externo verificado en las últimas 26 horas',en:'External backup verified within 26 hours'},
 {key:'pending_backup',level:backup.stale_pending?'warning':'ok',count:backup.stale_pending,es:'Solicitudes de respaldo demoradas',en:'Delayed backup requests'},
 {key:'reported_errors',level:signals.recent_errors?'warning':'ok',count:signals.recent_errors,es:'Fallos reportados en las últimas 24 horas',en:'Reported errors within 24 hours'},
 {key:'evidence_capacity',level:usage.evidence_bytes>80*1024*1024?'warning':'ok',count:usage.evidence_bytes,es:'Almacenamiento de evidencias · bytes',en:'Evidence storage · bytes'},
 {key:'query_capacity',level:usage.orders>1600||usage.batches>1600?'warning':'ok',count:Math.max(usage.orders,usage.batches),es:'Capacidad de consultas actuales',en:'Current query capacity'}
 ];return {asOf:new Date().toISOString(),checks,usage,backup_verified_at:backup.verified_at,status:checks.some(c=>c.level==='critical')?'attention':checks.some(c=>c.level==='warning')?'warning':'ok',coverage:'Deterministic application/data checks; not an assertion that every possible fault was tested.'};
}
export async function recordDailyDiagnostics(){const sql=db();const [w]=await sql`SELECT active_tenant FROM client_spaces w WHERE NOT EXISTS(SELECT 1 FROM daily_health_reports h WHERE h.tenant_id=w.active_tenant AND h.day=(now() AT TIME ZONE 'America/New_York')::date) ORDER BY created_at LIMIT 1`;if(!w)return;const report=await systemDiagnostics(w.active_tenant);await sql`INSERT INTO daily_health_reports(tenant_id,day,report) VALUES(${w.active_tenant},(now() AT TIME ZONE 'America/New_York')::date,${sql.json(report)}) ON CONFLICT DO NOTHING`;}
