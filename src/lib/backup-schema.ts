// Timing metadata does not change any table serialized in a business archive.
const metadataOnly=new Set(['010_daily_backup_timing.sql','011_company_governance.sql','012_daily_health_reports.sql']);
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
