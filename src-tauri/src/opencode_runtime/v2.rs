use super::{account_dir, main_window, RunEvent, RuntimeModel, RuntimeState, Status};
use base64::{engine::general_purpose::STANDARD, Engine};
use serde_json::{json, Value};
use sha2::{Digest, Sha512};
use std::{
    path::{Path, PathBuf},
    time::Duration,
};
use tauri::Manager;
use tokio::{
    io::{AsyncBufReadExt, AsyncWriteExt, BufReader},
    process::Command,
};

const VERSION: &str = "2.2.3";
const MODELS_URL: &str = "https://opencode.ai/inference/v1/models";

fn root(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    Ok(app
        .path()
        .app_data_dir()
        .map_err(|_| "Dossier du runtime indisponible.")?
        .join("runtimes/opencode-v2")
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
        ("macos", "aarch64") => Ok("@opencode/cli-darwin-arm64"),
        ("macos", "x86_64") => Ok("@opencode/cli-darwin-x64"),
        ("windows", "x86_64") => Ok("@opencode/cli-windows-x64"),
        ("linux", "x86_64") => Ok("@opencode/cli-linux-x64"),
        ("linux", "aarch64") => Ok("@opencode/cli-linux-arm64"),
        _ => Err("OpenCode n’est pas disponible sur cette plateforme.".into()),
    }
}
fn command(dir: &Path, scope: &str) -> Result<Command, String> {
    let user = account_dir(dir, scope)?;
    let work = user.join("workspace");
    std::fs::create_dir_all(&work).map_err(|_| "Espace du runtime indisponible.")?;
    let config = json!({
        "permission": { "*": "deny" },
        "autoupdate": false,
        "share": "disabled",
        "provider": { "opencode": { "options": { "maxRetries": 0 } } }
    });
    let mut cmd = Command::new(binary(dir));
    cmd.arg("--standalone")
        .current_dir(work)
        .env("OPENCODE_CONFIG_DIR", user.join("config"))
        .env("XDG_CONFIG_HOME", user.join("config"))
        .env("XDG_DATA_HOME", user.join("data"))
        .env("XDG_CACHE_HOME", user.join("cache"))
        .env("OPENCODE_CONFIG_CONTENT", config.to_string())
        .env("OPENCODE_DISABLE_PROJECT_CONFIG", "true")
        .env("OPENCODE_DISABLE_AUTOUPDATE", "true")
        .env_remove("OPENAI_API_KEY")
        .env_remove("ANTHROPIC_API_KEY")
        .env_remove("OPENROUTER_API_KEY")
        .env_remove("OPENCODE_API_KEY")
        .kill_on_drop(true);
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        cmd.as_std_mut().creation_flags(0x08000000);
    }
    Ok(cmd)
}

#[tauri::command]
pub fn opencode_v2_status(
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
pub async fn opencode_v2_install(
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
    let manifest: Value = client
        .get(format!("https://registry.npmjs.org/{pkg}/{VERSION}"))
        .send()
        .await
        .map_err(|_| "Impossible de joindre le registre officiel OpenCode.")?
        .error_for_status()
        .map_err(|_| "Version OpenCode indisponible.")?
        .json()
        .await
        .map_err(|_| "Manifest OpenCode invalide.")?;
    let url = manifest["dist"]["tarball"]
        .as_str()
        .ok_or("Archive OpenCode manquante.")?;
    if !url.starts_with(&format!("https://registry.npmjs.org/{pkg}/-/")) {
        return Err("Source du runtime refusée.".into());
    }
    let expected = manifest["dist"]["integrity"]
        .as_str()
        .and_then(|v| v.strip_prefix("sha512-"))
        .ok_or("Empreinte du runtime absente.")?;
    let bytes = client
        .get(url)
        .send()
        .await
        .map_err(|_| "Téléchargement OpenCode interrompu.")?
        .error_for_status()
        .map_err(|_| "Archive OpenCode indisponible.")?
        .bytes()
        .await
        .map_err(|_| "Archive illisible.")?;
    if bytes.len() > 250 * 1024 * 1024 || STANDARD.encode(Sha512::digest(&bytes)) != expected {
        return Err("L’empreinte OpenCode ne correspond pas. Installation annulée.".into());
    }
    let archive = dir.join("download.tgz");
    tokio::fs::write(&archive, &bytes)
        .await
        .map_err(|_| "Impossible d’enregistrer OpenCode.")?;
    let member = if cfg!(windows) {
        "package/bin/opencode.exe"
    } else {
        "package/bin/opencode"
    };
    let output = Command::new("tar")
        .args(["-xzf"])
        .arg(&archive)
        .arg("-C")
        .arg(&dir)
        .arg(member)
        .output()
        .await
        .map_err(|_| "Extraction OpenCode indisponible.")?;
    if !output.status.success() {
        let _ = std::fs::remove_file(&archive);
        return Err("Extraction OpenCode échouée.".into());
    }
    let extracted = dir.join(member);
    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        std::fs::set_permissions(&extracted, std::fs::Permissions::from_mode(0o700))
            .map_err(|_| "Permissions OpenCode impossibles.")?;
    }
    std::fs::rename(extracted, binary(&dir)).map_err(|_| "Finalisation OpenCode impossible.")?;
    let _ = std::fs::remove_file(archive);
    Ok(Status {
        installed: true,
        version: Some(VERSION.into()),
    })
}

fn all_zero_cost(value: &Value) -> bool {
    match value {
        Value::Number(n) => n.as_f64().is_some_and(|v| v.is_finite() && v == 0.0),
        Value::Object(map) => !map.is_empty() && map.values().all(all_zero_cost),
        Value::Array(values) => !values.is_empty() && values.iter().all(all_zero_cost),
        _ => false,
    }
}

async fn verified_catalog(
    app: &tauri::AppHandle,
    scope: &str,
) -> Result<Vec<RuntimeModel>, String> {
    let dir = root(app)?;
    if !binary(&dir).is_file() {
        return Err("Télécharge OpenCode pour afficher ses modèles.".into());
    }
    let output = tokio::time::timeout(
        Duration::from_secs(30),
        command(&dir, scope)?.args(["models"]).output(),
    )
    .await
    .map_err(|_| "Le catalogue OpenCode ne répond pas.")?
    .map_err(|_| "Le catalogue OpenCode est indisponible.")?;
    if !output.status.success() {
        return Err("Le catalogue OpenCode est indisponible.".into());
    }
    let listed: std::collections::HashSet<String> = String::from_utf8_lossy(&output.stdout)
        .lines()
        .filter_map(|line| line.trim().strip_prefix("opencode/").map(str::to_owned))
        .filter(|id| {
            !id.is_empty()
                && id.len() <= 160
                && id
                    .chars()
                    .all(|c| c.is_ascii_alphanumeric() || "-._".contains(c))
        })
        .collect();
    let http = reqwest::Client::builder()
        .timeout(Duration::from_secs(25))
        .build()
        .map_err(|_| "Catalogue indisponible.")?;
    let response: Value = http
        .get(MODELS_URL)
        .send()
        .await
        .map_err(|_| "Le tarif officiel OpenCode est momentanément indisponible.")?
        .error_for_status()
        .map_err(|_| "Le tarif officiel OpenCode est momentanément indisponible.")?
        .json()
        .await
        .map_err(|_| "Réponse du catalogue OpenCode invalide.")?;
    let rows = response["data"]
        .as_array()
        .ok_or("Catalogue OpenCode invalide.")?;
    let models: Vec<RuntimeModel> = rows
        .iter()
        .filter_map(|row| {
            let id = row["id"].as_str()?;
            if !listed.contains(id)
                || row["type"].as_str()? != "chat"
                || !all_zero_cost(&row["cost"])
            {
                return None;
            }
            Some(RuntimeModel {
                id: format!("opencode/{id}"),
                name: row["name"].as_str().unwrap_or(id).to_owned(),
                context: row["limit"]["context"].as_u64().filter(|v| *v > 0)?,
                output: row["limit"]["output"].as_u64().filter(|v| *v > 0)?,
                variants: Vec::new(),
                vision: row["modalities"]["input"].as_array().is_some_and(|v| {
                    v.iter()
                        .any(|x| x.as_str().is_some_and(|s| s.starts_with("image/")))
                }),
            })
        })
        .collect();
    if models.is_empty() {
        return Err(
            "Aucun modèle OpenCode entièrement gratuit n’est disponible pour le moment.".into(),
        );
    }
    std::fs::write(
        account_dir(&dir, scope)?.join("models-opencode-v2.json"),
        serde_json::to_vec(&models).map_err(|_| "Catalogue non sérialisable.")?,
    )
    .map_err(|_| "Catalogue non enregistré.")?;
    Ok(models)
}

pub async fn models(app: &tauri::AppHandle, scope: &str) -> Result<Vec<RuntimeModel>, String> {
    verified_catalog(app, scope).await
}

pub async fn run(
    app: &tauri::AppHandle,
    state: &RuntimeState,
    id: &str,
    scope: &str,
    model: &str,
    prompt: &str,
    _effort: Option<&str>,
    on_event: tauri::ipc::Channel<RunEvent>,
) -> Result<(), String> {
    if prompt.len() > 1_500_000 || id.len() > 100 {
        return Err("Requête trop volumineuse.".into());
    }
    let models = verified_catalog(app, scope).await?;
    if !models.iter().any(|m| m.id == model) {
        return Err("Ce modèle OpenCode n’est pas actuellement vérifié comme gratuit.".into());
    }
    let cancel = std::sync::Arc::new(tokio::sync::Notify::new());
    {
        let mut jobs = state.jobs.lock().map_err(|_| "Runtime occupé.")?;
        if jobs.len() >= 6 {
            return Err("OpenCode traite déjà plusieurs demandes.".into());
        }
        jobs.insert(id.to_owned(), cancel.clone());
    }
    let dir = root(app)?;
    let outcome = async {
        let mut child = command(&dir, scope)?
            .args(["run", "--format", "json", "--model", model])
            .stdin(std::process::Stdio::piped())
            .stdout(std::process::Stdio::piped())
            .stderr(std::process::Stdio::null())
            .spawn()
            .map_err(|_| "Le runtime OpenCode ne démarre pas.")?;
        let mut stdin = child.stdin.take().ok_or("Entrée runtime indisponible.")?;
        stdin
            .write_all(prompt.as_bytes())
            .await
            .map_err(|_| "Requête interrompue.")?;
        drop(stdin);
        let stdout = child.stdout.take().ok_or("Sortie runtime indisponible.")?;
        let mut lines = BufReader::new(stdout).lines();
        let mut text = String::new();
        let mut input_tokens = None;
        let mut output_tokens = None;
        let mut cached_tokens = None;
        let mut step_costs = Vec::new();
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
            let Ok(event) = serde_json::from_str::<Value>(&line) else {
                continue;
            };
            match event["type"].as_str().unwrap_or("") {
                "text" => if let Some(chunk) = event["part"]["text"].as_str() { text.push_str(chunk); },
                "step_finish" => {
                    let part = &event["part"];
                    step_costs.push(part["cost"].as_f64());
                    let tokens = &part["tokens"];
                    input_tokens = Some(input_tokens.unwrap_or(0u64) + tokens["input"].as_u64().unwrap_or(0));
                    output_tokens = Some(output_tokens.unwrap_or(0u64) + tokens["output"].as_u64().unwrap_or(0));
                    cached_tokens = Some(cached_tokens.unwrap_or(0u64) + tokens["cache"]["read"].as_u64().unwrap_or(0));
                },
                "error" => return Err("Ce modèle OpenCode gratuit ne peut pas répondre pour le moment. Réessaie plus tard ou sélectionne un autre modèle gratuit.".into()),
                _ => {}
            }
        }
        let status = child.wait().await.map_err(|_| "Runtime interrompu.")?;
        if !status.success() || text.trim().is_empty() {
            return Err("Ce modèle OpenCode gratuit ne peut pas répondre pour le moment. Réessaie plus tard ou sélectionne un autre modèle gratuit.".into());
        }
        // Do not expose a response if the runtime reports a price that conflicts with its verified catalog.
        if step_costs.is_empty() || step_costs.iter().any(|cost| *cost != Some(0.0)) {
            return Err(
                "OpenCode n’a pas confirmé le coût nul de cette réponse ; elle a été bloquée."
                    .into(),
            );
        }
        let _ = on_event.send(RunEvent {
            kind: "text".into(),
            text: Some(text),
            input_tokens: None,
            output_tokens: None,
            cached_tokens: None,
            cost: None,
        });
        let _ = on_event.send(RunEvent {
            kind: "usage".into(),
            text: None,
            input_tokens,
            output_tokens,
            cached_tokens,
            cost: Some(0.0),
        });
        Ok(())
    };
    let result = tokio::select! {
        result = outcome => result,
        _ = cancel.notified() => Err("Génération annulée.".into()),
        _ = tokio::time::sleep(Duration::from_secs(180)) => Err("Le modèle OpenCode gratuit n’a pas répondu dans le délai prévu.".into()),
    };
    state
        .jobs
        .lock()
        .map_err(|_| "Runtime indisponible.")?
        .remove(id);
    result
}
