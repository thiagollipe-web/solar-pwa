export interface IntentQuestion { id: string; label: string; options: string[]; multiple?: boolean }
export interface IntentResolution { prompt: string; answers: Record<string, string[]> }

const platforms = ["macOS", "Web", "iPhone / mobile", "iPad / tablette", "Use o projeto atual"];
const styles = ["Minimaliste", "Sobre et professionnel", "Chaleureux", "Dense et fonctionnel"];
const codeAreas = ["No arquivo em questão", "No módulo mais próximo", "A determinar após a inspeção"];
const bugEvidence = ["Comportement attendu", "Mensagem de erro observada", "Etapas para reproduzir"];
const artifactFormats = ["HTML interactif", "Documento", "Apresentação", "Código / arquivos do projeto"];

const uiIntent = /\b(interface|ui|ux|page|écran|screen|design|dashboard|onboarding|maquette|layout)\b/i;
const bugIntent = /\b(bug|crash|erreur|plante|marche pas|ne fonctionne|régression|broken|error|crash|fix|corrige|répare)\b/i;
const codeIntent = /\b(code|fichier|fonction|feature|fonctionnalité|composant|implémente|implémenter|développe|program|code|component|implement|refactor)\b/i;
const artifactIntent = /\b(artefact|artifact|document|présentation|diaporama|powerpoint|prototype|livrable|fichier|export)\b/i;
const action = /\b(crée|créer|construis|construire|fais|faire|ajoute|ajouter|refais|refaire|améliore|implémente|corrige|répare|build|create|make|implement|fix|generate)\b/i;

function alreadyAnswered(text: string, prompt: string, options: string[]) {
  const known = `${text} ${prompt}`.toLocaleLowerCase();
  return options.some(option => known.includes(option.toLocaleLowerCase().replace(" / mobile", "")));
}

export function buildIntentQuestions(prompt: string, context = "", workMode = false): IntentQuestion[] {
  const text = prompt.trim();
  if (!text || text.split(/\s+/).length < 3 || !action.test(text)) return [];
  const known = `${text}\n${context}`;
  const vague = text.split(/\s+/).length <= 11 && /\b(quelque chose|un truc|ça|ca|this|something|it|le problème|le probleme|améliore|refais|make it|fix it)\b/i.test(text);
  const questions: IntentQuestion[] = [];
  if (bugIntent.test(text) && !alreadyAnswered(known, "", bugEvidence)) {
    questions.push({ id: "bug-evidence", label: "Qual informação descreve melhor o problema?", options: bugEvidence, multiple: true });
    return questions.slice(0, 3);
  }
  if (uiIntent.test(text) && (vague || text.split(/\s+/).length <= 8)) {
    if (!alreadyAnswered(known, "", platforms)) questions.push({ id: "platform", label: "Em qual plataforma a interface deve funcionar primeiro?", options: platforms });
    if (!alreadyAnswered(known, "", styles)) questions.push({ id: "style", label: "Qual direção visual você deseja?", options: styles });
    if (questions.length < 3 && !/(réglage|formulaire|navigation|recherche|lecture|chat|connexion|settings|form|navigation|search)/i.test(known)) questions.push({ id: "behavior", label: "Qual é o comportamento principal a priorizar?", options: ["Fluxo simples", "Acesso rápido às ações", "Conteúdo primeiro", "États et réglages détaillés"] });
  } else if (workMode && codeIntent.test(text) && vague) {
    questions.push({ id: "code-scope", label: "Qual resultado deve mudar com prioridade?", options: ["Comportement visible", "Architecture / structure", "Performance", "Correção de um defeito"] });
    if (!/\b(fichier|module|composant|page|service|api|écran|classe|function|component|module)\b/i.test(known)) questions.push({ id: "code-area", label: "Como escolher a área a modificar?", options: codeAreas });
  } else if (artifactIntent.test(text) && vague) {
    questions.push({ id: "artifact-format", label: "Qual formato de entrega você prefere?", options: artifactFormats });
    if (!/\b(contenu|sujet|pour|à propos|about|for|sur)\b/i.test(known)) questions.push({ id: "artifact-content", label: "Qual conteúdo ele deve cobrir?", options: ["O assunto da minha solicitação", "Um resumo curto", "Un livrable détaillé"] });
  } else if (workMode && vague) {
    questions.push({ id: "code-goal", label: "Qual resultado você quer obter no projeto?", options: ["Adicionar uma funcionalidade", "Corrigir um problema", "Melhorar a interface", "Otimizar o código"] });
  }
  return questions.slice(0, 4);
}

export function summarizeIntent(resolution: IntentResolution, questions: IntentQuestion[]) {
  return questions.flatMap(question => (resolution.answers[question.id] ?? []).map(answer => answer === "Outro" ? "" : answer)).filter(Boolean).join(" · ");
}

export function intentInstruction(resolution: IntentResolution) {
  const details = Object.entries(resolution.answers).flatMap(([question, answers]) => answers.map(answer => `${question}: ${answer}`));
  return details.length ? `
Esclarecimentos escolhidos pelo usuário para sua solicitação (« ${resolution.prompt.slice(0, 600)} ») :\n${details.map(value => `- ${value}`).join("\n")}
Trate estas escolhas como restrições confirmadas.` : "";
}
