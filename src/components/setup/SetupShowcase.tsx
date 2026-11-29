import {ArrowUpRight,Layers3,Link2} from 'lucide-react';
import type {SetupProposal} from '../../services/setupTypes';
import {pluginInfo} from '../../services/pluginCatalog';

/** A view of the actual proposal, never a simulated agent conversation or task. */
export function SetupShowcase({step,proposal,connections,managerName}:{step:number;proposal?:SetupProposal;connections:Record<string,string>;managerName?:string}){
 const name=managerName??proposal?.manager.name??'Atlas';
 const services=[...new Set(proposal?.agents.flatMap(a=>a.services)??[])];
 return <aside className={`setup-showcase setup-showcase-step-${step}`} aria-label={proposal?'Prévia da sua equipe proposta':'Uma nova forma de trabalhar'}>
  <img className="setup-landscape" src={`${import.meta.env.BASE_URL}setup/field-morning.jpg`} alt=""/>
  {proposal?<div className="setup-team-window">
   <div className="setup-window-bar"><span className="setup-window-dots" aria-hidden="true"><i/><i/><i/></span><span>Sua equipe Solar</span><Layers3 size={13}/></div>
   <div className="setup-team-window-body"><p className="setup-preview-caption">EQUIPE PROPOSTA</p>
    <div className="setup-preview-manager"><span className="setup-monogram">{name.slice(0,1)}</span><div><strong>{name}</strong><small>Gerente · coordenação</small></div><Layers3 size={14}/></div>
    <div className="setup-preview-branches" aria-hidden="true"/>
    <div className="setup-preview-agents">{proposal.agents.map(a=><div key={a.key}><span className="setup-monogram">{a.name.slice(0,1)}</span><strong>{a.name}</strong><p>{a.goal}</p></div>)}</div>
    <div className="setup-preview-tools"><Link2 size={13}/><span>{services.length?`${services.length} ${services.length>1?'conexões úteis':'conexão útil'}`:'Nenhuma conexão necessária'}</span><div>{services.slice(0,5).map(id=><img key={id} src={`${import.meta.env.BASE_URL}plugin-icons/${pluginInfo(id)?.icon??id}.svg`} alt={pluginInfo(id)?.name??id}/>)}</div></div>
    {step===4&&<p className="setup-preview-note">{services.some(id=>!connections[id])?'Conecte as ferramentas de sua escolha para dar contexto à sua equipe.':'Sua equipe pode continuar a configuração.'}</p>}
   </div>
  </div>:<div className="setup-feature-sheet"><div className="setup-feature-sheet-top"><span>Solar</span><ArrowUpRight size={14}/></div><span className="setup-feature-rule"/><p>Tempo para<br/>o que importa.</p><small>Uma equipe montada<br/>a partir do seu dia a dia.</small></div>}
  <div className="setup-landscape-caption"><span>Um pouco menos de rotina.</span><span>Um pouco mais de espaço.</span></div>
 </aside>;
}
