'use client';
import {useState} from 'react';
import dynamic from 'next/dynamic';
import {useLocale} from './locale';
import type {GuideQuery} from '@/lib/repair-guides';
const GuideDialog=dynamic(()=>import('./workshop-guides-dialog'));
/** Opening references never saves or changes an issue, order, diagnosis or quote. */
export default function WorkshopGuides(query:GuideQuery){const {t}=useLocale(),[opened,setOpened]=useState<GuideQuery|null>(null);return <><button type="button" className="guide-trigger" disabled={!query.issue.trim()} aria-haspopup="dialog" onClick={()=>setOpened({...query})}>{t('Consultar guías ↗','Consult guides ↗')}</button>{opened&&<GuideDialog query={opened} onClose={()=>setOpened(null)}/>}</>}
