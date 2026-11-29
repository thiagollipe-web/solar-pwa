import { pluginCatalog, type PluginId } from "./pluginCatalog.ts";
import { savedConnection } from "./pluginAccounts.ts";
import { solarAgentStore } from "./solarAgentStore.ts";
export interface AtlasSuggestion { id:string; service:PluginId; text:string }
const prompts:Partial<Record<PluginId,string[]>>={
 gmail:["Resuma meus três últimos e-mails e os encaminhamentos a dar","Encontre os e-mails dos quais posso me descadastrar, sem modificar nada","Identifique os e-mails recentes que aguardam resposta"],
 outlook:["Resuma meus três últimos e-mails do Outlook","Identifique as mensagens no Outlook que aguardam resposta","Faça um balanço das minhas últimas trocas no Outlook"],
 "google-drive":["Encontre meus arquivos do Google Drive modificados recentemente","Faça um balanço dos meus arquivos do Google Drive modificados recentemente","Encontre os documentos úteis ao meu projeto no Google Drive"],
 "google-calendar":["Prepare-me para minha próxima reunião no Google Agenda","Faça um balanço do meu programa no Google Agenda de amanhã","Encontre meus horários disponíveis desta semana no Google Agenda"],
 "ms-calendar":["Prepare-me para minha próxima reunião no Microsoft Calendário","Resuma meu programa no Microsoft Calendário de amanhã","Encontre um horário livre no Microsoft Calendário esta semana"],
 github:["Faça um balanço da atividade recente dos meus repositórios no GitHub","Verifique desde quando meu repositório no GitHub não é atualizado","Resuma as contribuições acessíveis no meu perfil do GitHub"],
 slack:["Encontre as decisões recentes nos meus canais do Slack","Resuma as trocas recentes da minha equipe no Slack","Identifique as perguntas em espera nos meus canais do Slack"],
 linear:["Faça um balanço das minhas issues no Linear e das prioridades delas","Identifique as tarefas no Linear para retomar primeiro","Resuma o andamento dos meus projetos no Linear"],
 notion:["Encontre minhas páginas do Notion ligadas ao meu projeto","Resuma as páginas compartilhadas recentemente no Notion"],
 "google-contacts":["Encontre os contatos do Google úteis ao meu projeto"],"google-docs":["Ajude-me a encontrar e resumir um documento do Google Docs"],"google-sheets":["Ajude-me a analisar uma planilha do Google Sheets"],"google-tasks":["Faça um balanço das minhas tarefas no Google Tasks"],onedrive:["Encontre meus arquivos do OneDrive modificados recentemente"],"ms-todo":["Faça um balanço das minhas tarefas no Microsoft To Do"],"ms-contacts":["Encontre meus contatos úteis da Microsoft"],onenote:["Encontre minhas notas de projeto no OneNote"],
 discord:["Resuma as trocas no Discord acessíveis ao meu bot"],todoist:["Faça um balanço das minhas tarefas no Todoist"],airtable:["Faça um balanço das bases do Airtable acessíveis"],figma:["Ajude-me a analisar um arquivo do Figma"],asana:["Resuma o andamento dos meus projetos no Asana"],clickup:["Faça um balanço das minhas tarefas no ClickUp"],monday:["Resuma os elementos dos meus quadros no monday.com"],gitlab:["Faça um balanço dos meus projetos e issues no GitLab"],hubspot:["Resuma minhas oportunidades no HubSpot"],vercel:["Verifique o estado dos meus últimos deploys na Vercel"],netlify:["Verifique o estado dos meus últimos deploys na Netlify"],cloudflare:["Faça um balanço das minhas zonas e do DNS na Cloudflare"],webflow:["Faça um balanço dos meus sites e coleções no Webflow"],brevo:["Faça um balanço das minhas listas de contatos no Brevo"],readwise:["Encontre minhas leituras e trechos destacados no Readwise"]
};
const priority=["gmail","google-drive","google-calendar","outlook","ms-calendar","github","linear","slack"];
export function selectAtlasSuggestions(connected:PluginId[],history:{goal:string;updatedAt:string}[],seed:string):AtlasSuggestion[]{
 const services=[...new Set(connected)];if(services.length<3)return [];
 const score=(service:PluginId)=>{const info=pluginCatalog.find(p=>p.id===service)!;return history.slice(-50).reduce((n,item)=>n+(info.aliases.some(alias=>item.goal.toLocaleLowerCase().includes(alias.toLocaleLowerCase()))?5:0),0)+(priority.includes(service)?(priority.length-priority.indexOf(service))*.1:0);};
 return services.sort((a,b)=>score(b)-score(a)).slice(0,3).map(service=>{const options=prompts[service]??[];const recent=history.filter(h=>options.includes(h.goal));const unused=options.filter(t=>!recent.slice(-2).some(h=>h.goal===t));const choices=unused.length?unused:options;const hash=[...seed+service].reduce((n,c)=>(n*31+c.charCodeAt(0))>>>0,0);let text=choices[hash%choices.length];
  if(service==="github"){const last=[...history].reverse().find(h=>/github/i.test(h.goal)&&/(?:github\.com\/)?[\w.-]+\/[\w.-]+/.test(h.goal));const repo=last?.goal.match(/(?:github\.com\/)?([\w.-]+\/[\w.-]+)/)?.[1];if(repo&&repo.length<=100&&!repo.includes(".."))text=`Faça um balanço da atividade recente do meu repositório no GitHub ${repo}`;}
  return {id:`${service}:${hash}`,service,text};});
}
export async function preloadAtlasSuggestions(conversationId:string){
 const connected=(await Promise.all(pluginCatalog.map(async p=>await savedConnection(p.id)?p.id:undefined))).filter((id):id is PluginId=>Boolean(id));
 const data=await solarAgentStore.snapshot();const history=data.missions.filter(m=>m.agentId===data.atlas?.agentId&&m.status==="completed"&&!m.origin).map(m=>({goal:m.requestText??m.goal,updatedAt:m.updatedAt}));
 return selectAtlasSuggestions(connected,history,conversationId);
}
