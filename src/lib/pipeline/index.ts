import type { Effort } from "../../domain/types";

export type PipelineStage = "Planejamento" | `Etapa ${number}/${number}` | "Revisão crítica" | "Rascunho 1/3" | "Rascunho 2/3" | "Rascunho 3/3" | "Fusão dos rascunhos" | "Resposta final";
export interface PipelineStep { title: string; goal: string; }
export interface PipelinePlan { steps: PipelineStep[]; }
export interface PipelineRunner {
  run(input: { stage: PipelineStage; instruction: string; signal: AbortSignal; format?: unknown; final?: boolean }): Promise<string>;
  onStage(stage: PipelineStage): void;
}

export const planSchema = {
  type: "object",
  properties: { steps: { type: "array", minItems: 1, maxItems: 4, items: { type: "object", properties: { title: { type: "string" }, goal: { type: "string" } }, required: ["title", "goal"], additionalProperties: false } } },
  required: ["steps"], additionalProperties: false,
};
const mergeSchema = {
  type: "object", properties: { chosen: { type: "integer", minimum: 1, maximum: 3 }, synthesis: { type: "string" }, issues: { type: "array", items: { type: "string" } } },
  required: ["chosen", "synthesis", "issues"], additionalProperties: false,
};
const resultSchema = { type: "object", properties: { outcome: { type: "string" }, key_facts: { type: "array", items: { type: "string" } }, uncertainties: { type: "array", items: { type: "string" } } }, required: ["outcome", "key_facts", "uncertainties"], additionalProperties: false };
const reviewSchema = { type: "object", properties: { findings: { type: "array", items: { type: "string" } }, corrections: { type: "array", items: { type: "string" } } }, required: ["findings", "corrections"], additionalProperties: false };
const draftSchema = { type: "object", properties: { response: { type: "string" }, approach: { type: "string" } }, required: ["response", "approach"], additionalProperties: false };
function parsePlan(text: string): PipelinePlan {
  const json = text.match(/\{[\s\S]*\}/)?.[0];
  if (!json) throw new Error("O plano estruturado produzido pelo modelo é inválido.");
  const value = JSON.parse(json) as PipelinePlan;
  if (!Array.isArray(value.steps) || !value.steps.length) throw new Error("O plano não contém nenhuma etapa.");
  return { steps: value.steps.slice(0, 4).map(step => ({ title: String(step.title).slice(0, 120), goal: String(step.goal).slice(0, 600) })) };
}
function checkAbort(signal: AbortSignal) { if (signal.aborted) throw new DOMException("Pipeline interrompu", "AbortError"); }
const planPrompt = (question: string) => `Divida a solicitação em etapas de trabalho concisas, necessárias e ordenadas. Não responda à solicitação. Responda apenas com o JSON conforme o esquema. Solicitação:\n${question}`;

export async function runPipeline(effort: Effort, runner: PipelineRunner, signal: AbortSignal): Promise<string> {
  if (effort === "low") return runner.run({ stage: "Resposta final", instruction: "Responda diretamente à solicitação.", signal, final: true });
  if (effort === "medium") {
    let plan: PipelinePlan;
    try {
      const planText = await runner.run({ stage: "Planejamento", instruction: planPrompt("A solicitação completa está no contexto da conversa."), signal, format: planSchema });
      plan = parsePlan(planText);
    } catch {
      checkAbort(signal);
      runner.onStage("Resposta final");
      return runner.run({ stage: "Resposta final", instruction: "O planejamento estruturado não teve êxito. Responda diretamente à solicitação, sem etapa intermediária nem formato JSON.", signal, final: true });
    }
    return runner.run({ stage: "Resposta final", instruction: `Siga este plano e responda à solicitação do usuário.\n${JSON.stringify(plan)}`, signal, final: true });
  }
  runner.onStage("Planejamento");
  const planText = await runner.run({ stage: "Planejamento", instruction: planPrompt("A solicitação completa está no contexto da conversa."), signal, format: planSchema });
  const plan = parsePlan(planText);

  if (effort === "ultra") {
    const drafts: string[] = [];
    for (let i = 0; i < 3; i++) {
      checkAbort(signal);
      const stage = `Rascunho ${i + 1}/3` as PipelineStage; runner.onStage(stage);
      drafts.push(await runner.run({ stage, instruction: `Produza um rascunho independente e completo para responder à solicitação. Abordagem ${i + 1}. Responda conforme o esquema estruturado.\nPlano de referência: ${JSON.stringify(plan)}`, signal, format: draftSchema }));
    }
    runner.onStage("Fusão dos rascunhos");
    const selected = await runner.run({ stage: "Fusão dos rascunhos", instruction: `Compare os três rascunhos, escolha o melhor e funda os elementos úteis deles. Retorne apenas o JSON do esquema.\n${drafts.map((draft, i) => `Rascunho ${i + 1}:\n${draft}`).join("\n\n")}`, signal, format: mergeSchema });
    runner.onStage("Revisão crítica");
    const draft = await runner.run({ stage: "Revisão crítica", instruction: `Redija um rascunho final a partir da síntese selecionada e formule uma crítica breve das eventuais lacunas.\n${selected}`, signal });
    const critique = await runner.run({ stage: "Revisão crítica", instruction: `Critique este rascunho para detectar erros, omissões e imprecisões. Responda conforme o esquema estruturado:\n${draft}`, signal, format: reviewSchema });
    return runner.run({ stage: "Resposta final", instruction: `Forneça apenas a resposta final corrigida, levando em conta esta crítica.\nRascunho: ${draft}\nCrítica: ${critique}`, signal, final: true });
  }

  const results: string[] = [];
  for (let i = 0; i < plan.steps.length; i++) {
    checkAbort(signal);
    const stage = `Etapa ${i + 1}/${plan.steps.length}` as PipelineStage; runner.onStage(stage);
    results.push(await runner.run({ stage, instruction: `Execute apenas esta etapa. Ainda não escreva a resposta final. Responda conforme o esquema estruturado.\nEtapa: ${JSON.stringify(plan.steps[i])}\nResultados anteriores úteis: ${results.join("\n").slice(-5000)}`, signal, format: resultSchema }));
  }
  runner.onStage("Revisão crítica");
  const critique = await runner.run({ stage: "Revisão crítica", instruction: `Releia estes resultados, identifique contradições, omissões ou erros e indique as correções necessárias conforme o esquema estruturado.\n${results.join("\n\n")}`, signal, format: reviewSchema });
  return runner.run({ stage: "Resposta final", instruction: `Redija a resposta final aplicando esta revisão aos resultados úteis.\nResultados: ${results.join("\n\n")}\nRevisão: ${critique}`, signal, final: true });
}
