import {JobBlocked,type AgentJob} from './types';
import {canonical} from './gateway';
import type {CortexToolCall} from '../../lib/cortex/tool-runtime';
/** Cumulative across cycles, not a new allowance every time the app resumes. */
export function remainingJobBudget(job:AgentJob){
 const used=job.usage;
 const budget={maxModelCalls:Math.max(0,(job.budgets.maxModelCalls??job.profile.budget?.maxModelCalls??24)-used.modelCalls),maxTokens:Math.max(0,(job.budgets.maxTokens??job.profile.budget?.maxTokens??500000)-used.inputTokens-used.outputTokens),maxToolCalls:Math.max(0,job.budgets.maxToolCalls-used.toolCalls)};
 if(!budget.maxModelCalls||!budget.maxTokens)throw new JobBlocked('model-budget','Orçamento de modelo desta tarefa atingido; resultados preservados.');
 return budget;
}
export function restoredCalls(job:AgentJob,now=Date.now()){
 return job.checkpoint.mission.checkpoint?.calls?.map(call=>{
  // Confirmed writes carry receipts and must never be replayed for freshness.
  if(call.externalEffects)return structuredClone(call);
  const step=job.checkpoint.steps.findLast(s=>s.tool===call.tool&&JSON.stringify(s.result)!==undefined&&s.state==='confirmed'&&canonicalArgs(s,call));
  const fresh=step?.observedAt&&now-Date.parse(step.observedAt)<(step.maxAgeMs??300000);
  return fresh?structuredClone(call):{...structuredClone(call),result:'[not retained]'};
 });
}
// Tool identities are scoped by the durable gateway. Match the observed call to
// its input hash stored with the step; old snapshots without input are stale.
function canonicalArgs(step:AgentJob['checkpoint']['steps'][number],call:CortexToolCall){return step.inputKey!==undefined&&step.inputKey===canonical(call.arguments);}
