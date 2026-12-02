import './company-admin.css';
import {LocaleProvider} from './locale';
import type {Metadata} from 'next';
import './globals.css';
import './management.css';
import './catalog-selection.css';
import './pricing.css';
import './enterprise-charts.css';
import './workshop.css';
import './workshop-v2.css';
import './client-readiness.css';
import './spaces.css';
import './inventory-browser.css';
export const metadata:Metadata={title:'Servicio Express · Precios',description:'Consulta privada de ofertas de proveedores',robots:{index:false,follow:false}};
export default function Layout({children}:{children:React.ReactNode}){return <html lang="es"><body><LocaleProvider version={(process.env.VERCEL_GIT_COMMIT_SHA??'local').slice(0,8)}>{children}</LocaleProvider></body></html>}
