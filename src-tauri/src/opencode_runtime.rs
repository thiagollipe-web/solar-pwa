use base64::{engine::general_purpose::STANDARD, Engine};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use sha2::{Digest, Sha512};
use std::{
    collections::HashMap,
    path::{Path, PathBuf},
    sync::{Arc, Mutex},
    time::Duration,
};
use tauri::{ipc::Channel, Manager};
use tokio::{
    io::{AsyncBufReadExt, AsyncWriteExt, BufReader},
    process::Command,
    sync::Notify,
};
const VERSION: &str = "1.19.5";
pub mod v2;
#[derive(Default)]
pub struct RuntimeState {
    jobs: Mutex<HashMap<String, Arc<Notify>>>,
    install: tokio::sync::Mutex<()>,
    server: tokio::sync::Mutex<Option<AuthServer>>,
}
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Status {
    installed: bool,
    version: Option<String>,
}
#[derive(Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RuntimeModel {
    pub id: String,
    pub name: String,
    pub context: u64,
    pub output: u64,
    #[serde(default)]
    pub variants: Vec<String>,
    pub vision: bool,
}
#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct RunEvent {
    kind: String,
    text: Option<String>,
    input_tokens: Option<u64>,
    output_tokens: Option<u64>,
    cached_tokens: Option<u64>,
    cost: Option<f64>,
}
pub(crate) fn root(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    Ok(app
        .path()
        .app_data_dir()
        .map_err(|_| "Dossier du runtime indisponible.")?
        .join("runtimes/opencode")
        .join(VERSION))
}
fn binary(dir: &Path) -> PathBuf {
    dir.join(if cfg!(windows) {
        "opencode.exe"
    } else {
        "opencode"
    })
}
fn package() -> Result<&'static str, String> {
    match (std::env::consts::OS, std::env::consts::ARCH) {
        ("macos", "aarch64") => Ok("opencode-darwin-arm64"),
        ("macos", "x86_64") => Ok("opencode-darwin-x64"),
        ("windows", "x86_64") => Ok("opencode-windows-x64"),
        _ => Err("Ce runtime n’est pas encore disponible pour cette plateforme.".into()),
    }
}
fn command(dir: &Path, scope: &str) -> Result<Command, String> {
    let user = account_dir(dir, scope)?;
    let work = user.join("workspace");
    std::fs::create_dir_all(&work).map_err(|_| "Espace du runtime indisponible.")?;
    let mut c = Command::new(binary(dir));
    c.arg("--pure").current_dir(work).env("OPENCODE_CONFIG_DIR",user.join("config")).env("XDG_CONFIG_HOME",user.join("config")).env("XDG_DATA_HOME",user.join("data")).env("XDG_CACHE_HOME",user.join("cache")).env("OPENCODE_DISABLE_PROJECT_CONFIG","true").env("OPENCODE_DISABLE_AUTOUPDATE","true").env("OPENCODE_CONFIG_CONTENT",json!({"permission":{"*":"deny"},"autoupdate":false,"share":"disabled","provider":{"opencode":{"options":{"maxRetries":0}}},"agent":{"solar":{"mode":"primary","prompt":"Tu réponds pour Solar. Suis les instructions et le format demandés dans le message. Ne réalise aucune action par toi-même, aucun outil interne : Solar exécutera les actions autorisées. Ne mentionne pas ton environnement de code.","permission":{"*":"deny"},"steps":1}}}).to_string()).kill_on_drop(true);
    #[cfg(windows)]
    {
        c.creation_flags(0x08000000);
    }
    Ok(c)
}
fn account_dir(dir: &Path, scope: &str) -> Result<PathBuf, String> {
    if scope.len() > 80 || !scope.chars().all(|c| c.is_ascii_alphanumeric() || c == '-') {
        return Err("Espace Solar invalide.".into());
    }
    let path = dir.join("accounts").join(scope);
    std::fs::create_dir_all(&path).map_err(|_| "Espace du runtime indisponible.")?;
    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        std::fs::set_permissions(&path, std::fs::Permissions::from_mode(0o700))
            .map_err(|_| "Permissions du runtime indisponibles.")?;
    }
    Ok(path)
}
fn main_window(window: &tauri::WebviewWindow) -> Result<(), String> {
    if window.label() != "main" {
        return Err("Fenêtre non autorisée.".into());
    }
    Ok(())
}
#[tauri::command]
pub fn opencode_status(
    app: tauri::AppHandle,
    window: tauri::WebviewWindow,
) -> Result<Status, String> {
    main_window(&window)?;
    let installed = binary(&root(&app)?).is_file();
    Ok(Status {
        installed,
        version: installed.then(|| VERSION.into()),
    })
}
#[tauri::command]
pub async fn opencode_install(
    app: tauri::AppHandle,
    window: tauri::WebviewWindow,
    state: tauri::State<'_, RuntimeState>,
) -> Result<Status, String> {
    main_window(&window)?;
    let _lock = state.install.lock().await;
    let dir = root(&app)?;
    if binary(&dir).is_file() {
        return Ok(Status {
            installed: true,
            version: Some(VERSION.into()),
        });
    }
    std::fs::create_dir_all(&dir).map_err(|_| "Installation du runtime impossible.")?;
    let pkg = package()?;
    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(180))
        .build()
        .map_err(|_| "Téléchargement indisponible.")?;
    let meta: Value = client
        .get(format!("https://registry.npmjs.org/{pkg}/{VERSION}"))
        .send()
        .await
        .map_err(|_| "Impossible de joindre le registre officiel OpenCode.")?
        .error_for_status()
        .map_err(|_| "Version OpenCode indisponible.")?
        .json()
        .await
        .map_err(|_| "Manifest OpenCode invalide.")?;
    let url = meta["dist"]["tarball"]
        .as_str()
        .ok_or("Archive manquante.")?;
    if !url.starts_with(&format!("https://registry.npmjs.org/{pkg}/-/")) {
        return Err("Source du runtime refusée.".into());
    }
    let expected = meta["dist"]["integrity"]
        .as_str()
        .and_then(|v| v.strip_prefix("sha512-"))
        .ok_or("Empreinte du runtime absente.")?;
    let bytes = client
        .get(url)
        .send()
        .await
        .map_err(|_| "Téléchargement du runtime interrompu.")?
        .error_for_status()
        .map_err(|_| "Archive du runtime indisponible.")?
        .bytes()
        .await
        .map_err(|_| "Archive illisible.")?;
    if bytes.len() > 200 * 1024 * 1024 || STANDARD.encode(Sha512::digest(&bytes)) != expected {
        return Err("L’empreinte du runtime ne correspond pas. Installation annulée.".into());
    }
    let archive = dir.join("download.tgz");
    tokio::fs::write(&archive, &bytes)
        .await
        .map_err(|_| "Impossible d’enregistrer le runtime.")?;
    let member = if cfg!(windows) {
        "package/bin/opencode.exe"
    } else {
        "package/bin/opencode"
    };
    let output = Command::new("tar")
        .arg("-xzf")
        .arg(&archive)
        .arg("-C")
        .arg(&dir)
        .arg(member)
        .output()
        .await
        .map_err(|_| "Extraction du runtime indisponible.")?;
    if !output.status.success() {
        return Err("Extraction du runtime échouée.".into());
    }
    let temp = dir.join(member);
    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        std::fs::set_permissions(&temp, std::fs::Permissions::from_mode(0o700))
            .map_err(|_| "Permissions du runtime impossibles.")?;
    }
    std::fs::rename(temp, binary(&dir)).map_err(|_| "Finalisation du runtime impossible.")?;
    let _ = std::fs::remove_file(archive);
    Ok(Status {
        installed: true,
        version: Some(VERSION.into()),
    })
}
pub fn parse_models(text: &str) -> Vec<RuntimeModel> {
    parse_provider_models(text, "opencode", true)
}
fn parse_provider_models(text: &str, provider: &str, free: bool) -> Vec<RuntimeModel> {
    text.split(&format!("{provider}/"))
        .filter_map(|chunk| {
            let (_, body) = chunk.split_once('\n')?;
            let value: Value = serde_json::from_str(body.trim()).ok()?;
            if free
                && (value["cost"]["input"].as_f64() != Some(0.)
                    || value["cost"]["output"].as_f64() != Some(0.))
            {
                return None;
            }
            let id = value["id"].as_str()?;
            if id.len() > 160
                || !id
                    .chars()
                    .all(|c| c.is_ascii_alphanumeric() || "-._".contains(c))
            {
                return None;
            }
            Some(RuntimeModel {
                id: format!("{provider}/{id}"),
                name: value["name"].as_str().unwrap_or(id).to_string(),
                context: value["limit"]["context"].as_u64().unwrap_or(32000),
                output: value["limit"]["output"].as_u64().unwrap_or(4096),
                variants: value["variants"]
                    .as_object()
                    .map(|v| v.keys().cloned().collect())
                    .unwrap_or_default(),
                vision: value["capabilities"]["input"]["image"]
                    .as_bool()
                    .unwrap_or(false),
            })
        })
        .collect()
}
#[tauri::command]
pub async fn opencode_models(
    app: tauri::AppHandle,
    window: tauri::WebviewWindow,
    scope: String,
    provider: Option<String>,
) -> Result<Vec<RuntimeModel>, String> {
    main_window(&window)?;
    let provider = provider.as_deref().unwrap_or("opencode");
    if provider == "opencode" {
        return v2::models(&app, &scope).await;
    }
    let dir = root(&app)?;
    if !["openai"].contains(&provider) {
        return Err("Fournisseur du runtime indisponible.".into());
    }
    let output = tokio::time::timeout(
        Duration::from_secs(45),
        command(&dir, &scope)?
            .args(["models", provider, "--verbose"])
            .output(),
    )
    .await
    .map_err(|_| "Le catalogue OpenCode met trop de temps à répondre.")?
    .map_err(|_| "Installe le runtime OpenCode.")?;
    if !output.status.success() {
        return Err("Le catalogue OpenCode est indisponible.".into());
    }
    let models = parse_provider_models(
        &String::from_utf8_lossy(&output.stdout),
        provider,
        provider == "opencode",
    );
    if models.is_empty() {
        return Err("Aucun modèle gratuit proposé par ce runtime pour le moment.".into());
    }
    std::fs::write(
        account_dir(&dir, &scope)?.join(format!("models-{provider}.json")),
        serde_json::to_vec(&models).unwrap(),
    )
    .map_err(|_| "Catalogue non enregistré.")?;
    Ok(models)
}
#[tauri::command]
pub fn opencode_cancel(
    window: tauri::WebviewWindow,
    id: String,
    state: tauri::State<'_, RuntimeState>,
) -> Result<(), String> {
    main_window(&window)?;
    if let Some(n) = state
        .jobs
        .lock()
        .map_err(|_| "Annulation indisponible.")?
        .get(&id)
    {
        n.notify_one()
    }
    Ok(())
}
#[tauri::command]
pub async fn opencode_run(
    app: tauri::AppHandle,
    window: tauri::WebviewWindow,
    state: tauri::State<'_, RuntimeState>,
    id: String,
    scope: String,
    model: String,
    prompt: String,
    effort: Option<String>,
    max_output_tokens: Option<u64>,
    on_event: Channel<RunEvent>,
) -> Result<(), String> {
    main_window(&window)?;
    if prompt.len() > 1_500_000 || id.len() > 100 {
        return Err("Requête trop volumineuse.".into());
    }
    if model.starts_with("opencode/") {
        return v2::run(
            &app,
            &state,
            &id,
            &scope,
            &model,
            &prompt,
            effort.as_deref(),
            on_event,
        )
        .await;
    }
    let dir = root(&app)?;
    let provider = model
        .split('/')
        .next()
        .filter(|p| ["opencode", "openai"].contains(p))
        .ok_or("Fournisseur du runtime indisponible.")?;
    let models: Vec<RuntimeModel> = serde_json::from_slice(
        &std::fs::read(account_dir(&dir, &scope)?.join(format!("models-{provider}.json")))
            .map_err(|_| "Recharge les modèles OpenCode.")?,
    )
    .map_err(|_| "Catalogue illisible.")?;
    if !models.iter().any(|m| m.id == model) {
        return Err("Ce modèle gratuit n’est plus disponible dans OpenCode.".into());
    }
    let cancel = Arc::new(Notify::new());
    {
        let mut jobs = state.jobs.lock().map_err(|_| "Runtime occupé.")?;
        if jobs.len() >= 6 {
            return Err("OpenCode traite déjà plusieurs demandes.".into());
        };
        jobs.insert(id.clone(), cancel.clone());
    }
    let failure = Arc::new(Notify::new());
    let failure_signal = failure.clone();
    let failure_reason = Arc::new(Mutex::new(String::new()));
    let observed_failure = failure_reason.clone();
    let outcome = async {
        let selected = models.iter().find(|m| m.id == model).unwrap();
        let desired: &[&str] = match effort.as_deref().unwrap_or("medium") {
            "low" => &["minimal", "low"],
            "high" => &["high"],
            "xhigh" | "ultra" => &["xhigh", "max", "high"],
            _ => &["medium"],
        };
        let mut process = command(&dir, &scope)?;
        process.args([
            "--print-logs",
            "--log-level",
            "ERROR",
            "run",
            "--format",
            "json",
            "--agent",
            "solar",
            "--model",
            &model,
        ]);
        if let Some(variant) = desired
            .iter()
            .find(|v| selected.variants.iter().any(|s| s == **v))
        {
            process.args(["--variant", variant]);
        }
        let config = process
            .as_std()
            .get_envs()
            .find(|(k, _)| *k == "OPENCODE_CONFIG_CONTENT")
            .and_then(|(_, v)| v)
            .and_then(|v| v.to_str())
            .unwrap_or("{}");
        let mut config: Value =
            serde_json::from_str(config).map_err(|_| "Configuration du runtime invalide.")?;
        config["provider"][provider]["models"][model.split_once('/').unwrap().1]["limit"] = json!({"context":selected.context,"output":max_output_tokens.unwrap_or(4096).clamp(1,8192)});
        process.env("OPENCODE_CONFIG_CONTENT", config.to_string());
        let mut child = process
            .stdin(std::process::Stdio::piped())
            .stdout(std::process::Stdio::piped())
            .stderr(std::process::Stdio::piped())
            .spawn()
            .map_err(|_| "Le runtime OpenCode ne démarre pas.")?;
        let mut stdin = child.stdin.take().ok_or("Entrée runtime indisponible.")?;
        stdin
            .write_all(prompt.as_bytes())
            .await
            .map_err(|_| "Requête interrompue.")?;
        drop(stdin);
        let stdout = child.stdout.take().unwrap();
        let mut lines = BufReader::new(stdout).lines();
        let stderr = child.stderr.take().unwrap();
        let errors = tokio::spawn(async move {
            let mut lines = BufReader::new(stderr).lines();
            while let Ok(Some(line)) = lines.next_line().await {
                if line.contains("stream error") || line.contains("Free usage limit reached") {
                    if let Ok(mut reason) = observed_failure.lock() {
                        *reason = runtime_failure(&line);
                    }
                    failure_signal.notify_one();
                    break;
                }
            }
        });
        let mut text = false;
        let mut total = 0usize;
        while let Some(line) = lines
            .next_line()
            .await
            .map_err(|_| "Réponse OpenCode interrompue.")?
        {
            total += line.len();
            if total > 4_000_000 {
                return Err("Réponse du runtime trop volumineuse.".into());
            }
            let Ok(v) = serde_json::from_str::<Value>(&line) else {
                continue;
            };
            match v["type"].as_str().unwrap_or(""){"text"=>{if let Some(t)=v["part"]["text"].as_str(){text|=!t.is_empty();let _=on_event.send(RunEvent{kind:"text".into(),text:Some(t.into()),input_tokens:None,output_tokens:None,cached_tokens:None,cost:None});}},"step_finish"=>{let p=&v["part"];let _=on_event.send(RunEvent{kind:"usage".into(),text:None,input_tokens:p["tokens"]["input"].as_u64().map(|n|n+p["tokens"]["cache"]["read"].as_u64().unwrap_or(0)+p["tokens"]["cache"]["write"].as_u64().unwrap_or(0)),output_tokens:p["tokens"]["output"].as_u64(),cached_tokens:p["tokens"]["cache"]["read"].as_u64(),cost:p["cost"].as_f64()});},"error"=>return Err("Le modèle gratuit OpenCode est indisponible ou limité. Réessaie ou choisis un autre modèle gratuit.".into()),_=>{}}
        }
        let status = child.wait().await.map_err(|_| "Runtime interrompu.")?;
        let _ = errors.await;
        if !status.success() || !text {
            return Err("OpenCode n’a pas renvoyé de réponse. Le service gratuit peut être momentanément indisponible.".into());
        }
        Ok(())
    };
    let result = tokio::select! {r=outcome=>r,_=failure.notified()=>Err(failure_reason.lock().map(|s|s.clone()).unwrap_or_else(|_|"Le fournisseur OpenCode a refusé cette demande.".into())),_=cancel.notified()=>Err("Génération annulée.".into()),_=tokio::time::sleep(Duration::from_secs(180))=>Err("Le modèle gratuit OpenCode n’a pas répondu dans le délai prévu.".into())};
    state
        .jobs
        .lock()
        .map_err(|_| "Runtime indisponible.")?
        .remove(&id);
    result
}
fn runtime_failure(message: &str) -> String {
    if message.contains("Free usage limit reached") {
        return "Le fournisseur OpenCode ne peut pas répondre pour le moment. Réessaie plus tard ou choisis un fournisseur connecté dans Réglages → Fournisseurs.".into();
    }
    if message.contains("401")
        || message.contains("Unauthorized")
        || message.contains("authentication")
    {
        return "La connexion du fournisseur a expiré. Reconnecte-le dans Réglages → Fournisseurs."
            .into();
    }
    "Le fournisseur OpenCode n’a pas pu répondre. Vérifie sa disponibilité ou choisis un autre fournisseur connecté.".into()
}
#[cfg(test)]
mod tests {
    #[test]
    fn upstream_errors_are_not_confused() {
        assert!(!super::runtime_failure("Free usage limit reached").to_lowercase().contains("limite"));
        assert!(super::runtime_failure("Unauthorized 401").contains("expiré"));
        assert!(!super::runtime_failure("network stream error").to_lowercase().contains("limite"));
    }
    #[test]
    fn accepts_only_free_catalog_models() {
        let rows=super::parse_models("opencode/free\n{\"id\":\"free\",\"name\":\"Free\",\"cost\":{\"input\":0,\"output\":0},\"limit\":{\"context\":100000}}\nopencode/paid\n{\"id\":\"paid\",\"cost\":{\"input\":1,\"output\":2}}");
        assert_eq!(rows.len(), 1);
        assert_eq!(rows[0].id, "opencode/free");
    }
}
struct AuthServer {
    scope: String,
    port: u16,
    password: String,
    child: tokio::process::Child,
}
async fn auth_client(
    dir: &Path,
    scope: &str,
    state: &RuntimeState,
) -> Result<(reqwest::Client, String, String), String> {
    let mut slot = state.server.lock().await;
    if slot
        .as_mut()
        .is_some_and(|s| s.scope != scope || s.child.try_wait().ok().flatten().is_some())
    {
        if let Some(mut s) = slot.take() {
            let _ = s.child.kill().await;
        }
    }
    if slot.is_none() {
        let listener =
            std::net::TcpListener::bind("127.0.0.1:0").map_err(|_| "Port local indisponible.")?;
        let port = listener
            .local_addr()
            .map_err(|_| "Port local indisponible.")?
            .port();
        drop(listener);
        let password = STANDARD.encode(rand::random::<[u8; 32]>());
        let child = command(dir, scope)?
            .env("OPENCODE_SERVER_PASSWORD", &password)
            .args([
                "serve",
                "--hostname",
                "127.0.0.1",
                "--port",
                &port.to_string(),
            ])
            .stdout(std::process::Stdio::null())
            .stderr(std::process::Stdio::null())
            .spawn()
            .map_err(|_| "Runtime de connexion indisponible.")?;
        *slot = Some(AuthServer {
            scope: scope.into(),
            port,
            password,
            child,
        });
    }
    let s = slot.as_ref().unwrap();
    let url = format!("http://127.0.0.1:{}", s.port);
    let password = s.password.clone();
    drop(slot);
    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(150))
        .build()
        .map_err(|_| "Connexion locale indisponible.")?;
    for _ in 0..50 {
        if client
            .get(format!("{url}/global/health"))
            .basic_auth("opencode", Some(&password))
            .send()
            .await
            .is_ok()
        {
            return Ok((client, url, password));
        }
        tokio::time::sleep(Duration::from_millis(100)).await;
    }
    Err("Le runtime de connexion ne répond pas.".into())
}
#[tauri::command]
pub async fn opencode_auth_begin(
    app: tauri::AppHandle,
    window: tauri::WebviewWindow,
    state: tauri::State<'_, RuntimeState>,
    scope: String,
) -> Result<Value, String> {
    main_window(&window)?;
    let dir = root(&app)?;
    let (c, url, password) = auth_client(&dir, &scope, &state).await?;
    let methods: Value = c
        .get(format!("{url}/provider/auth"))
        .basic_auth("opencode", Some(&password))
        .send()
        .await
        .map_err(|_| "Méthodes de connexion indisponibles.")?
        .json()
        .await
        .map_err(|_| "Méthodes de connexion invalides.")?;
    let methods = methods["openai"]
        .as_array()
        .ok_or("La connexion ChatGPT n’est pas proposée par ce runtime.")?;
    let method = methods
        .iter()
        .position(|m| {
            m["type"] == "oauth" && m["label"].as_str().is_some_and(|s| s.contains("headless"))
        })
        .or_else(|| methods.iter().position(|m| m["type"] == "oauth"))
        .ok_or("Connexion ChatGPT indisponible.")?;
    let result: Value = c
        .post(format!("{url}/provider/openai/oauth/authorize"))
        .basic_auth("opencode", Some(&password))
        .json(&json!({"method":method}))
        .send()
        .await
        .map_err(|_| "Autorisation ChatGPT indisponible.")?
        .error_for_status()
        .map_err(|_| "La connexion ChatGPT n’a pas pu commencer.")?
        .json()
        .await
        .map_err(|_| "Autorisation invalide.")?;
    let target = result["url"].as_str().ok_or("Lien de connexion absent.")?;
    let parsed = reqwest::Url::parse(target).map_err(|_| "Lien de connexion invalide.")?;
    if parsed.scheme() != "https"
        || !matches!(parsed.host_str(), Some("auth.openai.com" | "chatgpt.com"))
    {
        return Err("Destination de connexion refusée.".into());
    }
    #[cfg(target_os = "macos")]
    std::process::Command::new("open")
        .arg(target)
        .spawn()
        .map_err(|_| "Ouvre le lien de connexion dans ton navigateur.")?;
    #[cfg(target_os = "windows")]
    std::process::Command::new("rundll32.exe")
        .args(["url.dll,FileProtocolHandler", target])
        .spawn()
        .map_err(|_| "Ouvre le lien de connexion dans ton navigateur.")?;
    Ok(
        json!({"url":target,"instructions":result["instructions"],"method":method,"callbackMethod":result["method"]}),
    )
}
#[tauri::command]
pub async fn opencode_auth_finish(
    app: tauri::AppHandle,
    window: tauri::WebviewWindow,
    state: tauri::State<'_, RuntimeState>,
    scope: String,
    method: u64,
    code: Option<String>,
) -> Result<(), String> {
    main_window(&window)?;
    let dir = root(&app)?;
    let (c, url, password) = auth_client(&dir, &scope, &state).await?;
    let mut body = json!({"method":method});
    if let Some(code) = code {
        body["code"] = json!(code);
    }
    let confirmed: Value = c
        .post(format!("{url}/provider/openai/oauth/callback"))
        .basic_auth("opencode", Some(&password))
        .json(&body)
        .send()
        .await
        .map_err(|_| "Connexion ChatGPT interrompue.")?
        .error_for_status()
        .map_err(|_| "Connexion ChatGPT non validée. Réessaie depuis Solar.")?
        .json()
        .await
        .map_err(|_| "Confirmation ChatGPT invalide.")?;
    if confirmed != Value::Bool(true) && confirmed["success"] != Value::Bool(true) {
        return Err("Connexion ChatGPT non validée.".into());
    }
    let file = account_dir(&dir, &scope)?.join("data/opencode/auth.json");
    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        if file.exists() {
            std::fs::set_permissions(file, std::fs::Permissions::from_mode(0o600))
                .map_err(|_| "Protection de la session impossible.")?;
        }
    }
    Ok(())
}
