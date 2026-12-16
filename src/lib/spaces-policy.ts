import {canUse} from './permissions';
import type {Account} from './access';
export const modules={catalog:['sources','variants','offers','purchases','sales'],workshop:['customers','workshop_catalog','workshop_suppliers','work_orders','stock_batches','work_order_parts','work_order_quotes','work_order_events','work_order_media','workshop_commands','stock_movements','workshop_ledger_links','stock_reorder_rules','inventory_counts','management_entries','technical_cases','workshop_assessments','order_issues','order_part_requests']} as const;
export function canPrepare(u:Pick<Account,'role'|'workspace_phase'|'permissions'>){return u.role==='it'||(['owner','manager'].includes(u.role)&&canUse(u,'knowledge.read')&&canUse(u,'spaces.prepare')&&u.workspace_phase==='preparation')}
export function canStart(u:Pick<Account,'role'|'workspace_phase'|'workspace_kind'|'permissions'>){return u.workspace_kind!=='demo'&&canPrepare(u)}
export function partialTables(module:keyof typeof modules){return [...modules[module]]}
export function remapValue(value:unknown,ids:Map<string,string>):unknown{
 if(typeof value==='string')return ids.get(value)??value;
 if(Array.isArray(value))return value.map(v=>remapValue(v,ids));
 if(value&&typeof value==='object'&&!Buffer.isBuffer(value)&&!(value instanceof Date))return Object.fromEntries(Object.entries(value).map(([k,v])=>[k,remapValue(v,ids)]));
 return value;
}
