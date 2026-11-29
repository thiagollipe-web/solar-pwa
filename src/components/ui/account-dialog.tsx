import { ArrowRight, Eye, EyeOff, LockKeyhole, X } from "lucide-react";
import { useEffect, useRef, useState, useId } from "react";
import type { User } from "@supabase/supabase-js";
import { Button } from "./button";
import { Input } from "./input";
import { authClient, authSetupMessage, authRedirectUrl } from "../../services/auth";

type AccountMode = "login" | "signup" | "reset" | "update";

export function AccountDialog({ open, onClose, embedded = false }: { open: boolean; onClose: () => void; embedded?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  const headingId=useId();
  const [mode, setMode] = useState<AccountMode>("login");
  const [user, setUser] = useState<User | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [visiblePassword, setVisiblePassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [verificationEmail,setVerificationEmail]=useState("");

  useEffect(() => {
    if (embedded) {
      void authClient?.auth.getUser().then(({ data }) => setUser(data.user));
      return;
    }
    if (open) {
      ref.current?.showModal();
      void authClient?.auth.getUser().then(({ data }) => setUser(data.user));
    } else ref.current?.close();
  }, [open, embedded]);

  useEffect(() => {
    if (sessionStorage.getItem("solar.auth.recovery") === "true") setMode("update");
    const subscription = authClient?.auth.onAuthStateChange((event, session) => {
      setUser(session?.user ?? null);
      if (event === "PASSWORD_RECOVERY") setMode("update");
    });
    return () => subscription?.data.subscription.unsubscribe();
  }, []);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(""); setNotice("");
    if (!authClient) { setError(authSetupMessage); return; }
    if ((mode === "signup" || mode === "update") && password !== confirm) { setError("As senhas não coincidem."); return; }
    setBusy(true);
    try {
      if (mode === "signup") {
        const { data, error } = await authClient.auth.signUp({ email: email.trim(), password, options:{emailRedirectTo:authRedirectUrl()} });
        if (error) throw error;
        if (!data.session) {setVerificationEmail(email.trim());setNotice("Verifique seus e-mails para confirmar sua conta e depois entre no Solar.");}
        if(data.session)onClose();
      } else if (mode === "reset") {
        const { error } = await authClient.auth.resetPasswordForEmail(email.trim(),{redirectTo:authRedirectUrl()});
        if (error) throw error;
        setNotice("Se esta conta existir, um link de redefinição foi enviado.");
      } else if (mode === "update") {
        const { error } = await authClient.auth.updateUser({ password });
        if (error) throw error;
        setNotice("Senha alterada."); sessionStorage.removeItem("solar.auth.recovery"); setMode("login");
      } else {
        const { error } = await authClient.auth.signInWithPassword({ email: email.trim(), password });
        if (error) throw error;
        onClose();
      }
      setPassword(""); setConfirm("");
    } catch (reason) {
      const message = reason instanceof Error ? reason.message : "Não foi possível conectar.";
      setError(/Invalid login credentials/i.test(message) ? "E-mail ou senha incorretos." : /Email not confirmed/i.test(message) ? "Confirme seu endereço de e-mail antes de entrar." : /rate limit/i.test(message) ? "Tentativas demais. Tente novamente um pouco mais tarde." : message);
    } finally { setBusy(false); }
  };

  const title = user && mode !== "update" ? "Sua conta Solar" : mode === "signup" ? "Criar sua conta Solar" : mode === "reset" ? "Recuperar sua conta" : mode === "update" ? "Nova senha" : "Entrar no Solar";
  const content = <>
    <div className="account-intro"><h2 id={headingId}>{title}</h2><p>{embedded?"Um espaço para sua equipe, no seu ritmo.":"Uma conta para recuperar sua identidade Solar. Suas conversas, sua pasta de chat e suas chaves continuam guardadas localmente."}</p></div>
    {error && <p role="alert" className="form-error">{error}</p>}{notice && <p role="status" className="account-notice">{notice}</p>}
    {user && mode !== "update" ? <div className="account-signed-in"><p className="account-email">{user.email}</p><Button variant="outline" className="small-button" onClick={() => void authClient?.auth.signOut().then(({ error: signOutError }) => { if (signOutError) setError(signOutError.message); })}>Sair</Button></div> : verificationEmail&&mode==='signup' ? <div className="account-confirmation"><p className="account-confirmation-email">{verificationEmail}</p><p>Confirme seu endereço pelo link recebido e volte para entrar aqui.</p><Button className="account-submit" disabled={busy} onClick={()=>{setMode('login');setVerificationEmail('');setNotice('');}}>Já tenho uma conta<ArrowRight size={17}/></Button><Button variant="ghost" disabled={busy} onClick={async()=>{if(!authClient)return;setBusy(true);setError('');try{const {error}=await authClient.auth.resend({type:'signup',email:verificationEmail,options:{emailRedirectTo:authRedirectUrl()}});if(error)throw error;setNotice('Um novo link de confirmação foi enviado.');}catch(e){setError(e instanceof Error?e.message:'Não foi possível enviar. Tente novamente mais tarde.');}finally{setBusy(false);}}}>{busy?'Envoi…':'Reenviar o link de confirmação'}</Button></div> : <form onSubmit={event => void submit(event)}>
      {!authClient && <p className="settings-note" role="status">{authSetupMessage}</p>}
      {mode !== "update" && <label>E-mail<Input disabled={busy} autoFocus={!embedded} required type="email" autoComplete="email" value={email} onChange={event => setEmail(event.target.value)}/></label>}
      {mode !== "reset" && <label>Senha<Input disabled={busy} required minLength={mode === "login" ? 1 : 12} type={visiblePassword ? "text" : "password"} autoComplete={mode === "login" ? "current-password" : "new-password"} value={password} onChange={event => setPassword(event.target.value)}/></label>}
      {(mode === "signup" || mode === "update") && <label>Confirmar a senha<Input disabled={busy} required type={visiblePassword ? "text" : "password"} autoComplete="new-password" value={confirm} onChange={event => setConfirm(event.target.value)}/></label>}
      {mode !== "reset" && <div className="account-password-tools"><small>{mode === "signup" || mode === "update" ? "Mínimo de 12 caracteres." : ""}</small><button type="button" aria-label={visiblePassword ? "Ocultar a senha" : "Mostrar a senha"} aria-pressed={visiblePassword} onClick={() => setVisiblePassword(!visiblePassword)}>{visiblePassword ? <EyeOff size={15}/> : <Eye size={15}/>}<span>{visiblePassword ? "Ocultar" : "Mostrar"}</span></button></div>}
      <div className="dialog-actions"><Button className="account-submit" type="submit" disabled={busy || !authClient}>{busy ? (mode==="signup"?"Criação…":mode==="reset"?"Envio…":"Conexão…") : mode === "signup" ? "Criar a conta" : mode === "reset" ? "Enviar o link" : mode === "update" ? "Salvar" : "Entrar"}<ArrowRight size={17}/></Button></div>
      <div className="account-links"><Button type="button" variant="ghost" disabled={busy} onClick={() => { setMode(mode === "signup" ? "login" : "signup"); setError(""); setNotice(""); }}>{mode === "signup" ? "Já tenho uma conta" : "Criar uma conta"}</Button><Button type="button" variant="ghost" disabled={busy} onClick={() => { setMode("reset"); setError(""); setNotice(""); }}>Esqueci a senha</Button></div>
    </form>}
    <div className="account-footnote"><LockKeyhole size={14}/><span>Sessão protegida. Suas conversas e suas chaves ficam neste aparelho.</span></div>
  </>;

  return embedded ? <section className="account-dialog account-page" aria-labelledby={headingId}>{content}</section> : <dialog ref={ref} className="extension-dialog account-dialog" aria-labelledby={headingId} onCancel={onClose} onClose={onClose}><div className="account-top"><span className="account-wordmark">Solar</span><Button type="button" variant="ghost" size="icon" aria-label="Fechar" onClick={onClose}><X size={18}/></Button></div>{content}</dialog>;
}
