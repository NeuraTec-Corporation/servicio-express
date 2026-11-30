import {test} from 'node:test';
import assert from 'node:assert/strict';
import {canPrepare,canStart,partialTables,remapValue} from '../src/lib/spaces-policy';
test('Live operations restrict demo tools to IT; a demo cannot start live',()=>{
 for(const role of ['owner','manager','technician','staff'] as const)assert.equal(canPrepare({role,workspace_phase:'live'}),false);
 assert.equal(canPrepare({role:'it',workspace_phase:'live'}),true);
 assert.equal(canPrepare({role:'owner',workspace_phase:'preparation'}),true);
 assert.equal(canPrepare({role:'technician',workspace_phase:'preparation'}),false);
 assert.equal(canStart({role:'it',workspace_phase:'preparation',workspace_kind:'demo'}),false);
});
test('Cloning remaps nested references and tenant IDs without altering text or bytes',()=>{
 const original={tenant_id:'a',customer_id:'c',data:{requests:[{batch_id:'b'}],notes:'Customer b needs a battery'},original:Buffer.from('bytes')};
 const copy=remapValue(original,new Map([['a','A'],['b','B'],['c','C']])) as typeof original;
 assert.equal(copy.tenant_id,'A');assert.equal(copy.customer_id,'C');assert.equal(copy.data.requests[0].batch_id,'B');assert.equal(copy.data.notes,original.data.notes);assert.deepEqual(copy.original,original.original);assert.equal(original.tenant_id,'a');
});
test('Partial workshop load includes inventory, evidence, costs and financial links',()=>{
 const tables=partialTables('workshop');for(const t of ['customers','work_orders','stock_batches','work_order_media','management_entries','workshop_ledger_links'])assert.ok(tables.includes(t as typeof tables[number]));assert.ok(!partialTables('catalog').includes('work_orders' as never));
});
