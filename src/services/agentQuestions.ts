import type {AgentQuestion} from '../domain/types';

const opening='<solar-question>',closing='</solar-question>';
/** Hide internal tool envelopes, including incomplete tags while a reply streams. */
export function stripInternalInvocationMarkup(content:string){
 return content
  .replace(/<(?:invoke|parameter|tool_call|function_call)\b[^>]*>[\s\S]*?(?:<\/\s*(?:invoke|parameter|tool_call|function_call)\s*>|$)/gi,'')
  .replace(/<\/\s*(?:invoke|parameter|tool_call|function_call)\s*>/gi,'')
  .replace(/<\/?\s*(?:invoke|parameter|tool_call|function_call)\b[^>]*$/gi,'')
  .replace(/<\/?\s*(?:i|in|inv|invo|invok|p|pa|par|para|param|parame|paramet|paramete|tool_c|tool_ca|tool_cal|function_c|function_ca|function_cal)\s*$/gi,'');
}
/** Structured presentation only. Options never grant access or execute code. */
export const conversationQuestionInstructions=`
Se o usuário escolher uma opção, execute a solicitação dele usando o contexto: nunca faça novamente a mesma pergunta nem as mesmas escolhas. Se uma última solicitação for mencionada, recupere seu objetivo e os resultados no histórico; se ela estiver bloqueada, explique o bloqueio exato. As escolhas são opcionais e devem resolver uma decisão real. Responda com mensagens bem curtas, sem título nem introdução longa: normalmente uma ou duas mensagens de 1 a 2 frases, nunca mais de três balões, e depois um cartão de opções. Nunca separe Olá ou Sim em mensagens isoladas. Assim que você perguntar como ajudar, o que fazer ou qual próximo passo escolher, apresente uma única pergunta de múltipla escolha com três ações diretamente relacionadas à sua missão e à sua utilidade. Evite perguntas abertas vagas no fim da resposta. Não copie novamente os resultados detalhados já exibidos em um cartão nativo. Nunca produza JSON de widgets, de cartões de e-mail ou de botões: os cartões nativos são criados automaticamente a partir das ferramentas realmente executadas. Uma ideia por parágrafo. Para um entregável longo solicitado, conserve os detalhes úteis. Após um resultado, proponha com frequência um próximo passo concreto por múltipla escolha. Adapte as escolhas aos fatos efetivamente encontrados, à solicitação e aos serviços disponíveis; nunca repita um menu genérico. Evite perguntar o que o usuário já informou. Não produza confirmação ou progresso falsos: somente os eventos reais do motor são mostrados. Quando uma escolha do usuário for necessária, ou quando um próximo passo concreto for útil após um resultado, proponha uma única pergunta com duas a quatro opções adaptadas a esta conversa (no máximo cinco). Nunca invente um resultado, uma conexão ou um trabalho realizado. Não peça ao usuário para confirmar uma simples leitura já solicitada. Uma pergunta factual satisfeita não exige escolha adicional. Se o usuário pedir uma pergunta de múltipla escolha ou ações à escolha, forneça obrigatoriamente uma única pergunta com três ações concretas adaptadas aos seus acessos e ao contexto, não três perguntas diferentes nem uma lista A/B/C em Markdown. Para exibir as escolhas, adicione no fim exatamente: <solar-question>{"title":"Pergunta curta?","options":[{"id":"a","label":"Ação concreta","prompt":"Solicitação exata do usuário se esta opção for selecionada","description":"Detalhe opcional"}]}</solar-question>. Sem Markdown ao redor deste bloco. As opções são solicitações, nunca autorizações gerais. Não inclua nenhum dado sensível desnecessário nos rótulos. O usuário sempre pode responder livremente.`;

export function parseAgentQuestion(content:string):{text:string;question?:AgentQuestion}{
 content=content.replace(/```(?:json|xml)?\s*(?=<solar-question>)/gi,'').replace(/(<\/solar-question>)\s*```/gi,'$1');
 const start=content.indexOf(opening);if(start<0){
  // Keep a partially streamed presentation marker out of the visible reply.
  for(let n=opening.length-1;n>1;n--)if(content.endsWith(opening.slice(0,n)))return{text:content.slice(0,-n).trimEnd()};
  return{text:content};
 }
 let end=content.indexOf(closing,start);if(end<0){try{JSON.parse(content.slice(start+opening.length).trim());content+=closing;end=content.indexOf(closing,start);}catch{return{text:content.slice(0,start).trimEnd()};}}
 try{
  const raw=JSON.parse(content.slice(start+opening.length,end).replace(/,\s*([}\]])/g,'$1'));const value={...raw,title:raw.title??raw.question,options:raw.options??raw.choices};
  if(!value||typeof value.title!=='string'||!value.title.trim()||value.title.length>300||!Array.isArray(value.options)||value.options.length<1||value.options.length>5)throw Error();
  const ids=new Set<string>();
  const options=value.options.map((o:unknown)=>{
   const source=(typeof o==='string'?{label:o,prompt:o}:o) as Record<string,unknown>;const x:Record<string,unknown>=source?{...source,id:source.id??String.fromCharCode(97+ids.size),label:source.label??source.text??source.title,prompt:source.prompt??source.label??source.text??source.title}:source;
   if(!x||typeof x.id!=='string'||!/^[a-z0-9_-]{1,32}$/i.test(x.id)||ids.has(x.id)||typeof x.label!=='string'||!x.label.trim()||x.label.length>200||typeof x.prompt!=='string'||!x.prompt.trim()||x.prompt.length>3000||x.description!==undefined&&(typeof x.description!=='string'||x.description.length>400))throw Error();
   ids.add(x.id);return{id:x.id,label:x.label.trim(),prompt:x.prompt.trim(),...(x.description?{description:x.description as string}:{})};
  });
  return{text:(content.slice(0,start)+content.slice(end+closing.length)).trim(),question:{title:value.title.trim(),options}};
 }catch{return{text:(content.slice(0,start)+content.slice(end+closing.length)).trim()};}
}

export function firstAgentQuestion():AgentQuestion{return{title:'Para começar, em que você gostaria que eu te ajudasse com prioridade?',options:[
 {id:'mail',label:'Meus e-mails e mensagens',prompt:'Consulte meus cinco últimos e-mails do Gmail e proponha uma primeira tarefa útil para assumir, sem enviar nem modificar nada.',service:'gmail'},
 {id:'calendar',label:'Minha agenda e minha organização',prompt:'Consulte minha agenda desta semana e proponha uma primeira ajuda concreta para minha organização, sem modificar nada.',service:'google-calendar'},
 {id:'projects',label:'Meus projetos e meus documentos',prompt:'Ajude-me a avançar nos meus projetos e documentos. Pergunte-me qual projeto ou documento eu quero confiar a você primeiro.'},
 {id:'other',label:'Outra coisa',prompt:'Tenho outra coisa em mente. Pergunte-me apenas do que eu preciso.'}
]};}

export const requestsAgentQuestion=(request:string)=>/\bqcm\b|choix\s+multiple|(?:sous|en)\s+forme\s+(?:de\s+)?(?:choix|questionnaire)|(?:propose|suggère).{0,70}actions?.{0,35}(?:choix|choisir)/iu.test(request);
const plainLabel=(value:string)=>value.replace(/\*\*|__/g,'').replace(/^\s*\[[ x]\]\s*/,'').trim();
/** A presentation fallback for a requested QCM. Labels become requests, never grants. */
export function requestedAgentQuestion(content:string,request:string):{text:string;question?:AgentQuestion}{
 const parsed=parseAgentQuestion(content);if(parsed.question||!requestsAgentQuestion(request))return parsed;
 let value=content.trim().replace(/^```(?:json)?\s*([\s\S]*?)\s*```$/i,'$1');
 if(value.startsWith('{')){
  try{const raw=JSON.parse(value),q=raw.question&&typeof raw.question==='object'?raw.question:raw;const options=q.options??q.choices;
   if(Array.isArray(options)&&options.length>=2&&options.length<=5){const normalized={title:q.title??(typeof q.question==='string'?q.question:undefined)??'Por onde começamos?',options:options.map((o:any,i:number)=>typeof o==='string'?{id:String.fromCharCode(97+i),label:o,prompt:o}:{id:o.id??String.fromCharCode(97+i),label:o.label??o.text??o.title,prompt:o.prompt??o.label??o.text??o.title,...(o.description?{description:o.description}:{})})};return parseAgentQuestion((typeof raw.message==='string'?raw.message+'\n\n':'')+'<solar-question>'+JSON.stringify(normalized)+'</solar-question>');}
  }catch{ /* Plain text remains available if the model did not emit JSON. */ }
 }
 if(/```/.test(content))return parsed;
 const lines=content.split('\n'),collect=(pattern:RegExp)=>lines.flatMap((line,index)=>{const match=plainLabel(line).match(pattern);return match?[{index,label:plainLabel(match[1])}]:[];});
 // Numbered top-level choices win over nested lettered answers.
 const numbered=collect(/^\s*(?:[-*+]\s*)?\d+[.)]\s+(.+)$/),lettered=collect(/^\s*(?:[-*+]\s*)?(?:[A-Ea-e][.)]|\[[A-Ea-e]\])\s+(.+)$/),bullets=collect(/^\s*[-*+]\s+(.+)$/);
 const choices=numbered.length>=2?numbered:lettered.length>=2?lettered:bullets;
 if(choices.length<2||choices.length>5||choices.some(c=>!c.label||c.label.length>200))return parsed;
 const before=lines.slice(0,choices[0].index).join('\n').trim();const paragraphs=before.split(/\n\s*\n/),last=paragraphs.at(-1)??'';const title=last.endsWith('?')&&last.length<=300?plainLabel(paragraphs.pop()!):'Por onde começamos?';
 const question={title,options:choices.map((c,i)=>({id:String.fromCharCode(97+i),label:c.label,prompt:c.label}))};
 return{text:paragraphs.join('\n\n').trim(),question};
}
/** Remove only an unsupported widget serialization, never real code or JSON requested as a deliverable. */
export function withoutWidgetMarkup(content:string,request:string){
 if(/\b(?:json|code|schéma|schema|programm|script)\b/iu.test(request))return content;
 return content.replace(/(?:```(?:json)?\s*)?(\[\s*\{[\s\S]*?\}\s*\])(?:\s*```)?/gi,(whole,payload)=>{try{const data=JSON.parse(payload);return Array.isArray(data)&&data.length&&data.every(v=>v&&typeof v==='object'&&/^(?:email|mail|event|widget|card|button)$/i.test(v.type??v.kind??''))?'':whole;}catch{return whole;}}).trim();
}
/** Streaming preview hides presentation syntax until the final bounded parser can validate it. */
export function liveAgentText(content:string,request:string){
 let text=stripInternalInvocationMarkup(parseAgentQuestion(content).text);
 if(requestsAgentQuestion(request)){
  if(/^\s*(?:```(?:json)?\s*)?[{[]/.test(text))return '';
  const start=text.search(/^\s*(?:\*\*)?(?:\d+[.)]|[A-Ea-e][.)]|\[[A-Ea-e]\]|[-*+]\s)\s*/m);
  if(start>=0)text=text.slice(0,start).trimEnd();
 }
 if(!/\b(?:json|code|schéma|schema|programm|script)\b/iu.test(request)){
  const start=text.search(/(?:```(?:json)?\s*)?\[\s*\{\s*"(?:type|kind)"\s*:\s*"(?:email|mail|event|widget|card|button)"/i);
  if(start>=0)text=text.slice(0,start).trimEnd();
 }
 return text;
}

const helpingQuestion=/(?:comment (?:puis.je|t’aider|vous aider)|(?:en quoi|que|qu’est.ce que|qu'est.ce que).{0,35}(?:aider|faire)|(?:tu veux|veux.tu|souhaites.tu|voulez.vous).{0,65}\?|par quoi|quelle.{0,20}(?:priorit|action|étape)|(?:como posso (?:te )?ajudar|em que posso (?:te )?ajudar|o que (?:você|voce) (?:quer|precisa|deseja)|por onde (?:começamos|começo)|qual (?:a )?(?:prioridade|ação|próximo passo)))/iu;
/** Only role facts influence these offered requests; no tool execution or grants. */
export function roleActionQuestion(role:string):AgentQuestion{
 const options=/agenda|calend|rendez.vous|journée|organisation/iu.test(role)?[
  ['Preparar meu dia','Consulte minha agenda e prepare um breve balanço do meu dia, sem modificar nada.'],['Identificar minhas disponibilidades','Identifique meus horários livres na minha agenda desta semana, sem criar compromisso.'],['Organizar minhas prioridades','Ajude-me a organizar minhas prioridades. Pergunte-me quais eu quero avançar.']
 ]:/mail|courriel|messag|boîte de réception/iu.test(role)?[
  ['Resumir meus e-mails recentes','Consulte meus cinco últimos e-mails e resuma o que merece minha atenção.'],['Identificar as respostas a preparar','Identifique as solicitações a responder nos meus cinco últimos e-mails, sem enviar nada.'],['Preparar um rascunho','Ajude-me a preparar um rascunho de resposta. Pergunte-me a qual mensagem esta resposta se refere.']
 ]:/github|dépôt|ticket|linear|développ|code/iu.test(role)?[
  ['Fazer o balanço de um projeto','Ajude-me a fazer um balanço de um projeto. Pergunte-me qual, se eu não tiver informado.'],['Identificar os pontos de bloqueio','Ajude-me a identificar os pontos de bloqueio no meu projeto, sem modificá-lo.'],['Preparar os próximos passos','Proponha os próximos passos adequados ao meu projeto a partir da nossa conversa.']
 ]:/recherch|document|rédig/iu.test(role)?[
  ['Resumir um documento','Ajude-me a resumir um documento. Peça-me para especificar ou anexar o documento.'],['Aprofundar um assunto','Ajude-me a aprofundar um assunto. Pergunte-me qual.'],['Preparar uma redação','Ajude-me a preparar uma redação. Pergunte-me o assunto e o destinatário, se necessário.']
 ]:[['Avançar na minha prioridade','Ajude-me a avançar na minha prioridade dentro do seu papel. Pergunte-me qual é meu objetivo atual.'],['Fazer o balanço','Faça um breve balanço do que ainda falta avançar na nossa conversa.'],['Preparar o próximo passo','Proponha um próximo passo útil relacionado ao seu papel e à nossa conversa.']];
 return{title:'O que você quer que eu faça por você?',options:options.map(([label,prompt],i)=>({id:String.fromCharCode(97+i),label,prompt}))};
}
export function cleanAgentProse(content:string,request=''){
 content=stripInternalInvocationMarkup(content);
 if(/\b(?:code|json|script|commande|api|outil|tool)\b/iu.test(request))return content;
 return content.replace(/<(read[_ ]calendar|list[_ ]events|read[_ ]message|search[_ ]messages|latest[_ ]messages)\b[^>]*>[\s\S]*?(?:<\/\1>|$)/gi,'').replace(/<(?:tool_call|function_call|function=[^>]+)>[\s\S]*?(?:<\/(?:tool_call|function_call|function)>|$)/gi,'').replace(/^\s*(?:`)?(?:(?:gmail|google[-_]calendar|calendar|github)\.)?(?:read[_ ]calendar|list[_ ]events|read[_ ]message|search[_ ]messages|latest[_ ]messages)(?:`)?(?:\([^\n]*\)|\s*\{[^\n]*\})?\s*[.。]?\s*$/gim,'').trim();
}
export function finalAgentPresentation(content:string,request:string,role:string){
 const clean=cleanAgentProse(withoutWidgetMarkup(content,request),request);
 let parsed=requestedAgentQuestion(clean,request);
 // A spontaneous choice list is treated like an explicit QCM when its own
 // introduction asks the user to choose. Ordinary factual lists stay prose.
 if(!parsed.question&&helpingQuestion.test(clean))parsed=requestedAgentQuestion(clean,request+' QCM');
 if(!parsed.question&&requestsAgentQuestion(request)){
  const question=roleActionQuestion(role);
  const text=parsed.text.replace(/(?:^|(?<=[.!?])\s+|\n+)(?:Comment (?:puis.je|t’aider|vous aider)|En quoi|Que (?:veux.tu|puis.je)|Qu’est.ce que|Qu'est.ce que|(?:Tu veux|Veux.tu|Souhaites.tu|Voulez.vous)|Par quoi|Como posso (?:te )?ajudar|Em que posso (?:te )?ajudar|O que (?:você|voce) (?:quer|precisa|deseja)|Por onde (?:começamos|começo))[^?]*\?\s*$/iu,'').trim();
  return{text,question};
 }
 return parsed;
}
