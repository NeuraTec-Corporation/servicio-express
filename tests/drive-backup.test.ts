import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {verifyRemoteBackup} from '../src/lib/drive-backup';

test('Remote backup requires exact folder, downloaded bytes and SHA-256; failures cannot verify',async()=>{
 const bytes=Buffer.alloc(100,17),folder='test_folder_123',id='12345678-1234-4234-8234-123456789012',fileId='remote_file_123';
 const backup={id,bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')};
 const file={id:fileId,name:`servicio-express-${id}.sebackup`,size:String(bytes.length),parents:[folder]};
 function mock(metadata:unknown,body:Uint8Array=bytes,status=200){let calls=0;return {fetcher:(async(input:URL|string|Request,init?:RequestInit)=>{calls++;assert.equal(new Headers(init?.headers).get('Authorization'),'Bearer test-token');if(calls===1){const url=new URL(String(input));assert.match(url.searchParams.get('q')??'',/test_folder_123/);return Response.json(metadata,{status})}assert.match(String(input),/alt=media$/);return new Response(body as BodyInit)}) as typeof fetch,count:()=>calls}}
 const valid=mock({files:[file]});assert.equal(await verifyRemoteBackup(backup,folder,'test-token',valid.fetcher),fileId);assert.equal(valid.count(),2);
 for(const files of [[],[{...file,parents:['another_folder']}],[{...file,size:'99'}],[{...file,trashed:true}]]){const m=mock({files});await assert.rejects(verifyRemoteBackup(backup,folder,'test-token',m.fetcher),/drive_waiting_upload/);assert.equal(m.count(),1)}
 for(const body of [Buffer.alloc(100,18),Buffer.alloc(99,17),Buffer.alloc(101,17)]){const m=mock({files:[file]},body);await assert.rejects(verifyRemoteBackup(backup,folder,'test-token',m.fetcher),/drive_checksum_mismatch/)}
 for(const status of [401,403,503]){const m=mock({},bytes,status);await assert.rejects(verifyRemoteBackup(backup,folder,'test-token',m.fetcher),status===503?/drive_unavailable/:/drive_access_denied/)}
 const duplicate=mock({files:[file],nextPageToken:'more'});await assert.rejects(verifyRemoteBackup(backup,folder,'test-token',duplicate.fetcher),/drive_duplicate_files/);
});
