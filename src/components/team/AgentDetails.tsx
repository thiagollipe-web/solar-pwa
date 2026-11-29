import {ModelPicker} from './ModelPicker';
import {SolarSelect,effortOptions} from '../ui/solar-select';
import {AgentComputer} from './AgentComputer';
import {useEffect,useState} from 'react';
import {solarStore} from '../../services/store';
import {solarAgentStore} from '../../services/solarAgentStore';
import type {Model,Provider,Effort} from '../../domain/types';
import {X} from 'lucide-react';
import {AgentMascot} from './AgentMascot';
import type {SolarAgent,TeamProfile} from '../../services/solarAgentStore';
import {accessModes} from '../ui/access-mode-select';
import {AgentLibrary} from './AgentLibrary';

export function AgentDetails({agent,profile,onClose,onEdit,onAccess,onRun:_onRun,onChange}:{agent:SolarAgent;profile:TeamProfile;onClose:()=>void;onEdit:()=>void;onAccess:(mode:NonNullable<SolarAgent['accessMode']>)=>void;onRun:(text:string)=>void;onChange:()=>Promise<void>}){
 const [tab,setTab]=useState('details'),[models,setModels]=useState<Model[]>([]),[providers,setProviders]=useState<Provider[]>([]),[busy,setBusy]=useState(false),[error,setError]=useState('');
 useEffect(()=>{void Promise.all([solarStore.listModels(),solarStore.listProviders()]).then(([m,p])=>{setModels(m);setProviders(p);}).catch(()=>setError('Impossible de charger les modèles.'));},[]);
 const patch=async(modelId:string,effort:Effort=agent.effort)=>{if(busy)return;setBusy(true);setError('');try{const m=models.find(m=>m.id===modelId);if(!m)throw Error('Choisis un modèle connecté.');await solarAgentStore.saveAgent({...agent,modelId:m.id,providerId:m.providerId,effort,modelRouting:undefined,updatedAt:new Date().toISOString()});await onChange();}catch(e){setError(String(e));}finally{setBusy(false);}};
 return <aside className="messenger-details" aria-label={`Détails de ${agent.name}`} onKeyDown={e=>{if(e.key==='Escape'){e.stopPropagation();onClose();}}}>
  <button autoFocus className="team-icon-button messenger-details-close" aria-label="Fermer les détails" onClick={onClose}><X size={18}/></button>
  <header><AgentMascot color={profile.color} kind={profile.mascot} size={64} active/><h2>{agent.name}</h2><button className="messenger-text-button" onClick={onEdit}>Modifier l’agent</button></header>
  <div className="messenger-details-tabs" role="tablist" aria-label="Informations de l’agent">{[['details','Détails'],['library','Bibliothèque'],['computer','Ordinateur']].map(([id,label],index,all)=><button key={id} id={`agent-tab-${id}`} role="tab" aria-selected={tab===id} tabIndex={tab===id?0:-1} aria-controls={`agent-panel-${id}`} onClick={()=>setTab(id)} onKeyDown={e=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;e.preventDefault();const next=e.key==='Home'?0:e.key==='End'?all.length-1:(index+(e.key==='ArrowRight'?1:-1)+all.length)%all.length;setTab(all[next][0]);document.getElementById(`agent-tab-${all[next][0]}`)?.focus();}}>{label}</button>)}</div>
  <section role="tabpanel" id={`agent-panel-${tab}`} aria-labelledby={`agent-tab-${tab}`} className="messenger-details-content">
   {tab==='details'?<div className="agent-settings-fields"><label>Autorisations<SolarSelect label="Autorisations de l’agent" value={agent.accessMode??'standard'} onChange={v=>onAccess(v as NonNullable<SolarAgent['accessMode']>)} options={accessModes.map(m=>({value:m.id,label:m.label}))}/></label><label>Modèle<ModelPicker models={models} providers={providers} value={agent.modelId} effort={agent.effort} disabled={busy} onModel={id=>void patch(id)} onEffort={v=>void patch(agent.modelId,v)}/></label><label>Effort<SolarSelect label="Effort de l’agent" value={agent.effort} disabled={busy} onChange={v=>void patch(agent.modelId,v as Effort)} options={effortOptions}/></label>{error&&<p role="alert">{error}</p>}</div>:tab==='library'?<AgentLibrary agentId={agent.id} folders={profile.libraryFolders??[]}/>:<AgentComputer/>}
  </section>
 </aside>;
}
