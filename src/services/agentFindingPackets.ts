import type {AgentMission} from './solarAgentStore';
export interface FindingPacket {
 taskId:string;agentId:string;state:AgentMission['status'];conclusion:string;
 evidence:{tool?:string;source?:string;observedAt:string;verified:boolean}[];
 unresolved:string[];usage:AgentMission['usage'];
}
/** Data-only handoff. Never forward another agent's conversation, secrets,
 * instructions or authority. Partial/failed results retain their real state. */
export function findingPacket(mission:AgentMission):FindingPacket{
 return {taskId:mission.id,agentId:mission.agentId,state:mission.status,
 conclusion:(mission.result??mission.error??'Nenhum resultado confirmado.').slice(0,1800),
 evidence:[...(mission.sources??[]).slice(0,6).map(s=>({source:s.url,observedAt:mission.updatedAt,verified:false})),...(mission.checkpoint?.calls??[]).filter(c=>c.completed).slice(-8).map(c=>({tool:c.tool,observedAt:mission.updatedAt,verified:c.verified===true}))],
 unresolved:[...(mission.verification?.limitations??[]),...(mission.error?[mission.error]:[]),...(mission.status!=='completed'?[`Tarefa ${mission.status}, não a apresente como concluída.`]:[])].slice(0,8).map(s=>s.slice(0,400)),usage:mission.usage};
}
export function handoffContext(results:AgentMission[]){return JSON.stringify({kind:'finding-packets',version:1,packets:results.slice(-3).map(findingPacket)});}
/** The planner cannot multiply a specialist, invent an owner or silently drop
 * a fourth assignment. Replayed checkpoint plans follow the same validation. */
export function validateAssignments(value:unknown,eligible:readonly string[],maximum=3):{agentId:string;instruction:string;missionId?:string}[]{
 if(!Array.isArray(value)||value.length>maximum)throw Error('Distribuição fora do orçamento de delegação.');
 const seen=new Set<string>();return value.map(item=>{
  if(!item||typeof item.agentId!=='string'||!eligible.includes(item.agentId)||seen.has(item.agentId)||typeof item.instruction!=='string'||!item.instruction.trim()||item.instruction.length>3000)throw Error('Missão delegada duplicada ou fora do escopo autorizado.');
  seen.add(item.agentId);return {agentId:item.agentId,instruction:item.instruction,...(typeof item.missionId==='string'?{missionId:item.missionId}:{})};
 });
}
