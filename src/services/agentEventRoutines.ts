import {solarAgentStore,type AgentEventRule} from './solarAgentStore.ts';
const services=new Set(['gmail','outlook','slack','github','linear','sentry','pagerduty']);
/** Called only after a connector adapter authenticated its notification. This
 * local entry point is not an HTTP webhook and does not verify signatures. */
export async function ingestVerifiedConnectorEvent(event:{id:string;service:string;type:string;connectionId:string;occurredAt:string;data:unknown}){
 if(!services.has(event.service)||![event.id,event.type,event.connectionId].every(v=>typeof v==='string'&&v.length>0&&v.length<=256)||!Number.isFinite(Date.parse(event.occurredAt)))throw Error('Événement de connecteur invalide.');
 const payload=JSON.stringify(event.data);if(payload===undefined||payload.length>6000)throw Error('Événement trop volumineux : fournis une référence de source.');
 const key=JSON.stringify([event.service,event.connectionId,event.id]);
 const digest=[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(key)))].map(b=>b.toString(16).padStart(2,'0')).join('');
 return solarAgentStore.enqueueConnectorEvent({...event,data:JSON.parse(payload)},digest);
}
export async function configureEventRoutine(rule:AgentEventRule){
 if(!services.has(rule.service)||!rule.id||rule.id.length>256||!rule.connectionId||rule.connectionId.length>256||!rule.type||rule.type.length>256||!rule.instruction.trim()||rule.instruction.length>12000)throw Error('Routine événementielle invalide.');
 return solarAgentStore.saveEventRule(rule);
}
