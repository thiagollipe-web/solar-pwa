/** A compact, deterministic brief for the first visual generation.  It avoids
 * spending another local-model turn restating requirements already present in
 * the request, while leaving visual decisions to the selected model. */
export function visualPlan(prompt: string) {
  const source = prompt.toLowerCase();
  const has = (expression: RegExp) => expression.test(source);
  const layout = has(/sidebar|lat[ée]rale/) ? "sidebar + conteúdo" : has(/dashboard|tableau de bord/) ? "header + grade" : "conteúdo centralizado";
  const responsive = has(/responsive|mobile|t[ée]l[ée]phone|tablette/) ? "desktop + mobile" : "viewport de 1280px sem overflow";
  const motion = has(/animation|transition|motion|apparition|fade|stagger/) ? "estado inicial/final, duração limitada, prefers-reduced-motion" : "nenhuma animação necessária";
  const reference = has(/r[ée]f[ée]rence|capture|screenshot|maquette/) ? "comparar com a referência realmente fornecida" : "sem referência de imagem";
  return [
    "BRIEF VISUAL (determinístico)",
    `LAYOUT: ${layout}`,
    "COMPONENTES: estrutura, conteúdo, controles utilizáveis",
    "ESTILO: tokens e design existentes, hierarquia legível, espaços coerentes",
    "SE O PROJETO ESTIVER VAZIO: paleta neutra e acento discreto, escala de espaçamento coerente, tipografia do sistema, conteúdo útil e hierarquia clara; evite decoração gratuita e componentes superdimensionados.",
    "COMPOSIÇÃO: agrupar os controles relacionados, alinhar as bordas, dar uma zona principal dominante; preservar os estilos já presentes em um projeto existente.",
    `RESPONSIVE: ${responsive}`,
    `MOTION: ${motion}`,
    `REFERÊNCIA: ${reference}`,
    "CHECKS: sem overflow, sem colisão de controle, texto não truncado.",
  ].join("\n");
}
