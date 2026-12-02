import {createHash} from 'node:crypto';
import {getVercelOidcToken} from '@vercel/oidc';
import {db,TENANT} from './db';

const MAX_BYTES=128*1024*1024;
type Backup={id:string;sha256:string;bytes:string|number};
type DriveFile={id:string;name:string;size?:string;parents?:string[];trashed?:boolean};
let cachedToken:{value:string;expires:number}|undefined;
export function driveVerificationConfigured(){return !!process.env.SE_BACKUP_WIF_PROVIDER&&!!process.env.SE_BACKUP_DRIVE_SERVICE_ACCOUNT}
async function readerToken(){
 if(cachedToken&&cachedToken.expires>Date.now()+60000)return cachedToken.value;
 const provider=process.env.SE_BACKUP_WIF_PROVIDER??'',account=process.env.SE_BACKUP_DRIVE_SERVICE_ACCOUNT??'';
 if(!/^\/\/iam\.googleapis\.com\/projects\/\d+\/locations\/global\/workloadIdentityPools\/[a-z0-9-]+\/providers\/[a-z0-9-]+$/.test(provider)||!/^se-backup-verifier@[a-z0-9-]+\.iam\.gserviceaccount\.com$/.test(account))throw new Error('drive_credentials');
 const assertion=await getVercelOidcToken();
 const exchange=await fetch('https://sts.googleapis.com/v1/token',{method:'POST',body:new URLSearchParams({grant_type:'urn:ietf:params:oauth:grant-type:token-exchange',audience:provider,requested_token_type:'urn:ietf:params:oauth:token-type:access_token',scope:'https://www.googleapis.com/auth/cloud-platform',subject_token_type:'urn:ietf:params:oauth:token-type:jwt',subject_token:assertion}),signal:AbortSignal.timeout(10000),cache:'no-store'});
 if(!exchange.ok)throw new Error('drive_federation');const federated=await exchange.json();if(typeof federated.access_token!=='string')throw new Error('drive_federation');
 const r=await fetch(`https://iamcredentials.googleapis.com/v1/projects/-/serviceAccounts/${account}:generateAccessToken`,{method:'POST',headers:{Authorization:'Bearer '+federated.access_token,'Content-Type':'application/json'},body:JSON.stringify({scope:['https://www.googleapis.com/auth/drive.readonly'],lifetime:'3600s'}),signal:AbortSignal.timeout(10000),cache:'no-store'});
 if(!r.ok)throw new Error('drive_impersonation');const j=await r.json();if(typeof j.accessToken!=='string'||!Number.isFinite(Date.parse(j.expireTime)))throw new Error('drive_authorization');
 cachedToken={value:j.accessToken,expires:Date.parse(j.expireTime)};return cachedToken.value;
}
// A provider-side metadata checksum alone is not treated as a download verification.
export async function verifyRemoteBackup(backup:Backup,folder:string,token:string,fetcher:typeof fetch=fetch):Promise<string>{
 if(!/^[a-f0-9-]{36}$/.test(backup.id)||!/^[a-f0-9]{64}$/.test(backup.sha256)||!Number.isSafeInteger(Number(backup.bytes))||Number(backup.bytes)<49||Number(backup.bytes)>MAX_BYTES||!/^[A-Za-z0-9_-]{10,160}$/.test(folder))throw new Error('drive_invalid_backup');
 const filename=`servicio-express-${backup.id}.sebackup`;
 const url=new URL('https://www.googleapis.com/drive/v3/files');url.searchParams.set('q',`'${folder}' in parents and name = '${filename}' and trashed = false`);url.searchParams.set('fields','files(id,name,size,parents,trashed),nextPageToken');url.searchParams.set('pageSize','100');
 const headers={Authorization:'Bearer '+token};const r=await fetcher(url,{headers,signal:AbortSignal.timeout(10000),cache:'no-store'});
 if(!r.ok)throw new Error(r.status===401||r.status===403?'drive_access_denied':'drive_unavailable');
 const data=await r.json();if(!Array.isArray(data.files))throw new Error('drive_unavailable');
 const candidates=(data.files as DriveFile[]).filter(f=>f.name===filename&&!f.trashed&&f.parents?.includes(folder)&&Number(f.size)===Number(backup.bytes)&&/^[A-Za-z0-9_-]{10,160}$/.test(f.id));
 if(!candidates.length)throw new Error('drive_waiting_upload');
 if(data.nextPageToken||candidates.length>3)throw new Error('drive_duplicate_files');
 for(const file of candidates){
  const remote=await fetcher(`https://www.googleapis.com/drive/v3/files/${file.id}?alt=media`,{headers,signal:AbortSignal.timeout(20000),cache:'no-store'});
  if(!remote.ok||!remote.body)throw new Error('drive_download_unavailable');
  const reader=remote.body.getReader(),hash=createHash('sha256');let size=0;
  try{for(;;){const chunk=await reader.read();if(chunk.done)break;size+=chunk.value.byteLength;if(size>Number(backup.bytes)||size>MAX_BYTES)throw new Error('drive_checksum_mismatch');hash.update(chunk.value)}}finally{await reader.cancel().catch(()=>{});reader.releaseLock()}
  if(size===Number(backup.bytes)&&hash.digest('hex')===backup.sha256)return file.id;
 }
 throw new Error('drive_checksum_mismatch');
}
export async function verifyCopiedBackups(tenant?:string){
 if(!driveVerificationConfigured())return {configured:false,verified:0};
 const sql=db();let verified=0;
 // One verifier at a time across browser polls and all Windows agent passes.
 await sql.begin(async tx=>{
  const [lock]=await tx`SELECT pg_try_advisory_xact_lock(812629) AS acquired`;if(!lock.acquired)return;
  const [settings]=await tx`SELECT folder_id FROM external_backup_settings WHERE tenant_id=${TENANT}`;if(!settings)return;
  const rows=tenant?await tx`SELECT id,sha256,bytes::text FROM external_backups WHERE tenant_id=${tenant} AND status='copied' AND copied_at>now()-interval '1 day' ORDER BY verification_attempted_at NULLS FIRST,copied_at LIMIT 1`:await tx`SELECT id,sha256,bytes::text FROM external_backups WHERE status='copied' AND copied_at>now()-interval '1 day' ORDER BY verification_attempted_at NULLS FIRST,copied_at LIMIT 1`;
  if(!rows.length)return;
  for(const row of rows)await tx`UPDATE external_backups SET verification_attempted_at=now() WHERE id=${row.id} AND status='copied'`;
  let token:string;try{token=await readerToken()}catch(e){const code=e instanceof Error&&/^drive_[a-z_]+$/.test(e.message)?e.message:'drive_authorization';for(const row of rows)await tx`UPDATE external_backups SET error=${code} WHERE id=${row.id} AND status='copied'`;return}
  for(const row of rows){
   try{
    const fileId=await verifyRemoteBackup(row as Backup,settings.folder_id,token);
    const [saved]=await tx`UPDATE external_backups SET status='verified',drive_file_id=${fileId},verified_by='drive_readonly_verifier',verified_at=now(),error=NULL WHERE id=${row.id} AND status='copied' RETURNING tenant_id`;
    if(saved){verified++;await tx`INSERT INTO audit_events(tenant_id,actor,action,entity_id,detail) VALUES(${saved.tenant_id},'drive_readonly_verifier','external_backup_auto_verified',${row.id},${tx.json({method:'Google Drive authenticated remote download + exact size + SHA-256',drive_file_id:fileId})})`}
   }catch(e){const code=e instanceof Error&&/^drive_[a-z_]+$/.test(e.message)?e.message:'drive_unavailable';await tx`UPDATE external_backups SET error=${code} WHERE id=${row.id} AND status='copied'`}
  }
 });return {configured:true,verified};
}
