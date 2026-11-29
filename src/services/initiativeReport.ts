import {missionProof} from './missionVerification';
import type {AgentMission} from './solarAgentStore';
export const isMissionBudgetError=(text:string)=>/budget (?:de (?:cette )?mission|de temps|de génération)|délai de génération|TimeoutError|timed out/i.test(text);
/** Acknowledged tool calls are not proof that the whole goal was completed. */
export function initiativeReport(mission:AgentMission){
 const objective=(mission.goal||'Vérification de routine').replace(/\s+/g,' ').slice(0,240);
 const completed=missionProof(mission.checkpoint?.calls??[]).checked;
 const interrupted=mission.status!=='completed';
 if(!interrupted&&mission.result?.trim())return mission.result;
 const detail=mission.error||'';
 const reason=isMissionBudgetError(detail)?'A verificação atingiu seu limite de processamento antes da síntese final.':mission.status==='paused'?'A verificação foi interrompida.':detail||'A verificação não foi concluída.';
 const proof=completed?`${completed} étape${completed>1?'s ont':' a'} produziu um resultado confirmado, mas não tenho uma conclusão completa para te dar.`:'Não tenho um resultado verificado para te dar.';
 const result=mission.result?.trim();
 return `Vérification : ${objective}\n\n${result?result+'\n\n':proof+'\n\n'}${reason} ${isMissionBudgetError(detail)?'Os elementos já lidos foram mantidos; uma retomada precisará focar um ponto preciso.':''}`.trim();
}
export function readableMissionText(text:string){
 // Old transcripts remain intact in storage; do not display the opaque internal diagnostic.
 return text.replace(/(?:signal is aborted without reason|The (?:operation|user) aborted (?:a |the )?request\.?|AbortError(?::[^\n]*)?)/gi,'Solicitação interrompida.').replace(/Aucune preuve indépendante ne confirme encore cette tâche\./g,'Não consegui confirmar o resultado. Você pode tentar novamente.').replace(/Budget de mission atteint ; résultats conservés pour une reprise ciblée\./g,'Verificação inacabada: o limite de processamento foi atingido antes do relatório. Nenhum resultado completo está confirmado.');
}
