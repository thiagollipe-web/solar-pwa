import {agentName} from './agentNames.ts';
import {latestFinishedReply} from './agentReadState.ts';
import {readUsage} from './usage.ts';
import {SOLAR_PLANS,effectiveSolarLimits} from './solarPlans.ts';
import {learnWorkspaceInput,observeWorkspace,type AgentWorkspace,type RoutineKind} from "./agentWorkspaces.ts";
import {watchOutcome} from "./missionEvidence.ts";
import { learnNotebook, type AgentNotebook } from "./agentNotebook.ts";
import { scopedKey } from "./accountScope.ts";
import { currentAccountScope } from "./accountScope.ts";
import type { Effort, AgentAccessMode } from "../domain/types.ts";

export type MissionStatus = "queued" | "running" | "permission" | "paused" | "completed" | "failed" | "cancelled" | "waiting" | "partial";
export type ConnectionGrant = `${string}.read` | `${string}.write`;
export interface SolarAgent {
  modelRouting?:import('./agentModelRouter').AgentModelRouting;
  setupKey?:string;
  id: string; ownerId: string; name: string; description: string; instructions: string;
  providerId: string; modelId: string; effort: Effort; enabled: boolean;
  grants: ConnectionGrant[]; skillIds: string[]; memoryEnabled: boolean;
  budget?:{maxModelCalls?:number;maxToolCalls?:number;maxTokens?:number;maxDurationMs?:number};accessMode?: AgentAccessMode;
  createdAt: string; updatedAt: string;
}
export type MascotId = 'orbit'|'drop'|'spark'|'petal'|'pebble';
export interface TeamProfile {libraryFolders?:{id:string;name:string;files:string[]}[];pinned?:boolean; color?:string; manager?:boolean;lastReadMissionId?:string;agentId:string;conversationId:string;mascot:MascotId;needsRole?:boolean;role?:string;suggestions?:{roleTitle?:string;role:string;status:"ready"|"error";items:{id:string;service:string;text:string}[];error?:string}}
export interface MissionEvent { at: string; kind: "started" | "tool" | "verified" | "error" | "paused"; detail: string }
export interface AgentMission {
  sourceEvent?:{service:string;connectionId:string;context:string};
  question?:import("../domain/types").AgentQuestion;
  sources?:import('../domain/extensions').SearchSource[];
  workspaceId?:string;kind?:RoutineKind;verification?:{checked:number;limitations:string[]};id: string; agentId: string; goal: string; requestText?: string; status: MissionStatus; createdAt: string; updatedAt: string;
  evidenceDigest?:string;usage?:{inputTokens?:number;outputTokens?:number;modelCalls?:number;toolCalls?:number;elapsedMs?:number;estimated?:boolean};origin?: "initiative"; result?: string; error?: string; events: MissionEvent[]; checkpoint?: { delegations?:{agentId:string;instruction:string;missionId:string}[]; cortex?:import("../lib/cortex/tool-runtime.ts").CortexToolTelemetry; toolName?: string; toolResult?: string; response?: string; calls?: import("../lib/cortex/tool-runtime.ts").CortexToolCall[] };
}
export interface AgentMemory {
  id: string; scope: "user" | "project" | "agent" | "skill"; agentId?: string; projectId?: string;
  content: string; source: string; conversationId?: string; status: "current" | "obsolete";
  confirmed: boolean; createdAt: string; updatedAt: string;
}
export interface AgentAutomation {
  sourceEvent?:{service:string;connectionId:string;context:string};
  workspaceId?:string;kind?:RoutineKind;readConsent?:{providerId:string;modelId:string;services:string[];connections:Record<string,string>;instruction:string;resources:string};id: string; agentId: string; instruction: string; frequency: "once" | "daily" | "weekly";
  localDate?: string; localTime: string; timezone: string; weekdays?: number[]; enabled: boolean;
  notifyOn?:"always"|"changes";lastEvidenceDigest?:string;lastCheckedAt?:string;lastNotifiedAt?:string;nextRunAt: string; interactiveOnce?: boolean; lastOccurrence?: string; lastResult?: string; missed?: boolean;
  createdAt: string; updatedAt: string;
}
export interface AgentEventRule {id:string;agentId:string;service:string;connectionId:string;type:string;instruction:string;enabled:boolean;createdAt:string;updatedAt:string}
export interface AgentData {eventRules?:AgentEventRule[];eventReceipts?:{key:string;at:string;automationIds:string[]}[];removedTeamProfiles?:TeamProfile[];configurationNamesVersion?:1; configuration?:import("./setupTypes").SetupState;manager?:import("./setupTypes").TeamManager; team?:{version:1;personalized?:true;readReceipts?:1;selected:string;profiles:TeamProfile[]}; workspaces?:AgentWorkspace[];workspaceConversations?:Record<string,string>; version: 1; notebooks?: Record<string, AgentNotebook>; memorySettings?: { enabled: boolean; cloud: boolean }; atlas?: { version: 1; agentId: string; conversationId: string }; agents: SolarAgent[]; missions: AgentMission[]; memories: AgentMemory[]; automations: AgentAutomation[] }
const empty = (): AgentData => ({ version: 1, agents: [], missions: [], memories: [], automations: [] });
let queue = Promise.resolve();
const native = () => typeof window !== "undefined" && Boolean((window as Window & { __TAURI_INTERNALS__?: unknown }).__TAURI_INTERNALS__);
async function read(): Promise<AgentData> {
  let value: AgentData | null;
  if (native()) {
    const store = await (await import("@tauri-apps/plugin-store")).load(scopedKey("solar.agent") + ".json", { defaults: {}, autoSave: false });
    value = await store.get<AgentData>("data") ?? null;
  } else value = JSON.parse(localStorage.getItem(scopedKey("solar.agent.v1")) ?? "null");
  if (!value) return empty();
  if (value.version !== 1 || !Array.isArray(value.agents) || !Array.isArray(value.missions) || !Array.isArray(value.memories) || !Array.isArray(value.automations)) throw new Error("Armazenamento do Solar Agent incompatível; nenhum dado foi sobrescrito.");
  return value;
}
async function write(data: AgentData) {
  if (native()) {
    const store = await (await import("@tauri-apps/plugin-store")).load(scopedKey("solar.agent") + ".json", { defaults: {}, autoSave: false });
    await store.set("data", data); await store.save();
  } else localStorage.setItem(scopedKey("solar.agent.v1"), JSON.stringify(data));
}
async function mutate(fn: (data: AgentData) => void): Promise<AgentData> {
  const owner = currentAccountScope();
  const next = queue.then(async () => { if (owner !== currentAccountScope()) throw new Error("Conta do Solar modificada."); const data = await read(); fn(data); await write(data); return structuredClone(data); });
  queue = next.then(() => {}, () => {}); return next;
}
export const solarAgentStore = {
  async saveEventRule(rule:AgentEventRule){return mutate(data=>{if(!data.agents.some(a=>a.id===rule.agentId))throw Error('Agent introuvable.');data.eventRules=[...(data.eventRules??[]).filter(r=>r.id!==rule.id),structuredClone(rule)];});},
  async enqueueConnectorEvent(event:{id:string;service:string;type:string;connectionId:string;occurredAt:string;data:unknown},key:string){
    let result:{duplicate:boolean;automationIds:string[]}={duplicate:false,automationIds:[]};
    await mutate(data=>{
      const previous=data.eventReceipts?.find(r=>r.key===key);if(previous){result={duplicate:true,automationIds:[...previous.automationIds]};return;}
      const rules=(data.eventRules??[]).filter(r=>r.enabled&&r.service===event.service&&r.connectionId===event.connectionId&&r.type===event.type&&data.agents.some(a=>a.id===r.agentId&&a.enabled));
      if(rules.length>8)throw Error('Rotinas demais para este evento; reduza o número de destinatários.');
      const at=new Date().toISOString();
      for(const rule of rules){
        const id=crypto.randomUUID();result.automationIds.push(id);
        data.automations.push({id,agentId:rule.agentId,instruction:rule.instruction,sourceEvent:{service:event.service,connectionId:event.connectionId,context:JSON.stringify(event)},frequency:'once',localTime:'00:00',timezone:'UTC',enabled:true,nextRunAt:at,createdAt:at,updatedAt:at});
      }
      // Receipts are retained: old notifications cannot silently replay writes.
      if((data.eventReceipts?.length??0)>=10000)throw Error('Registro de eventos cheio; arquivamento necessário antes de receber novos eventos.');
      (data.eventReceipts??=[]).push({key,at,automationIds:[...result.automationIds]});
    });
    if(typeof window!=='undefined')window.dispatchEvent(new Event('solar-automations-changed'));
    return result;
  },
  async normalizeConfigurationNames(){return mutate(data=>{
    const managerId=data.manager?.agentId??data.configuration?.created.manager;
    if(!managerId||data.configurationNamesVersion===1)return;
    data.configurationNamesVersion=1;
    const ids=new Set(Object.values(data.configuration?.created??{}));
    for(const a of data.agents)if(a.id!==managerId&&a.name.toLocaleLowerCase()==='atlas')ids.add(a.id);
    const used=new Set(data.agents.filter(a=>a.id!==managerId&&!ids.has(a.id)).map(a=>a.name.toLocaleLowerCase()));used.add('atlas');
    const manager=data.agents.find(a=>a.id===managerId);if(manager)manager.name='Atlas';
    for(const a of data.agents.filter(a=>a.id!==managerId&&ids.has(a.id)))a.name=agentName(a.name,used);
    const proposal=data.configuration?.proposal;if(proposal){proposal.manager.name='Atlas';for(const p of proposal.agents){const a=data.agents.find(a=>a.id===(p.existingAgentId??data.configuration?.created[p.key]));if(a)p.name=a.name;}}
  });},
  async nameTeamManager(id:string){return mutate(data=>{const agent=data.agents.find(a=>a.id===id);if(!agent)throw Error('Gerente indisponível.');if(data.agents.some(a=>a.id!==id&&a.name.toLocaleLowerCase()==='atlas'))throw Error('Outro agente já tem o nome Atlas. Associe-o ao gerente ou renomeie-o.');agent.name='Atlas';});},
  async ensureTeam(_defaults:{providerId:string;modelId:string},conversationIds:string[]=[]){return mutate(data=>{
    if(data.team){
      if(data.team.version!==1||!Array.isArray(data.team.profiles)||data.team.profiles.some(p=>!p||!data.agents.some(a=>a.id===p.agentId)||typeof p.conversationId!=="string"||!p.conversationId.startsWith("atlas:")||!["orbit","drop","spark","petal","pebble"].includes(p.mascot))||new Set(data.team.profiles.map(p=>p.agentId)).size!==data.team.profiles.length||new Set(data.team.profiles.map(p=>p.conversationId)).size!==data.team.profiles.length||(data.team.profiles.length&&!data.team.profiles.some(p=>p.agentId===data.team!.selected)))throw Error("A equipe do Solar não pode ser restaurada. Nenhum dado foi substituído.");
      // Restoring an existing team never removes authored or seeded profiles.
      data.team.personalized=true;
      if(data.team.readReceipts!==1){for(const p of data.team.profiles)p.lastReadMissionId=latestFinishedReply(data.missions,p.agentId)?.id??'';data.team.readReceipts=1;}
      return;
    }
    // Existing authored agents migrate; a new account starts genuinely empty.
    const profiles:TeamProfile[]=data.agents.map(a=>({agentId:a.id,conversationId:data.atlas?.agentId===a.id?data.atlas.conversationId:`atlas:team:${crypto.randomUUID()}`,mascot:'orbit',role:a.instructions}));
    for(const p of profiles)p.lastReadMissionId=latestFinishedReply(data.missions,p.agentId)?.id??'';
    data.team={version:1,personalized:true,readReceipts:1,selected:profiles[0]?.agentId??'',profiles};
  });},
  async createTeamAgent(name:string,mascot:MascotId,defaults:{providerId:string;modelId:string},role?:string,setupKey?:string){let created:TeamProfile|undefined;await mutate(data=>{
    // Auto-reparo: se a equipe ainda não existe no armazenamento (ex.: a
    // inicialização não persistiu), cria a equipe vazia aqui em vez de
    // rejeitar o cadastro com erro de validação.
    if(!data.team)data.team={version:1,personalized:true,readReceipts:1,selected:'',profiles:[]};
 if(setupKey){const existing=data.agents.find(a=>a.setupKey===setupKey);if(existing){created=data.team?.profiles.find(p=>p.agentId===existing.id);if(created)return;throw Error("Agente criado fora desta equipe.");}}
 const plan=readUsage().plan;if((data.team?.profiles.length??0)>=effectiveSolarLimits(plan).agents)throw Error(`Sua oferta ${SOLAR_PLANS[plan].name} atingiu o limite de agentes. Seus agentes existentes foram mantidos; consulte Assinatura para criar mais.`);
    name=name.trim();if(role!==undefined&&(!role.trim()||role.trim().length>12000))throw Error("Descreva o papel dele em no máximo 12.000 caracteres.");if(!data.team||!name||name.length>60||/[\u0000-\u001f]/.test(name)||!['orbit','drop','spark','petal','pebble'].includes(mascot))throw Error("Escolha um nome e um mascote válidos.");
    if(data.team.profiles.some(p=>data.agents.find(a=>a.id===p.agentId)?.name.toLocaleLowerCase()===name.toLocaleLowerCase()))throw Error("Um agente já tem este nome.");
    const at=new Date().toISOString(),id=crypto.randomUUID();
    data.agents.push({id,setupKey,ownerId:currentAccountScope(),name,description:'Um novo papel a definir.',instructions:'Responda de forma natural e breve. Pergunte ao usuário qual papel ele quer confiar a você.',...defaults,effort:'medium',enabled:true,grants:[],skillIds:[],memoryEnabled:true,accessMode:'standard',createdAt:at,updatedAt:at});
    created={lastReadMissionId:'',agentId:id,conversationId:`atlas:team:${crypto.randomUUID()}`,mascot,needsRole:!role,role:role?.trim()};if(role){const a=data.agents.at(-1)!;a.description=role.trim().slice(0,220);a.instructions=role.trim()+'\nResponda de forma natural e breve. Respeite as permissões efetivas e verifique os resultados.';}data.team.profiles.push(created);data.team.selected=id;
  });return created!;},
  async saveConfiguration(configuration:import('./setupTypes').SetupState){return mutate(data=>{data.configuration=structuredClone(configuration);});},
  async saveManager(manager:import('./setupTypes').TeamManager){return mutate(data=>{if(!data.team?.profiles.some(p=>p.agentId===manager.agentId))throw Error('Gerente indisponível.');data.manager=structuredClone(manager);data.configurationNamesVersion=1;});},
  async updateManager(update:(manager:import('./setupTypes').TeamManager)=>void){return mutate(data=>{if(data.manager)update(data.manager);});},
  async placeTeamAgent(id:string,beforeId:string|undefined,manager:boolean,after=false){return mutate(data=>{const list=data.team?.profiles;if(!list)throw Error("Equipe indisponível.");const p=list.find(p=>p.agentId===id);if(!p||beforeId&&!list.some(p=>p.agentId===beforeId))throw Error("Agente indisponível.");if(beforeId===id)return;p.manager=manager;p.pinned=manager;data.configurationNamesVersion=1;list.splice(list.indexOf(p),1);const target=beforeId?list.findIndex(p=>p.agentId===beforeId):list.length;list.splice(target+(beforeId&&after?1:0),0,p);if(!data.manager&&manager)data.manager={agentId:id,enabled:false,nextCheckAt:new Date().toISOString(),grants:[],tasks:[]};});},
  async designateManager(id:string,value:boolean){return mutate(data=>{const p=data.team?.profiles.find(p=>p.agentId===id);if(!p)throw Error("Agente indisponível.");p.manager=value;p.pinned=value;data.configurationNamesVersion=1;if(!data.manager&&value)data.manager={agentId:id,enabled:false,nextCheckAt:new Date().toISOString(),grants:[],tasks:[]};});},
  async useTeamModel(providerId:string,modelId:string){return mutate(data=>{for(const a of data.agents){a.providerId=providerId;a.modelId=modelId;a.modelRouting=undefined;a.updatedAt=new Date().toISOString();}if(data.manager)data.manager.enabled=false;});},
  async pinTeamAgent(id:string,pinned:boolean){return mutate(data=>{const p=data.team?.profiles.find(p=>p.agentId===id);if(!p)throw Error("Agente indisponível.");p.pinned=pinned;});},
  async moveTeamAgent(id:string,beforeId:string){return mutate(data=>{const list=data.team?.profiles;if(!list||id===beforeId)return;const from=list.findIndex(p=>p.agentId===id);if(from<0||!list.some(p=>p.agentId===beforeId))throw Error("Agente indisponível.");const [profile]=list.splice(from,1);list.splice(list.findIndex(p=>p.agentId===beforeId),0,profile);});},
  async selectTeamAgent(id:string){return mutate(data=>{if(!data.team?.profiles.some(p=>p.agentId===id))throw Error("Este agente está indisponível.");data.team.selected=id;});},
  async markTeamAgentRead(id:string){return mutate(data=>{const p=data.team?.profiles.find(p=>p.agentId===id);if(p)p.lastReadMissionId=latestFinishedReply(data.missions,id)?.id??'';});},
  async defineTeamAgent(id:string,patch:{name?:string;role?:string;mascot?:MascotId;color?:string}){return mutate(data=>{
    const profile=data.team?.profiles.find(p=>p.agentId===id),agent=data.agents.find(a=>a.id===id);if(!profile||!agent)throw Error("Este agente está indisponível.");
    if(patch.name!==undefined){const name=patch.name.trim();if(!name||name.length>60||/[\u0000-\u001f]/.test(name))throw Error("O nome deve ter entre 1 e 60 caracteres.");if(data.team!.profiles.some(p=>p.agentId!==id&&data.agents.find(a=>a.id===p.agentId)?.name.toLocaleLowerCase()===name.toLocaleLowerCase()))throw Error("Um agente já tem este nome.");agent.name=name;}
    if(patch.role!==undefined){const role=patch.role.trim();if(!role||role.length>12000)throw Error("Descreva o papel dele em no máximo 12.000 caracteres.");agent.description=role.slice(0,220);if(profile.role!==role)delete profile.suggestions;profile.role=role;agent.instructions=role+'\nResponda de forma natural e breve. Respeite as permissões efetivas e verifique os resultados.';profile.needsRole=false;}
    if(patch.color!==undefined){if(!/^#[0-9a-f]{6}$/i.test(patch.color))throw Error("Cor inválida.");profile.color=patch.color;}
    if(patch.mascot!==undefined){if(!['orbit','drop','spark','petal','pebble'].includes(patch.mascot))throw Error("Mascote inválido.");profile.mascot=patch.mascot;}agent.updatedAt=new Date().toISOString();
  });},
  async saveTeamSuggestions(id:string,role:string,result:NonNullable<TeamProfile['suggestions']>){return mutate(data=>{const p=data.team?.profiles.find(p=>p.agentId===id);if(!p||p.role!==role)return;p.suggestions=structuredClone(result);});},
  async ensureAtlas(defaults: { providerId: string; modelId: string; effort: Effort }): Promise<NonNullable<AgentData["atlas"]>> {
    const data = await mutate(data => {
      if (data.atlas) {
        if (data.atlas.version !== 1 || !data.agents.some(item => item.id === data.atlas!.agentId)) throw new Error("Configuração do Atlas incompatível. Os agentes antigos foram mantidos.");
        return;
      }
      const timestamp = new Date().toISOString(), id = crypto.randomUUID();
      // Additive migration: never repurpose an existing agent or silently grant
      // Atlas its permissions, memories or scheduled work.
      data.agents.push({ id, ownerId: currentAccountScope(), name: "Atlas", description: "Seu agente pessoal", instructions: "Responda de forma natural e breve.", ...defaults, enabled: true, grants: [], skillIds: [], memoryEnabled: true, createdAt: timestamp, updatedAt: timestamp });
      data.atlas = { version: 1, agentId: id, conversationId: `atlas:${crypto.randomUUID()}` };
    });
    return data.atlas!;
  },
  async selectAtlasConversation(conversationId:string) { return mutate(data=>{if(!data.atlas||!conversationId.startsWith("atlas:"))throw Error("Conversa do Atlas inválida.");data.atlas.conversationId=conversationId;}); },
  async snapshot() { await queue; return structuredClone(await read()); },
  async saveWorkspace(workspace:AgentWorkspace,conversationId?:string){return mutate(data=>{
    if(!data.agents.some(a=>a.id===workspace.agentId)||!workspace.name.trim()||workspace.name.length>100||workspace.goal.length>2000||workspace.resources.length>12)throw Error("Pasta de trabalho inválida.");
    const existing=data.workspaces?.find(w=>w.id===workspace.id);if(!existing&&(data.workspaces?.length??0)>=100)throw Error("O limite de 100 pastas foi atingido. Exclua uma pasta antiga antes de continuar.");if(existing&&existing.agentId!==workspace.agentId)throw Error("Pasta de outro agente.");
    data.workspaces=[...(data.workspaces??[]).filter(w=>w.id!==workspace.id),structuredClone(workspace)];if(conversationId){data.workspaceConversations??={};data.workspaceConversations[conversationId]=workspace.id;}
  });},
  async updateWorkspaceDefinition(id:string,patch:Pick<AgentWorkspace,'name'|'goal'|'resources'>){return mutate(data=>{const workspace=data.workspaces?.find(w=>w.id===id);if(!workspace||!patch.name.trim()||patch.name.length>100||patch.goal.length>2000||patch.resources.length>12)throw Error("Pasta inválida.");Object.assign(workspace,structuredClone(patch),{updatedAt:new Date().toISOString()});});},
  async linkWorkspace(agentId:string,conversationId:string,id?:string){return mutate(data=>{if(id&&!data.workspaces?.some(w=>w.id===id&&w.agentId===agentId&&!w.archived))throw Error("Pasta indisponível.");data.workspaceConversations??={};if(id)data.workspaceConversations[conversationId]=id;else delete data.workspaceConversations[conversationId];});},
  async deleteWorkspace(id:string){return mutate(data=>{data.workspaces=data.workspaces?.filter(w=>w.id!==id);for(const [conversation,key]of Object.entries(data.workspaceConversations??{}))if(key===id)delete data.workspaceConversations![conversation];});},
  async setWorkspaceMission(id:string,missionId:string){return mutate(data=>{const workspace=data.workspaces?.find(w=>w.id===id);if(workspace){workspace.lastMissionId=missionId;workspace.updatedAt=new Date().toISOString();}});},
  async forgetWorkspaceNote(id:string,key:string){return mutate(data=>{const workspace=data.workspaces?.find(w=>w.id===id);if(workspace){workspace.notes=workspace.notes.filter(n=>n.key!==key);workspace.updatedAt=new Date().toISOString();}});},
  async recordWorkspaceInput(id:string,text:string,source:Parameters<typeof learnWorkspaceInput>[2]){return mutate(data=>{const index=data.workspaces?.findIndex(w=>w.id===id&&!w.archived)??-1;if(index<0)throw Error("Pasta indisponível.");const agent=data.agents.find(a=>a.id===data.workspaces![index].agentId);if(!agent?.memoryEnabled||data.memorySettings?.enabled===false)return;data.workspaces![index]=learnWorkspaceInput(data.workspaces![index],text,source);});},
  async observeWorkspace(id:string,calls:import("../lib/cortex/tool-runtime.ts").CortexToolCall[],missionId:string){return mutate(data=>{const index=data.workspaces?.findIndex(w=>w.id===id&&!w.archived)??-1;if(index<0)return;const agent=data.agents.find(a=>a.id===data.workspaces![index].agentId);if(agent?.memoryEnabled&&data.memorySettings?.enabled!==false)data.workspaces![index]=observeWorkspace(data.workspaces![index],calls,missionId);});},
  async saveAgent(agent: SolarAgent) { return mutate(data => { if (agent.ownerId !== currentAccountScope()) throw new Error("Conta proprietária incorreta."); data.agents = [...data.agents.filter(item => item.id !== agent.id), structuredClone(agent)]; }); },
  async removeTeamAgent(id:string){return mutate(data=>{
    const profile=data.team?.profiles.find(p=>p.agentId===id),agent=data.agents.find(a=>a.id===id);
    if(!profile||!agent)throw Error('Agente indisponível.');
    if(data.missions.some(m=>m.agentId===id&&['running','queued','permission','waiting'].includes(m.status)))throw Error('Pare as missões deste agente antes de excluí-lo.');
    data.removedTeamProfiles=[...(data.removedTeamProfiles??[]).filter(p=>p.agentId!==id),profile];
    data.team!.profiles=data.team!.profiles.filter(p=>p.agentId!==id);
    if(data.team!.selected===id)data.team!.selected=data.team!.profiles[0]?.agentId??'';
    agent.enabled=false;agent.updatedAt=new Date().toISOString();
    for(const automation of data.automations)if(automation.agentId===id)automation.enabled=false;
    if(data.manager?.agentId===id)data.manager.enabled=false;
  });},
  async restoreTeamAgent(id:string){return mutate(data=>{
    const profile=data.removedTeamProfiles?.find(p=>p.agentId===id),agent=data.agents.find(a=>a.id===id);
    if(!profile||!agent||!data.team)throw Error('Agente indisponível.');
    data.team.profiles.push(profile);data.team.selected=id;agent.enabled=true;
    data.removedTeamProfiles=data.removedTeamProfiles?.filter(p=>p.agentId!==id);
    // Recurring permissions remain paused after restoration.
  });},
  async addLibraryFolder(id:string,folder:{id:string;name:string;files:string[]}){return mutate(data=>{
    const profile=data.team?.profiles.find(p=>p.agentId===id);if(!profile)throw Error('Agente indisponível.');
    if(!folder.name.trim()||folder.name.length>255||folder.files.length>2000||folder.files.some(f=>typeof f!=='string'||f.length>4096))throw Error('Pasta inválida.');
    profile.libraryFolders=[...(profile.libraryFolders??[]).filter(f=>f.id!==folder.id),structuredClone(folder)];
  });},
  async deleteAgent(id: string) { return mutate(data => {
    if(data.team){data.team.profiles=data.team.profiles.filter(p=>p.agentId!==id);if(data.team.selected===id)data.team.selected=data.team.profiles[0]?.agentId??'';}
    if(data.atlas?.agentId===id)delete data.atlas;
    if(data.manager?.agentId===id)delete data.manager;
    data.removedTeamProfiles=data.removedTeamProfiles?.filter(p=>p.agentId!==id);
    data.agents=data.agents.filter(a=>a.id!==id);data.missions=data.missions.filter(m=>m.agentId!==id);data.memories=data.memories.filter(m=>m.agentId!==id);data.automations=data.automations.filter(a=>a.agentId!==id);data.eventRules=data.eventRules?.filter(r=>r.agentId!==id);
    const workspaces=new Set(data.workspaces?.filter(w=>w.agentId===id).map(w=>w.id));data.workspaces=data.workspaces?.filter(w=>w.agentId!==id);
    for(const [key,value]of Object.entries(data.workspaceConversations??{}))if(workspaces.has(value))delete data.workspaceConversations![key];
    if(data.notebooks)delete data.notebooks[id];
  }); },
  async saveMission(mission: AgentMission) { return mutate(data => { if (!data.agents.some(agent => agent.id === mission.agentId)) throw new Error("Agent introuvable."); const safe = structuredClone(mission); if (safe.checkpoint) { delete safe.checkpoint.toolResult; safe.checkpoint.calls = safe.checkpoint.calls?.map(call => ({ ...call, result: "[not retained]" })); } data.missions = [...data.missions.filter(item => item.id !== mission.id), safe]; }); },
  async learnNotebook(agentId: string, input: Parameters<typeof learnNotebook>[1]) { return mutate(data => { const agent=data.agents.find(a=>a.id===agentId); if(!agent?.memoryEnabled || data.memorySettings?.enabled===false)return; data.notebooks ??= {}; data.notebooks[agentId]=learnNotebook(data.notebooks[agentId],input); }); },
  async clearNotebook(agentId: string) { return mutate(data => { if(data.notebooks)delete data.notebooks[agentId]; }); },
  async observeInitiative(agentId: string, service: string, ids: string[]) { return mutate(data=>{const routine=data.notebooks?.[agentId]?.routines.find(r=>r.service===service);if(routine)routine.lastIds=ids;}); },
  async claimInitiative(agentId: string, service: string, at: string) { let claimed=false; await mutate(data=>{const routine=data.notebooks?.[agentId]?.routines.find(r=>r.service===service);if(!routine || routine.days.length<3 || Date.parse(at)-Date.parse(routine.lastRequestedAt)<86400000 || routine.lastAttemptAt && Date.parse(at)-Date.parse(routine.lastAttemptAt)<86400000)return; routine.lastAttemptAt=at;claimed=true;});return claimed; },
  async saveMemory(memory: AgentMemory) { return mutate(data => { data.memories = [...data.memories.filter(item => item.id !== memory.id), structuredClone(memory)]; }); },
  async saveMemorySettings(settings: { enabled: boolean; cloud: boolean }) { return mutate(data => { data.memorySettings = settings; }); },
  async deleteMemory(id: string) { return mutate(data => { data.memories = data.memories.filter(item => item.id !== id); }); },
  async saveAutomation(automation: AgentAutomation) { return mutate(data => { if (!data.agents.some(agent => agent.id === automation.agentId)) throw new Error("Agent introuvable."); data.automations = [...data.automations.filter(item => item.id !== automation.id), structuredClone(automation)]; }); },
  async completeAutomationCheck(id:string,mission:AgentMission,at=new Date().toISOString()){
    let outcome:{notify:boolean;error?:string}|undefined;
    await mutate(data=>{const current=data.automations.find(item=>item.id===id&&item.agentId===mission.agentId&&item.lastResult===`Missão ${mission.id} démarrée.`);if(!current)return;
      const checked=watchOutcome(current,mission,at);Object.assign(current,checked.update);outcome={notify:checked.notify,error:checked.error};
      current.lastResult=mission.status==="completed"?(checked.error??(current.notifyOn==="changes"?checked.notify?"Mudança detectada; resultado nas missões.":"Fontes controladas; nenhuma mudança nova a relatar.":`Concluída · missão ${mission.id}`)):`${mission.status} · ${mission.error??mission.result??"ver a missão"}`;current.updatedAt=at;
    });return outcome;
  },
  async updateAutomationOutcome(id: string, missionId: string, result: string) { return mutate(data => { const current = data.automations.find(item => item.id === id && item.lastResult === `Missão ${missionId} démarrée.`); if (current) { current.lastResult = result; current.updatedAt = new Date().toISOString(); } }); },
  async updateAutomationOccurrence(id: string, expected: string, update: (current: AgentAutomation) => AgentAutomation) { let changed: AgentAutomation | undefined; await mutate(data => { const index = data.automations.findIndex(item => item.id === id && item.nextRunAt === expected); if (index < 0) return; changed = update(structuredClone(data.automations[index])); data.automations[index] = changed; }); return changed; },
  async deleteAutomation(id: string) { return mutate(data => { data.automations = data.automations.filter(item => item.id !== id); }); },
};

export function recallMemories(data: AgentData, agentId: string, query: string, limit = 5): AgentMemory[] {
  const terms = [...new Set(query.toLocaleLowerCase("pt-BR").match(/[\p{L}\p{N}]{3,}/gu) ?? [])];
  return data.memories.filter(item => item.status === "current" && item.confirmed && (item.scope === "user" || item.agentId === agentId))
    .map(item => ({ item, matches: terms.reduce((count, term) => count + (item.content.toLocaleLowerCase("pt-BR").includes(term) ? 1 : 0), 0), score: terms.reduce((count, term) => count + (item.content.toLocaleLowerCase("pt-BR").includes(term) ? 1 : 0), 0) + (item.confirmed ? 0.2 : 0) }))
    .filter(entry => entry.matches > 0)
    .sort((a, b) => b.score - a.score || b.item.updatedAt.localeCompare(a.item.updatedAt))
    .slice(0, limit).map(entry => entry.item);
}
export function recallMissionHistory(data: AgentData, agentId: string, limit = 3): AgentMission[] {
  return data.missions.filter(item => item.agentId === agentId && ["completed", "paused"].includes(item.status))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, limit);
}
