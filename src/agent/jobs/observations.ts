import {jobs} from './store';
import {canonical} from './gateway';
/** Raw observations already live in the tenant-scoped durable checkpoint. This
 * reader exposes a small selected field, never another task or arbitrary file. */
export async function readObservation(taskId:string,reference:string,path:(string|number)[]=[],offset=0,limit=4000){
 if(!/^[a-f0-9]{64}$/.test(reference)||path.length>12||path.some(k=>typeof k==='number'?!Number.isSafeInteger(k)||k<0:typeof k!=='string'||['__proto__','constructor','prototype'].includes(k))||!Number.isSafeInteger(offset)||offset<0||!Number.isSafeInteger(limit)||limit<1||limit>8000)throw Error('Seleção de observação inválida.');
 const job=await jobs.get(taskId),step=job?.checkpoint.steps.find(s=>s.key===reference&&s.state==='confirmed');if(!step)throw Error('Observação indisponível nesta tarefa.');
 let value=step.result;for(const key of path){if(!value||typeof value!=='object'||!Object.hasOwn(value,key))throw Error('Campo ausente da observação.');value=(value as Record<string,unknown>)[key];}
 const text=typeof value==='string'?value:canonical(value);
 return {reference,path,observedAt:step.observedAt??step.at,verified:step.verified,offset,text:text.slice(offset,offset+limit),totalCharacters:text.length,partial:offset>0||offset+limit<text.length};
}
export async function observationReference(taskId:string,tool:string,args:unknown){const job=await jobs.get(taskId);return job?.checkpoint.steps.findLast(s=>s.tool===tool&&s.inputKey===canonical(args)&&s.state==='confirmed')?.key;}
