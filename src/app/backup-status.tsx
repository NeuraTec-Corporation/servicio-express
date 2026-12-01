'use client';
import { useLocale } from "./locale";
import { useEffect, useRef, useState } from 'react';
import { api } from '@/lib/ui-data';
type Status = {
    eligible: string | null;
    drive_verification_configured?: boolean;
    agent_connected?: boolean;
    agent_last_seen?: string | null;
    jobs: {
        id: string;
        status: string;
        error?: string | null;
        created_at: string;
    }[];
    settings?: {
        folder_id: string;
        desktop_path: string;
    };
    files?: {
        id: string;
        filename: string;
        sha256: string;
        bytes: string;
    }[];
    agents?: {
        id: string;
        active: boolean;
        last_seen: string | null;
    }[];
};
export default function BackupStatus({ onClose, isIT = false, onPrepare }: {
    onClose: () => void;
    isIT?: boolean;
    onPrepare?:()=>void;
}) { const { t: tr } = useLocale(); const ref = useRef<HTMLDialogElement>(null), [data, setData] = useState<Status | null>(null), [error, setError] = useState(''), [busy, setBusy] = useState(false), [token, setToken] = useState(''), [notice,setNotice]=useState(''); const refreshing=useRef(false); const refresh = async () => {if(refreshing.current)return;refreshing.current=true;try{let j=await api('/api/backups');if(j.drive_verification_configured&&j.jobs.some((v:{status:string})=>v.status==='copied')){await api('/api/backups',{action:'verify'});j=await api('/api/backups')}setData(j)}finally{refreshing.current=false}}; useEffect(() => { ref.current?.showModal(); void refresh().catch(e => setError(String(e))); const timer = setInterval(() => void refresh().catch(() => { }), 15000); return () => clearInterval(timer); }, []); async function run(input: unknown) { setBusy(true); setError(''); try {
    const r = await api('/api/backups', input);
    if (r.token)
        setToken(r.token);
    if(input && typeof input==='object' && 'action' in input && input.action==='request')setNotice(tr('Solicitud registrada. Se actualizará aquí cuando el agente cree la copia.','Request recorded. This panel will update when the agent creates the backup.'));
    await refresh();
}
catch (e) {
    setError(String(e));
}
finally {
    setBusy(false);
} } return <dialog ref={ref} className="manager-dialog" onCancel={onClose}><div className="dialog-header"><h2>{tr("Copia externa protegida")}</h2><button onClick={onClose}>{tr("Cerrar")}</button></div><p>{tr("El borrado exige una copia completa y confirmada, de los datos actuales y de los \u00FAltimos 15 minutos. Si cambia alg\u00FAn dato, se necesita una nueva copia.")}</p>{onPrepare&&<section className="reset-preparation"><p>{tr('Para probar carga, vaciado y recuperación de demo sin esperar al agente, usa la preparación reversible.','To try loading, clearing and recovering demo data without waiting for the agent, use reversible preparation.')}</p><button type="button" onClick={onPrepare}>{tr('Abrir borrado y carga reversible','Open reversible clear and load')}</button></section>}<p role="status">{data?.eligible ? tr("\u2713 Respaldo confirmado: borrado disponible al confirmar tu clave.") : tr("\uD83D\uDD12 Borrado bloqueado hasta confirmar la copia externa.")}</p><p className={data?.agent_connected?'':'reset-warning'} role="status">{data?.agent_connected?tr('Agente conectado recientemente.','Agent connected recently.'):tr('El agente de respaldo no se ha comunicado recientemente. La solicitud queda pendiente; el borrado definitivo seguirá bloqueado hasta verificar la copia externa. Para pruebas de demo usa Espacios y datos → Guardar / recuperar.','The backup agent has not connected recently. The request stays pending; permanent deletion remains blocked until external backup verification. For demo testing use Spaces and data → Save / recover.')}</p>{notice&&<p role="status">{notice}</p>}<button className="primary" disabled={busy||!!data?.jobs.some(j=>['pending','capturing'].includes(j.status)&&Date.parse(j.created_at)>Date.now()-10*60000)} onClick={() => void run({ action: 'request' })}>{busy?tr('Registrando solicitud…','Recording request…'):data?.jobs.some(j=>['pending','capturing'].includes(j.status)&&Date.parse(j.created_at)>Date.now()-10*60000)?tr('Respaldo solicitado · en espera','Backup requested · waiting'):tr('Crear respaldo antes de borrar')}</button><p>{tr("El agente de respaldo recoge la solicitud cuando est\u00E1 activo. Una copia local pendiente de sincronizaci\u00F3n todav\u00EDa no habilita el borrado.")}</p>{data?.jobs.map(j => <p key={j.id}>{new Date(j.created_at).toLocaleString()} · {{ pending: 'Pendiente del agente', capturing: 'Creando archivo cifrado', copied: data?.drive_verification_configured?'Verificando archivo en Google Drive automáticamente':'Copiado · pendiente de confirmación en la nube', verified: 'Respaldo externo verificado', failed: 'Falló · solicitar nuevamente' }[j.status] ?? j.status}{j.status==='copied'&&j.error&&<span> · {tr(j.error==='drive_waiting_upload'?'Esperando sincronización de Drive; se reintentará automáticamente.':j.error==='drive_checksum_mismatch'?'La copia no coincide: borrado protegido. Solicita una nueva copia.':j.error==='drive_access_denied'||['drive_authorization','drive_credentials','drive_federation','drive_impersonation'].includes(j.error)?'La conexión con Drive requiere revisión de IT. El borrado sigue protegido.':'Drive no respondió. Se reintentará automáticamente.')}</span>}</p>)}{isIT && data?.settings && <section><h3>{tr("Custodia \u00B7 solo IT")}</h3><p>{tr("Destino fijo: ")}<code>{data.settings.desktop_path}</code></p><a href={'https://drive.google.com/drive/folders/' + data.settings.folder_id} target="_blank" rel="noreferrer">{tr("Abrir carpeta corporativa")}</a>{data.drive_verification_configured?<p>{tr('Verificación automática activa: el servidor descarga la copia cifrada desde Google Drive y comprueba tamaño y SHA-256. No necesitas copiar un ID ni confirmar manualmente.','Automatic verification is active: the server downloads the encrypted copy from Google Drive and checks size and SHA-256. No file ID or manual confirmation is needed.')}</p>:<p>{tr("Confirma que el archivo termin\u00F3 de subir y descarga la copia desde Drive para comparar SHA-256 con el valor indicado. La confirmaci\u00F3n es manual por IT; no se presenta como verificaci\u00F3n autom\u00E1tica de Google.")}</p>}{!data.drive_verification_configured&&data.jobs.filter(j => j.status === 'copied').map(j => { const f = data.files?.find(f => f.id === j.id); return <form key={j.id} onSubmit={e => { e.preventDefault(); const v = new FormData(e.currentTarget); void run({ action: 'attest', id: j.id, drive_file_id: v.get('file'), password: v.get('password'), confirmed: v.get('confirmed') === 'on' }); }}><p>{f?.filename} · {f?.bytes}{tr(" bytes")}</p><code style={{ overflowWrap: 'anywhere' }}>{f?.sha256}</code><label>{tr("ID del archivo confirmado en Drive")}<input name="file" required pattern="[A-Za-z0-9_-]{10,160}"/></label><label>{tr("Tu clave IT")}<input name="password" type="password" autoComplete="current-password" required/></label><label><input type="checkbox" name="confirmed" required/>{tr(" Descargu\u00E9 el archivo desde la carpeta corporativa y confirm\u00E9 su SHA-256.")}</label><button disabled={busy}>{tr("Confirmar copia externa")}</button></form>; })}<h3>{tr("Agente de Windows")}</h3><p>{tr("Instala el script entregado por NeuraTec. El token permite \u00FAnicamente generar y copiar respaldos cifrados; cust\u00F3dialo como una clave.")}</p><form onSubmit={e => { e.preventDefault(); void run({ action: 'agent', password: new FormData(e.currentTarget).get('password') }); }}><label>{tr("Tu clave IT")}<input name="password" type="password" required autoComplete="current-password"/></label><button disabled={busy}>{tr("Emitir token del agente")}</button></form>{token && <p>{tr("Token de una sola visualizaci\u00F3n: ")}<code style={{ overflowWrap: 'anywhere' }}>{token}</code></p>}{data.agents?.map(a => <p key={a.id}>{tr("Agente ")}{a.id.slice(0, 8)} · {a.active ? tr("Activo") : tr("Revocado")}{tr(" \u00B7 \u00DAltimo contacto: ")}{a.last_seen ?? tr("nunca")} {a.active && <button disabled={busy} onClick={() => { const password = prompt('Tu clave IT para revocar el agente'); if (password)
    void run({ action: 'revoke', id: a.id, password }); }}>{tr("Revocar")}</button>}</p>)}</section>}<p className="error" role="alert">{tr(error)}</p></dialog>; }
