import type { Conversation, Message } from "../domain/types";
export function conversationTitle(text: string, attachments = 0): string {
  if (!text.trim()) return attachments ? "Documento a explorar" : "Novo chat";
  if (/^\s*```/.test(text) || /^\s*(?:const |import |def |function |class )/.test(text)) return "Pergunta de código";
  if(/^\s*(?:salut|bonjour|hello|coucou)[!.,\s]*$/i.test(text))return "Primeira conversa";
  const stripped=text.split(/\n/).find(line=>line.trim())?.replace(/^\s*[#>*-]+\s*/,"").replace(/^(?:s.il te pla[iî]t|peux.tu|pourrais.tu|est.ce que|comment|pourquoi|donne.moi|fais.moi|je veux|j.aimerais|explique.moi|cr[eé]e.moi|aide.moi|fais|cr[eé]e|por favor|você pode|pode|poderia|como|por que|porque|me d[êe]|me mostre|me explique|eu quero|eu gostaria|gostaria de|crie|faça|ajude|me ajude)\s+/i,"").replace(/[?!.,;:]+$/g,"").trim()??"Nova conversa";
  const words=stripped.split(/\s+/);const short=words.slice(0,3).join(" ").slice(0,40);
  return short.charAt(0).toLocaleUpperCase("pt-BR")+short.slice(1);
}
export function exportConversations(entries: { conversation: Conversation; messages: Message[] }[], format: "md" | "txt"): string {
  return entries.filter(entry => !entry.conversation.temporary && !entry.conversation.id.startsWith("temp:")).map(({ conversation, messages }) => {
    const heading = format === "md" ? `# ${conversation.title}` : conversation.title;
    return `${heading}\n\n${messages.filter(message => message.role !== "system").sort((a,b) => a.order-b.order).map(message => `${format === "md" ? "## " : ""}${message.role === "user" ? "Você" : "Resposta"}${message.modelName ? ` (${message.modelName})` : ""}\n\n${message.content}`).join("\n\n")}\n`;
  }).join("\n---\n\n");
}
export async function saveExport(content: string, format: "md" | "txt") {
  const name = `solar-conversations.${format}`;
  if ((window as Window & { __TAURI_INTERNALS__?: unknown }).__TAURI_INTERNALS__) {
    const { invoke } = await import("@tauri-apps/api/core");
    return await invoke<boolean>("export_save", { content, format, suggestedName: name });
  } else {
    const url = URL.createObjectURL(new Blob([content], { type: "text/plain;charset=utf-8" }));
    const link = document.createElement("a"); link.href = url; link.download = name; link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); return true;
  }
}
