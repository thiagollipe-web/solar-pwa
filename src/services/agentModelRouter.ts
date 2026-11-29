import type {Model,Provider} from '../domain/types';
import type {SolarAgent} from './solarAgentStore';
export type AgentTaskClass='conversation'|'tools'|'coding'|'vision';
export interface AgentModelRouting {routes:Partial<Record<AgentTaskClass,string>>}
/** Routing is configured by the user, never invented by a model. Routes stay
 * with the already selected provider; no silent local→cloud transfer. */
export function routeAgentModel(agent:SolarAgent,providers:Provider[],models:Model[],taskClass:AgentTaskClass='conversation'){
 const provider=providers.find(p=>p.id===agent.providerId&&p.enabled);
 if(!provider)throw Error('Fournisseur de cet agent indisponible.');
 const requested=agent.modelRouting?.routes[taskClass]??agent.modelId;
 const model=models.find(m=>m.id===requested&&m.providerId===provider.id&&m.enabled&&m.available!==false);
 if(!model)throw Error('Le modèle configuré pour cette tâche est indisponible. Aucun autre fournisseur n’a été utilisé.');
 if(taskClass==='vision'&&!model.capabilities.includes('vision'))throw Error('Le modèle configuré ne prend pas en charge les images. Choisis un modèle de vision.');
 return {provider,model,taskClass,routed:model.id!==agent.modelId};
}
export function agentTaskClass(prompt:string,hasImages=false):AgentTaskClass{
 if(hasImages)return 'vision';
 if(/\b(?:code|repo|repository|typescript|javascript|python|rust|compil|tests?|débog|bug)\b/i.test(prompt))return 'coding';
 if(/\b(?:gmail|outlook|agenda|calendar|github|drive|slack|linear|notion|connecteur|fichier|dossier)\b/i.test(prompt))return 'tools';
 return 'conversation';
}
