import {dayKey,type UsageEvent} from './usage.ts';
export function usageBreakdown(events:UsageEvent[],group:'agent'|'model'|'day',agents:Record<string,string>={},providers:Record<string,string>={}){
 const rows=new Map<string,{id:string;label:string;tokens:number;calls:number;cost:number;unknown:number;local:number}>();
 for(const event of events){if(event.pending)continue;const id=group==='agent'?event.conversationId??'unknown':group==='model'?`${event.providerId??''}/${event.modelId??'unknown'}`:dayKey(new Date(event.at));const row=rows.get(id)??{id,label:group==='agent'?agents[id]??'Autres':group==='model'?`${event.modelId??'Modèle non enregistré'}${event.providerId?` · ${providers[event.providerId]??event.providerId}`:''}`:id,tokens:0,calls:0,cost:0,unknown:0,local:0};row.tokens+=event.tokens;row.calls++;if(event.local){row.local++;}else if(typeof event.costUsd==='number'&&Number.isFinite(event.costUsd)&&event.costUsd>=0){row.cost+=event.costUsd;}else row.unknown++;rows.set(id,row);}
 return [...rows.values()].sort((a,b)=>b.cost-a.cost||b.tokens-a.tokens);
}
