import {test} from 'node:test';
import assert from 'node:assert/strict';
import {filterInventory,initialInventoryFilters,scopedReorderRules,type ReorderRule} from '../src/lib/inventory-view';
import type {StockBatch} from '../src/lib/workshop-operations';
const batch={id:'one',part:'Batería',brand:'Apple',model:'iPhone 14',office:'Principal',supplier:'Proveedor',invoice:'F-1',unit_cost:20,currency:'USD',ordered_quantity:5,received_quantity:5,on_hand:5,reserved:2,version:1,created_at:'2026-11-30',condition:'new',inspected:true,barcode:'012345',sku:'BAT14'} satisfies StockBatch;
test('Available stock excludes reserved-only, unverified and cancelled batches; barcode search preserves scope',()=>{
 const rows=[batch,{...batch,id:'reserved',reserved:5},{...batch,id:'unverified',inspected:false},{...batch,id:'cancelled',cancelled:true}];
 assert.deepEqual(filterInventory(rows,initialInventoryFilters,[]).map(b=>b.id),['one']);
 assert.equal(filterInventory(rows,{...initialInventoryFilters,search:'012345',office:'Sur'},[]).length,0);
 assert.equal(filterInventory(rows,{...initialInventoryFilters,search:'bateria'},[]).length,1);
 assert.deepEqual(filterInventory(rows,{...initialInventoryFilters,state:'cancelled'},[]).map(b=>b.id),['cancelled']);
});
test('Low-stock alerts retain references without a batch and respect selected office',()=>{
 const rules:ReorderRule[]=[{id:'r',part:'Pantalla',office:'Sur',minimum:2,target:4,available:0,incoming:1}];
 assert.equal(scopedReorderRules(rules,[batch],initialInventoryFilters).length,1);
 assert.equal(scopedReorderRules(rules,[batch],{...initialInventoryFilters,office:'Principal'}).length,0);
 assert.equal(scopedReorderRules(rules,[batch],{...initialInventoryFilters,brand:'Apple'}).length,0);
});

