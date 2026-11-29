import type { Message, Model, Provider, Effort } from "../domain/types.ts";
import { conversationContextReport, prepareConversationContext } from "./conversationContext.ts";
export function contextCommand(text:string,attachmentCount=0):"context"|"memory"|undefined {return attachmentCount===0&&text.trim()==="/context"?"context":attachmentCount===0&&text.trim()==="/memory"?"memory":undefined;}
export async function runContextCommand(command:"context"|"memory",input:{conversationId:string;temporary?:boolean;messages:Message[];model:Model;provider:Provider;effort:Effort;signal:AbortSignal;onCompacting?:(active:boolean)=>void}){
 if(command==="context"){const report=await conversationContextReport(input);return {report,content:`Contexte : ${Math.round(report.input).toLocaleString("pt-BR")} / ${report.window.toLocaleString("pt-BR")} tokens estimés (${report.percent.toFixed(1)} %).`};}
 const prepared=await prepareConversationContext({...input,force:true});
 return {report:prepared.report,content:prepared.compacted?"Contexto compactado. A nota de continuidade será usada nas próximas conversas; o histórico completo continua guardado.":"Nenhuma conversa para compactar no momento."};
}
