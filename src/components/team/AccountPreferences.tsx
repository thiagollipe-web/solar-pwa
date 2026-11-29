import {SolarSelect} from '../ui/solar-select';
import {Check,Monitor,Moon,Sun,Volume2} from 'lucide-react';
import {useRef,useState} from 'react';
import type {AppSettings} from '../../domain/types';
import {installationTelemetryEnabled,setInstallationTelemetryEnabled} from '../../services/installTelemetry';
export function AccountPreferences({settings,save}:{settings:AppSettings;save:(value:AppSettings)=>Promise<void>}){
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[telemetry,setTelemetry]=useState(installationTelemetryEnabled);const locked=useRef(false);
 const update=async(patch:Partial<AppSettings>)=>{if(locked.current)return;locked.current=true;setBusy(true);setError('');try{await save({...settings,...patch});}catch{setError('Não foi possível salvar esta escolha. Tente novamente.');}finally{locked.current=false;setBusy(false);}};
 return <div className="account-preferences">
  <section aria-labelledby="account-theme"><h2 id="account-theme">Apparence</h2><div className="account-theme-choices">{([{id:'light',name:'Clair',Icon:Sun},{id:'dark',name:'Sombre',Icon:Moon},{id:'system',name:'Automatique',Icon:Monitor}] as const).map(({id,name,Icon})=><button key={id} className={`account-theme-choice ${id}`} aria-pressed={settings.theme===id} disabled={busy} onClick={()=>void update({theme:id})}><span className="account-theme-mini" aria-hidden="true"><i/><span><i/><i/><i/></span></span><span><Icon size={14}/>{name}{settings.theme===id&&<Check size={13}/>}</span></button>)}</div></section>
  <label className="account-response-sound"><Volume2 size={15}/><span>Som ao receber</span><SolarSelect label="Som ao receber" value={settings.responseSound?'yes':'no'} disabled={busy} onChange={v=>void update({responseSound:v==='yes'})} options={[{value:'yes',label:'Sim'},{value:'no',label:'Não'}]}/></label>
  <div className="account-activity-choice"><div><strong>Estatísticas de uso</strong><p>Identificador aleatório por instalação · nenhum conteúdo.</p></div><SolarSelect label="Estatísticas de uso" value={telemetry?'yes':'no'} onChange={v=>{const enabled=v==='yes';setInstallationTelemetryEnabled(enabled);setTelemetry(enabled);}} options={[{value:'yes',label:'Sim'},{value:'no',label:'Não'}]}/></div>
  {error&&<p role="alert" className="team-error">{error}</p>}
 </div>;
}
