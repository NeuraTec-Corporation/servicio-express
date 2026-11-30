'use client';
import { useLocale } from "./locale";
import { useEffect, useRef, useState } from 'react';
import { api } from '@/lib/ui-data';
import type { StockBatch } from '@/lib/workshop-operations';
export function EditStock({ batch, onClose, onSaved }: {
    batch: StockBatch;
    onClose: () => void;
    onSaved: () => void;
}) {
    const { t: tr } = useLocale();
    const ref = useRef<HTMLDialogElement>(null);
    const [draft, setDraft] = useState(batch), [busy, setBusy] = useState(false), [error, setError] = useState('');
    useEffect(() => { const previous = document.activeElement as HTMLElement | null; ref.current?.showModal(); return () => previous?.focus(); }, []);
    return <dialog ref={ref} className="workshop-dialog" aria-label={tr("Corregir pedido")} onCancel={e => { if (busy)
        e.preventDefault();
    else
        onClose(); }}><form onSubmit={async (e) => { e.preventDefault(); setBusy(true); try {
        await api('/api/workshop/inventory-controls', { action: 'edit', ...draft });
        onSaved();
    }
    catch (e) {
        setError(String(e));
    }
    finally {
        setBusy(false);
    } }}><header><h2>{tr("Corregir pedido sin recibir")}</h2><button type="button" aria-label={tr("Cerrar correcci\u00F3n")} disabled={busy} onClick={onClose}>✕</button></header><div className="workshop-editor-body"><p>{tr("Corrige la referencia o el costo acordado antes de recibir la pieza. Los presupuestos anteriores conservan su versi\u00F3n.")}</p><div className="workshop-form-grid">{([['part', 'Pieza'], ['brand', 'Marca'], ['model', 'Modelo'], ['office', 'Oficina'], ['supplier', 'Proveedor'], ['invoice', 'Factura / referencia'], ['currency', 'Moneda']] as const).map(([key, label]) => <label key={key}>{tr(label)}<input required={['part', 'office', 'supplier', 'currency'].includes(key)} value={draft[key]} maxLength={key === 'currency' ? 3 : 160} onChange={e => setDraft(old => ({ ...old, [key]: key === 'currency' ? e.target.value.toUpperCase() : e.target.value }))}/></label>)}<label>{tr("Costo por unidad")}<input required type="number" min={0} step="0.01" value={draft.unit_cost} onChange={e => setDraft(old => ({ ...old, unit_cost: Number(e.target.value) }))}/></label><label>{tr("Cantidad pedida")}<input required type="number" min={1} max={10000} step={1} value={draft.ordered_quantity} onChange={e => setDraft(old => ({ ...old, ordered_quantity: Number(e.target.value) }))}/></label></div>{error && <p className="error" role="alert">{tr(error)}</p>}</div><footer><button type="button" disabled={busy} onClick={onClose}>{tr("Cancelar")}</button><button className="primary" disabled={busy}>{tr("Guardar correcci\u00F3n")}</button></footer></form></dialog>;
}
export function Replenishment({batches,rules,onChanged,canEdit,expanded,onExpandedChange}:{batches:StockBatch[];rules:import('@/lib/inventory-view').ReorderRule[];onChanged:()=>Promise<void>;canEdit:boolean;expanded:boolean;onExpandedChange:(open:boolean)=>void}){
 const {t:tr}=useLocale(),settings=useRef<HTMLDetailsElement>(null);
 const [error,setError]=useState(''),[busy,setBusy]=useState(false),[draft,setDraft]=useState({part:'',office:'',minimum:1,target:3});
 const shortages=rules.filter(r=>r.available<r.minimum);
 return <section className="stock-replenishment inventory-alert-panel"><details className="inventory-replenishment" open={expanded} onToggle={e=>onExpandedChange(e.currentTarget.open)}><summary>{tr('Alertas de reposición','Replenishment alerts')} <span className="inventory-count-badge">{shortages.length}</span><small>{tr('Ver alertas y mínimos de la selección','View selected alerts and minimums')}</small></summary>{shortages.length?<div className="stock-alerts">{shortages.map(r=><article key={r.id}><strong>{r.part} · {r.office}</strong><p>{r.available} {tr('disponibles','available')} · {tr('mínimo','minimum')} {r.minimum} · {r.incoming} {tr('por llegar','incoming')}</p><b>{r.target-r.available-r.incoming>0?tr('Preparar pedido de {0} unidades',undefined,[r.target-r.available-r.incoming]):tr('Las piezas en camino cubren el objetivo')}</b>{canEdit&&<button onClick={()=>{setDraft({part:r.part,office:r.office,minimum:r.minimum,target:r.target});if(settings.current)settings.current.open=true}}>{tr('Ajustar mínimo')}</button>}</article>)}</div>:<p>{tr('No hay alertas con los mínimos configurados.')}</p>}{canEdit&&<details ref={settings}><summary>{tr('Configurar mínimo y objetivo por pieza / oficina')}</summary><form onSubmit={async e=>{e.preventDefault();setBusy(true);setError('');try{await api('/api/workshop/inventory-controls',{action:'rule',...draft});await onChanged()}catch(e){setError(String(e))}finally{setBusy(false)}}}><div className="workshop-form-grid"><label>{tr('Pieza / referencia exacta')}<input required list="reorder-parts" maxLength={160} value={draft.part} onChange={e=>setDraft(old=>({...old,part:e.target.value}))}/><datalist id="reorder-parts">{[...new Set(batches.map(b=>b.part))].map(p=><option key={p} value={p}/>)}</datalist></label><label>{tr('Oficina')}<input required list="reorder-offices" maxLength={160} value={draft.office} onChange={e=>setDraft(old=>({...old,office:e.target.value}))}/><datalist id="reorder-offices">{[...new Set(batches.map(b=>b.office))].map(p=><option key={p} value={p}/>)}</datalist></label><label>{tr('Mínimo')}<input type="number" min={0} max={10000} value={draft.minimum} onChange={e=>setDraft(old=>({...old,minimum:Number(e.target.value)}))}/></label><label>{tr('Objetivo')}<input type="number" min={draft.minimum} max={10000} value={draft.target} onChange={e=>setDraft(old=>({...old,target:Number(e.target.value)}))}/></label></div><p>{tr('El objetivo descuenta lo disponible y lo que ya viene en camino. Un mínimo de cero desactiva la alerta. No se envían pedidos al proveedor.')}</p><button disabled={busy}>{tr('Guardar mínimo')}</button></form></details>}{error&&<p className="error" role="alert">{tr(error)}</p>}</details><div className="inventory-alert-tags" aria-label={tr('Piezas bajo mínimo','Parts below minimum')}>{shortages.slice(0,7).map(r=><button type="button" key={r.id} onClick={()=>onExpandedChange(true)} title={`${r.part} · ${r.office} · ${r.available} / ${r.minimum}`}><span>{r.part}</span><small>{r.office} · {r.available} / {r.minimum}</small></button>)}{shortages.length>7&&<button type="button" onClick={()=>onExpandedChange(true)}>{tr('Ver {0} más','View {0} more',[shortages.length-7])}</button>}</div></section>
}
