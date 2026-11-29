import {followupTools} from "./followupTools.ts";
import { integrationRequest, identifyIntegration } from "./integrationApi.ts";
import { savedConnection } from "./pluginAccounts.ts";
import type { PluginId } from "./pluginCatalog.ts";
import type { ToolDefinition,ToolRisk } from "./toolRegistry.ts";
import {draftTools} from "./draftTools.ts";
import { productivityTools } from "./productivityTools.ts";
import { keyIntegrationTools } from "./keyIntegrationTools.ts";
const string=(description:string,maxLength=500)=>({type:"string",minLength:1,maxLength,description});
const optional=(description:string,maxLength=500)=>({type:"string",maxLength,description});
const integer=(description:string)=>({type:"integer",minimum:1,maximum:2147483647,description});
const e=encodeURIComponent;
const repo=(input:any)=>{if(!/^[\w.-]+\/[\w.-]+$/.test(input.repository))throw Error("Repositório inválido (owner/repository).");return input.repository;};
const ghPath=(input:any)=>`/repos/${repo(input)}`;
const idPath=(input:any,key="id")=>{if(!/^[\w-]{1,100}$/.test(input[key]))throw Error("Identificador de recurso inválido.");return e(input[key]);};
function tool(pluginId:PluginId,name:string,description:string,properties:Record<string,unknown>,required:string[],run:(input:any,signal:AbortSignal)=>Promise<unknown>,risk:ToolRisk="read"):ToolDefinition{
 return {name:`${pluginId}.${name}`,pluginId,description,parameters:{type:"object",properties,required,additionalProperties:false},parallelSafe:risk==="read",permissions:[`${pluginId}.${risk==="read"?"read":"write"}`],risk,externalEffects:risk!=="read",execute:(input,signal)=>run(input,signal)};
}
const api=(id:PluginId,path:string,signal:AbortSignal,body?:unknown,method?:string)=>integrationRequest(id,path,{signal,body,method:method??(body===undefined?"GET":"POST")});
const graphql=async(query:string,variables:unknown,signal:AbortSignal)=>{const result=await api("linear","/graphql",signal,{query,variables});return result.data;};
export const integrationTools:ToolDefinition[]=[
 ...productivityTools,...keyIntegrationTools,...draftTools,...followupTools,
 tool("github","search_repositories","Pesquisar os repositórios do GitHub acessíveis à conta.",{query:optional("Filtro do nome")},[],async(i,s)=>{const values=await api("github","/user/repos?per_page=100&sort=updated",s);return values.filter((item:any)=>item.full_name.toLowerCase().includes((i.query??"").toLowerCase())).map((item:any)=>({name:item.full_name,description:item.description,url:item.html_url,updatedAt:item.updated_at,lastPushAt:item.pushed_at}));}),
 tool("github","profile_activity","Ler o perfil do GitHub conectado e o número de contribuições dele em um período explícito (últimos 365 dias por padrão).",{from:optional("Data ISO de início, no máximo um ano antes de to"),to:optional("Date ISO de fin")},[],async(i,s)=>{
  const profile=await api("github","/user",s);const to=i.to?new Date(i.to):new Date(),from=i.from?new Date(i.from):new Date(to.getTime()-365*86400000);
  if(!Number.isFinite(to.getTime())||!Number.isFinite(from.getTime())||from>=to||to.getTime()-from.getTime()>366*86400000)throw Error("Escolha um período válido de no máximo um ano.");
  let contributions=null,limitation:string|undefined;
  try{const result=await api("github","/graphql",s,{query:"query($from: DateTime!, $to: DateTime!) { viewer { login contributionsCollection(from:$from, to:$to) { contributionCalendar { totalContributions } totalCommitContributions totalIssueContributions totalPullRequestContributions totalPullRequestReviewContributions restrictedContributionsCount } } }",variables:{from:from.toISOString(),to:to.toISOString()}});
   contributions=result.data?.viewer?.contributionsCollection??null;if(!contributions)limitation="O GitHub não devolveu as contribuições com estas permissões.";
  }catch(error){s.throwIfAborted();limitation=error instanceof Error?error.message:"Contribuições indisponíveis.";}
  return {observedAt:new Date().toISOString(),profile:{login:profile.login,name:profile.name,bio:profile.bio,publicRepos:profile.public_repos,followers:profile.followers,url:profile.html_url},period:{from:from.toISOString(),to:to.toISOString()},contributions,limitation,visibility:"As contribuições privadas dependem da visibilidade delas e das permissões concedidas. Um valor indisponível não é zero."};
 }),
 tool("github","repository_activity","Ler a última atualização, o último push e os commits recentes de um repositório do GitHub acessível.",{repository:string("owner/repository")},["repository"],async(i,s)=>{
  const metadata=await api("github",ghPath(i),s);let commits:unknown[]=[],limitation:string|undefined;
  try{const rows=await api("github",`${ghPath(i)}/commits?per_page=10`,s);commits=rows.map((c:any)=>({sha:c.sha,date:c.commit?.committer?.date,message:c.commit?.message,url:c.html_url}));}catch(error){s.throwIfAborted();limitation=error instanceof Error?error.message:"Histórico indisponível.";}
  return {observedAt:new Date().toISOString(),repository:metadata.full_name,url:metadata.html_url,description:metadata.description,stars:metadata.stargazers_count,forks:metadata.forks_count,openIssues:metadata.open_issues_count,language:metadata.language,isPrivate:metadata.private,updatedAt:metadata.updated_at,lastPushAt:metadata.pushed_at,defaultBranch:metadata.default_branch,commits,limitation,note:"updatedAt inclui os metadados; lastPushAt e os commits descrevem a atividade do código."};
 }),
 tool("github","read_issue","Ler uma issue precisa do GitHub.",{repository:string("owner/repository"),number:integer("Número da issue")},["repository","number"],(i,s)=>api("github",`${ghPath(i)}/issues/${i.number}`,s)),
 tool("github","list_commits","Ler os últimos commits de um repositório.",{repository:string("owner/repository")},["repository"],(i,s)=>api("github",`${ghPath(i)}/commits?per_page=20`,s)),
 tool("github","create_issue","Criar uma issue no GitHub após a inspeção e a aprovação do título e do conteúdo.",{repository:string("owner/repository"),title:string("Título",250),body:string("Conteúdo completo a publicar",20000)},["repository","title","body"],(i,s)=>api("github",`${ghPath(i)}/issues`,s,{title:i.title,body:i.body}),"publish"),
 tool("github","create_pull_request","Criar um pull request entre duas branches existentes após a aprovação. Não cria commit nem branch.",{repository:string("owner/repository"),title:string("Título",250),body:string("Descrição completa",20000),head:string("Branch de origem existente"),base:string("Branch de destino existente")},["repository","title","body","head","base"],(i,s)=>api("github",`${ghPath(i)}/pulls`,s,{title:i.title,body:i.body,head:i.head,base:i.base}),"publish"),
 tool("notion","search_pages","Pesquisar as páginas e fontes de dados compartilhadas no Notion.",{query:optional("Pesquisa")},[],(i,s)=>api("notion","/search",s,{query:i.query??"",page_size:30})),
 tool("notion","read_page","Ler as propriedades de uma página autorizada do Notion.",{id:string("Identificador de página")},["id"],(i,s)=>api("notion",`/pages/${idPath(i)}`,s)),
 tool("notion","read_blocks","Ler os blocos filhos de uma página ou de um bloco do Notion.",{id:string("Identificador de página/bloco"),cursor:optional("Cursor de paginação")},["id"],(i,s)=>api("notion",`/blocks/${idPath(i)}/children?page_size=100${i.cursor?`&start_cursor=${e(i.cursor)}`:""}`,s)),
 tool("notion","read_database","Ler uma base do Notion e as fontes de dados dela.",{id:string("Identificador de base")},["id"],(i,s)=>api("notion",`/databases/${idPath(i)}`,s)),
 tool("notion","query_data_source","Consultar as páginas de uma fonte de dados do Notion autorizada.",{id:string("Identificador de fonte de dados"),cursor:optional("Cursor")},["id"],(i,s)=>api("notion",`/data_sources/${idPath(i)}/query`,s,{page_size:50,...(i.cursor?{start_cursor:i.cursor}:{})})),
 tool("notion","create_page","Criar uma página de texto sob uma página autorizada, após a validação.",{parentId:string("Página pai"),title:string("Título",500),content:string("Texto completo",12000)},["parentId","title","content"],(i,s)=>api("notion","/pages",s,{parent:{page_id:i.parentId},properties:{title:{type:"title",title:[{type:"text",text:{content:i.title}}]}},children:paragraphs(i.content)}),"write"),
 tool("notion","append_content","Adicionar parágrafos a uma página do Notion após a aprovação do texto.",{id:string("Página/bloco pai"),content:string("Texto a adicionar",12000)},["id","content"],(i,s)=>api("notion",`/blocks/${idPath(i)}/children`,s,{children:paragraphs(i.content)},"PATCH"),"write"),
 tool("notion","update_block","Substituir o texto de um parágrafo identificado no Notion, após a aprovação.",{id:string("Identificador do bloco de parágrafo"),content:string("Novo texto",2000)},["id","content"],(i,s)=>api("notion",`/blocks/${idPath(i)}`,s,{paragraph:{rich_text:[{type:"text",text:{content:i.content}}]}},"PATCH"),"write"),
 tool("slack","list_channels","Listar os canais acessíveis no Slack.",{cursor:optional("Cursor")},[],(i,s)=>api("slack",`/conversations.list?limit=100&exclude_archived=true${i.cursor?`&cursor=${e(i.cursor)}`:""}`,s)),
 tool("slack","search_messages","Pesquisar as mensagens autorizadas no Slack (escopo search:read).",{query:string("Pesquisa no Slack")},["query"],(i,s)=>api("slack",`/search.messages?count=30&query=${e(i.query)}`,s)),
 tool("slack","read_thread","Ler um fio autorizado no Slack.",{channel:string("Identificador de canal"),ts:string("Carimbo de data/hora da mensagem pai")},["channel","ts"],(i,s)=>api("slack",`/conversations.replies?channel=${e(i.channel)}&ts=${e(i.ts)}&limit=100`,s)),
 tool("slack","read_messages","Ler as últimas mensagens de um canal autorizado.",{channel:string("Identificador de canal")},["channel"],(i,s)=>api("slack",`/conversations.history?channel=${e(i.channel)}&limit=50`,s)),
 tool("slack","send_message","Publique exatamente este texto em um canal do Slack, após a confirmação.",{channel:string("Identificador de canal"),text:string("Mensagem completa a enviar",10000),thread_ts:optional("Pai do fio")},["channel","text"],(i,s)=>api("slack","/chat.postMessage",s,{channel:i.channel,text:i.text,...(i.thread_ts?{thread_ts:i.thread_ts}:{})}),"publish"),
 // Current-viewer scope avoids guessing a user ID; pagination stays explicit.
 tool("linear","list_issues","Ler os tickets atribuídos à conta conectada no Linear, com prioridade e prazo. Se partial=true, continue com nextCursor antes de uma conclusão exaustiva.",{cursor:optional("Cursor nextCursor da página anterior")},[],async(i,s)=>{
  const data=await graphql("query($after:String) { viewer { assignedIssues(first:50,after:$after) { nodes { id identifier title description url priority priorityLabel dueDate state {name} } pageInfo { hasNextPage endCursor } } } }",{after:i.cursor??null},s);
  const page=data?.viewer?.assignedIssues;if(!Array.isArray(page?.nodes)||!page.pageInfo||typeof page.pageInfo.hasNextPage!=="boolean"||page.pageInfo.hasNextPage&&!page.pageInfo.endCursor)throw Error("O Linear não devolveu uma página de tickets verificável.");
  return {issues:page.nodes,partial:page.pageInfo.hasNextPage,nextCursor:page.pageInfo.hasNextPage?page.pageInfo.endCursor:undefined,scope:"Tickets atribuídos à conta conectada",priorityOrder:"1 urgente, 2 alta, 3 normal, 4 baixa; 0 sem prioridade"};
 }),
 tool("linear","list_teams","Ler as equipes acessíveis no Linear.",{},[],(_i,s)=>graphql("query { teams(first:50) { nodes { id name key } } }",{},s)),
 tool("linear","list_projects","Ler os projetos acessíveis no Linear.",{},[],(_i,s)=>graphql("query { projects(first:50) { nodes { id name description url } } }",{},s)),
 tool("linear","search_issues","Pesquisar issues no Linear por título.",{query:string("Pesquisa")},["query"],(i,s)=>graphql("query($query:String!) { issues(first:50,filter:{title:{containsIgnoreCase:$query}}) { nodes { id identifier title description url priority priorityLabel dueDate state {name} } } }",{query:i.query},s)),
 tool("linear","read_issue","Ler uma issue precisa do Linear.",{id:string("ID ou identificador da issue")},["id"],(i,s)=>graphql("query($id:String!) { issue(id:$id) { id identifier title description url state {name} project {name} } }",{id:i.id},s)),
 tool("linear","create_issue","Criar uma issue no Linear após a aprovação.",{teamId:string("Equipe"),title:string("Título",250),description:string("Descrição",20000)},["teamId","title","description"],(i,s)=>graphql("mutation($input:IssueCreateInput!){issueCreate(input:$input){success issue{id identifier url}}}",{input:i},s),"write"),
 tool("linear","update_issue","Modificar o título e a descrição de uma issue no Linear após a validação.",{id:string("ID issue"),title:string("Título",250),description:string("Descrição",20000)},["id","title","description"],(i,s)=>graphql("mutation($id:String!,$input:IssueUpdateInput!){issueUpdate(id:$id,input:$input){success issue{id identifier url}}}",{id:i.id,input:{title:i.title,description:i.description}},s),"write"),
 tool("todoist","list_tasks","Ler as tarefas ativas do Todoist (conexão pessoal via API).",{},[],(_i,s)=>api("todoist","/tasks?limit=100",s)),
 tool("todoist","list_projects","Ler os projetos do Todoist.",{},[],(_i,s)=>api("todoist","/projects?limit=100",s)),
 tool("todoist","search_tasks","Pesquisar as tarefas no Todoist com um filtro oficial.",{query:string("Filtro do Todoist, ex.: today | overdue")},["query"],(i,s)=>api("todoist",`/tasks/filter?query=${e(i.query)}&limit=100`,s)),
 tool("todoist","create_task","Criar uma tarefa no Todoist após a validação.",{content:string("Texto",2000),project_id:optional("Projeto"),due_string:optional("Prazo natural")},["content"],(i,s)=>api("todoist","/tasks",s,i),"write"),
 tool("todoist","update_task","Modificar o texto de uma tarefa no Todoist após a validação.",{id:string("ID da tarefa"),content:string("Novo texto",2000)},["id","content"],(i,s)=>api("todoist",`/tasks/${idPath(i)}`,s,{content:i.content}),"write"),
 tool("todoist","complete_task","Concluir uma tarefa no Todoist após a validação.",{id:string("ID da tarefa")},["id"],(i,s)=>api("todoist",`/tasks/${idPath(i)}/close`,s,{}),"write"),
 tool("discord","list_guilds","Listar os servidores autorizados à identidade conectada no Discord.",{},[],(_i,s)=>api("discord","/users/@me/guilds?limit=100",s)),
 tool("discord","list_channels","Ler os canais de um servidor onde o bot oficial está instalado.",{guildId:string("ID do servidor")},["guildId"],async(i,s)=>{await requireBot();return api("discord",`/guilds/${idPath(i,"guildId")}/channels`,s);}),
 tool("discord","read_messages","Ler as mensagens de um canal autorizado ao bot oficial.",{channelId:string("ID canal")},["channelId"],async(i,s)=>{await requireBot();return api("discord",`/channels/${idPath(i,"channelId")}/messages?limit=50`,s);}),
 tool("discord","send_message","Publique uma mensagem com o bot oficial, após a confirmação do canal e do texto.",{channelId:string("ID canal"),content:string("Mensagem completa",2000)},["channelId","content"],async(i,s)=>{await requireBot();return api("discord",`/channels/${idPath(i,"channelId")}/messages`,s,{content:i.content,allowed_mentions:{parse:[]}});},"publish"),
 tool("gmail","read_thread","Ler um fio de e-mails autorizados no Gmail.",{id:string("ID fil Gmail")},["id"],(i,s)=>api("gmail",`/threads/${idPath(i)}?format=full`,s)),
 tool("gmail","send_message","Enviar um e-mail do Gmail após a confirmação do destinatário, do assunto e do conteúdo exato.",{to:string("Destinataire",320),subject:string("Assunto",500),body:string("Corpo em texto simples",20000)},["to","subject","body"],async(i,s)=>{
  if(/[\r\n]/.test(i.to+i.subject)||!/^\S+@\S+\.\S+$/.test(i.to))throw Error("Destinatário ou assunto inválido.");
  const account=await savedConnection("gmail");if(!account?.scopes?.includes("https://www.googleapis.com/auth/gmail.send"))throw Error("Permissão de envio do Gmail ausente. Reconecte o Gmail ativando o envio.");
  const subject=btoa(String.fromCharCode(...new TextEncoder().encode(i.subject)));
  const content=btoa(String.fromCharCode(...new TextEncoder().encode(i.body)));
  const raw=btoa(`To: ${i.to}\r\nSubject: =?UTF-8?B?${subject}?=\r\nMIME-Version: 1.0\r\nContent-Type: text/plain; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n${content}`).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/g,"");
  return api("gmail","/messages/send",s,{raw});
 },"publish"),
];
function paragraphs(content:string){return content.match(/[\s\S]{1,1800}/g)?.map(text=>({object:"block",type:"paragraph",paragraph:{rich_text:[{type:"text",text:{content:text}}]}}))??[];}
async function requireBot(){if((await savedConnection("discord"))?.auth!=="bot")throw Error("Esta operação exige um bot oficial instalado no servidor, não a conexão de usuário do Discord.");}

// Code-owned postconditions for the main collaborative writes. Provider ACKs
// alone are not advertised as independently verified by the mission runtime.
for(const definition of integrationTools){
 if(['github.create_issue','github.create_pull_request'].includes(definition.name))definition.verify=async(value,result,signal)=>{
  const input=value as any,r=result as any;if(!Number.isInteger(r?.number))throw Error('O GitHub confirmou a ação sem número verificável. Não recrie.');
  const pull=definition.name.endsWith('pull_request'),read=await api('github',`${ghPath(input)}/${pull?'pulls':'issues'}/${r.number}`,signal);
  if(read.number!==r.number||read.title!==input.title||(read.body??'')!==input.body||pull&&(read.head?.ref!==input.head||read.base?.ref!==input.base))throw Error('A releitura do GitHub não confirma o conteúdo solicitado. Não recrie.');r.verification='verified';
 };
 if(['linear.create_issue','linear.update_issue'].includes(definition.name))definition.verify=async(value,result,signal)=>{
  const input=value as any,r=result as any,created=r?.issueCreate??r?.issueUpdate,id=created?.issue?.id;
  if(created?.success!==true||!id)throw Error('O Linear não confirmou um identificador de issue. Verifique antes de retomar.');
  const read=(await graphql('query($id:String!){issue(id:$id){id title description}}',{id},signal))?.issue;
  if(read?.id!==id||read.title!==input.title||(read.description??'')!==input.description)throw Error('A releitura do Linear não confirma as modificações. Não recrie.');r.verification='verified';
 };
 if(definition.name==='slack.send_message')definition.verify=async(value,result,signal)=>{
  const input=value as any,r=result as any;if(!r?.channel||!r?.ts)throw Error('O Slack confirmou a mensagem sem recibo verificável. Não reenvie.');
  const read=await api('slack',`/conversations.replies?channel=${e(r.channel)}&ts=${e(input.thread_ts??r.ts)}&limit=100`,signal);
  if(!read.messages?.some((m:any)=>m.ts===r.ts&&m.text===input.text))throw Error('A mensagem do Slack não foi encontrada com o conteúdo exato. Não reenvie.');r.verification='verified';
 };
}
