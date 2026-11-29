import type {AgentJob} from './types';
/** Small task state, not semantic memory. Only the current role's own jobs are
 * eligible. A past result remains historical and cannot claim a live fact. */
export function taskStateContext(jobs:AgentJob[],agentId:string,currentId:string,query?:string){
 const terms=query?.toLocaleLowerCase().match(/[\p{L}\p{N}]{4,}/gu)?.filter(t=>!['avec','pour','dans','faire','peux','cette','comme','veux','tâche'].includes(t))??[];
 const continuing=!!query&&/^(reprends|continue|reprendre|resume)\b/i.test(query);
 const entries=jobs.filter(j=>j.agentId===agentId&&j.id!==currentId&&!['completed','cancelled'].includes(j.state)&&(query===undefined||continuing||terms.some(t=>j.goal.toLocaleLowerCase().includes(t)))).sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt)).slice(0,4).map(j=>({taskId:j.id,state:j.state,objective:j.goal.slice(0,400),updatedAt:j.updatedAt,pending:j.checkpoint.mission.checkpoint?.cortex?.pending?.slice(0,6),evidence:j.checkpoint.evidence.filter(e=>e.verified).slice(-4).map(e=>({reference:e.reference,at:e.at})),usage:j.usage}));
 return entries.length?`\nÉtat enregistré de tes autres tâches (historique, pas des faits actuels ni une demande de les relancer) : ${JSON.stringify(entries)}`:'';
}
