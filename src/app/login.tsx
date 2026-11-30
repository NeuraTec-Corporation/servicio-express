'use client';
import {useLocale} from './locale';
import {useEffect,useRef,useState,type FormEvent} from 'react';
import {LoginFailure,loginWithSession} from '@/lib/login-client';

export default function Login({version,initial={error:'',reference:''}}:{version:string;initial?:{error:string;reference:string}}){
 const {t}=useLocale(),[error,setError]=useState(initial.error),[reference,setReference]=useState(initial.reference),[busy,setBusy]=useState(false),inFlight=useRef(false);
 useEffect(()=>{
  const url=new URL(location.href);
  if(url.searchParams.has('access_check')){
   setError('La sesión no llegó a la página de destino. Vuelve a ingresar desde el enlace oficial; si se repite, comparte la referencia con IT.');
   setReference('NAVIGATION');url.searchParams.delete('access_check');history.replaceState(null,'',url);
  }
 },[]);
 async function submit(event:FormEvent<HTMLFormElement>){
  event.preventDefault();if(inFlight.current)return;
  const form=new FormData(event.currentTarget);inFlight.current=true;setBusy(true);setError('');setReference('');
  try{
   await loginWithSession(form);
   const target=new URL('/',location.origin);target.searchParams.set('access_check',String(Date.now()));location.replace(target.href);
  }catch(e){setError(e instanceof Error?e.message:'No se pudo completar el acceso.');setReference(e instanceof LoginFailure?e.reference||e.code:'NETWORK');inFlight.current=false;setBusy(false)}
 }
 return <main className="login"><div className="wordmark"><b>SE</b>{t(' SERVICIO EXPRESS')}</div><section><span className="eyebrow">{t('ESPACIO PRIVADO')}</span><h1>{t('El precio correcto.')}<br/>{t('En segundos.')}</h1><p>{t('Ofertas, proveedores y cotizaciones en un solo lugar.')}</p><form action="/api/login" method="post" onSubmit={submit} aria-busy={busy}>
  <label htmlFor="code">{t('Cuenta de usuario')}</label><input id="code" name="code" autoComplete="username" autoCapitalize="characters" spellCheck={false} placeholder="SEIT001" required maxLength={20}/>
  <label htmlFor="password">{t('Clave de acceso')}</label><input id="password" name="password" type="password" autoComplete="current-password" required minLength={7}/>
  <button type="submit" className="primary" disabled={busy}>{busy?t('Verificando…'):t('Entrar al catálogo →')}</button>
  <p role="alert" className="error" aria-live="assertive">{t(error)}</p>{reference&&<small>{t('Referencia para IT','IT reference')}: {reference}</small>}
 </form><details><summary>{t('Ayuda para ingresar','Sign-in help')}</summary><p>{t('Usa tu código de cuenta y clave de Servicio Express. No necesitas una cuenta de Google ni de Vercel.','Use your Servicio Express account code and password. No Google or Vercel account is required.')}</p><p>{t('Permite las cookies de este sitio. Si el acceso falla, comparte con IT el mensaje, la referencia, la versión y el navegador; nunca tu clave.','Allow cookies for this site. If sign-in fails, share the message, reference, version and browser with IT; never your password.')}</p><a href="https://servicio-express-eta.vercel.app/">{t('Abrir enlace oficial','Open official link')}</a></details>
 </section><small>{t('Acceso autorizado · Servicio Express')} · {t('Versión','Version')} {version}</small></main>
}
