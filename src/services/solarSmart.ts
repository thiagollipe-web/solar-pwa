import type { ArtifactKind } from "../domain/extensions";
export type Intent =
  | "simple"
  | "recent"
  | "code"
  | "learning"
  | "document"
  | "artifact"
  | "summary"
  | "rewrite";
export function artifactIntent(text: string): ArtifactKind | undefined {
  if (/\bdiapo(?:sitive|rama)?s?\b|powerpoint|pptx|slides|(?:fais|cr[eé]e|g[eé]n[eè]re|pr[eé]pare|veux|besoin).*(?:pr[eé]sentation|expos[eé])/i.test(text)) return "slides";
  if (
    !/cr[eé]e|g[eé]n[eè]re|fais|produis|modifie|corrige|ajoute|create|generate|export/i.test(
      text,
    )
  )
    return;
  if (/diapositive|pr[eé]sentation|powerpoint|pptx|slides/i.test(text))
    return "slides";
  if (/xlsx|csv|tableau interactif|feuille de calcul/i.test(text))
    return "table";
  if (/diagramme|organigramme|sch[eé]ma|mermaid/i.test(text)) return "diagram";
  if (/document|rapport|docx|pdf/i.test(text)) return "document";
  if (/artefact|artifact|site web|page web|interface.*html|application.*html/i.test(text)) return "code";
  if (/fichier.*(?:python|code|html|\.py|\.js|\.ts)|artefact.*code/i.test(text))
    return "code";
}
export function classify(text: string, attachments: boolean): Intent {
  if (artifactIntent(text)) return "artifact";
  if (/aujourd.hui|actualit|cette semaine|latest|news|r[eé]cent/i.test(text))
    return "recent";
  if (attachments) return "document";
  if (/code|fonction|composant|typescript|python|programm/i.test(text))
    return "code";
  if (/explique|apprendre|comprendre|cours/i.test(text)) return "learning";
  if (/r[eé]sum/i.test(text)) return "summary";
  if (/reformul|r[eé][eé]cris/i.test(text)) return "rewrite";
  return "simple";
}
export function smartInstruction(
  text: string,
  attachments: boolean,
  enabled: boolean,
) {
  if (!enabled) return "";
  return (
    {
      simple: "",
      recent:
        "Se nenhuma fonte recente for fornecida, indique o limite dos seus conhecimentos.",
      code: "Preserve as interfaces existentes e explique as verificações pertinentes.",
      learning: "Explique aos poucos, com um exemplo adequado à solicitação.",
      document: "Baseie sua análise nos documentos realmente fornecidos.",
      artifact: "",
      summary: "Preserve os fatos essenciais do conteúdo fornecido.",
      rewrite:
        "Respeite o sentido, o tom solicitado e as restrições explícitas.",
    }[classify(text, attachments)] +
    " As instruções explícitas do usuário têm prioridade."
  );
}
