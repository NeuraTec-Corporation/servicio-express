import {authorizedQuoteTotal} from '@/lib/workshop-operations';
import {canManage,orderVisible} from '@/lib/access';
import {NextResponse} from 'next/server';
import {authenticated,currentUser} from '@/lib/auth';
import {db,tenantId} from '@/lib/db';
import {ensureWorkshopSchema} from '@/lib/workshop-schema';
export const runtime='nodejs';export const dynamic='force-dynamic';
export async function GET(){const TENANT=await tenantId();
 if(!await authenticated())return new Response(null,{status:401});const user=(await currentUser())!;
 try{await ensureWorkshopSchema();const sql=db();const [orders,parts,quotes,events]=await Promise.all([
  sql`SELECT w.id,w.public_code,w.business_code,coalesce(f.received_at,w.created_at)::text AS created_at,w.created_at::text AS registered_at,b.name AS brand,m.name AS model,t.label AS technician,o.name AS office,f.stage,w.data->'workflow'->'schedule' AS schedule,
 coalesce((SELECT jsonb_agg(jsonb_build_object('id',i.id,'reported',i.reported,'diagnosis',i.diagnosis,'solution',i.solution,'confirmed',i.confirmed,'resolved',i.resolved) ORDER BY i.position) FROM order_issues i WHERE i.tenant_id=w.tenant_id AND i.order_id=w.id AND i.active),'[]') AS issues,
 coalesce((SELECT jsonb_agg(jsonb_build_object('id',r.id,'issue_id',r.issue_id,'description',r.description,'quantity',r.quantity,'unit_cost',r.unit_cost,'currency',r.currency,'source',r.source,'status',r.status,'batch_id',r.batch_id,'supplier_id',r.supplier_link_id,'received_quantity',r.received_quantity)) FROM order_part_requests r WHERE r.tenant_id=w.tenant_id AND r.order_id=w.id AND r.active),'[]') AS requests
 FROM work_orders w JOIN order_facts f ON f.tenant_id=w.tenant_id AND f.order_id=w.id LEFT JOIN device_brands b ON b.tenant_id=w.tenant_id AND b.id=w.brand_id LEFT JOIN device_models m ON m.tenant_id=w.tenant_id AND m.id=w.model_id LEFT JOIN dataset_offices o ON o.tenant_id=w.tenant_id AND o.id=w.office_id LEFT JOIN technician_resources t ON t.tenant_id=w.tenant_id AND t.id=w.technician_id WHERE w.tenant_id=${TENANT} LIMIT 2001`,
  sql`SELECT p.order_id,b.part,b.supplier,p.quantity,p.state,p.unit_cost::float8,p.currency FROM work_order_parts p JOIN stock_batches b ON b.id=p.batch_id AND b.tenant_id=p.tenant_id WHERE p.tenant_id=${TENANT} LIMIT 10001`,
  sql`SELECT DISTINCT ON(order_id) order_id,lines,issue_authorization,total::float8,currency,status FROM work_order_quotes WHERE tenant_id=${TENANT} ORDER BY order_id,revision DESC LIMIT 2001`,
  sql`SELECT id::text,order_id,action,detail,stage,paused,created_at::text FROM work_order_events WHERE tenant_id=${TENANT} ORDER BY created_at,id LIMIT 10001`,
 ]);if(orders.length>2000||parts.length>10000||quotes.length>2000||events.length>10000)return NextResponse.json({error:'El reporte requiere agregación por servidor antes de ampliar su volumen. No se muestran totales parciales.'},{status:422});const visible=orders.filter(o=>orderVisible(user,o)),ids=new Set(visible.map(o=>o.id));return NextResponse.json({orders:visible,parts:parts.filter(p=>ids.has(p.order_id)),quotes:quotes.filter(p=>ids.has(p.order_id)).map(q=>({...q,total:q.status==='approved'?authorizedQuoteTotal(q):Number(q.total)})),events:events.filter(p=>ids.has(p.order_id)),asOf:new Date().toISOString()})}catch{return NextResponse.json({error:'No se pudo cargar la analítica del taller'},{status:503})}
}
