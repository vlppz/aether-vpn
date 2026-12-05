//! Live "real delay" of the active tunnel: a small request through its SOCKS
//! port every few seconds, emitted as the `ping` event for the home graph.

use std::time::{Duration, Instant};

use serde::Serialize;
use tauri::{AppHandle, Emitter, Manager};
use tokio::task::JoinHandle;

use crate::latency;
use crate::state::AppState;

const INTERVAL: Duration = Duration::from_secs(5);

/// Mirrors `PingTick` in ui/src/lib/types.ts. `ms` is absent when a probe failed.
#[derive(Debug, Clone, Copy, Serialize)]
pub struct PingTick {
    pub ms: Option<u64>,
}

/// Nobody is looking at the graph while the window is hidden or minimised.
fn window_visible(app: &AppHandle) -> bool {
    if app.state::<AppState>().shutting_down.load(std::sync::atomic::Ordering::SeqCst) {
        return false;
    }
    app.get_webview_window("main")
        .is_some_and(|w| w.is_visible().unwrap_or(true) && !w.is_minimized().unwrap_or(false))
}

pub fn spawn(app: AppHandle, socks_port: u16) -> JoinHandle<()> {
    tokio::spawn(async move {
        let mut client: Option<reqwest::Client> = None;
        let mut last: Option<Instant> = None;
        // A short tick so a probe follows within a second of the window reappearing.
        let mut tick = tokio::time::interval(Duration::from_secs(1));
        tick.set_missed_tick_behavior(tokio::time::MissedTickBehavior::Skip);
        loop {
            tick.tick().await;
            if last.is_some_and(|t| t.elapsed() < INTERVAL) || !window_visible(&app) {
                continue;
            }
            let ms = match &client {
                Some(c) => latency::probe(c).await.ok(),
                None => match latency::probe_client(socks_port) {
                    Ok(c) => {
                        // the first request pays for the handshakes; time the next one
                        let _ = latency::probe(&c).await;
                        let ms = latency::probe(&c).await.ok();
                        client = Some(c);
                        ms
                    }
                    Err(_) => None,
                },
            };
            if ms.is_none() {
                client = None; // start from a fresh connection next time
            }
            last = Some(Instant::now());
            let _ = app.emit("ping", PingTick { ms });
        }
    })
}
