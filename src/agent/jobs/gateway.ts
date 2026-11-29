import {jobs} from './store';
import {fenced,transition,decideJobApproval} from './lifecycle';
import {JobBlocked,type DurableToolGate,type JobStep} from './types';
import type {ToolApproval,ToolDefinition} from '../../services/toolRegistry';
import {validateToolParameters} from '../../services/toolSchema';
export function canonical(value:unknown):string{if(value===undefined)return 'null';if(!value||typeof value!=='object')return JSON.stringify(value);if(Array.isArray(value))return '['+value.map(canonical).join(',')+']';return '{'+Object.keys(value).sort().map(k=>JSON.stringify(k)+':'+canonical((value as Record<string,unknown>)[k])).join(',')+'}';}
export async function fingerprint(value:unknown){const bytes=new TextEncoder().encode(canonical(value));const hash=await crypto.subtle.digest('SHA-256',bytes);return Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('');}
function hasCredentials(value:unknown):boolean{if(Array.isArray(value))return value.some(hasCredentials);return !!value&&typeof value==='object'&&Object.entries(value).some(([k,v])=>/^(?:access_?token|refresh_?token|api_?key|authorization|password|secret|cookie)$/i.test(k)||hasCredentials(v));}
const mutating=(tool:ToolDefinition)=>tool.externalEffects===true||tool.risk!==undefined&&tool.risk!=='read'||tool.permissions.some(p=>/\.write$|execution/.test(p));
function retained(value:unknown):unknown{if(Array.isArray(value))return value.map(retained);if(value&&typeof value==='object')return Object.fromEntries(Object.entries(value).filter(([k])=>!/^(?:access_?token|refresh_?token|api_?key|authorization|password|secret|cookie)$/i.test(k)).map(([k,v])=>[k,retained(v)]));return value;}
export function jobGateway(id:string,token:string,ask?:(request:ToolApproval,signal:AbortSignal)=>Promise<boolean>):DurableToolGate {
 const change=(fn:Parameters<typeof jobs.update>[1],type:string,cause:string)=>jobs.update(id,job=>fn(fenced(job,token)),{type,cause});
 const approve=async(request:ToolApproval,signal:AbortSignal)=>{
  signal.throwIfAborted();if(hasCredentials(request.input))throw new JobBlocked("secret-input","As credenciais devem ficar no cofre, fora dos argumentos de ferramenta.");const key=await fingerprint(request);let job=await jobs.get(id);fenced(job,token);
  let a=job!.approvals.find(a=>a.fingerprint===key);
  if(a?.state==='denied')throw new JobBlocked('approval-denied','A ação foi recusada.');
  if(a?.state==='approved'&&a.expiresAt>Date.now())return true;
  if(!a||a.expiresAt<=Date.now()){
   const item={id:crypto.randomUUID(),fingerprint:key,request:structuredClone(request),state:'pending' as const,expiresAt:Date.now()+15*60000};
   job=await change(j=>{j!.approvals=j!.approvals.filter(a=>a.fingerprint!==key);j!.approvals.push(item);transition(j!,'waiting_approval');return j!;},'approval-request','Validação exata necessária antes da ação.');a=job.approvals.find(a=>a.id===item.id)!;
  }else await change(j=>transition(j!,'waiting_approval'),'approval-wait','Validação preservada, retomada da solicitação.');
  if(!ask)throw new JobBlocked('waiting-approval','Esta ação aguarda a sua validação.');
  const approvalSignal=AbortSignal.any([signal,AbortSignal.timeout(Math.max(1,Math.min(2147483647,a.expiresAt-Date.now())))]);
  const allowed=await new Promise<boolean>((resolve,reject)=>{const expired=()=>{cleanup();reject(new JobBlocked('approval-expired','Esta validação expirou; a ação precisará ser revista antes da retomada.'));};const cleanup=()=>approvalSignal.removeEventListener('abort',expired);approvalSignal.addEventListener('abort',expired,{once:true});if(approvalSignal.aborted){expired();return;}Promise.resolve().then(()=>ask(request,approvalSignal)).then(v=>{cleanup();resolve(v);},e=>{cleanup();reject(e);});});signal.throwIfAborted();await decideJobApproval(id,a.id,allowed);
  if(!allowed)throw new JobBlocked('approval-denied','A ação foi recusada.');
  await change(j=>transition(j!,'running'),'approval-applied','Validação aplicada a esta ação exata.');return true;
 };
 return {approve,async execute(tool,input,identity,signal,operation){
  signal.throwIfAborted();if(hasCredentials(input))throw new JobBlocked("secret-input","Identificador secreto proibido nos argumentos de tarefa.");const job=fenced(await jobs.get(id),token),isWrite=mutating(tool);
  if(!tool.permissions.length)throw new JobBlocked('permission','Ferramenta sem capacidade declarada.');
  if(job.constraints.services&&!job.constraints.services.includes(tool.pluginId??'project'))throw new JobBlocked('scope','Ferramenta fora do escopo da tarefa.');
  if(isWrite&&job.constraints.readOnly)throw new JobBlocked('read-only','Escrita proibida nesta tarefa.');
  if(validateToolParameters(input,tool.parameters).length)throw new JobBlocked('invalid-arguments','Parâmetros inválidos.');
  const key=await fingerprint({tool:tool.name,input,identity,schema:tool.parameters,permissions:tool.permissions,owner:job.ownerId}),previous=job.checkpoint.steps.find(s=>s.key===key);
  const fresh=previous?.mutating||!!previous?.observedAt&&Date.now()-Date.parse(previous.observedAt)<(tool.readMaxAgeMs??previous.maxAgeMs??300000);
  if(previous?.state==='confirmed'&&fresh)return structuredClone(previous.result);
  if(previous?.mutating){
   if(!tool.reconcile)throw new JobBlocked('reconciliation-required','Esta ação pode ter sido bem-sucedida antes da interrupção. Verifique o estado externo dela antes de qualquer retomada.');
   const recovered=await tool.reconcile(input,`${id}:${key}`,signal);signal.throwIfAborted();
   if(!recovered?.confirmed)throw new JobBlocked('reconciliation-required','O estado externo da ação continua incerto; nenhum reenvio realizado.');
   if(tool.outputSchema&&validateToolParameters(recovered.result,tool.outputSchema).length)throw new JobBlocked('invalid-result','Resultado de reconciliação inválido.');
   await tool.verify?.(input,recovered.result,signal);
   await change(j=>{const s=j!.checkpoint.steps.find(s=>s.key===key)!;s.state='confirmed';s.result=retained(recovered.result);s.verified=!!tool.verify;return j!;},'reconciled','Efeito encontrado no estado externo, sem repeti-lo.');return recovered.result;
  }
  if(isWrite)await approve({tool:tool.name,plugin:tool.pluginId??'project',account:identity,description:tool.description,input:structuredClone(input),risk:tool.risk??'write'},signal);
  await change(j=>{if(j!.usage.toolCalls>=j!.budgets.maxToolCalls)throw new JobBlocked('tool-budget','Orçamento de ferramentas do ciclo atingido.');transition(j!,'running');j!.usage.toolCalls++;const step:JobStep={key,tool:tool.name,identity,inputKey:canonical(input),mutating:isWrite,state:'intent',verified:false,attempts:(previous?.state==='confirmed'?0:previous?.attempts??0)+1,at:new Date().toISOString()};if(step.attempts>2)throw new JobBlocked('stagnation','Esta ferramenta falha sem progresso.');j!.checkpoint.steps=j!.checkpoint.steps.filter(s=>s.key!==key).concat(step);return j!;},'tool-intent',`${tool.name}: intenção registrada antes da execução.`);
  try{
   const result=await operation();signal.throwIfAborted();const saved=retained(result);if(canonical(saved).length>1_000_000)throw new JobBlocked('observation-size','Observação volumosa demais para o checkpoint.');
   await change(j=>{const s=j!.checkpoint.steps.find(s=>s.key===key)!;s.state='confirmed';s.result=saved;s.observedAt=new Date().toISOString();s.maxAgeMs=tool.readMaxAgeMs??300000;s.verified=!isWrite||!!tool.verify;j!.checkpoint.evidence.push({kind:'tool-result',reference:key,verified:s.verified,at:new Date().toISOString()});return j!;},'tool-confirmed',`${tool.name}: resultado recebido e contrato verificado.`);return result;
  }catch(error){
   // Once an effect started, errors/timeouts do not prove it failed externally.
   await change(j=>{const s=j!.checkpoint.steps.find(s=>s.key===key);if(s)s.state='uncertain';return j!;},'tool-interrupted',`${tool.name}: conclusão não confirmada.`).catch(()=>{});throw error;
  }
 }};
}
