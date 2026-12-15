import {z} from 'zod';
const text=(max:number)=>z.string().trim().max(max);
export const supplierFields=z.object({name:text(160).min(1),contact:text(160),phone:text(60),email:z.union([z.literal(''),z.email()]),website:z.union([z.literal(''),z.url().refine(v=>{const u=new URL(v);return u.protocol==='https:'&&!u.username&&!u.password},'Usa un enlace HTTPS sin credenciales')]),notes:text(2000),category:z.enum(['phones','parts','services','other']),pending:z.boolean(),active:z.boolean()});
export const supplierCommand=z.discriminatedUnion('action',[
 supplierFields.extend({action:z.literal('save'),id:z.uuid().optional(),version:z.number().int().positive().optional()}),
 z.object({action:z.literal('assign_source'),source_id:z.uuid(),supplier_id:z.uuid(),previous_supplier:z.string().max(160)})
]);
