'use client';
import {useLocale} from './locale';
export default function ErrorPage({retry}:{error:unknown;retry:()=>void;reset:()=>void}){
 const {t}=useLocale();
 return <main className="login"><section><h1>{t('No pudimos cargar la página','We could not load this page')}</h1><p role="alert">{t('La conexión o la página no respondió correctamente. Tus datos no se han borrado.','The connection or page did not respond correctly. Your data has not been deleted.')}</p><button className="primary" onClick={retry}>{t('Reintentar','Retry')}</button><p><a href="/">{t('Volver al inicio','Return to home')}</a></p><p>{t('Si se repite, informa a IT la hora, el navegador y el enlace. Nunca compartas tu clave.','If it happens again, report the time, browser and link to IT. Never share your password.')}</p></section></main>
}
