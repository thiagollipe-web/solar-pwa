export interface ToolContract { id: string; grant: string; parameters: { required: string[]; properties: Record<string, unknown> } }
export function validateAgentToolInput(tool: ToolContract | undefined, input: unknown, grants: string[]): Record<string, string> {
  if (!tool) throw new Error("Ferramenta desconhecida.");
  if (!grants.includes(tool.grant)) throw new Error(`Autorização ${tool.grant} necessária para este agente.`);
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new Error("Parâmetros de ferramenta inválidos.");
  const args = input as Record<string, unknown>;
  if (Object.keys(args).some(key => !(key in tool.parameters.properties)) || tool.parameters.required.some(key => typeof args[key] !== "string" || !(args[key] as string).trim()) || Object.values(args).some(value => typeof value !== "string" || value.length > 500)) throw new Error("Parâmetros de ferramenta inválidos.");
  return args as Record<string, string>;
}
