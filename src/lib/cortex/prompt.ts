import type { SelectedProjectContext } from "../agent/types.ts";

/**
 * Keep the expensive prefix deterministic. Ollama may reuse its KV cache only
 * when this sequence stays byte-for-byte stable across repair turns.
 */
export function cortexStablePrefix(system: string, context: SelectedProjectContext, protocol: string) {
  void context; // Dynamic sources belong to the user payload, after the rules.
  return [system.trim(), "PROTOCOLO", protocol.trim()].join("\n\n");
}

export function cortexTurnPrompt(objective: string, context: SelectedProjectContext, progress: { plan: string[]; issues: string[]; changes: { path: string }[]; next: string }) {
  const files = context.files.map(file => `ARQUIVO ${file.path}\n${file.content}\nFIM DO ARQUIVO ${file.path}`).join("\n\n");
  return [
    `OBJETIVO\n${objective}`,
    `ARQUIVOS ENVOLVIDOS\n${context.files.map(file => file.path).join(", ") || "nenhum"}`,
    `MODIFICAÇÕES VALIDADAS\n${progress.changes.map(change => change.path).join(", ") || "nenhuma"}`,
    `TESTES / ERROS\n${progress.issues.join("\n").slice(0, 3500) || "nenhum retorno de verificação"}`,
    `PRÓXIMA AÇÃO\n${progress.next}`,
    files,
  ].join("\n\n");
}

/** Omit complete source blocks, never arbitrary characters from an objective,
 * diagnosis or hash-guarded conflict snapshot. The caller can request a focused
 * file read again. Unknown prompt formats must fail visibly instead of losing
 * instructions or silently turning complete source into a partial source. */
export function compactPromptFiles(prompt: string, maximumCharacters: number) {
  if(prompt.length<=maximumCharacters)return prompt;
  const blocks=[...prompt.matchAll(/^ARQUIVO ([^\n]+)\n[\s\S]*?^FIM DO ARQUIVO \1$/gm)];
  let result=prompt;
  for(const block of blocks.reverse()){
    result=result.slice(0,block.index)+`ARQUIVO ${block[1]}\n[Fonte omitida por causa da janela de contexto; leia este arquivo ou seu intervalo antes de editar.]\nFIM DO ARQUIVO ${block[1]}`+result.slice(block.index+block[0].length);
    if(result.length<=maximumCharacters)return result;
  }
  throw Error("CORTEX_CONTEXT: Objetivo, diagnósticos e fonte de conflito excedem a janela disponível. Reduza o escopo; nenhuma instrução foi truncada silenciosamente.");
}
