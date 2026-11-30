'use client';
import {useLayoutEffect} from 'react';
import type {Account} from '@/lib/access';
export default function SpaceScope({user,children}:{user:Account;children:React.ReactNode}){
 useLayoutEffect(()=>{
  const original=window.fetch,scope=`${user.workspace_id}:${user.tenant_id}:${user.workspace_revision}`;
  const wrapped:typeof fetch=(input,init)=>{const url=new URL(input instanceof Request?input.url:String(input),location.href);if(url.origin===location.origin&&url.pathname.startsWith('/api/')){const headers=new Headers(init?.headers??(input instanceof Request?input.headers:undefined));headers.set('x-se-space',scope);return original(input,{...init,headers})}return original(input,init)};
  window.fetch=wrapped;
  // Another tab may select a different space in the same browser session.
  const check=async()=>{if(document.visibilityState==='hidden')return;try{const r=await original('/api/me',{cache:'no-store'});if(!r.ok)return;const j=await r.json();if(`${j.user.workspace_id}:${j.user.tenant_id}:${j.user.workspace_revision}`!==scope)location.reload()}catch{}};
  document.addEventListener('visibilitychange',check);window.addEventListener('focus',check);
  return ()=>{if(window.fetch===wrapped)window.fetch=original;document.removeEventListener('visibilitychange',check);window.removeEventListener('focus',check)};
 },[user.workspace_id,user.tenant_id,user.workspace_revision]);
 return children;
}
