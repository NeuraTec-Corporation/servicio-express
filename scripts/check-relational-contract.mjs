import {readFile,readdir} from 'node:fs/promises';
const manifest=JSON.parse(await readFile('architecture/relational-governance.json','utf8'));
const files=(await readdir('db')).filter(f=>f.endsWith('.sql')).sort(),known=new Map();
for(const file of files){const sql=await readFile('db/'+file,'utf8');for(const match of sql.matchAll(/CREATE TABLE\s+(?:IF NOT EXISTS\s+)?(\w+)\s*\(([\s\S]*?);/gi)){const [,table,body]=match;if(!manifest.tables[table])throw Error('Classify new table in relational-governance.json: '+table);if(!/PRIMARY KEY/i.test(body))throw Error('Primary key required: '+table);known.set(table,{file,body});if(manifest.tables[table]==='company_dataset'&&file>'018_relational_write_contract.sql'&&!sql.includes("se_install_company_policy('"+table+"')"))throw Error('Install company policy for '+table)}}
for(const table of Object.keys(manifest.tables))if(!known.has(table))throw Error('Governance table missing from migrations: '+table);
const permissions=await readFile('src/lib/permissions.ts','utf8'),seed=await readFile('db/016_relational_workshop.sql','utf8');
for(const match of permissions.slice(0,permissions.indexOf('export type Permission')).matchAll(/'([a-z_.]+)'\s*:\s*\[/g))if(!seed.includes("('"+match[1]+"',"))throw Error('Permission database catalog migration required: '+match[1]);
console.log('RELATIONAL_CONTRACT_OK · '+known.size+' classified tables');
