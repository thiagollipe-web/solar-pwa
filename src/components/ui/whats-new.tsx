import {useEffect,useRef,useState} from 'react';
import {getVersion} from '@tauri-apps/api/app';
import {X} from 'lucide-react';
import './whats-new.css';

// Add the real release date and reviewed changes here when a version ships.
export const solarReleaseNotes: Record<string,{date:string;nouveau:string[];ameliore:string[];corrige:string[]}> = {
 '0.16.0': {
  date: '31 de outubro de 2026',
  nouveau: [
   'Marketplace: dez agentes prontos para personalizar e adicionar à sua equipe.',
   'OpenCode V2 e seu catálogo de modelos gratuitos, sem troca para um modelo pago.',
   'Busca de agentes e estatísticas de uso por modelo e por agente.',
  ],
  ameliore: [
   'Escolha do provedor, do modelo e do esforço para cada agente.',
   'Leitura do Google Agenda e estimativa indicativa dos custos dos modelos.',
  ],
  corrige: [
   'Exibição e movimentação dos agentes na barra lateral.',
   'Apresentação agrupada dos eventos de um mesmo dia.',
  ],
 },
};
const key='solar.last-launched-version';
export function WhatsNew(){
 const [info,setInfo]=useState<{version:string;previous:string} | null>(null);const closeRef=useRef<HTMLButtonElement>(null);
 useEffect(()=>{if(!('__TAURI_INTERNALS__' in window))return;let active=true;void getVersion().then(version=>{if(!active)return;const previous=localStorage.getItem(key);if(previous&&previous!==version&&solarReleaseNotes[version])setInfo({version,previous});else localStorage.setItem(key,version);}).catch(()=>{});return()=>{active=false;};},[]);
 useEffect(()=>{if(!info)return;const previous=document.activeElement as HTMLElement|null;closeRef.current?.focus();return()=>previous?.focus();},[info]);
 if(!info)return null;
 const release=solarReleaseNotes[info.version];const dismiss=()=>{localStorage.setItem(key,info.version);setInfo(null);};
 const sections=[{title:'Novo',color:'new',items:release.nouveau},{title:'Melhorado',color:'improved',items:release.ameliore},{title:'Corrigido',color:'fixed',items:release.corrige}];
 return <div className="whats-new-overlay" onKeyDown={event=>{if(event.key==='Escape')dismiss();if(event.key==='Tab'){const nodes=event.currentTarget.querySelectorAll<HTMLElement>('button,summary');const first=nodes[0],last=nodes[nodes.length-1];if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}}}}><section className="whats-new" role="dialog" aria-modal="true" aria-labelledby="whats-new-title"><button ref={closeRef} className="whats-new-close" aria-label="Fechar" onClick={dismiss}><X size={18}/></button><header><img src="/solar-icon.png" alt=""/><h1 id="whats-new-title">Novidades do Solar</h1><p>Mise à jour de {info.previous} vers {info.version} · {release.date}</p></header><div className="whats-new-body">{sections.filter(s=>s.items.length).map(s=><section key={s.color} className={'whats-new-section '+s.color}><h2><span aria-hidden>●</span> {s.title} <small>{s.items.length}</small></h2><ul>{s.items.map(item=><li key={item}>{item}</li>)}</ul></section>)}</div><footer><button onClick={dismiss}>Compris</button></footer></section></div>;
}
