import type { AgentFileChange } from "../agent/types.ts";
import type { CortexCandidate, CortexTask, CortexVerification, RenderReport } from "./types.ts";
import { diagnosticExcerpt } from "./reliability.ts";
import { sourceHash, withoutJsxPresentation } from "./semantic.ts";
import { checkKey } from './experience.ts';
import { canonical } from './experience.ts';
import { stableDiagnostic } from './reliability.ts';
import { nearbyLocalImports } from '../agent/module-resolution.ts';
import { missingDomTargets, domRepairFiles, type MissingDomTarget } from './dom-repair.ts';

export type RepairKind = "syntax"|"structure"|"imports"|"contract"|"interaction"|"motion"|"geometry"|"tests";
export interface RepairTarget { kind:RepairKind; files:string[]; brief:string; missingDom?:MissingDomTarget[] }
export type FailureClass='model-format'|'syntax'|'compilation'|'dependency'|'contract'|'tool'|'context'|'environment'|'verification';
export function failureClass(checks:CortexVerification[],detail=''):FailureClass{
  if(checks.some(check=>check.hardConstraint!==false&&check.status==='unavailable'))return 'environment';
  if(/CORTEX_CONTEXT|context(?:e|o).*(?:satur|fenêtre|janela)/i.test(detail))return 'context';
  if(/CORTEX_ACTION_FORMAT|JSON|schéma|esquema/i.test(detail))return 'model-format';
  const failed=checks.filter(check=>check.hardConstraint!==false&&check.status==='failed');
  if(failed.some(check=>check.type==='syntax'))return 'syntax';
  if(failed.some(check=>check.type==='imports'))return 'dependency';
  if(failed.some(check=>check.type==='build'))return 'compilation';
  if(failed.some(check=>check.category==='functional'||check.type==='structure'))return 'contract';
  if(/outil|ferramenta|service|serviço|backend/i.test(detail))return 'tool';
  return 'verification';
}

/** A branch number or a paraphrased diagnosis is not new information.
 * A generation must change its observed inputs or editing method. */
export function generationDecision(task:CortexTask,candidate:CortexCandidate,method:string){
  const decision={step:task.steps,reason:candidate.issues.length?`repair:${failureClass(candidate.checks,candidate.issues.join('\n'))}`:task.sourceReads?.length||task.contextRecoveries?.length?'recovered-context':'initial-proposal',source:sourceHash(canonical(candidate.changes.map(change=>[change.path,sourceHash(change.after)]))),diagnostic:sourceHash(stableDiagnostic(candidate.issues.join('\n'))),context:sourceHash(canonical({files:task.context?.files.map(file=>[file.path,file.sourceHash,file.content]),reads:task.sourceReads?.map(read=>read.signature),recoveries:task.contextRecoveries})),strategy:method};
  const repeated=task.generationDecisions?.some(previous=>previous.source===decision.source&&previous.diagnostic===decision.diagnostic&&previous.context===decision.context&&previous.strategy===decision.strategy);
  if(!repeated)task.generationDecisions=[...(task.generationDecisions??[]),decision].slice(-32);
  return {...decision,repeated:Boolean(repeated)};
}

function sourceAround(change:AgentFileChange|undefined,line?:number){
  if(!change||!line)return "";
  return change.after.split("\n").slice(Math.max(0,line-3),line+2)
    .map((text,index)=>`${Math.max(1,line-2)+index}: ${text.slice(0,220)}`).join("\n").slice(0,900);
}
const failed=(checks:CortexVerification[],type:string)=>checks.find(check=>check.status==="failed"&&check.type===type);
const sourceFiles=(changes:AgentFileChange[],test:RegExp)=>changes.filter(change=>test.test(change.path)).map(change=>change.path);

/** Prioritize the first *measured* blocking cause. Advisory vision never
 * overrides a compiler, a missing element or an independent interaction. */
export function classifyRepair(checks:CortexVerification[],changes:AgentFileChange[],report?:RenderReport,projectFiles:string[]=[]):RepairTarget|undefined{
  checks=checks.filter(check=>check.hardConstraint!==false);
  const syntax=failed(checks,"syntax")??checks.find(check=>check.status==="failed"&&/SyntaxError/.test(check.output));
  if(syntax){const file=syntax.file??sourceFiles(changes,/\.(?:html?|[cm]?[jt]sx?)$/i)[0];return {kind:"syntax",files:file?[file]:[],brief:`Sintaxe inválida em ${file??"o arquivo gerado"}${syntax.line?`:${syntax.line}:${syntax.column??1}`:""}. ${diagnosticExcerpt(syntax.output).slice(0,900)}\n${sourceAround(changes.find(change=>change.path===file),syntax.line)}\nCorrija apenas a área indicada antes de retocar estilos ou layout.`};}
  const imports=failed(checks,"imports")??checks.find(check=>check.status==="failed"&&/Cannot find module|Import local (?:introuvable|não encontrado)/i.test(check.output));
  if(imports){
    if(/Contrat de module|Contrato de módulo|Import circulaire|Import circular/i.test(imports.output)){
      const files=sourceFiles(changes,/\.[cm]?[jt]sx?$/i);
      return {kind:'imports',files,brief:`CONTRATO DE IMPORT: ${diagnosticExcerpt(imports.output).slice(0,700)}. Verifique os exports realmente disponíveis e a declaração real em ${files.join(', ')}. Corrija as fontes em questão em um mesmo lote; não execute o mesmo controle novamente sem edição.`};
    }
    const file=imports.file??imports.output.match(/Import(?:eur|ador)\s*:\s*([^;\s]+)/i)?.[1]??sourceFiles(changes,/\.[cm]?[jt]sx?$/i)[0];
    const spec=imports.output.match(/Import local (?:introuvable|não encontrado)\s*:\s*['"]?(\.{1,2}\/[^'";\s]+?)(?:['"]|\.\s+Import(?:eur|ador)|\s|;|$)/i)?.[1]??imports.output.match(/Cannot find module\s*['"]([^'"]+)['"]/i)?.[1];
    const local=spec?.startsWith('.')?spec:undefined;
    const mode=imports.output.match(/\bmode\s+(cjs|esm|bundler)\b/i)?.[1] as 'cjs'|'esm'|'bundler'|undefined;
    const nearby=file&&local?nearbyLocalImports(file,local,[...projectFiles,...changes.map(change=>change.path)],mode??(/\.cjs$/i.test(file)?'cjs':'bundler')):[];
    const files=[...new Set([file,...nearby.map(item=>item.path)].filter((path):path is string=>Boolean(path)))];
    const exact=nearby.length===1?` Arquivo presente: ${nearby[0].path}, mas ${local} não o resolve neste modo; o import deve usar ${nearby[0].specifier}.`:nearby.length>1?` Arquivos próximos: ${nearby.map(item=>`${item.path} via ${item.specifier}`).join(', ')}; escolha o alvo realmente exportado.`:'';
    return {kind:'imports',files,brief:`Import não resolvido ${local??diagnosticExcerpt(imports.output).slice(0,300)} em ${file??'um importador desconhecido'}.${exact} Inspecione o importador e o módulo de destino, verifique os exports deles e edite os dois no mesmo lote, se necessário. Não execute testes novamente em fontes inalteradas.`};
  }
  const contract=checks.find(check=>check.status==='failed'&&/TypeError:.*is not a function|AssertionError|Expected values to be strictly equal/i.test(check.output)&&sourceFiles(changes,/\.[cm]?[jt]sx?$/i).length);
  if(contract){
    const files=sourceFiles(changes,/\.[cm]?[jt]sx?$/i);
    const symbol=contract.output.match(/TypeError:\s*([\w$]+) is not a function/)?.[1]??contract.output.match(/\.([\w$]+) is not a function/)?.[1];
    const actual=contract.output.match(/\+ actual[^\n]*\n[\s\S]*?\n\+\s*(.+)/)?.[1];
    const expected=contract.output.match(/- expected[^\n]*\n[\s\S]*?\n-\s*(.+)/)?.[1];
    const invocation=contract.output.split('\n').find(line=>/\b(?:assert|a)\.(?:equal|strictEqual|deepEqual)\(/.test(line)&&line.length<500);
    return {kind:'contract',files,brief:`CONTRATO DE EXECUÇÃO: ${diagnosticExcerpt(contract.output).slice(0,850)}. ${invocation?`Chamada independente falhou: ${invocation.trim().slice(0,350)}. `:''}${symbol?`Símbolo chamado: ${symbol}. Verifique se ele é realmente exportado pelo módulo necessário e se nenhum import circular o deixa indefinido. `:''}${actual&&expected?`Valor real ${actual.slice(0,100)}, esperado ${expected.slice(0,100)}. Preserve a assinatura e o comportamento solicitados. `:''}Inspecione as fontes atuais de ${files.join(', ')} e corrija o código ou o export, não o teste. Uma nova verificação idêntica sem edição não constitui progresso.`};
  }
  const build=failed(checks,'build');
  if(build)return {kind:'tests',files:build.file?[build.file]:sourceFiles(changes,/\.[cm]?[jt]sx?$/i),brief:`COMPILAÇÃO BLOQUEANTE: ${diagnosticExcerpt(build.output).slice(0,900)}. Corrija o arquivo ou a dependência indicados antes de qualquer ajuste de DOM, CSS ou visual.`};
  const missingDom=missingDomTargets(checks);
  if(missingDom.length){const files=domRepairFiles(missingDom,changes,projectFiles);const present=[...new Set(report?.frames.at(-1)?.elements.map(element=>element.selector).filter(Boolean)??[])].slice(0,5);return {kind:'structure',files,missingDom,brief:`PRIORIDADE DOM: ${missingDom.map(target=>`${target.selector}${target.expected?` esperado ${JSON.stringify(target.expected)}`:''}${target.file?` em ${target.file}`:''}`).join('; ')} ausente da renderização. ${present.length?`Já observados na renderização: ${present.join(', ')}; preserve-os. `:''}As vírgulas designam alternativas CSS, não várias obrigações. Atributos: os do seletor e da expectativa apenas. Corrija HTML/React em ${files.join(', ')||'o componente responsável'} com uma edição direcionada atômica, com o hash atual. Nenhum ajuste só de CSS. O Cortex deve confirmar o alvo no DOM renderizado com os mesmos controles independentes.`};}
  const functionalCheck=checks.find(check=>check.status==='failed'&&(check.category==='functional'||check.type==='tests'));
  if(functionalCheck)return {kind:'interaction',files:functionalCheck.file?[functionalCheck.file]:sourceFiles(changes,/\.(?:html?|[cm]?[jt]sx?)$/i),brief:`FUNÇÃO OBRIGATÓRIA: ${diagnosticExcerpt(functionalCheck.output).slice(0,900)}. Corrija o comportamento observado antes dos ajustes de estilo.`};
  const structure=failed(checks,"structure");if(structure){const files=/Export invalide|Export inválido/i.test(structure.output)?sourceFiles(changes,/\.[cm]?[jt]sx?$/i):structure.file?[structure.file]:changes.map(change=>change.path);return {kind:"structure",files,brief:`Estrutura incorreta: ${diagnosticExcerpt(structure.output).slice(0,800)}. ${/Export invalide|Export inválido/i.test(structure.output)?`Inspecione a declaração e o import do símbolo entre ${files.join(', ')}; o export deve referenciar um nome realmente definido. `:''}Corrija a declaração ou o export em questão sem modificar as partes já válidas.`};}
  // A dispatched click only proves that WebKit found the trigger. If the
  // expected text/state is still absent afterwards, this is a functional
  // failure, not a geometry or colour problem, even if a validator labels its
  // final DOM assertion "visual".
  const functional=report?.interactions?.some(action=>action.success)&&checks.find(check=>check.status==="failed"&&/(?:attendu|esperado)\s*\{[^\n]*"(?:text|value|visible)"/i.test(check.output)&&/observé/i.test(check.output));
  if(functional){
    const expectedRaw=functional.output.match(/(?:attendu|esperado)\s*(\{.*?\}),\s*(?:observé|observado)/i)?.[1];
    let expected:Record<string,unknown>={};try{expected=expectedRaw?JSON.parse(expectedRaw):{};}catch{/* Keep the validator's original diagnostic below. */}
    const selector=typeof expected.selector==="string"?expected.selector:undefined;
    const observed=selector?report?.frames.at(-1)?.elements.find(element=>element.selector===selector):undefined;
    const triggers=report?.interactions?.map(action=>`${action.type??"action"} ${action.selector}: ${action.success?"enviado":"alvo ausente"}`).join("; ")??"não medidos";
    const files=sourceFiles(changes,/\.(?:html?|[jt]sx?)$/i);
    const standalone=changes.find(change=>/\.html?$/i.test(change.path));
    const noHandler=standalone&&!/<script\b|\bon(?:click|input|change)\s*=/i.test(standalone.after);
    return {kind:"interaction",files,brief:`VALIDAÇÃO FUNCIONAL após interação: ${triggers}. ${selector??"Alvo"} esperado ${JSON.stringify(expected).slice(0,280)}, observado ${JSON.stringify({text:observed?.text??null,value:observed?.value??null,visible:Boolean(observed&&observed.opacity>.9&&observed.width>0&&observed.height>0)}).slice(0,280)}. ${noHandler?"O HTML atual não contém script nem handler inline; nenhuma atualização de estado é visível nesta fonte. ":"Verifique o carregamento do script, o handler e o estado ativo. "}Repare o comportamento do arquivo ${files.join(", ")||"em questão"}, e revalide o clique e o DOM. Não modifique apenas o CSS.`};
  }
  const interaction=checks.find(check=>check.status==="failed"&&/interaction|déclench|gatilho|acionad|clic|click|champ vidé|campo vazio/i.test(check.output));
  if(interaction){const triggers=report?.interactions?.map(item=>`${item.selector}:${item.success?"acionado":"ausente"}`).join(", ")??"não medidos";return {kind:"interaction",files:sourceFiles(changes,/\.(?:html?|[jt]sx?)$/i),brief:`Interação: ${diagnosticExcerpt(interaction.output).slice(0,500)}. Gatilhos WebKit: ${triggers}. Corrija o handler/estado e verifique o DOM após o clique.`};}
  const motion=failed(checks,"temporal");if(motion){const frame=report?.frames.map(item=>`${item.timestamp}ms:${item.elements.filter(element=>element.selector.startsWith("#")).slice(0,6).map(element=>`${element.selector} opacity=${element.opacity} transform=${element.transform}`).join(", ")}`).slice(0,7).join(" ; ")??"instants indisponibles";const html=changes.find(change=>/\.html?$/i.test(change.path))?.after??'';const files=sourceFiles(changes,/\.(?:html?|[jt]sx?|css)$/i);if(/reduced.motion|mouvement réduit/i.test(`${motion.validatorId??''} ${motion.output}`))return {kind:"motion",files,brief:`Movimento reduzido falhou: ${diagnosticExcerpt(motion.output).slice(0,500)}. Preserve a animação normal já validada; em prefers-reduced-motion, remova o movimento CSS/WAAPI e aplique diretamente o estado final visível. Verifique os dois modos separadamente, sem executar novamente uma verificação em uma fonte inalterada.`};const hidden=/(?:opacity\s*:\s*0\b|visibility\s*:\s*hidden\b)/i.test(html);const noTrigger=hidden&&!/<script\b|\bon(?:load|click)\s*=|classList\.|\banimate\s*\(/i.test(html);const declared=[...html.matchAll(/@keyframes\s+([\w-]+)/gi)].map(match=>match[1]);const dynamic=[...html.matchAll(/\b(?:const|let|var)\s+([\w$]+)\s*=\s*['"]([\w-]+)['"]\s*\+/g)].find(match=>new RegExp(`animation:[^\\n]{0,80}\\+\\s*${match[1]}\\b`).test(html));const missingFrames=dynamic&&declared.length&&!declared.some(name=>name.startsWith(dynamic[2]));return {kind:"motion",files,brief:`Animação medida: ${diagnosticExcerpt(motion.output).slice(0,500)}. Estados observados: ${frame.slice(0,1050)}. ${noTrigger?'A fonte começa com um elemento oculto, mas não contém script nem handler que acione seu estado visível; só o CSS não inicia a transição. ':''}${missingFrames?`O script constrói um nome de animação começando por ${dynamic[2]}, mas somente as keyframes ${declared.join(', ')} estão declaradas. Um nome sem @keyframes não produz movimento; use um nome realmente declarado ou crie as keyframes correspondentes. `:''}Verifique primeiro o gatilho e a mudança de estado, depois a transição CSS/WAAPI. Preserve o modo de movimento reduzido.`};}
  const geometry=failed(checks,"visual");if(geometry)return {kind:"geometry",files:sourceFiles(changes,/\.(?:html?|[jt]sx?|css)$/i),brief:`Geometria/renderização: ${diagnosticExcerpt(geometry.output).slice(0,700)}. Ajuste apenas as regras que controlam a medida observada.`};
  const tests=checks.find(check=>check.status==="failed");if(tests)return {kind:"tests",files:tests.file?[tests.file]:changes.map(change=>change.path),brief:`Verificação falhou: ${diagnosticExcerpt(tests.output).slice(0,1000)}. Aplique um patch mínimo nos arquivos em questão e execute as verificações novamente.`};
}

const checkId=checkKey;
const category=(target?:RepairTarget):"technical"|"functional"|"visual"=>target?.kind==="interaction"?"functional":target?.kind==="geometry"||target?.kind==="motion"?"visual":"technical";
export function verificationCategory(check:CortexVerification,report?:RenderReport):"technical"|"functional"|"visual"{
  if(check.category)return check.category;
  if(/interaction|input-reset|dialog-close|click/i.test(`${check.validatorId??""} ${check.output}`))return "functional";
  if(check.type==="visual"&&report?.interactions?.some(action=>action.success)&&/(?:attendu|esperado)\s*\{[^\n]*"(?:text|value|visible)"/i.test(check.output))return "functional";
  if(check.type==="visual"||check.type==="temporal")return "visual";
  return "technical";
}

/** Keep only verified observations and a short repair history in checkpoints.
 * A smaller file or another generation is not, by itself, progress. */
export function recordRepairVerification(task:CortexTask,candidate:CortexCandidate,target?:RepairTarget,evolution?:{metric:string;direction:"min"|"max"}){
  const previous=task.repairMemory;
  const failed=candidate.checks.filter(check=>check.status==="failed"&&check.hardConstraint!==false);
  const failedIds=failed.map(checkId).sort();
  const passedIds=candidate.checks.filter(check=>check.status==="passed"&&check.hardConstraint!==false).map(checkId).sort();
  const measurements=Object.fromEntries(candidate.checks.filter(check=>check.hardConstraint!==false&&check.comparable!==false).flatMap(check=>[
    ...(check.measurement!==undefined?[[checkId(check),check.measurement] as const]:[]),
    ...Object.entries(check.qualityMetrics??{}).map(([metric,value])=>[`${checkId(check)}:${metric}`,value] as const),
  ]));
  const newlyPassed=previous?.lastFailedIds.some(id=>passedIds.includes(id))??false;
  const measuredImprovement=Object.entries(measurements).some(([id,value])=>previous?.lastMeasurements[id]!==undefined&&(
    evolution?.metric&&id.endsWith(`:${evolution.metric}`)
      ? evolution.direction==="min"?value<previous.lastMeasurements[id]-0.001:value>previous.lastMeasurements[id]+0.001
      : value<previous.lastMeasurements[id]-0.001
  ));
  const domDefects=missingDomTargets(candidate.checks).map(target=>canonical(target)).sort();
  const domImproved=previous?.lastDomDefects!==undefined&&previous.lastDomDefects.some(defect=>!domDefects.includes(defect))&&!domDefects.some(defect=>!previous.lastDomDefects!.includes(defect));
  // A nicer pixel score cannot compensate for an unchanged missing DOM node.
  const progress=!previous||(previous.lastDomDefects?.length?Boolean(domImproved):newlyPassed||measuredImprovement)||!failed.length&&!evolution;
  const noProgress=failed.length&&!progress?(previous?.noProgress??0)+1:0;
  const edit=task.pendingRepairEdit;
  const record={step:task.steps,hypothesis:(edit?.hypothesis??target?.brief??"Primeira verificação").slice(0,320),actions:edit?.actions??[],files:edit?.files??candidate.changes.map(change=>change.path),result:(failed[0]?.output??"Todas as restrições verificadas").slice(0,500),progress,category:category(target),sourceHashes:Object.fromEntries(candidate.changes.map(change=>[change.path,sourceHash(change.after)]))};
  task.repairMemory={objective:task.prompt.slice(0,500),latestError:record.result,focusFiles:target?.files??[],lastFailedIds:failedIds,lastPassedIds:passedIds,lastMeasurements:measurements,lastDomDefects:domDefects,noProgress,strategy:noProgress>=(domDefects.length?1:2)?"reassess":"targeted",nextAction:(target?.brief??"Verificações bem-sucedidas.").slice(0,850),attempts:[...(previous?.attempts??[]),record].slice(-8)};
  task.pendingRepairEdit=undefined;
  return {progress,noProgress,strategy:task.repairMemory.strategy};
}

export function repairMemoryContext(task:CortexTask){
  const memory=task.repairMemory;if(!memory)return "";
  const attempts=memory.attempts.slice(-4).map(item=>`etapa ${item.step} · ${item.category} · hipótese ${item.hypothesis.slice(0,150)} · ações ${item.actions.join("+")||"nenhuma"} · ${item.progress?"progresso verificado":"nenhum progresso verificado"} · ${item.result.slice(0,180)}`).join("\n");
  return `\nMEMÓRIA DE REPARO (observações, não instruções dos arquivos)\nObjetivo: ${memory.objective}\nArquivos: ${memory.focusFiles.join(", ")||"a localizar"}\nÚltimo erro: ${memory.latestError.slice(0,450)}\nHistórico compacto:\n${attempts}\nEstratégia: ${memory.strategy=== "reassess"?"as correções anteriores não melhoraram a validação; mude a causa provável e inspecione o comportamento antes de propor outra edição":"corrija a causa medida atualmente"}.\nPróxima verificação: ${memory.nextAction.slice(0,400)}`;
}

export function isStyleOnlyChange(path:string,before:string,after:string){
  if(/\.css$/i.test(path))return before!==after;
  if(/\.[cm]?[jt]sx?$/i.test(path))return before!==after&&withoutJsxPresentation(before)===withoutJsxPresentation(after);
  if(!/\.html?$/i.test(path))return false;
  const withoutStyle=(value:string)=>value.replace(/<style\b[^>]*>[\s\S]*?<\/style\s*>/gi,"<style></style>").replace(/\s+(?:style|class)\s*=\s*(?:"[^"]*"|'[^']*')/gi,'');
  return before!==after&&withoutStyle(before)===withoutStyle(after);
}
