'use client';
import {useState,type ReactNode} from 'react';
import {type Account,roleLabels,canManage} from '@/lib/access';
import {canUse} from '@/lib/permissions';
import {LanguageSelector,useLocale} from './locale';
import OperationsAlerts from './operations-alerts';
import Icon from './ui-icon';
import './fusion-navigation.css';

type View='catalog'|'import'|'dashboard'|'workshop';
type Action='profile'|'company'|'accounts'|'backup'|'recovery'|'reset'|'spaces'|'system';
export default function FusionShell({user,view,onNavigate,onAction,children}:{user:Account;view:View;onNavigate:(view:View)=>void;onAction:(action:Action)=>void;children:ReactNode}){
 const {t}=useLocale();
 const [expanded,setExpanded]=useState(true),[management,setManagement]=useState(false);
 const modules=[
  {id:'catalog' as const,label:t('Catálogo','Catalog'),detail:t('Ofertas y cotizaciones','Offers and quotations'),icon:'table' as const,allowed:canUse(user,'catalog.read')},
  {id:'import' as const,label:t('Revisar listas','Review lists'),detail:t('Carga, revisión y publicación','Upload, review and publication'),icon:'file' as const,allowed:canUse(user,'catalog.import')},
  {id:'dashboard' as const,label:t('Dashboard','Dashboard'),detail:t('Inteligencia gerencial','Management intelligence'),icon:'chart' as const,allowed:canUse(user,'management.read')},
  {id:'workshop' as const,label:t('Taller','Workshop'),detail:t('Órdenes, inventario y diagnóstico','Orders, inventory and diagnostics'),icon:'phone' as const,allowed:canUse(user,'workshop.read')},
 ];
 const current=modules.find(module=>module.id===view)!;
 const company=user.can_admin_companies||['it','owner'].includes(user.role);
 const diagnostics=canUse(user,'system.diagnostics')&&canUse(user,'scope.all_offices')&&canUse(user,'inventory.read')&&canUse(user,'workshop.read');
 const phase=user.workspace_phase==='live'?t('Operación real','Live operations'):user.workspace_kind==='demo'?'Demo':t('Preparación','Preparation');
 function navigate(next:View){setManagement(false);onNavigate(next)}
 function action(next:Action){setManagement(false);onAction(next)}
 return <div className={'fusion-shell '+(expanded?'is-expanded':'is-collapsed')} onKeyDown={e=>{if(e.key==='Escape')setManagement(false)}}>
  <div className="fusion-topline"><button className="fusion-profile" onClick={()=>action('profile')} title={t('Cambiar mi clave','Change my password')}><span className="fusion-avatar">{user.display_name?.slice(0,2).toUpperCase()||'SE'}</span><span><strong>{user.display_name||'Servicio Express'} · {user.code}</strong><small>{t('Perfil','Profile')} {roleLabels[user.role]} · {user.role==='it'?t('Superadministrador','Super administrator'):user.office}</small></span></button><div className="fusion-utilities"><OperationsAlerts onNavigate={target=>{setManagement(false);if(target==='backup'&&canManage(user.role))onAction('backup');else onNavigate('workshop')}}/><LanguageSelector/></div></div>
  <div className="fusion-layout"><aside className="fusion-sidebar"><button className="fusion-collapse" onClick={()=>{setExpanded(!expanded);if(expanded)setManagement(false)}} aria-expanded={expanded} aria-label={expanded?t('Contraer menú','Collapse menu'):t('Expandir menú','Expand menu')}><Icon name="table"/><span>{expanded?t('Contraer menú','Collapse menu'):t('Menú','Menu')}</span></button><nav aria-label={t('Navegación principal','Main navigation')}>{modules.filter(module=>module.allowed).map(module=><button key={module.id} title={module.label} className={view===module.id?'active':''} aria-current={view===module.id?'page':undefined} onClick={()=>navigate(module.id)}><Icon name={module.icon}/><span>{module.label}</span></button>)}</nav><div className="fusion-management"><button className={management?'active':''} aria-expanded={management} aria-label={t('Gestión','Management')} aria-controls="fusion-management-panel" onClick={()=>{setExpanded(true);setManagement(!management)}} title={t('Gestión','Management')}><Icon name="shield"/><span>{t('Gestión','Management')}</span><span className="fusion-disclosure">{management?'−':'+'}</span></button>{management&&<div id="fusion-management-panel" className="fusion-management-panel"><small>{t('Administración','Administration')}</small>{company&&<button onClick={()=>action('company')}>{t('Empresa, oficinas y permisos','Company, offices and permissions')}</button>}{user.role==='it'&&<button onClick={()=>action('accounts')}>{t('Cuentas de usuario','User accounts')}</button>}{canUse(user,'backups.request')&&<button onClick={()=>action('backup')}>{t('Copia externa','External backup')}</button>}{user.role==='it'&&<><button onClick={()=>action('recovery')}>{t('Recuperación','Recovery')}</button><button className="fusion-danger" onClick={()=>action('reset')}>{t('Limpiar datos','Clear data')}</button></>}<button onClick={()=>action('spaces')}>{t('Espacios de cliente y demo','Client and demo spaces')}</button>{diagnostics&&<button onClick={()=>action('system')}>{t('Diagnóstico del sistema','System diagnostics')}</button>}</div>}</div><button className="fusion-logout" onClick={async()=>{await fetch('/api/logout',{method:'POST'});location.reload()}} title={t('Cerrar sesión','Sign out')}><Icon name="logout"/><span>{t('Cerrar sesión','Sign out')}</span></button></aside>
  <div className="fusion-main"><header className="fusion-header"><div className="fusion-wordmark"><b>SE</b><span>Servicio Express<small>{t('COMPRAS & COTIZACIÓN','PURCHASING & QUOTATIONS')}</small></span></div><button className="fusion-space" onClick={()=>action('spaces')} title={t('Cambiar empresa y administrar sus datos','Switch company and manage its data')}><strong>{user.workspace_name||'Servicio Express'} <span aria-hidden="true">⌄</span></strong><small className={user.workspace_phase==='live'?'live':''}>{phase} · {user.workspace_content==='demo'?'Demo':user.workspace_content==='client'?t('Datos del cliente','Client data'):t('Datos existentes / mixtos','Existing / mixed data')}</small></button></header><div className="fusion-module"><span><Icon name={current.icon}/>{current.label}</span><small>{current.detail}</small>{canUse(user,'catalog.import')&&view==='catalog'&&<button onClick={()=>navigate('import')}><Icon name="upload"/>{t('Cargar lista','Upload list')}</button>}</div><div className="fusion-content">{children}</div></div></div>
 </div>
}
