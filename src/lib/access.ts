import {canUse,officeAllowed,type PermissionOverrides} from './permissions';
export const roleLabels={it:'IT · NeuraTec',owner:'Dueños',manager:'Manager',technician:'Técnicos',staff:'Staff'} as const;
export type Role=keyof typeof roleLabels;
export type Account={company_code?:string;dataset_code?:string;can_admin_companies?:boolean;permissions?:PermissionOverrides;offices?:string[];group_id?:string;id:string;code:string;role:Role;display_name:string;office:string;active:boolean;must_change:boolean;session_epoch:number;session_id?:string;workspace_id?:string;tenant_id?:string;workspace_name?:string;workspace_phase?:'preparation'|'live';workspace_kind?:'client'|'demo'|'legacy';workspace_content?:string;workspace_revision?:number};
export const rolePrefixes:Record<Role,string>={it:'IT',owner:'DUE',manager:'MGR',technician:'TEC',staff:'STF'};
export function canManage(role:Role){return ['it','owner','manager'].includes(role)}
export function orderVisible(user:Account,data:{technician?:string;office?:string}){
 if(!officeAllowed(user,data.office))return false;
 if(canUse(user,'workshop.all_orders')||user.role==='staff')return true;
 return !data.technician||data.technician===user.code||data.technician===user.display_name;
}
export function routeAllowed(role:Role,path:string,method:string,action=''){
 if(path==='/api/spaces')return true;
 if(path.startsWith('/api/accounts'))return role==='it';
 if(path==='/api/admin/reset')return role==='it';
 if(path==='/api/admin/recovery')return canManage(role);
 if(path.startsWith('/api/backups'))return canManage(role);
 if(method==='DELETE')return canManage(role);
 if(path==='/api/management')return canManage(role);
 if(path==='/api/publish'||path.startsWith('/api/policy'))return canManage(role);
 if(path==='/api/import')return canManage(role);
 if(path==='/api/preferences'||path==='/api/alerts'||path==='/api/workshop/counts')return true;
 if(path==='/api/workshop/handoff')return true;
 if(path==='/api/workshop/v2')return true;
 if(path==='/api/workshop/inventory-controls')return method==='GET'||canManage(role);
 if(path==='/api/workshop/operations'&&method==='POST'){
  if(['settle','transfer','supplier_return'].includes(action))return canManage(role);
  if(action==='decide')return true;
  if(['reserve','consume','return','quote'].includes(action))return role!=='staff';
  return canManage(role)||role==='staff';
 }
 return ['/api/offers','/api/history','/api/workshop','/api/workshop/operations','/api/workshop/media','/api/workshop/insights','/api/customers','/api/directory'].includes(path)||path.startsWith('/api/source/');
}
export function phoneKey(value:string){return value.replace(/[^0-9]/g,'').replace(/^00/,'')}
