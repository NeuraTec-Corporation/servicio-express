import {createHash,randomUUID} from 'node:crypto';

import {z} from 'zod';

import {currentUser,sameOrigin} from '@/lib/auth';

import {db,tenantId} from '@/lib/db';

import {ensureWorkshopSchema} from '@/lib/workshop-schema';

import {orderVisible} from '@/lib/access';

import {canUse} from '@/lib/permissions';

import {technicalCaseSchema,economicSchema,feedbackSchema,evaluateEconomics,effectiveProfit,localPrediagnosis,acceptanceCase,type TechnicalCase} from '@/lib/workshop-intelligence';

export const runtime='nodejs';export const dynamic='force-dynamic';

const txt=z.string().trim().max(4000),querySchema=z.object({brand:z.string().max(160),model:z.string().max(160),symptoms:txt,background:txt});

const assessmentSchema=z.object({query:querySchema,economics:economicSchema,scope:txt.min(1),exclusions:txt.min(1),risks:txt.min(1),conditions:txt.min(1)});

const inputSchema=z.discriminatedUnion('action',[

 z.object({action:z.literal('case'),source_key:z.string().trim().min(1).max(200),content:technicalCaseSchema,anonymization_confirmed:z.literal(true)}),

 z.object({action:z.literal('archive'),id:z.uuid(),version:z.number().int().positive()}),
 z.object({action:z.literal('review'),id:z.uuid(),version:z.number().int().positive(),anonymization_confirmed:z.literal(true)}),

 z.object({action:z.literal('assess'),query:querySchema,economics:economicSchema}),

 z.object({action:z.literal('save'),order_id:z.uuid(),version:z.number().int().min(0),assessment:assessmentSchema}),

 z.object({action:z.literal('response'),order_id:z.uuid(),version:z.number().int().positive(),quote_id:z.uuid(),status:z.enum(['approved','declined']),channel:z.enum(['onsite','phone','sms','whatsapp']),respondent:z.string().trim().min(1).max(160),evidence:z.string().trim().min(8).max(2000)}),

 z.object({action:z.literal('feedback'),order_id:z.uuid(),version:z.number().int().positive(),feedback:feedbackSchema}),

 z.object({action:z.literal('proforma'),order_id:z.uuid(),version:z.number().int().positive(),request_id:z.uuid(),scenario:z.enum(['favorable','intermediate','unfavorable'])})

]);

class Invalid extends Error{constructor(message:string,public status=400){super(message)}}

export async function GET(request:Request){const user=await currentUser();if(!user)return new Response(null,{status:401});if(!canUse(user,'knowledge.read'))return new Response(null,{status:403});try{await ensureWorkshopSchema();const tenant=await tenantId(),sql=db();const cases=await sql`SELECT id,source_key,content,review_state,version,reviewed_by,reviewed_at::text FROM technical_cases WHERE tenant_id=${tenant} ORDER BY created_at DESC LIMIT 201`;if(cases.length>200)throw new Invalid('Acota o archiva casos antes de superar 200 fichas del piloto.',422);const id=new URL(request.url).searchParams.get('order_id');let assessment=null;if(id){if(!z.uuid().safeParse(id).success)throw new Invalid('Orden inválida');const [o]=await sql`SELECT data FROM work_orders WHERE tenant_id=${tenant} AND id=${id}`;if(!o||!orderVisible(user,o.data))throw new Invalid('Orden no disponible',404);[assessment]=await sql`SELECT id,order_id,content,version,quote_id FROM workshop_assessments WHERE tenant_id=${tenant} AND order_id=${id}`;}return Response.json({cases,assessment:assessment??null,acceptance_case:acceptanceCase,capabilities:{manage:canUse(user,'knowledge.manage'),assess:canUse(user,'knowledge.assess')},provider:'local-reviewed-retrieval-v1'});}catch(e){return Response.json({error:e instanceof Invalid?e.message:'No se pudo consultar conocimiento técnico'},{status:e instanceof Invalid?e.status:503});}}

export async function POST(request:Request){const user=await currentUser();if(!user)return new Response(null,{status:401});if(!sameOrigin(request)||!canUse(user,'knowledge.read'))return new Response(null,{status:403});try{const input=inputSchema.parse(await request.json()),manage=['case','review','archive'].includes(input.action);if(!canUse(user,manage?'knowledge.manage':'knowledge.assess'))return new Response(null,{status:403});await ensureWorkshopSchema();const tenant=await tenantId(),digest=createHash('sha256').update(JSON.stringify(input)).digest('hex');const result=await db().begin(async sql=>{await sql`SELECT pg_advisory_xact_lock(812623)`;await sql`SELECT pg_advisory_xact_lock(812624)`;

 const audit=async(action:string,id:string,detail:unknown)=>{await sql`INSERT INTO audit_events(tenant_id,actor,action,entity_id,detail) VALUES(${tenant},${user.code},${action},${id},${sql.json(detail as never)})`;};

 if(input.action==='case'){const [size]=await sql`SELECT count(*)::int AS n FROM technical_cases WHERE tenant_id=${tenant}`;if(size.n>=200)throw new Invalid('Se requiere paginación antes de incorporar más de 200 fichas.',422);const id=randomUUID();const [exists]=await sql`SELECT id FROM technical_cases WHERE tenant_id=${tenant} AND source_key=${input.source_key}`;if(exists)throw new Invalid('La fuente ya fue incorporada. No se duplicó.',409);await sql`INSERT INTO technical_cases(id,tenant_id,source_key,content) VALUES(${id},${tenant},${input.source_key},${sql.json(input.content)})`;await audit('technical_case_draft',id,{source_key:input.source_key});return {ok:true,id};}

 if(input.action==='archive'){const rows=await sql`UPDATE technical_cases SET review_state='archived',version=version+1 WHERE tenant_id=${tenant} AND id=${input.id} AND version=${input.version} RETURNING id`;if(!rows.length)throw new Invalid('La ficha cambió o no está disponible.',409);await audit('technical_case_archived',input.id,{version:input.version});return {ok:true};}
 if(input.action==='review'){const [before]=await sql`SELECT * FROM technical_cases WHERE tenant_id=${tenant} AND id=${input.id} FOR UPDATE`;if(!before)throw new Invalid('Caso no disponible',404);if(before.version!==input.version)throw new Invalid('El caso cambió; actualiza.',409);technicalCaseSchema.parse(before.content);await sql`UPDATE technical_cases SET review_state='reviewed',reviewed_by=${user.code},reviewed_at=now(),version=version+1 WHERE tenant_id=${tenant} AND id=${input.id}`;await audit('technical_case_reviewed',input.id,{previous:before.review_state,version:before.version});return {ok:true};}

 const cases=await sql`SELECT id,content,review_state,version FROM technical_cases WHERE tenant_id=${tenant} AND review_state='reviewed' LIMIT 201`;if(cases.length>200)throw new Invalid('Se requiere paginación de conocimiento',422);

 const similar=(q:z.infer<typeof querySchema>)=>localPrediagnosis.suggest(cases.map(c=>({id:String(c.id),version:Number(c.version),review_state:String(c.review_state),content:technicalCaseSchema.parse(c.content)})),q);

 if(input.action==='assess')return {matches:similar(input.query),scenarios:evaluateEconomics(input.economics),root_cause:null,human_validation_required:true};

 if(!canUse(user,'workshop.read'))throw new Invalid('Sin acceso al taller.',403);

 const [order]=await sql`SELECT * FROM work_orders WHERE tenant_id=${tenant} AND id=${input.order_id} FOR UPDATE`;if(!order||!orderVisible(user,order.data))throw new Invalid('Orden no disponible',404);

 const [before]=await sql`SELECT * FROM workshop_assessments WHERE tenant_id=${tenant} AND order_id=${order.id} FOR UPDATE`;

 if(input.action==='save'){if((before?.version??0)!==input.version)throw new Invalid('La evaluación cambió; actualiza.',409);const id=before?.id??randomUUID(),matches=similar(input.assessment.query),content={...input.assessment,matches:matches.map(m=>({id:m.id,version:m.version,diagnostic_status:m.content.diagnostic_status,content:m.content})),feedback:before?.content.feedback??null};if(before)await sql`UPDATE workshop_assessments SET content=${sql.json(content)},version=version+1,quote_id=null,updated_at=now() WHERE tenant_id=${tenant} AND id=${id}`;else await sql`INSERT INTO workshop_assessments(id,tenant_id,order_id,content) VALUES(${id},${tenant},${order.id},${sql.json(content)})`;await audit('technical_assessment_saved',order.id,{version:before?.version??0});return {ok:true};}

 if(!before||before.version!==input.version)throw new Invalid('Actualiza la evaluación guardada.',409);

 if(input.action==='response'){const [q]=await sql`SELECT proposal FROM work_order_quotes WHERE tenant_id=${tenant} AND order_id=${order.id} AND id=${input.quote_id} FOR UPDATE`;if(!q?.proposal?.preliminary||before.quote_id!==input.quote_id)throw new Invalid('Proforma no vigente',409);if(q.proposal.response)throw new Invalid('Respuesta ya registrada; crea otra versión para cambiar alcance.',409);await sql`UPDATE work_order_quotes SET proposal=${sql.json({...q.proposal,response:{status:input.status,channel:input.channel,respondent:input.respondent,evidence:input.evidence,at:new Date().toISOString()}})} WHERE tenant_id=${tenant} AND id=${input.quote_id}`;await audit('preliminary_response',order.id,{quote_id:input.quote_id,status:input.status});return {ok:true};}

 if(input.action==='feedback'){if(input.feedback.currency!==before.content.economics.currency)throw new Invalid('No mezcles monedas entre evaluación y resultado; no hay conversión automática.');const content={...before.content,feedback:{...input.feedback,profit:effectiveProfit(input.feedback)}};await sql`UPDATE workshop_assessments SET content=${sql.json(content)},version=version+1,updated_at=now() WHERE tenant_id=${tenant} AND id=${before.id}`;await audit('technical_feedback',order.id,{outcome:input.feedback.outcome});return {ok:true};}

 const [command]=await sql`SELECT digest FROM workshop_commands WHERE tenant_id=${tenant} AND id=${input.request_id}`;if(command){if(command.digest!==digest)throw new Invalid('Reintento con contenido distinto.',409);return {ok:true,replayed:true};}

 if(['front_desk','delivered'].includes(order.data.stage))throw new Invalid('No se cotiza una orden entregada.');if(before.quote_id)throw new Invalid('Esta evaluación ya tiene proforma; cambia y guarda la evaluación para otra versión.',409);

 const a=assessmentSchema.parse(before.content),scenario=evaluateEconomics(a.economics).find(s=>s.name===input.scenario)!;if(scenario.price===null||scenario.cost===null)throw new Invalid('Completa los costos; no se inventan importes desconocidos.');if(scenario.warnings.includes('customer_budget'))throw new Invalid('El escenario supera el máximo del cliente. Revisa alcance antes de emitir.');

 const [latest]=await sql`SELECT id,revision,currency,status,total,proposal FROM work_order_quotes WHERE tenant_id=${tenant} AND order_id=${order.id} ORDER BY revision DESC LIMIT 1`;if(latest&&!latest.proposal)throw new Invalid('Existe presupuesto operativo. No se sustituye con una proforma preliminar.',409);if(latest&&latest.currency!==a.economics.currency)throw new Invalid('Conserva la moneda de los presupuestos.');

 const id=randomUUID(),revision=(latest?.revision??0)+1;const lines=[{description:'Diagnóstico y mano de obra / Diagnosis and labor · '+a.scope.slice(0,80),kind:'labor',quantity:1,unit_cost:Math.round(a.economics.internal_hour!*scenario.minutes!/60*100)/100,markup_type:'fixed',markup_value:Math.round((scenario.price-scenario.cost)*100)/100},{description:'Repuestos preliminares / Preliminary parts',kind:'part',quantity:1,unit_cost:scenario.parts!,markup_type:'fixed',markup_value:0},{description:'Consumibles / Consumables',kind:'labor',quantity:1,unit_cost:scenario.consumables!,markup_type:'fixed',markup_value:0},{description:'Servicios especializados y gastos directos / Specialized services and direct costs',kind:'labor',quantity:1,unit_cost:scenario.direct!,markup_type:'fixed',markup_value:0}];const proposal={preliminary:true,assessment_id:before.id,assessment_version:before.version,scenario:input.scenario,...a,calculated:scenario,authorization:'pending',root_cause:null};await sql`INSERT INTO work_order_quotes(id,tenant_id,order_id,revision,currency,lines,total,proposal) VALUES(${id},${tenant},${order.id},${revision},${a.economics.currency},${sql.json(lines)},${scenario.price},${sql.json(proposal)})`;await sql`UPDATE workshop_assessments SET quote_id=${id} WHERE tenant_id=${tenant} AND id=${before.id}`;await sql`INSERT INTO workshop_commands(id,tenant_id,digest) VALUES(${input.request_id},${tenant},${digest})`;await audit('preliminary_proforma',order.id,{quote_id:id,revision});return {ok:true,quote_id:id,revision};

 });return Response.json(result);}catch(e){return Response.json({error:e instanceof Invalid?e.message:e instanceof z.ZodError?'Revisa campos, importes y estado del diagnóstico.':'No se pudo guardar la ampliación técnica'},{status:e instanceof Invalid?e.status:e instanceof z.ZodError?400:503});}}

