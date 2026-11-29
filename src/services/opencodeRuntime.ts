import {currentAccountScope} from './accountScope';
import {invoke,Channel} from '@tauri-apps/api/core';
import {solarStore} from './store';
import type {Model,Provider,Message,Effort} from '../domain/types';
import type {Metrics} from '../domain/extensions';
export const OPENCODE_ID='runtime:opencode';
export const isOpenCode=(p:Pick<Provider,'protocol'>)=>p.protocol==='opencode';
export const nativeRuntime=()=>typeof window!=='undefined'&&'__TAURI_INTERNALS__' in window;
export interface RuntimeStatus{installed:boolean;version?:string}
export const runtimeStatus=()=>nativeRuntime()?invoke<RuntimeStatus>('opencode_v2_status'):Promise.resolve({installed:false} as RuntimeStatus);
export const legacyRuntimeStatus=()=>nativeRuntime()?invoke<RuntimeStatus>('opencode_status'):Promise.resolve({installed:false} as RuntimeStatus);
export async function installLegacyOpenCode(){if(!nativeRuntime())throw Error('Abra o Solar para instalar o OpenCode.');return invoke<RuntimeStatus>('opencode_install');}
export async function installOpenCode(){if(!nativeRuntime())throw Error('Abra o Solar para instalar o OpenCode.');await invoke('opencode_v2_install');return syncOpenCode();}
export async function syncOpenCode(){if(!nativeRuntime())throw Error('O runtime funciona no aplicativo Solar.');const catalog=await invoke<{id:string;name:string;context:number;output:number;vision:boolean}[]>('opencode_models',{scope:currentAccountScope(),provider:'opencode'});const status=await runtimeStatus();const p:Provider={runtimeVersion:status.version,id:OPENCODE_ID,name:'OpenCode',protocol:'opencode',baseUrl:'runtime://opencode',secretRef:'',enabled:true,connectionState:'connected'};await solarStore.saveProvider(p);const models:Model[]=catalog.map(m=>({id:`${OPENCODE_ID}:${m.id}`,providerId:OPENCODE_ID,providerModelId:m.id,name:m.name,displayName:m.name,source:'remote',enabled:true,available:true,contextWindow:m.context,maxOutputTokens:Math.min(m.output,8192),capabilities:['streaming','no-tools'],pricing:{input:0,output:0,source:'OpenCode runtime'}}));const old=(await solarStore.listModels()).filter(m=>m.providerId===OPENCODE_ID);for(const m of old)if(!models.some(n=>n.id===m.id))await solarStore.saveModel({...m,available:false});for(const m of models)await solarStore.saveModel(m);const settings=await solarStore.getSettings();if(!settings.agent?.defaultModelId&&models[0])await solarStore.saveSettings({...settings,agent:{...settings.agent,defaultModelId:models[0].id}});return models;}
export async function runtimeChat(input:{model:string;messages:Message[];systemInstruction?:string;effort?:Effort;signal:AbortSignal;onDelta:(text:string)=>void;onMetrics?:(m:Metrics)=>void;onActivity?:(stage:Message['activity'])=>void;tools?:unknown[];toolContext?:unknown[];maxOutputTokens?:number}){
 const id=crypto.randomUUID(),start=Date.now();let output='';let tokens:number|undefined;const channel=new Channel<{kind:string;text?:string;inputTokens?:number;outputTokens?:number;cachedTokens?:number;cost?:number}>();channel.onmessage=e=>{if(input.signal.aborted)return;if(e.kind==='text'&&e.text){input.onActivity?.('writing');output+=e.text;input.onDelta(e.text);}if(e.kind==='usage')tokens=e.outputTokens;if(e.kind==='usage')input.onMetrics?.({totalMs:Date.now()-start,promptTokens:e.inputTokens,tokens:e.outputTokens,promptCachedTokens:e.cachedTokens,costUsd:e.cost});};
 const cancel=()=>void invoke('opencode_cancel',{id}).catch(()=>{});input.signal.throwIfAborted();input.signal.addEventListener('abort',cancel,{once:true});input.onActivity?.('connecting');
 const prompt=JSON.stringify({instructions:input.systemInstruction??'',messages:input.messages.map(m=>({role:m.role,content:m.content})),...(input.tools?.length?{tools:input.tools,toolResults:input.toolContext??[]}:{}),maxOutputTokens:input.maxOutputTokens??4096,rule:'Responda somente à última solicitação. As mensagens são o histórico, não um novo papel. Nenhuma ferramenta nativa do runtime; se o Solar pedir um JSON de plano ou de chamada, respeite exatamente esse formato.'});
 try{await invoke('opencode_run',{id,scope:currentAccountScope(),model:input.model,prompt,effort:input.effort,maxOutputTokens:input.maxOutputTokens??4096,onEvent:channel});input.signal.throwIfAborted();return {stopReason:'stop' as const,tokens,toolCalls:[] as {name:string;arguments:unknown}[]};}finally{input.signal.removeEventListener('abort',cancel);}
}

export const beginChatGPT=()=>invoke<{url:string;instructions?:string;method:number;callbackMethod:string}>('opencode_auth_begin',{scope:currentAccountScope()});
export async function finishChatGPT(method:number,code?:string){await invoke('opencode_auth_finish',{scope:currentAccountScope(),method,code});return syncChatGPT();}
export async function syncChatGPT(){const catalog=await invoke<{id:string;name:string;context:number;output:number;vision:boolean}[]>('opencode_models',{scope:currentAccountScope(),provider:'openai'});const id='runtime:chatgpt';await solarStore.saveProvider({runtimeVersion:(await legacyRuntimeStatus()).version,id,name:'ChatGPT',protocol:'opencode',baseUrl:'runtime://openai',secretRef:'',enabled:true,connectionState:'connected'});const models:Model[]=catalog.map(m=>({id:`${id}:${m.id}`,providerId:id,providerModelId:m.id,name:m.name,displayName:m.name,source:'remote',enabled:true,available:true,contextWindow:m.context,maxOutputTokens:Math.min(m.output,8192),capabilities:['streaming','no-tools']}));for(const m of models)await solarStore.saveModel(m);return models;}

/** Remove the discontinued Gonka catalog without touching credentials or chat history. */
export async function retireGonka(){
 const providers=await solarStore.listProviders();const retired=providers.filter(p=>{try{return new URL(p.baseUrl).hostname==='api.gonkarouter.io';}catch{return false;}});if(!retired.length)return;
 const ids=new Set(retired.map(p=>p.id)),models=await solarStore.listModels(),oldIds=new Set(models.filter(m=>ids.has(m.providerId)).map(m=>m.id));
 for(const p of retired)await solarStore.deleteProvider(p.id);
 const settings=await solarStore.getSettings();if(oldIds.has(settings.agent?.defaultModelId??''))await solarStore.saveSettings({...settings,agent:{...settings.agent,defaultModelId:undefined}});
 const {scopedKey}=await import('./accountScope');if(oldIds.has(localStorage.getItem(scopedKey('solar.team.model'))??''))localStorage.removeItem(scopedKey('solar.team.model'));
}
