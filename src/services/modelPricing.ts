import type {Model,Provider} from '../domain/types';
import {solarStore} from './store';
import {providerFetch} from './transport';
export {estimateModelCost} from './modelCost';
export async function refreshModelPricing(){const[models,providers]=await Promise.all([solarStore.listModels(),solarStore.listProviders()]);let catalog:Record<string,{models?:Record<string,{cost?:{input?:number;output?:number;cache_read?:number}}>}>;try{const response=await providerFetch('https://models.dev/api.json',{signal:AbortSignal.timeout(10000)});if(!response.ok)return;catalog=await response.json();}catch{return;}
 for(const model of models){const p=providers.find(p=>p.id===model.providerId);if(!p)continue;if(p.protocol==='ollama'){await solarStore.saveModel({...model,pricing:{input:0,output:0,source:'Local'}});continue;}const id=pricingProvider(p);const cost=id?catalog[id]?.models?.[(model.providerModelId??model.name).replace(/^(?:openai|opencode)\//,'')]?.cost:undefined;if(cost&&typeof cost.input==='number'&&typeof cost.output==='number'&&cost.input>=0&&cost.output>=0)await solarStore.saveModel({...model,pricing:{input:cost.input,output:cost.output,cacheRead:cost.cache_read,source:'models.dev'}});}
}
function pricingProvider(p:Provider){if(p.id==='runtime:chatgpt')return 'openai';try{const h=new URL(p.baseUrl).hostname;return h==='api.openai.com'?'openai':h==='api.anthropic.com'?'anthropic':h==='openrouter.ai'?'openrouter':undefined;}catch{return undefined;}}
