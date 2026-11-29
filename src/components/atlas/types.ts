export type AtlasMood = "idle" | "thinking" | "working" | "happy";
export type AtlasStatus = "idle" | "thinking" | "working";

export type AtlasMessage = {
  question?:import("../../domain/types").AgentQuestion;
  connectionRequest?:import('../../domain/types').Message['connectionRequest'];
  resultCards?:import("../../domain/types").AgentResultCard[];
  id: string;
  role: "user" | "atlas";
  text: string;
  streaming?: boolean;
  attachments?: import("../../domain/types").PastedContent[];
  localCommand?:"context"|"memory"|"clear";
  contextReport?:import("../../services/contextBudget").ContextReport;
  compacting?:boolean;
  error?: string;
};

export type AtlasModel = {
  id: string;
  name: string;
  /** ex. "Local · Ollama", "On-line · OpenAI" */
  where: string;
};

export type AtlasEffortId = "low" | "medium" | "high" | "xhigh" | "ultra";

export const ATLAS_EFFORTS: { id: AtlasEffortId; label: string }[] = [
  { id: "low", label: "Faible" },
  { id: "medium", label: "Médio" },
  { id: "high", label: "Haut" },
  { id: "xhigh", label: "Muito alto" },
  { id: "ultra", label: "Ultra" },
];

export type AtlasFile = {
  id: string;
  name: string;
  size?: number;
  /** chemin absolu si disponible (Tauri) */
  path?: string;
};

export type AtlasPermissionRequest = {
  title: string; // "Permitir que o Atlas mova arquivos para a lixeira?"
  summary: string; // "Excluir os arquivos de Downloads com mais de 6 meses"
};

export type AtlasPermissionDecision = "allow" | "deny";
