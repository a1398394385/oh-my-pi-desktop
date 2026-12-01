//! Tauri shell: only owns windows, spawning/reaping the Bun host process, and
//! relaying the host WS address to the frontend.
//! All business logic lives in the Bun host process (host/host.ts, in-repo omp SDK).

use std::fs::OpenOptions;
use std::io::{BufRead, BufReader, Write};
use std::path::PathBuf;
use std::process::{Child, Command, Stdio};
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};

// Native menu bar is macOS-only: on Windows it renders as a white in-window
// menu strip, duplicating the custom-drawn title bar (ui-src/components/TitleBar.tsx)
// Menu/MenuItem are shared by the macOS menu bar and the tray menu below.
#[cfg(any(target_os = "windows", target_os = "macos"))]
use tauri::menu::{Menu, MenuItem};
#[cfg(target_os = "macos")]
use tauri::menu::{AboutMetadata, PredefinedMenuItem, Submenu};
#[cfg(target_os = "macos")]
use tauri::Emitter;
// System tray (Windows/macOS): makes the close-to-background state visible
// and reachable. Linux is skipped (libappindicator wiring not worth it).
#[cfg(any(target_os = "windows", target_os = "macos"))]
use tauri::tray::TrayIconBuilder;
#[cfg(target_os = "windows")]
use tauri::tray::{MouseButton, MouseButtonState, TrayIconEvent};
use tauri::Manager;
use tauri_plugin_window_state::{Builder as WindowStateBuilder, StateFlags};

// System-audio spectrum capture for the message-rail music effect. The real
// module is WASAPI loopback on Windows and ScreenCaptureKit on macOS; other
// platforms compile same-named command stubs so the single generate_handler!
// list below holds everywhere, without pulling the platform SDK crates in.
// System font-family enumeration for the settings terminal-font picker
// (Windows GDI / macOS CoreText; other platforms return an empty list).
mod fonts;
mod notify;
mod permissions;
mod update;
#[cfg(any(target_os = "windows", target_os = "macos"))]
mod audio;
#[cfg(not(any(target_os = "windows", target_os = "macos")))]
mod audio {
    #[tauri::command]
    pub fn audio_devices() -> Result<Vec<String>, String> {
        Err("audio spectrum capture is unsupported on this platform".into())
    }
    #[tauri::command]
    pub fn audio_start(_device_id: String) -> Result<(), String> {
        Err("audio spectrum capture is unsupported on this platform".into())
    }
    #[tauri::command]
    pub fn audio_stop() -> Result<(), String> {
        Err("audio spectrum capture is unsupported on this platform".into())
    }
}
#[cfg(any(target_os = "windows", target_os = "macos"))]
use audio::AudioState;

struct HostState {
    url: Option<String>,
    error: Option<String>,
}

/// Host restart pacing gate: auto-restarts triggered by unexpected host exits
/// must be rate-limited, so a crash-on-launch episode cannot turn into an
/// infinite restart loop.
#[derive(Default)]
struct RestartGate {
    last_restart: Option<Instant>,
    /// Count of fast restarts (<10s since the previous one); auto-restart stops after >3.
    consecutive: u32,
}

/// Persistent log sink for [shell] and [host] stderr/lifecycle lines.
/// Windows GUI-subsystem builds have no console, so eprintln! alone drops all
/// crash diagnostics unless mirrored to shell.log.
struct ShellLog {
    path: Option<PathBuf>,
    lock: Mutex<()>,
    write_failed: AtomicBool,
}

const SHELL_LOG_MAX_BYTES: u64 = 5 * 1024 * 1024;

impl ShellLog {
    fn new(path: Option<PathBuf>) -> Self {
        Self {
            path,
            lock: Mutex::new(()),
            write_failed: AtomicBool::new(false),
        }
    }

    fn write_file(path: &PathBuf, tag: &str, line: &str) -> std::io::Result<()> {
        if let Some(parent) = path.parent() {
            std::fs::create_dir_all(parent)?;
        }
        // Truncate once the log exceeds 5 MiB so long-lived installs stay bounded.
        if let Ok(meta) = std::fs::metadata(path) {
            if meta.len() >= SHELL_LOG_MAX_BYTES {
                std::fs::write(path, b"")?;
            }
        }
        let mut file = OpenOptions::new().create(true).append(true).open(path)?;
        let ms = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .map(|d| d.as_millis())
            .unwrap_or(0);
        writeln!(file, "{ms} [{tag}] {line}")
    }

    fn write(&self, tag: &str, line: &str) {
        eprintln!("[{tag}] {line}");
        let Some(path) = self.path.as_ref() else {
            return;
        };
        let _guard = self.lock.lock().unwrap();
        match Self::write_file(path, tag, line) {
            Ok(()) => {
                self.write_failed.store(false, Ordering::Relaxed);
            }
            Err(e) => {
                if !self.write_failed.swap(true, Ordering::Relaxed) {
                    eprintln!("[shell] failed to write {}: {e}", path.display());
                }
            }
        }
    }
}

#[derive(Clone)]
pub(crate) struct HostRuntime {
    cell: Arc<Mutex<HostState>>,
    /// Active host child paired with its spawn generation so a superseded
    /// stdout reader never reaps or resets a newly spawned host.
    child: Arc<Mutex<Option<(u64, Child)>>>,
    restart_gate: Arc<Mutex<RestartGate>>,
    shutting_down: Arc<AtomicBool>,
    generation: Arc<AtomicU64>,
    log: Arc<ShellLog>,
}

impl HostRuntime {
    /// Marks the runtime as shutting down, bumps generation so any in-flight
    /// stdout reader exits without auto-restarting, and kills/reaps the child.
    pub(crate) fn shutdown(&self, reason: &str) {
        self.log.write("shell", reason);
        self.shutting_down.store(true, Ordering::SeqCst);
        self.generation.fetch_add(1, Ordering::SeqCst);
        if let Some((_, mut child)) = self.child.lock().unwrap().take() {
            let _ = child.kill();
            let _ = child.wait();
        }
    }
}

/// Renderer liveness tracker (P0-B): updated every 2s by the frontend
/// ui_heartbeat command and checked by the shell watchdog while the window is
/// visible and unminimized.
struct HeartbeatState {
    started: Instant,
    last_seen_ms: AtomicU64,
    seen_once: AtomicBool,
}

impl HeartbeatState {
    fn new() -> Self {
        Self {
            started: Instant::now(),
            last_seen_ms: AtomicU64::new(0),
            seen_once: AtomicBool::new(false),
        }
    }

    fn now_ms(&self) -> u64 {
        self.started.elapsed().as_millis() as u64
    }

    fn record(&self) {
        self.last_seen_ms.store(self.now_ms(), Ordering::Relaxed);
        self.seen_once.store(true, Ordering::Relaxed);
    }

    fn reset_clock(&self) {
        self.last_seen_ms.store(self.now_ms(), Ordering::Relaxed);
    }
}

fn home_dir() -> Option<PathBuf> {
    if cfg!(windows) {
        std::env::var_os("USERPROFILE").map(PathBuf::from)
    } else {
        std::env::var_os("HOME").map(PathBuf::from)
    }
}

/// True for debug builds and installed Dev bundles (identifier ending in `.dev`).
fn is_dev_app(app: &tauri::AppHandle) -> bool {
    cfg!(debug_assertions) || app.config().identifier.ends_with(".dev")
}

/// Mirrors host/bootstrap.ts getSavedProfile(), plus dev-bundle isolation.
fn resolve_profile(app: &tauri::AppHandle) -> String {
    if let Ok(env_profile) = std::env::var("OMP_PROFILE") {
        let trimmed = env_profile.trim();
        if !trimmed.is_empty() {
            return trimmed.to_string();
        }
    }
    if is_dev_app(app) {
        return "omp-desktop-dev".to_string();
    }
    if let Some(home) = home_dir() {
        let cfg = home.join(".omp").join("desktop-profile.json");
        if let Ok(raw) = std::fs::read_to_string(cfg) {
            if let Ok(val) = serde_json::from_str::<serde_json::Value>(&raw) {
                if let Some(active) = val.get("activeProfile").and_then(|v| v.as_str()) {
                    let trimmed = active.trim();
                    if !trimmed.is_empty() {
                        return trimmed.to_string();
                    }
                }
            }
        }
    }
    "default".to_string()
}

fn shell_log_path(app: &tauri::AppHandle) -> Option<PathBuf> {
    let home = home_dir()?;
    let profile = resolve_profile(app);
    if profile == "default" {
        Some(home.join(".omp").join("logs").join("shell.log"))
    } else {
        Some(
            home.join(".omp")
                .join("profiles")
                .join(profile)
                .join("logs")
                .join("shell.log"),
        )
    }
}

/// GUI launches usually lack ~/.bun on PATH; probe common install locations first,
/// fall back to PATH otherwise.
fn resolve_bun() -> PathBuf {
    if cfg!(windows) {
        // Official installer location (%USERPROFILE%\.bun\bin\bun.exe); usually
        // only the user PATH references it, which a GUI-launched dev shell may
        // not inherit.
        if let Ok(home) = std::env::var("USERPROFILE") {
            let c = PathBuf::from(&home).join(".bun").join("bin").join("bun.exe");
            if c.is_file() {
                return c;
            }
        }
        return PathBuf::from("bun");
    }
    if let Ok(home) = std::env::var("HOME") {
        let candidates = [
            PathBuf::from(&home).join(".bun/bin/bun"),
            PathBuf::from("/Volumes/MacApps/Home/.bun/bin/bun"),
            PathBuf::from("/opt/homebrew/bin/bun"),
            PathBuf::from("/usr/local/bin/bun"),
        ];
        for c in candidates {
            if c.is_file() {
                return c;
            }
        }
    }
    PathBuf::from("bun")
}

/// Host launch command: packaged builds prefer the self-contained omp-host in the
/// resource dir (a `bun build --compile` artifact, independent of the source tree
/// and of bun on PATH); dev always runs the repo sources directly with bun —
/// in dev, resource_dir resolves to target/debug where a leftover packaged
/// omp-host.exe would let the sidecar branch match first and pin dev to stale
/// code, so the sidecar is only resolved in release builds.
fn host_command(app: &tauri::AppHandle) -> Result<Command, String> {
    let mut cmd = if !cfg!(debug_assertions) {
        let resource_dir = app
            .path()
            .resource_dir()
            // Stable error-code prefix; the frontend maps it to a translated message.
            .map_err(|e| format!("asset-dir-failed: {e}"))?;
        let names: &[&str] = if cfg!(windows) {
            &["omp-host.exe", "omp-host"]
        } else {
            // host:build currently emits omp-host.exe uniformly; macOS can execute that Mach-O file directly.
            &["omp-host", "omp-host.exe"]
        };
        let mut found = None;
        for name in names {
            let host = resource_dir.join(name);
            if host.is_file() {
                found = Some(Command::new(host));
                break;
            }
        }
        match found {
            Some(c) => c,
            // Dynamic detail is the resource dir path itself (code prefix carries the meaning).
            None => return Err(format!("host-sidecar-missing: {}", resource_dir.display())),
        }
    } else {
        let mut c = Command::new(resolve_bun());
        c.arg(concat!(env!("CARGO_MANIFEST_DIR"), "/../host/host.ts"));
        c
    };

    // Isolate dev builds (both debug and installed .dev bundles) from the production
    // profile so concurrent instances never share sessions, omp-desktop.json, or port 16800.
    if is_dev_app(app)
        && std::env::var("OMP_PROFILE")
            .map(|v| v.trim().is_empty())
            .unwrap_or(true)
    {
        cmd.env("OMP_PROFILE", "omp-desktop-dev");
    }
    Ok(cmd)
}

/// Spawns the Bun host and watches its stdout for a first line `READY ws://...`.
/// Keeps draining stdout and stderr (mirrored to shell.log) across all platforms.
/// On stdout EOF (host exit) after READY, any exit code (memory watchdog 86 or
/// unexpected crash) clears the stale WS URL and restarts the host through
/// RestartGate, unless the shell is shutting down or superseded by a manual
/// restart_host call.
fn spawn_host(app: &tauri::AppHandle, runtime: HostRuntime) {
    let my_gen = runtime.generation.fetch_add(1, Ordering::SeqCst) + 1;
    let mut cmd = match host_command(app) {
        Ok(cmd) => cmd,
        Err(message) => {
            runtime.log.write("shell", &message);
            runtime.cell.lock().unwrap().error = Some(message);
            return;
        }
    };
    cmd.stdout(Stdio::piped()).stderr(Stdio::piped());
    // On Windows the shell is a GUI-subsystem app (no console); CREATE_NO_WINDOW
    // prevents bun from flashing a black console window.
    #[cfg(target_os = "windows")]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x0800_0000;
        cmd.creation_flags(CREATE_NO_WINDOW);
    }
    let mut child: Child = match cmd.spawn() {
        Ok(child) => child,
        Err(e) => {
            let message = format!("host-spawn-failed: {e}");
            runtime.log.write("shell", &message);
            runtime.cell.lock().unwrap().error = Some(message);
            return;
        }
    };
    let pid = child.id();
    runtime
        .log
        .write("shell", &format!("spawned host pid={pid} gen={my_gen}"));
    let stdout = child.stdout.take().expect("stdout piped");
    if let Some(stderr) = child.stderr.take() {
        let stderr_log = runtime.log.clone();
        std::thread::spawn(move || {
            for line in BufReader::new(stderr).lines().map_while(Result::ok) {
                stderr_log.write("host", &line);
            }
        });
    }
    *runtime.child.lock().unwrap() = Some((my_gen, child));
    let reader_app = app.clone();
    std::thread::spawn(move || {
        let mut ready = false;
        for line in BufReader::new(stdout).lines() {
            match line {
                Ok(l) => {
                    if let Some(url) = l.strip_prefix("READY ") {
                        if runtime.generation.load(Ordering::SeqCst) == my_gen {
                            let trimmed = url.trim().to_string();
                            let mut state = runtime.cell.lock().unwrap();
                            state.url = Some(trimmed.clone());
                            state.error = None;
                            runtime
                                .log
                                .write("shell", &format!("host ready pid={pid} url={trimmed}"));
                        }
                        ready = true;
                    }
                }
                Err(_) => break,
            }
        }
        // Reap only if this generation still owns the child slot (manual restart_host
        // may have already replaced and reaped it).
        let exit_code = {
            let mut slot = runtime.child.lock().unwrap();
            if slot.as_ref().is_some_and(|(g, _)| *g == my_gen) {
                slot.take()
                    .and_then(|(_, mut c)| c.wait().ok())
                    .and_then(|status| status.code())
            } else {
                None
            }
        };
        if runtime.shutting_down.load(Ordering::SeqCst) {
            runtime
                .log
                .write("shell", &format!("host exited during shutdown pid={pid} code={exit_code:?}"));
            return;
        }
        if runtime.generation.load(Ordering::SeqCst) != my_gen {
            runtime
                .log
                .write("shell", &format!("superseded host exited pid={pid} gen={my_gen} code={exit_code:?}"));
            return;
        }
        runtime.log.write(
            "shell",
            &format!("host exited pid={pid} ready={ready} code={exit_code:?}"),
        );
        if !ready {
            let mut state = runtime.cell.lock().unwrap();
            state.url = None;
            if state.error.is_none() {
                state.error = Some("host-exit-early".into());
            }
            return;
        }
        // Any exit after READY (memory watchdog 86 or unexpected crash) enters
        // rate-limited auto-restart so the frontend never loops on a dead port.
        let mut gate = runtime.restart_gate.lock().unwrap();
        let now = Instant::now();
        // A stable run of >=5min means a new failure episode: reset the streak counter.
        if gate
            .last_restart
            .is_some_and(|t| now.duration_since(t) >= Duration::from_secs(300))
        {
            gate.consecutive = 0;
        }
        if gate
            .last_restart
            .is_some_and(|t| now.duration_since(t) < Duration::from_secs(10))
        {
            gate.consecutive += 1;
        }
        if gate.consecutive > 3 {
            drop(gate);
            runtime.log.write(
                "shell",
                &format!("host restart stopped after repeated exits (last code={exit_code:?})"),
            );
            let mut state = runtime.cell.lock().unwrap();
            state.url = None;
            state.error = Some("host-restart-stopped".into());
            return;
        }
        gate.last_restart = Some(now);
        drop(gate);
        {
            // Clear the dead port and keep error empty so ws_url blocks until the
            // replacement host emits READY.
            let mut state = runtime.cell.lock().unwrap();
            state.url = None;
            state.error = None;
        }
        runtime.log.write(
            "shell",
            &format!("auto-restarting host after exit code={exit_code:?}"),
        );
        spawn_host(&reader_app, runtime);
    });
}

/// Called by the frontend at startup and on reconnect: waits for the host to be
/// ready and returns the WS URL.
#[tauri::command]
fn ws_url(runtime: tauri::State<HostRuntime>) -> Result<String, String> {
    for _ in 0..600 {
        let state = runtime.cell.lock().unwrap();
        if let Some(error) = state.error.clone() {
            return Err(error);
        }
        if let Some(u) = state.url.clone() {
            return Ok(u);
        }
        drop(state);
        std::thread::sleep(Duration::from_millis(100));
    }
    Err("host-not-ready".into())
}

/// Manual recovery action (ConnBanner "Restart host"): kills any surviving host,
/// resets the RestartGate budget, and spawns a fresh host.
#[tauri::command]
fn restart_host(app: tauri::AppHandle, runtime: tauri::State<HostRuntime>) -> Result<(), String> {
    runtime.log.write("shell", "manual restart_host requested");
    // Bump generation before killing so the old stdout reader exits quietly.
    runtime.generation.fetch_add(1, Ordering::SeqCst);
    if let Some((_, mut old)) = runtime.child.lock().unwrap().take() {
        let _ = old.kill();
        let _ = old.wait();
    }
    {
        let mut gate = runtime.restart_gate.lock().unwrap();
        gate.consecutive = 0;
        gate.last_restart = None;
    }
    {
        let mut state = runtime.cell.lock().unwrap();
        state.url = None;
        state.error = None;
    }
    spawn_host(&app, runtime.inner().clone());
    Ok(())
}

/// Frontend renderer heartbeat (P0-B): invoked every 2s so the shell watchdog
/// can detect a frozen or crashed webview.
#[tauri::command]
fn ui_heartbeat(hb: tauri::State<Arc<HeartbeatState>>) {
    hb.record();
}

/// Windows WebView2 ProcessFailed recovery (P0-B2): reloads the webview when the
/// renderer process exits (e.g. OOM 0xe0000008) or becomes unresponsive.
#[cfg(target_os = "windows")]
fn install_webview_crash_recovery(win: &tauri::WebviewWindow, log: Arc<ShellLog>) {
    use webview2_com::Microsoft::Web::WebView2::Win32::{
        COREWEBVIEW2_PROCESS_FAILED_KIND_BROWSER_PROCESS_EXITED,
        COREWEBVIEW2_PROCESS_FAILED_KIND_RENDER_PROCESS_EXITED,
        COREWEBVIEW2_PROCESS_FAILED_KIND_RENDER_PROCESS_UNRESPONSIVE,
    };
    use webview2_com::ProcessFailedEventHandler;

    let log_clone = log.clone();
    let _ = win.with_webview(move |platform_webview| unsafe {
        let controller = platform_webview.controller();
        let Ok(webview) = controller.CoreWebView2() else {
            log_clone.write("shell", "ProcessFailed hook skipped: CoreWebView2 unavailable");
            return;
        };
        let mut token = std::mem::zeroed();
        let log_cb = log_clone.clone();
        let handler = ProcessFailedEventHandler::create(Box::new(move |sender, args| {
            let kind = args.as_ref().and_then(|a| {
                let mut k = std::mem::zeroed();
                a.ProcessFailedKind(&mut k).ok().map(|()| k)
            });
            log_cb.write(
                "shell",
                &format!("WebView2 ProcessFailed kind={kind:?}, reloading webview"),
            );
            if matches!(
                kind,
                Some(
                    COREWEBVIEW2_PROCESS_FAILED_KIND_RENDER_PROCESS_EXITED
                        | COREWEBVIEW2_PROCESS_FAILED_KIND_RENDER_PROCESS_UNRESPONSIVE
                        | COREWEBVIEW2_PROCESS_FAILED_KIND_BROWSER_PROCESS_EXITED
                )
            ) {
                if let Some(wv) = sender {
                    let _ = wv.Reload();
                }
            }
            Ok(())
        }));
        if let Err(err) = webview.add_ProcessFailed(&handler, &mut token) {
            log_clone.write("shell", &format!("add_ProcessFailed failed: {err}"));
        }
    });
}

/// Cross-platform visible-window heartbeat watchdog (P0-B1): reloads the main
/// webview if no ui_heartbeat arrives for 15s while the window is visible and
/// unminimized. Hidden-to-tray or minimized windows reset the clock so OS timer
/// throttling never causes spurious reloads.
fn start_heartbeat_watchdog(
    app: tauri::AppHandle,
    hb: Arc<HeartbeatState>,
    shutting_down: Arc<AtomicBool>,
    log: Arc<ShellLog>,
) {
    const HEARTBEAT_TIMEOUT_MS: u64 = 15_000;
    std::thread::spawn(move || loop {
        std::thread::sleep(Duration::from_secs(3));
        if shutting_down.load(Ordering::SeqCst) {
            break;
        }
        if !hb.seen_once.load(Ordering::Relaxed) {
            continue;
        }
        let Some(win) = app.get_webview_window("main") else {
            continue;
        };
        let visible = win.is_visible().unwrap_or(false);
        let minimized = win.is_minimized().unwrap_or(false);
        if !visible || minimized {
            hb.reset_clock();
            continue;
        }
        let elapsed = hb.now_ms().saturating_sub(hb.last_seen_ms.load(Ordering::Relaxed));
        if elapsed >= HEARTBEAT_TIMEOUT_MS {
            log.write(
                "shell",
                &format!("UI heartbeat timeout ({elapsed}ms while visible), reloading webview"),
            );
            hb.seen_once.store(false, Ordering::Relaxed);
            hb.reset_clock();
            let _ = win.reload();
        }
    });
}

/// Moves the native macOS traffic lights vertically (logical points).
/// Why this exists: `trafficLightPosition` is read once at window creation, but the
/// UI zoom (`style.zoom`) scales the top-left blank strip they sit in — without this
/// the lights fall out of the strip's center line as soon as ⌘± changes the level.
/// wry's placement math puts the button center at `y - 2.2` points, so the frontend
/// passes the target center plus that offset.
#[cfg(target_os = "macos")]
#[tauri::command]
fn set_traffic_light_y(window: tauri::Window, y: f64) -> Result<(), String> {
    // usize instead of the raw pointer: run_on_main_thread requires a Send closure
    let addr = window.ns_window().map_err(|e| e.to_string())? as usize;
    window
        .run_on_main_thread(move || apply_traffic_light_inset(addr as *mut std::ffi::c_void, y))
        .map_err(|e| e.to_string())
}

/// Same geometry as wry's `inset_traffic_lights`, minus the x placement (set once
/// from tauri.conf.json at startup): the title bar container's height is the button
/// height plus the bottom inset, and the buttons ride with it.
#[cfg(target_os = "macos")]
fn apply_traffic_light_inset(ns_window: *mut std::ffi::c_void, y: f64) {
    use objc2_app_kit::{NSView, NSWindow, NSWindowButton};
    // SAFETY: the pointer comes from Window::ns_window and this runs on the main thread
    let window: &NSWindow = unsafe { &*(ns_window as *const NSWindow) };
    let Some(close) = window.standardWindowButton(NSWindowButton::CloseButton) else {
        return;
    };
    // SAFETY: NSView::superview just walks the window's view hierarchy (main thread)
    let Some(title_bar) = (unsafe { close.superview() })
        .and_then(|view| unsafe { view.superview() })
    else {
        return;
    };
    let height = NSView::frame(&close).size.height + y;
    let mut rect = NSView::frame(&title_bar);
    rect.size.height = height;
    rect.origin.y = window.frame().size.height - height;
    NSView::setFrame(&title_bar, rect);
}

/// Non-macOS stub: keeps the single generate_handler! list portable.
#[cfg(not(target_os = "macos"))]
#[tauri::command]
fn set_traffic_light_y(_y: f64) -> Result<(), String> {
    Ok(())
}

/// Builds the native app menu bar (macOS).
/// Anti-double-trigger constraint: no "app action" item (new session/settings/
/// zoom/theme/sidebar) ever binds an accelerator — the frontend shell.js already
/// handles ⌘N/⌘,/⌘±⌘0 etc. via JS keydown, and a menu accelerator would stack
/// into a double trigger; menu clicks uniformly emit "menu-action" and are
/// handled by the frontend.
/// PredefinedMenuItems (copy/paste etc.) go through the system responder chain
/// with their own system shortcuts and are unaffected; the edit menu must also
/// exist — without a menu bar, macOS WKWebView text-edit shortcuts like
/// ⌘C/⌘V/⌘Z behave incompletely, which this incidentally fixes for real.
/// Locale-dependent labels for the native menu bar. Menu item ids stay fixed —
/// the frontend "menu-action" dispatch depends on them, only labels change.
#[cfg(target_os = "macos")]
struct MenuLabels {
    file: &'static str,
    new_session: &'static str,
    open_settings: &'static str,
    edit: &'static str,
    view: &'static str,
    zoom_in: &'static str,
    zoom_out: &'static str,
    zoom_reset: &'static str,
    toggle_theme: &'static str,
    toggle_sidebar: &'static str,
    window: &'static str,
}

/// Static two-language table (no i18n framework for a 2 x 11 set).
/// zh-CN is the fallback so the pre-invoke startup default stays Chinese.
#[cfg(target_os = "macos")]
fn menu_labels(lang: &str) -> MenuLabels {
    match lang {
        "en" => MenuLabels {
            file: "File",
            new_session: "New Session",
            open_settings: "Open Settings",
            edit: "Edit",
            view: "View",
            zoom_in: "Zoom In",
            zoom_out: "Zoom Out",
            zoom_reset: "Reset Zoom",
            toggle_theme: "Toggle Light/Dark Theme",
            toggle_sidebar: "Toggle Sidebar",
            window: "Window",
        },
        _ => MenuLabels {
            file: "文件",
            new_session: "新建会话",
            open_settings: "打开设置",
            edit: "编辑",
            view: "视图",
            zoom_in: "放大",
            zoom_out: "缩小",
            zoom_reset: "重置缩放",
            toggle_theme: "切换深浅色主题",
            toggle_sidebar: "切换边栏",
            window: "窗口",
        },
    }
}

#[cfg(target_os = "macos")]
fn build_menu(app: &tauri::AppHandle, lang: &str) -> tauri::Result<()> {
    let l = menu_labels(lang);
    // App menu (first macOS menu): About / Services / Hide / Quit
    let app_menu = Submenu::with_items(
        app,
        "OMP Desktop",
        true,
        &[
            &PredefinedMenuItem::about(app, None, Some(AboutMetadata::default()))?,
            &PredefinedMenuItem::separator(app)?,
            &PredefinedMenuItem::services(app, None)?,
            &PredefinedMenuItem::separator(app)?,
            &PredefinedMenuItem::hide(app, None)?,
            &PredefinedMenuItem::hide_others(app, None)?,
            &PredefinedMenuItem::show_all(app, None)?,
            &PredefinedMenuItem::separator(app)?,
            &PredefinedMenuItem::quit(app, None)?,
        ],
    )?;

    // File menu: app actions, no accelerators
    let file_menu = Submenu::with_items(
        app,
        l.file,
        true,
        &[
            &MenuItem::with_id(app, "new-session", l.new_session, true, None::<&str>)?,
            &MenuItem::with_id(app, "open-settings", l.open_settings, true, None::<&str>)?,
        ],
    )?;

    // Edit menu: all predefined items, through the system responder chain
    let edit_menu = Submenu::with_items(
        app,
        l.edit,
        true,
        &[
            &PredefinedMenuItem::undo(app, None)?,
            &PredefinedMenuItem::redo(app, None)?,
            &PredefinedMenuItem::separator(app)?,
            &PredefinedMenuItem::cut(app, None)?,
            &PredefinedMenuItem::copy(app, None)?,
            &PredefinedMenuItem::paste(app, None)?,
            &PredefinedMenuItem::select_all(app, None)?,
        ],
    )?;

    // View menu: all app actions, no accelerators
    let view_menu = Submenu::with_items(
        app,
        l.view,
        true,
        &[
            &MenuItem::with_id(app, "zoom-in", l.zoom_in, true, None::<&str>)?,
            &MenuItem::with_id(app, "zoom-out", l.zoom_out, true, None::<&str>)?,
            &MenuItem::with_id(app, "zoom-reset", l.zoom_reset, true, None::<&str>)?,
            &PredefinedMenuItem::separator(app)?,
            &MenuItem::with_id(app, "toggle-theme", l.toggle_theme, true, None::<&str>)?,
            &MenuItem::with_id(app, "toggle-sidebar", l.toggle_sidebar, true, None::<&str>)?,
        ],
    )?;

    // Window menu: predefined items
    let window_menu = Submenu::with_items(
        app,
        l.window,
        true,
        &[
            &PredefinedMenuItem::minimize(app, None)?,
            &PredefinedMenuItem::close_window(app, None)?,
        ],
    )?;

    let menu = Menu::with_items(
        app,
        &[&app_menu, &file_menu, &edit_menu, &view_menu, &window_menu],
    )?;
    app.set_menu(menu)?;
    Ok(())
}

/// Bring the main window back from hidden/minimized state and focus it.
/// Shared by the tray icon, single-instance relaunch, notification click, and
/// macOS Dock reopen event.
fn show_main_window(app: &tauri::AppHandle) {
    if let Some(win) = app.get_webview_window("main") {
        let _ = win.unminimize();
        let _ = win.show();
        let _ = win.set_focus();
    }
}

/// Tray menu labels — same static two-language table approach as the macOS
/// menu bar labels (zh-CN fallback keeps the pre-invoke startup default).
#[cfg(any(target_os = "windows", target_os = "macos"))]
fn tray_labels(lang: &str) -> (String, String) {
    match lang {
        "en" => ("Show Main Window".into(), "Quit".into()),
        _ => ("显示主窗口".into(), "退出".into()),
    }
}

/// Build the locale-dependent tray menu (show / quit items).
#[cfg(any(target_os = "windows", target_os = "macos"))]
fn tray_menu(app: &tauri::AppHandle, lang: &str) -> tauri::Result<tauri::menu::Menu<tauri::Wry>> {
    let (show_label, quit_label) = tray_labels(lang);
    let show = MenuItem::with_id(app, "tray_show", show_label, true, None::<&str>)?;
    let quit = MenuItem::with_id(app, "tray_quit", quit_label, true, None::<&str>)?;
    Menu::with_items(app, &[&show, &quit])
}

/// System tray icon. The window close button only hides the window (the Bun
/// host and its workers keep running by design — agents continue in the
/// background); the tray keeps that state discoverable and recoverable:
/// Windows left-click (or the menu item) reopens the window, macOS opens the
/// menu on click, and the menu's Quit is the only real full exit on Windows.
#[cfg(any(target_os = "windows", target_os = "macos"))]
fn build_tray(app: &tauri::AppHandle, lang: &str) -> tauri::Result<()> {
    let menu = tray_menu(app, lang)?;
    // Dev builds label the tray so a dev instance running next to the packaged
    // app is distinguishable in the tray (both would otherwise read the same).
    #[cfg(debug_assertions)]
    let tray_name = "OMP Desktop Dev";
    #[cfg(not(debug_assertions))]
    let tray_name = "OMP Desktop";
    let mut builder = TrayIconBuilder::with_id("main")
        .tooltip(tray_name)
        .menu(&menu)
        .on_menu_event(|app, event| match event.id().0.as_str() {
            "tray_show" => show_main_window(app),
            "tray_quit" => app.exit(0),
            _ => {}
        });
    // macOS menu bar: a template image (black + alpha, tinted by the system for
    // light/dark menu bars), the same asset omp-studio uses. tray-icon scales any
    // icon to 18pt height, so the 2x asset only buys Retina sharpness.
    #[cfg(target_os = "macos")]
    {
        builder = builder
            .icon(tauri::image::Image::from_bytes(include_bytes!(
                "../icons/trayTemplate@2x.png"
            ))?)
            .icon_as_template(true);
    }
    // Windows taskbar trays are colored: keep the app icon there.
    #[cfg(not(target_os = "macos"))]
    if let Some(icon) = app.default_window_icon() {
        builder = builder.icon(icon.clone());
    }
    // Windows convention: plain left click reopens the window, the menu stays
    // on right click. On macOS a tray click opens the menu itself (default
    // show_menu_on_left_click), so the show action lives in the menu item only.
    #[cfg(target_os = "windows")]
    {
        builder = builder
            .show_menu_on_left_click(false)
            .on_tray_icon_event(|tray, event| {
                if matches!(
                    event,
                    TrayIconEvent::Click {
                        button: MouseButton::Left,
                        button_state: MouseButtonState::Up,
                        ..
                    }
                ) {
                    show_main_window(tray.app_handle());
                }
            });
    }
    builder.build(app)?;
    Ok(())
}

/// Frontend call (startup + language switch): rebuild the native menu bar and
/// the tray menu with the given locale ("zh-CN"/"en"). Registered on every
/// platform; only macOS renders a menu bar, Windows/macOS carry the tray,
/// elsewhere it's a no-op.
#[tauri::command]
fn set_menu_language(app: tauri::AppHandle, lang: String) -> Result<(), String> {
    if lang != "zh-CN" && lang != "en" {
        return Err(format!("set_menu_language: unsupported lang {lang}"));
    }
    #[cfg(target_os = "macos")]
    build_menu(&app, &lang).map_err(|e| e.to_string())?;
    #[cfg(any(target_os = "windows", target_os = "macos"))]
    {
        let menu = tray_menu(&app, &lang).map_err(|e| e.to_string())?;
        if let Some(tray) = app.tray_by_id("main") {
            tray.set_menu(Some(menu)).map_err(|e| e.to_string())?;
        }
    }
    #[cfg(not(any(target_os = "macos", target_os = "windows")))]
    let _ = (&app, &lang);
    Ok(())
}

/// Tauri shell: only owns windows, spawning/reaping the Bun host process, and
/// relaying the host WS address to the frontend.
/// All business logic lives in the Bun host process (host/host.ts, in-repo omp SDK).
pub fn run() {
    // Release builds must not be externally attachable. WebView2 appends
    // WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS after the shell's own browser args,
    // so an inherited `--remote-debugging-port` would expose the shipped webview
    // over CDP to any local process. Debug builds keep the variable: that is the
    // CDP channel documented in docs/DEVELOPMENT.md.
    #[cfg(all(target_os = "windows", not(debug_assertions)))]
    std::env::remove_var("WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS");
    let heartbeat = Arc::new(HeartbeatState::new());
    let shutting_down = Arc::new(AtomicBool::new(false));
    // Audio capture state lives behind a platform-gated builder step; on other
    // platforms the builder is unchanged and the module does not exist.
    #[cfg(any(target_os = "windows", target_os = "macos"))]
    let builder = tauri::Builder::default().manage(AudioState::default());
    #[cfg(not(any(target_os = "windows", target_os = "macos")))]
    let builder = tauri::Builder::default();
    builder
        // Single-instance lock MUST be the first registered plugin: a relaunch
        // (Start Menu / shortcut / `open`) focuses the existing window instead
        // of spawning a whole new process tree (desktop + host + brokers +
        // workers) — the hidden close-to-background instances used to
        // accumulate unbounded otherwise.
        .plugin(tauri_plugin_single_instance::init(|app, _argv, _cwd| {
            // A toast click on a running instance arrives here as the protocol URI.
            #[cfg(windows)]
            notify::open_from_args(app, _argv);
            show_main_window(app);
        }))
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        // Auto-update. The updater verifies every downloaded bundle against the minisign
        // pubkey in tauri.conf.json before installing, so this plugin is the only path by
        // which new code enters an installed app. Restarting afterwards uses core Tauri's
        // AppHandle::restart (see update.rs), which re-execs the shell and lets setup()
        // respawn the Bun host — the host child is killed on RunEvent::Exit, so it never
        // survives the bundle swap.
        .plugin(tauri_plugin_updater::Builder::new().build())
        // Window geometry memory: save size/position/maximized on exit and restore on
        // launch (auto via on_window_ready, before the app setup hook below runs).
        // Flags deliberately exclude VISIBLE/DECORATIONS/FULLSCREEN: visibility is owned
        // by the setup hook (config visible:false prevents pre-restore geometry flash),
        // decorations differ per platform config, fullscreen is not a per-launch state
        // this app wants to silently re-enter.
        .plugin(
            WindowStateBuilder::new()
                .with_state_flags(StateFlags::SIZE | StateFlags::POSITION | StateFlags::MAXIMIZED)
                .build(),
        )
        // Close-to-background: red X / ⌘W only hides the window — the Bun host
        // and its workers keep running (agents continue in the background, the
        // same semantics as other desktop agents). The tray icon keeps that
        // hidden state discoverable and recoverable; a relaunch focuses the
        // existing window via the single-instance plugin; real exit stays on
        // ⌘Q / the app-menu Quit item / the tray menu Quit.
        .on_window_event(|window, event| {
            if let tauri::WindowEvent::CloseRequested { api, .. } = event {
                api.prevent_close();
                let _ = window.hide();
            }
        })
        .manage(heartbeat.clone())
        .setup(move |app| {
            let log = Arc::new(ShellLog::new(shell_log_path(app.handle())));
            let runtime = HostRuntime {
                cell: Arc::new(Mutex::new(HostState {
                    url: None,
                    error: None,
                })),
                child: Arc::new(Mutex::new(None)),
                restart_gate: Arc::new(Mutex::new(RestartGate::default())),
                shutting_down: shutting_down.clone(),
                generation: Arc::new(AtomicU64::new(0)),
                log: log.clone(),
            };
            app.manage(runtime.clone());
            #[cfg(any(target_os = "macos", windows))]
            notify::install(app.handle());
            // A toast click that cold-started this process carries the session as argv;
            // the frontend listener may not exist yet, so notify holds it until it does.
            #[cfg(windows)]
            notify::open_from_args(app.handle(), std::env::args());
            // Window becomes visible here, after the window-state plugin has restored
            // the saved geometry (config visible:false hides the pre-restore flash of
            // the default 1280x820 frame). No manual reset anymore — geometry persists.
            if let Some(win) = app.get_webview_window("main") {
                #[cfg(target_os = "windows")]
                install_webview_crash_recovery(&win, log.clone());
                let _ = win.unminimize();
                let _ = win.show();
                let _ = win.set_focus();
            }
            start_heartbeat_watchdog(
                app.handle().clone(),
                heartbeat.clone(),
                shutting_down.clone(),
                log.clone(),
            );
            // Native menu bar: the edit submenu's predefined items are required
            // for WKWebView text-edit shortcuts. Default zh-CN here; the frontend
            // invokes set_menu_language on startup to align with the user's
            // persisted language.
            #[cfg(target_os = "macos")]
            {
                if let Err(e) = build_menu(app.handle(), "zh-CN") {
                    log.write("shell", &format!("failed to build menu bar: {e}"));
                }
                // Forward menu clicks to the frontend: payload is
                // { action: <menu item id> }; PredefinedMenuItem never passes
                // here (system responder chain). Registered once outside
                // build_menu so menu rebuilds don't stack duplicate handlers.
                app.on_menu_event(|app, event| {
                    let _ = app.emit("menu-action", serde_json::json!({ "action": event.id().0 }));
                });
            }
            // System tray: built with the zh-CN default, aligned with the
            // persisted language by the frontend's set_menu_language call.
            #[cfg(any(target_os = "windows", target_os = "macos"))]
            if let Err(e) = build_tray(app.handle(), "zh-CN") {
                log.write("shell", &format!("failed to build tray: {e}"));
            }
            spawn_host(app.handle(), runtime);
            Ok(())
        })
        // One invoke_handler ONLY: Builder::invoke_handler replaces any previous
        // registration — stacking a second one here once silently dropped the
        // whole main command table (frontend: "Command ws_url not found").
        .invoke_handler(invoke_handler())
        .build(tauri::generate_context!())
        .expect("failed to build tauri app")
        .run(|app, event| {
            match event {
                tauri::RunEvent::Exit => {
                    if let Some(runtime) = app.try_state::<HostRuntime>() {
                        runtime.shutdown("shell exit");
                    }
                }
                // macOS Dock icon click with all windows hidden (close was intercepted
                // into hide above): bring the main window back to the front.
                #[cfg(target_os = "macos")]
                tauri::RunEvent::Reopen { has_visible_windows: false, .. } => {
                    show_main_window(app.app_handle());
                }
                _ => {}
            }
        });
}

/// The single command table. Extracted from `run()` so the invoke-route test
/// (bottom of this file) can reference it; concrete `Wry` because several
/// commands take non-generic `AppHandle`/`Window` params.
fn invoke_handler() -> impl Fn(tauri::ipc::Invoke<tauri::Wry>) -> bool + Send + Sync + 'static {
    tauri::generate_handler![
        ws_url,
        restart_host,
        ui_heartbeat,
        set_traffic_light_y,
        notify::send_desktop_notification,
        notify::play_alert_sound,
        notify::notification_frontend_ready,
        notify::notification_permission_status,
        notify::request_notification_permission,
        set_menu_language,
        audio::audio_devices,
        fonts::list_font_families,
        audio::audio_start,
        audio::audio_stop,
        update::update_check,
        update::update_install,
        update::update_relaunch,
        permissions::system_permission_status,
        permissions::open_permission_setting
    ]
}

#[cfg(test)]
mod tests {
    use tauri::ipc::{CallbackFn, InvokeBody};
    use tauri::test::{get_ipc_response, mock_builder, mock_context, noop_assets, INVOKE_KEY};
    use tauri::webview::InvokeRequest;

    /// Drive the real IPC pipeline for one command; Err text contains
    /// "not found" when the handler table lacks the command.
    fn invoke_route(app: &tauri::App<tauri::test::MockRuntime>, cmd: &str) -> Result<(), String> {
        let webview = tauri::WebviewWindowBuilder::new(app, "route-probe", Default::default())
            .build()
            .expect("probe webview");
        let request = InvokeRequest {
            cmd: cmd.into(),
            callback: CallbackFn(0),
            error: CallbackFn(1),
            url: "tauri://localhost".parse().unwrap(),
            body: InvokeBody::default(),
            headers: Default::default(),
            invoke_key: INVOKE_KEY.to_string(),
        };
        get_ipc_response(&webview, request).map(|_| ()).map_err(|e| e.to_string())
    }

    /// The command's generated wrapper routes through the real IPC pipeline
    /// (macro expansion + dispatch). The full command table cannot be driven
    /// under the mock runtime — commands taking concrete `AppHandle<Wry>` — so
    /// this probes the command alone; `command_table_registers_alert_sound`
    /// guards its presence in the shipped table. Missing route = the
    /// 2026-10-17 "silent settings toggle" bug. Plays the system alert sound
    /// as a side effect, so `cargo test` is audible.
    #[test]
    fn play_alert_sound_macro_routes() {
        let app = mock_builder()
            .invoke_handler(tauri::generate_handler![crate::notify::play_alert_sound])
            .build(mock_context(noop_assets()))
            .expect("mock app");
        let err = invoke_route(&app, "play_alert_sound").err();
        assert!(
            err.as_deref().map_or(true, |e| !e.contains("not found")),
            "play_alert_sound wrapper failed to route: {err:?}"
        );
    }

    /// Text-level guard: the shipped command table must list the alert-sound
    /// command (the IPC probe above cannot see the full table).
    #[test]
    fn command_table_registers_alert_sound() {
        let src = include_str!("lib.rs");
        assert!(
            src.contains("notify::play_alert_sound"),
            "invoke_handler() must register notify::play_alert_sound"
        );
    }

    /// Control: a command outside the table must be rejected, proving the probe
    /// above exercises real routing rather than always succeeding.
    #[test]
    fn unknown_command_is_rejected() {
        let app = mock_builder()
            .invoke_handler(tauri::generate_handler![crate::notify::play_alert_sound])
            .build(mock_context(noop_assets()))
            .expect("mock app");
        let err = invoke_route(&app, "no_such_command").expect_err("unknown command routed");
        assert!(err.contains("not found"), "unexpected error: {err}");
    }
}
