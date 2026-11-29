import type { Effort, Message } from "../domain/types";

const normalize = (text: string) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[’']/g, " ").replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim();

// Only complete social utterances qualify. A short follow-up such as “pourquoi ?”
// still needs the preceding exchange, and “salut, corrige ce code” is a real task.
export function isSocialMessage(text: string) {
  return /^(?:(?:salut|bonjour|bonsoir|hello|hey|coucou)(?: solar)?|(?:et )?(?:ca va|comment vas tu|comment tu vas|comment allez vous|comment ca va|tu vas bien|ca va bien)(?: (?:deja|toi|et toi))?|et toi|merci(?: beaucoup)?|ok(?: merci)?|d accord|bonne (?:journee|soiree)|a bientot)$/.test(normalize(text));
}

const conversationalStyle = "Adote um tom de assistente agente: direto, natural, vivo e seguro, sem arrogância, com um toque de humor somente se surgir naturalmente. Responda primeiro ao conteúdo, como um interlocutor competente e não como um chatbot genérico: sem preâmbulo vazio, reformulação da solicitação, desculpas automáticas, listas decorativas nem conclusão repetitiva. Seja concreto, franco e transparente sobre a incerteza; distinga os fatos das hipóteses e nunca invente uma ação, uma fonte ou uma capacidade. Mantenha o idioma do usuário. Siga com prioridade o formato e o nível de detalhe explicitamente solicitados; esse tom nunca deve prejudicar a exatidão, a segurança ou as instruções do sistema.";

export function normalChatPolicy(text: string, effort: Effort, attachments: boolean) {
  const social = !attachments && isSocialMessage(text);
  return {
    social,
    // Greetings must never start a plan, an artifact or a specialized skill.
    effort: social ? "low" as const : effort,
    maxOutputTokens: social ? 128 : undefined,
    instruction: social
      ? "O usuário troca uma saudação ou uma fórmula de conversa. Responda naturalmente em uma ou duas frases no idioma dele. Não inicie nenhuma tarefa, apresentação, código ou entregável a partir de um assunto antigo."
      : `${conversationalStyle} Responda à última solicitação do usuário. O histórico serve para entender suas referências, não para retomar espontaneamente uma tarefa antiga. O tamanho da resposta deve ser proporcional à pergunta. Não proponha um entregável não solicitado.`,
  };
}

export function normalChatContext(messages: Message[], contextWindow = 4096, reservedOutput = 1024) {
  const current = messages.at(-1);
  if (!current) return [];
  if (!current.attachments?.length && isSocialMessage(current.displayText ?? current.content)) {
    // A stray assistant response must not contaminate the next greeting.
    return [current];
  }
  // Conservative character estimate, not a claim to use the model's tokenizer.
  let remaining = Math.max(1200, (contextWindow - reservedOutput - 900) * 2.5) - current.content.length;
  const selected: Message[] = [current];
  for (let i = messages.length - 2; i >= 0 && selected.length < 13; i--) {
    const message = messages[i];
    if (message.role === "system" || message.status !== "completed") continue;
    const cost = message.content.length + (message.attachments?.some(a => a.kind === "image") ? 1800 : 0) + 80;
    if (cost > remaining) break;
    selected.unshift(message); remaining -= cost;
  }
  // Avoid an orphan assistant answer at the start of a clipped context.
  while (selected[0]?.role === "assistant") selected.shift();
  return selected;
}
