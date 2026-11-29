import { useEffect, useState } from "react";
import { solarAgentStore, type AgentMemory } from "../../services/solarAgentStore";
import { saveSharedMemory } from "../../services/sharedMemory";
import { Button } from "./button";
export function SharedMemoryPanel() {
  const [memories, setMemories] = useState<AgentMemory[]>([]), [settings, setSettings] = useState({ enabled: true, cloud: false });
  const [content, setContent] = useState(""), [editing, setEditing] = useState<AgentMemory>(), [error, setError] = useState(""), [busy, setBusy] = useState(false);
  const load = async () => { const data = await solarAgentStore.snapshot(); setMemories(data.memories.filter(item => item.scope === "user")); setSettings(data.memorySettings ?? { enabled: true, cloud: false }); };
  useEffect(() => { void load().catch(() => setError("Não foi possível ler a memória.")); }, []);
  const operation = async (run: () => Promise<unknown>) => { setBusy(true); setError(""); try { await run(); await load(); } catch (e) { setError(e instanceof Error ? e.message : "Não foi possível salvar."); } finally { setBusy(false); } };
  return <section className="shared-memory-panel"><h3>Memória compartilhada</h3><p>O Chat e o Atlas encontram as lembranças relevantes que você adiciona aqui. O histórico completo não é memorizado automaticamente.</p>
    <label><input type="checkbox" checked={settings.enabled} disabled={busy} onChange={e => void operation(() => solarAgentStore.saveMemorySettings({ ...settings, enabled: e.target.checked }))}/>Usar a memória</label>
    <label><input type="checkbox" checked={settings.cloud} disabled={busy} onChange={e => void operation(() => solarAgentStore.saveMemorySettings({ ...settings, cloud: e.target.checked }))}/>Permitir o envio das lembranças relevantes ao modelo em nuvem escolhido</label>
    {memories.map(item => <div className="shared-memory-entry" key={item.id}><p>{item.content}</p><small>{item.source} · {new Date(item.updatedAt).toLocaleDateString("pt-BR")}</small><div><Button variant="ghost" disabled={busy} onClick={() => { setEditing(item); setContent(item.content); }}>Editar</Button><Button variant="ghost" disabled={busy} onClick={() => void operation(() => solarAgentStore.deleteMemory(item.id))}>Excluir</Button></div></div>)}
    <label>Lembrança a guardar<textarea aria-label="Lembrança a guardar" rows={3} maxLength={2000} value={content} onChange={e => setContent(e.target.value)}/></label><Button disabled={busy || !content.trim()} onClick={() => void operation(async () => { await saveSharedMemory(content, editing); setEditing(undefined); setContent(""); })}>{editing ? "Salvar a lembrança" : "Adicionar uma lembrança"}</Button>{editing && <Button variant="ghost" onClick={() => { setEditing(undefined); setContent(""); }}>Cancelar</Button>}{error && <p role="alert">{error}</p>}
  </section>;
}
