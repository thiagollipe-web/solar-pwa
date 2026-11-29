import {integrationRequest} from "./integrationApi.ts";
import type {KeyPluginId} from "./pluginCatalog.ts";
import type {ToolDefinition,ToolRisk} from "./toolRegistry.ts";
const str=(description:string,maxLength=500)=>({type:"string",minLength:1,maxLength,description});
const opt=(description:string,maxLength=500)=>({type:"string",maxLength,description});
const e=encodeURIComponent;
const id=(v:string)=>{if(!v||v==="."||v===".."||/[\/\\?#\x00-\x1f]/.test(v))throw Error("Identificador de recurso inválido.");return e(v);};
const api=(plugin:KeyPluginId,path:string,s:AbortSignal,body?:unknown,method?:string)=>integrationRequest(plugin,path,{signal:s,body,method:method??(body===undefined?"GET":"POST")});
function tool(pluginId:KeyPluginId,name:string,description:string,properties:Record<string,unknown>,required:string[],run:(i:any,s:AbortSignal)=>Promise<unknown>,risk:ToolRisk="read"):ToolDefinition{return {name:`${pluginId}.${name}`,pluginId,description,parameters:{type:"object",properties,required,additionalProperties:false},permissions:[`${pluginId}.${risk==="read"?"read":"write"}`],risk,externalEffects:risk!=="read",execute:(i,s)=>run(i,s)};}
const email=(v:string)=>{if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v))throw Error("Endereço de e-mail inválido.");return v;};
export const keyIntegrationTools:ToolDefinition[]=[
 tool("airtable","list_bases","Listar as bases do Airtable autorizadas ao token.",{},[],(_i,s)=>api("airtable","/meta/bases",s)),
 tool("airtable","list_tables","Ler o esquema das tabelas de uma base do Airtable.",{baseId:str("ID base")},["baseId"],(i,s)=>api("airtable",`/meta/bases/${id(i.baseId)}/tables`,s)),
 tool("airtable","list_records","Ler os registros de uma tabela do Airtable, com paginação.",{baseId:str("ID base"),tableId:str("ID ou nome da tabela"),offset:opt("Cursor de offset")},["baseId","tableId"],(i,s)=>api("airtable",`/${id(i.baseId)}/${id(i.tableId)}?pageSize=100${i.offset?`&offset=${e(i.offset)}`:""}`,s)),
 tool("airtable","create_record","Criar um registro no Airtable após a confirmação dos campos exatos.",{baseId:str("ID base"),tableId:str("ID table"),fields:{type:"object",minProperties:1,maxProperties:50,additionalProperties:{type:["string","number","boolean","null"],maxLength:10000}}},["baseId","tableId","fields"],(i,s)=>api("airtable",`/${id(i.baseId)}/${id(i.tableId)}`,s,{fields:i.fields}),"write"),
 tool("figma","read_file","Ler a estrutura de um arquivo conhecido do Figma (profundidade limitada).",{fileKey:str("Chave do arquivo na URL dele")},["fileKey"],(i,s)=>api("figma",`/files/${id(i.fileKey)}?depth=2`,s)),
 tool("figma","list_comments","Ler os comentários de um arquivo do Figma.",{fileKey:str("Chave do arquivo")},["fileKey"],(i,s)=>api("figma",`/files/${id(i.fileKey)}/comments`,s)),
 tool("figma","create_comment","Adicionar um comentário no Figma após a confirmação do texto.",{fileKey:str("Chave do arquivo"),message:str("Comentário exato",5000)},["fileKey","message"],(i,s)=>api("figma",`/files/${id(i.fileKey)}/comments`,s,{message:i.message}),"publish"),
 tool("asana","list_workspaces","Listar os espaços acessíveis no Asana.",{},[],(_i,s)=>api("asana","/workspaces?limit=100",s)),
 tool("asana","list_projects","Listar os projetos de um espaço no Asana.",{workspaceId:str("ID espace")},["workspaceId"],(i,s)=>api("asana",`/workspaces/${id(i.workspaceId)}/projects?limit=100&archived=false`,s)),
 tool("asana","read_task","Ler uma tarefa no Asana.",{id:str("ID da tarefa")},["id"],(i,s)=>api("asana",`/tasks/${id(i.id)}`,s)),
 tool("asana","create_task","Criar uma tarefa no Asana em um projeto após a confirmação.",{projectId:str("ID do projeto"),name:str("Título"),notes:opt("Descrição",10000)},["projectId","name"],(i,s)=>api("asana","/tasks",s,{data:{name:i.name,notes:i.notes??"",projects:[i.projectId]}}),"write"),
 tool("clickup","list_workspaces","Listar os espaços de trabalho autorizados no ClickUp.",{},[],(_i,s)=>api("clickup","/team",s)),
 tool("clickup","list_spaces","Listar os espaços de um workspace no ClickUp.",{teamId:str("ID workspace")},["teamId"],(i,s)=>api("clickup",`/team/${id(i.teamId)}/space?archived=false`,s)),
 tool("clickup","list_lists","Listar as listas sem pasta de um espaço no ClickUp.",{spaceId:str("ID espace")},["spaceId"],(i,s)=>api("clickup",`/space/${id(i.spaceId)}/list?archived=false`,s)),
 tool("clickup","list_tasks","Ler as tarefas de uma lista no ClickUp.",{listId:str("ID liste")},["listId"],(i,s)=>api("clickup",`/list/${id(i.listId)}/task?archived=false&page=0`,s)),
 tool("clickup","create_task","Criar uma tarefa no ClickUp após a confirmação.",{listId:str("ID liste"),name:str("Título"),description:opt("Descrição",10000)},["listId","name"],(i,s)=>api("clickup",`/list/${id(i.listId)}/task`,s,{name:i.name,description:i.description??""}),"write"),
 tool("monday","list_boards","Listar os quadros acessíveis no monday.com.",{},[],(_i,s)=>api("monday","/v2",s,{query:"query { boards(limit:50) { id name description } }"})),
 tool("monday","read_board","Ler os primeiros elementos de um quadro no monday.com.",{boardId:str("ID tableau")},["boardId"],(i,s)=>api("monday","/v2",s,{query:"query($ids:[ID!]) { boards(ids:$ids) { id name items_page(limit:50) { cursor items {id name} } } }",variables:{ids:[i.boardId]}})),
 tool("monday","create_item","Criar um item no monday.com após a confirmação.",{boardId:str("ID tableau"),name:str("Nome exato")},["boardId","name"],(i,s)=>api("monday","/v2",s,{query:"mutation($board:ID!,$name:String!) { create_item(board_id:$board,item_name:$name) {id name} }",variables:{board:i.boardId,name:i.name}}),"write"),
 tool("gitlab","search_projects","Pesquisar os projetos no GitLab.com aos quais a conta pertence.",{query:opt("Pesquisa")},[],(i,s)=>api("gitlab",`/projects?membership=true&per_page=50&search=${e(i.query??"")}`,s)),
 tool("gitlab","list_issues","Ler as issues de um projeto no GitLab.com.",{projectId:str("ID numérico do projeto")},["projectId"],(i,s)=>api("gitlab",`/projects/${id(i.projectId)}/issues?per_page=50`,s)),
 tool("gitlab","create_issue","Criar uma issue no GitLab após a confirmação.",{projectId:str("ID do projeto"),title:str("Título"),description:opt("Descrição",10000)},["projectId","title"],(i,s)=>api("gitlab",`/projects/${id(i.projectId)}/issues`,s,{title:i.title,description:i.description??""}),"write"),
 tool("hubspot","list_contacts","Ler os contatos do HubSpot autorizados ao token privado.",{after:opt("Cursor")},[],(i,s)=>api("hubspot",`/crm/v3/objects/contacts?limit=100&properties=email,firstname,lastname${i.after?`&after=${e(i.after)}`:""}`,s)),
 tool("hubspot","list_deals","Ler as oportunidades do HubSpot.",{},[],(_i,s)=>api("hubspot","/crm/v3/objects/deals?limit=100&properties=dealname,amount,dealstage",s)),
 tool("hubspot","create_contact","Criar um contato no HubSpot após a confirmação.",{email:str("E-mail",320),firstName:str("Nome próprio"),lastName:opt("Nome")},["email","firstName"],(i,s)=>api("hubspot","/crm/v3/objects/contacts",s,{properties:{email:email(i.email),firstname:i.firstName,lastname:i.lastName??""}}),"write"),
 tool("vercel","list_projects","Ler os projetos na Vercel acessíveis ao token.",{},[],(_i,s)=>api("vercel","/v9/projects?limit=100",s)),
 tool("vercel","list_deployments","Ler o estado dos deploys na Vercel, sem modificá-los.",{projectId:opt("ID do projeto")},[],(i,s)=>api("vercel",`/v6/deployments?limit=50${i.projectId?`&projectId=${e(i.projectId)}`:""}`,s)),
 tool("netlify","list_sites","Ler os sites autorizados na Netlify.",{},[],(_i,s)=>api("netlify","/sites?per_page=100",s)),
 tool("netlify","list_deployments","Ler o histórico de deploys de um site na Netlify.",{siteId:str("ID site")},["siteId"],(i,s)=>api("netlify",`/sites/${id(i.siteId)}/deploys?per_page=50`,s)),
 tool("cloudflare","list_zones","Ler as zonas da Cloudflare autorizadas ao token limitado.",{},[],(_i,s)=>api("cloudflare","/zones?per_page=50",s)),
 tool("cloudflare","list_dns_records","Ler os registros DNS de uma zona da Cloudflare. Nenhuma escrita.",{zoneId:str("ID zone")},["zoneId"],(i,s)=>api("cloudflare",`/zones/${id(i.zoneId)}/dns_records?per_page=100`,s)),
 tool("webflow","list_sites","Ler os sites no Webflow autorizados ao token.",{},[],(_i,s)=>api("webflow","/sites",s)),
 tool("webflow","list_collections","Ler as coleções CMS de um site Webflow.",{siteId:str("ID site")},["siteId"],(i,s)=>api("webflow",`/sites/${id(i.siteId)}/collections`,s)),
 tool("webflow","list_items","Ler os elementos de uma coleção CMS do Webflow.",{collectionId:str("ID collection")},["collectionId"],(i,s)=>api("webflow",`/collections/${id(i.collectionId)}/items?limit=100`,s)),
 tool("brevo","list_contacts","Ler os contatos do Brevo.",{},[],(_i,s)=>api("brevo","/contacts?limit=50",s)),
 tool("brevo","list_lists","Ler as listas de contatos do Brevo.",{},[],(_i,s)=>api("brevo","/contacts/lists?limit=50",s)),
 tool("brevo","create_contact","Criar um contato no Brevo sem enviar campanha, após a confirmação.",{email:str("E-mail",320)},["email"],(i,s)=>api("brevo","/contacts",s,{email:email(i.email),updateEnabled:false}),"write"),
 tool("readwise","list_documents","Ler os documentos do Reader (assinatura necessária após o teste).",{cursor:opt("Próxima página")},[],(i,s)=>api("readwise",`/v3/list/${i.cursor?`?pageCursor=${e(i.cursor)}`:""}`,s)),
 tool("readwise","list_highlights","Ler os trechos destacados do Readwise.",{},[],(_i,s)=>api("readwise","/v2/highlights/?page_size=100",s)),
 tool("readwise","save_document","Salvar um link público no Readwise Reader após a confirmação.",{url:str("URL HTTPS publique",2000)},["url"],(i,s)=>{const u=new URL(i.url);if(u.protocol!=="https:"||u.username||u.password||/^(localhost|127\.|10\.|192\.168\.)/.test(u.hostname))throw Error("Use uma URL HTTPS pública.");return api("readwise","/v3/save/",s,{url:u.href});},"write"),
];
