// Timing metadata does not change any table serialized in a business archive.
const metadataOnly=new Set(['010_daily_backup_timing.sql','011_company_governance.sql','012_daily_health_reports.sql']);
export function backupSchemasMatch(current:string[],archived:string[]){return JSON.stringify(current.filter(v=>!metadataOnly.has(v)))===JSON.stringify(archived.filter(v=>!metadataOnly.has(v)))}
