import type {Model} from '../domain/types';
import type {UsageEvent} from './usage';
import {estimateModelCost} from './modelCost';
/** Historical counters have no input/output split: use an explicit 80/20 assumption. */
export function estimateUsageEvents(events:UsageEvent[],models:Model[]):UsageEvent[]{return events.map(event=>{
 if(event.pending||event.local||typeof event.costUsd==='number')return event;
 const model=models.find(m=>m.id===event.modelId||m.providerId===event.providerId&&(m.providerModelId===event.modelId||m.name===event.modelId));
 const free=event.providerId==='runtime:opencode';
 const pricing=model?.pricing??(free?{input:0,output:0,source:'OpenCode gratuit'}:{input:1,output:3,source:'Hypothèse indicative sans tarif disponible'});
 const input=event.inputTokens??Math.round(event.tokens*.8),output=event.outputTokens??Math.max(0,event.tokens-input);
 return {...event,costUsd:estimateModelCost(pricing,input,output),costEstimated:true};
 });}
