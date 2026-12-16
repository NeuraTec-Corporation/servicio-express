import {cookies} from 'next/headers';
import {createHmac,randomBytes,scryptSync,timingSafeEqual} from 'node:crypto';
import {randomUUID} from 'node:crypto';
import {db,TENANT} from './db';
import type {Account} from './access';
export function passwordMatches(password:string,stored:string){try{const [salt,hash]=stored.split(':');const actual=scryptSync(password,salt,64);const expected=Buffer.from(hash,'hex');return expected.length===actual.length&&timingSafeEqual(actual,expected)}catch{return false}}
export function sessionToken(identity?:{uid:string;sid:string}){const payload=Buffer.from(JSON.stringify({exp:Date.now()+8*3600000,nonce:randomBytes(16).toString('hex'),...identity})).toString('base64url');return payload+'.'+createHmac('sha256',secret()).update(payload).digest('base64url')}
function secret(){const s=process.env.AUTH_SECRET;if(!s||s.length<32)throw new Error('Acceso pendiente de configuración');return s}
export function validToken(token:string){try{const [p,s]=token.split('.');const expected=createHmac('sha256',secret()).update(p).digest();const received=Buffer.from(s,'base64url');if(expected.length!==received.length||!timingSafeEqual(expected,received))return false;const data=JSON.parse(Buffer.from(p,'base64url').toString());return Number.isFinite(data.exp)&&data.exp>Date.now()&&data.exp<Date.now()+9*3600000}catch{return false}}
export async function userFromToken(token:string):Promise<Account|null>{
 if(!validToken(token))return null;const p=JSON.parse(Buffer.from(token.split('.')[0],'base64url').toString());
 if(typeof p.uid!=='string'||typeof p.sid!=='string'||!/^[-a-f0-9]{36}$/.test(p.uid)||!/^[-a-f0-9]{36}$/.test(p.sid))return null;
 // Login initializes accounts; session checks must not execute filesystem migrations in Proxy.
 const [u]=await db()`SELECT u.id,u.code,CASE WHEN u.role='it' THEN 'it' ELSE coalesce(p.base_role,m.role) END AS role,u.display_name,CASE WHEN u.role='it' THEN u.office ELSE m.office END AS office,u.active,u.must_change,u.session_epoch,EXISTS(SELECT 1 FROM group_owners g WHERE g.user_id=u.id) AS can_admin_companies,w.group_id,m.offices,coalesce((SELECT jsonb_object_agg(ep.permission,ep.allowed) FROM analytics_effective_permissions ep WHERE ep.space_id=m.space_id AND ep.user_id=m.user_id),'{}'::jsonb) AS permissions,s.id AS session_id,w.id AS workspace_id,w.active_tenant AS tenant_id,w.name AS workspace_name,ci.code AS company_code,dw.dataset_code,w.phase AS workspace_phase,w.kind AS workspace_kind,w.content_kind AS workspace_content,w.revision AS workspace_revision FROM app_users u JOIN app_sessions s ON s.user_id=u.id AND s.tenant_id=u.tenant_id JOIN client_spaces w ON w.id=s.space_id JOIN company_identifiers ci ON ci.company_id=w.id JOIN dataset_ownership dw ON dw.tenant_id=w.active_tenant LEFT JOIN space_members m ON m.space_id=w.id AND m.user_id=u.id LEFT JOIN permission_profiles p ON p.space_id=m.space_id AND p.id=m.profile_id WHERE u.tenant_id=${TENANT} AND u.id=${p.uid} AND s.id=${p.sid} AND s.expires_at>now() AND s.epoch=u.session_epoch AND u.active=true AND (u.role='it' OR m.user_id IS NOT NULL)`;
 return u?u as Account:null;
}
export async function currentUser(){return userFromToken((await cookies()).get('se_session')?.value??'')}
export async function authenticated(){const u=await currentUser();return !!u&&!u.must_change}
export async function issueSession(u:Account){const sid=randomUUID();const [space]=await db()`SELECT w.id FROM client_spaces w LEFT JOIN space_members m ON m.space_id=w.id AND m.user_id=${u.id} WHERE (${u.role}='it' OR m.user_id IS NOT NULL) ORDER BY (w.id=${u.workspace_id??TENANT}) DESC,w.created_at LIMIT 1`;if(!space)throw new Error('ACCOUNT_WITHOUT_SPACE');await db()`INSERT INTO app_sessions(id,tenant_id,user_id,epoch,space_id,expires_at) VALUES(${sid},${TENANT},${u.id},${u.session_epoch},${space.id},now()+interval '8 hours')`;return sessionToken({uid:u.id,sid})}
export async function requireAuth(){if(!await authenticated())throw new Error('UNAUTHORIZED')}
export function sameOrigin(request:Request){const origin=request.headers.get('origin');return !!origin&&origin===new URL(request.url).origin}
