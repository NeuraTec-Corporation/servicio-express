import {relationalColumns,relationalMasterTables} from './relational-contract';
// Timing metadata does not change any table serialized in a business archive.
const metadataOnly=new Set(['010_daily_backup_timing.sql','011_company_governance.sql','012_daily_health_reports.sql','016_relational_workshop.sql','017_analytical_scope.sql','018_relational_write_contract.sql','019_typed_financial_links.sql']);
export function backupSchemasMatch(current:string[],archived:string[]){return JSON.stringify(current.filter(v=>!metadataOnly.has(v)))===JSON.stringify(archived.filter(v=>!metadataOnly.has(v)))}
export function upgradeIntelligenceArchive(a:{migrations:string[];tables:Record<string,Record<string,unknown>[]>}){
 if(a.migrations.includes('013_workshop_intelligence.sql'))return;
 if(!Array.isArray(a.tables.work_order_quotes))throw new Error('Falta el presupuesto histórico del respaldo.');
 a.tables.technical_cases=[];a.tables.workshop_assessments=[];
 for(const q of a.tables.work_order_quotes)q.proposal=null;
 a.migrations.push('013_workshop_intelligence.sql');a.migrations.sort();
}

export function upgradeSupplierArchive(a:{migrations:string[];tables:Record<string,Record<string,unknown>[]>}){
 if(a.migrations.includes('014_supplier_directory.sql'))return;
 // Legacy names are preserved. Insert triggers rebuild the directory on application.
 a.tables.supplier_directory=[];a.migrations.push('014_supplier_directory.sql');a.migrations.sort();
}

export function upgradeRelationalArchive(a:{relational_contract?:string;migrations:string[];tables:Record<string,Record<string,unknown>[]>}){
 for(const row of a.tables.workshop_ledger_links??[]){row.batch_id??=row.kind==='receive'?row.source_id:null;row.order_id??=row.kind==='settle'?row.source_id:null}
 if(a.relational_contract==='enterprise-v1'){if([...relationalMasterTables,'order_issues','order_part_requests'].some(t=>!Array.isArray(a.tables[t])))throw Error('Falta información relacional del respaldo.');return;}
 const missing=relationalMasterTables.some(t=>!Array.isArray(a.tables[t]));
 for(const table of [...relationalMasterTables,'order_issues','order_part_requests'])a.tables[table]??=[];
 let legacyCode=0;
 for(const [table,columns]of Object.entries(relationalColumns))for(const row of a.tables[table]??[])for(const key of columns){
  if(key==='business_code')row[key]??='SE-EMP-000000-LEG-'+String(++legacyCode).padStart(9,'0');else if(table!=='workshop_ledger_links'&&(missing||row[key]===undefined))row[key]=null;
 }
 if(!a.migrations.includes('015_relational_enterprise.sql'))a.migrations.push('015_relational_enterprise.sql');a.migrations.sort();
}
