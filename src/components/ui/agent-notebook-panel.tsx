import { useEffect, useState } from "react";
import { solarAgentStore, type AgentData } from "../../services/solarAgentStore";
import { Button } from "./button";
export function AgentNotebookPanel({agentId,revision=0,name="Atlas",teamMode=false}:{agentId:string;revision?:number;name?:string;teamMode?:boolean}) {
 const [data,setData]=useState<AgentData>(),[error,setError]=useState("");
 const refresh=()=>solarAgentStore.snapshot().then(setData).catch(()=>setError("Caderno indisponível."));
 useEffect(()=>{void refresh();},[agentId,revision]);
 const book=data?.notebooks?.[agentId];
 return <div className="agent-notebook"><p>{name} guarda suas declarações pessoais e o último assunto tratado. Os fatos estão vinculados à mensagem de origem; os conteúdos dos e-mails não são adicionados a esta memória.</p>
 <label><input type="checkbox" checked={data?.memorySettings?.enabled!==false} onChange={async e=>{try{setData(await solarAgentStore.saveMemorySettings({enabled:e.target.checked,cloud:data?.memorySettings?.cloud===true}));}catch{setError("Configuração não salva.");}}}/>Memorizar as informações úteis{teamMode?" (todos os agentes)":""}</label>
 <label><input type="checkbox" checked={data?.memorySettings?.cloud===true} onChange={async e=>{try{setData(await solarAgentStore.saveMemorySettings({enabled:data?.memorySettings?.enabled!==false,cloud:e.target.checked}));}catch{setError("Configuração não salva.");}}}/>{teamMode?"Permitir esta memória no Solar Cloud (todos os agentes)":"Usar esta memória com o modelo em nuvem escolhido"}</label>
 <small>{book?.facts.length??0} fatos · {book?.routines.length??0} hábitos em observação. Memória guardada neste aparelho, por conta.</small>
 {book?.facts.map(f=><p key={f.slot}>{f.content}<small>{teamMode?"Atualizado em ":`Fonte: ${f.messageId} · `}{new Date(f.updatedAt).toLocaleDateString("pt-BR")}</small></p>)}
 {book?.focus&&<p><strong>Último assunto</strong><br/>{book.focus.goal}</p>}
 {book?.routines.map(r=><p key={r.service}>{r.service=== "gmail"?"Gmail":"Outlook"} : leitura dos últimos e-mails observada em {r.days.length} dia{r.days.length>1?"s":""}.</p>)}
 <Button variant="outline" disabled={!book} onClick={async()=>{try{setData(await solarAgentStore.clearNotebook(agentId));}catch{setError("Não foi possível apagar o caderno.");}}}>Apagar o caderno e os hábitos</Button>{error&&<p role="alert">{error}</p>}</div>;
}
