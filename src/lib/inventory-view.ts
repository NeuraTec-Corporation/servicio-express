import {stockAvailable,type StockBatch} from './workshop-operations';
import {verifiedStock} from './workshop-v2';
export type ReorderRule={id:string;part:string;office:string;minimum:number;target:number;available:number;incoming:number};
export type InventoryState='available'|'reserved'|'incoming'|'low'|'unverified'|'exhausted'|'all'|'cancelled';
export type InventoryFilters={office:string;brand:string;model:string;part:string;condition:string;search:string;state:InventoryState};
export const initialInventoryFilters:InventoryFilters={office:'',brand:'',model:'',part:'',condition:'',search:'',state:'available'};
const normalized=(s:string)=>s.normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
export const usableUnits=(b:StockBatch)=>verifiedStock(b)?Math.max(0,stockAvailable(b)):0;
export const incomingUnits=(b:StockBatch)=>b.cancelled?0:Math.max(0,b.ordered_quantity-b.received_quantity);
export function matchesInventoryContext(b:StockBatch,f:InventoryFilters){return (!f.office||b.office===f.office)&&(!f.brand||b.brand===f.brand)&&(!f.model||b.model===f.model)&&(!f.part||b.part===f.part)&&(!f.condition||(b.condition??'unknown')===f.condition)&&(!f.search||normalized(`${b.part} ${b.brand} ${b.model} ${b.supplier} ${b.invoice} ${b.sku??''} ${b.barcode??''}`).includes(normalized(f.search)))}
export function scopedReorderRules(rules:ReorderRule[],batches:StockBatch[],f:InventoryFilters){return rules.filter(r=>(!f.office||r.office===f.office)&&(!f.part||r.part===f.part)&&((!f.brand&&!f.model&&!f.condition&&!f.search)||batches.some(b=>!b.cancelled&&b.part===r.part&&b.office===r.office&&matchesInventoryContext(b,f))||(!f.brand&&!f.model&&!f.condition&&normalized(`${r.part} ${r.office}`).includes(normalized(f.search)))))}
export function filterInventory(batches:StockBatch[],f:InventoryFilters,rules:ReorderRule[]){return batches.filter(b=>matchesInventoryContext(b,f)&&(f.state==='cancelled'?!!b.cancelled:!b.cancelled&&(f.state==='all'||f.state==='available'&&usableUnits(b)>0||f.state==='reserved'&&b.reserved>0||f.state==='incoming'&&incomingUnits(b)>0||f.state==='unverified'&&(!verifiedStock(b)||b.cost_known===false)||f.state==='exhausted'&&b.on_hand===0&&incomingUnits(b)===0||f.state==='low'&&rules.some(r=>r.part===b.part&&r.office===b.office&&r.available<r.minimum))))}
