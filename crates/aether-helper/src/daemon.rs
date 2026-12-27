//! Long-running privileged service (macOS launchd daemon / Linux systemd
//! service), so TUN mode does not ask for the administrator password on every
//! connect.
//!
//! `install` (run once, elevated) copies this helper and Xray into a
//! root-owned directory and registers the service. The daemon listens on a
//! socket in `/var/run` or `/run` (only root can create files there, so it
//! cannot be spoofed), serves only the uid that installed it, and runs one
//! session per connection — the session ends when the app disconnects or
//! quits.

use std::os::unix::fs::PermissionsExt;
use std::path::Path;
use std::time::Duration;

use aether_core::helper_proto::{AppMsg, HelperMsg, DAEMON_DIR, DAEMON_SOCKET};
use anyhow::{bail, Context, Result};
use tokio::io::{AsyncBufReadExt, BufReader};
use tokio::net::{UnixListener, UnixStream};

use crate::dns;
use crate::session::{send, supervise, Params};

#[cfg(target_os = "macos")]
const STATE_DIR: &str = "/Library/Application Support/app.aether.vpn.helper";
#[cfg(target_os = "linux")]
const STATE_DIR: &str = "/var/lib/aether-vpn/helper";
const VERSION: &str = env!("CARGO_PKG_VERSION");

pub fn uid_arg(mut args: impl Iterator<Item = String>) -> Result<u32> {
    match (args.next().as_deref(), args.next()) {
        (Some("--uid"), Some(uid)) => uid.parse().context("--uid must be a number"),
        _ => bail!("expected --uid <uid>"),
    }
}

fn require_root() -> Result<()> {
    // SAFETY: plain syscall.
    if unsafe { libc::geteuid() } != 0 {
        bail!("must run as root");
    }
    Ok(())
}

pub async fn serve(uid: u32) -> Result<()> {
    require_root()?;
    std::fs::create_dir_all(STATE_DIR)?;
    make_root_owned(Path::new(STATE_DIR), 0o700)?;
    // A previous instance may have been killed mid-session.
    dns::restore_stale(Path::new(STATE_DIR));

    let _ = std::fs::remove_file(DAEMON_SOCKET);
    let listener = UnixListener::bind(DAEMON_SOCKET).context("binding daemon socket")?;
    // Anyone may connect; the peer uid is checked per connection.
    std::fs::set_permissions(DAEMON_SOCKET, std::fs::Permissions::from_mode(0o666))?;
    eprintln!("aether-helper daemon {VERSION} serving uid {uid}");

    loop {
        let stream = match listener.accept().await {
            Ok((s, _)) => s,
            Err(e) => {
                eprintln!("accept: {e}");
                tokio::time::sleep(Duration::from_millis(200)).await;
                continue;
            }
        };
        match stream.peer_cred().map(|c| c.uid()) {
            Ok(peer) if peer == uid || peer == 0 => {}
            Ok(peer) => {
                eprintln!("rejected connection from uid {peer}");
                continue;
            }
            // the peer already hung up (Aether's "is the service up?" probe)
            Err(_) => continue,
        }
        // One session at a time: a second app instance waits its turn.
        if let Err(e) = handle(stream).await {
            eprintln!("session: {e:#}");
        }
        dns::restore(Path::new(STATE_DIR));
    }
}

async fn handle(stream: UnixStream) -> Result<()> {
    let (rx, mut tx) = stream.into_split();
    send(&mut tx, &HelperMsg::Daemon { version: VERSION.into() }).await?;
    let mut lines = BufReader::new(rx).lines();
    let first = match tokio::time::timeout(Duration::from_secs(30), lines.next_line()).await {
        Ok(Ok(Some(line))) => line,
        _ => return Ok(()), // probe connection or idle client
    };
    let Ok(AppMsg::Start { config, assets, ipv6 }) = serde_json::from_str::<AppMsg>(&first) else {
        return Ok(());
    };
    let params = Params { config, assets: assets.into(), state_dir: STATE_DIR.into(), ipv6 };
    let result = supervise(&params, lines, &mut tx).await;
    if let Err(e) = &result {
        let _ = send(&mut tx, &HelperMsg::Exited { code: None, error: Some(format!("{e:#}")) }).await;
    }
    result
}

/// `std::fs::copy` may clone the source's owner, so ownership is set
/// explicitly: anything root executes must not be writable by the user.
fn make_root_owned(path: &Path, mode: u32) -> Result<()> {
    use std::os::unix::ffi::OsStrExt;
    let c = std::ffi::CString::new(path.as_os_str().as_bytes())?;
    // SAFETY: valid NUL-terminated path; uid/gid 0 = root.
    if unsafe { libc::chown(c.as_ptr(), 0, 0) } != 0 {
        bail!("chown {}: {}", path.display(), std::io::Error::last_os_error());
    }
    std::fs::set_permissions(path, std::fs::Permissions::from_mode(mode))?;
    Ok(())
}

#[cfg(target_os = "macos")]
fn launchctl(args: &[&str]) -> Result<()> {
    let out = std::process::Command::new("/bin/launchctl").args(args).output()?;
    if !out.status.success() {
        bail!("launchctl {}: {}", args.join(" "), String::from_utf8_lossy(&out.stderr).trim());
    }
    Ok(())
}

#[cfg(target_os = "macos")]
fn plist(uid: u32) -> String {
    use aether_core::helper_proto::DAEMON_LABEL;
    format!(
        r#"<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key><string>{DAEMON_LABEL}</string>
  <key>ProgramArguments</key>
  <array>
    <string>{DAEMON_DIR}/aether-helper</string>
    <string>daemon</string>
    <string>--uid</string>
    <string>{uid}</string>
  </array>
  <key>RunAtLoad</key><true/>
  <key>KeepAlive</key><true/>
  <key>StandardErrorPath</key><string>/Library/Logs/aether-helper.log</string>
</dict>
</plist>
"#
    )
}

#[cfg(target_os = "linux")]
fn systemd_unit(uid: u32) -> String {
    format!(
        r#"[Unit]
Description=Aether VPN privileged helper
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
ExecStart={DAEMON_DIR}/aether-helper daemon --uid {uid}
Restart=on-failure
RestartSec=1

[Install]
WantedBy=multi-user.target
"#
    )
}

#[cfg(target_os = "linux")]
fn systemctl(args: &[&str]) -> Result<()> {
    let out = std::process::Command::new("systemctl")
        .args(args)
        .output()
        .with_context(|| format!("running systemctl {}", args.join(" ")))?;
    if !out.status.success() {
        bail!(
            "systemctl {}: {}",
            args.join(" "),
            String::from_utf8_lossy(&out.stderr).trim()
        );
    }
    Ok(())
}

/// Copies helper + Xray into a root-owned directory and (re)starts the daemon.
pub fn install(uid: u32) -> Result<()> {
    require_root()?;
    let exe = std::env::current_exe()?.canonicalize()?;
    let src = exe.parent().context("helper has no parent directory")?;
    let dir = Path::new(DAEMON_DIR);
    std::fs::create_dir_all(dir)?;
    make_root_owned(dir, 0o755)?;
    for name in ["aether-helper", "xray"] {
        let from = src.join(name);
        let tmp = dir.join(format!("{name}.new"));
        // copy-then-rename: the running daemon keeps its old inode
        let _ = std::fs::remove_file(&tmp);
        std::fs::copy(&from, &tmp).with_context(|| format!("copying {}", from.display()))?;
        make_root_owned(&tmp, 0o755)?;
        std::fs::rename(&tmp, dir.join(name))?;
    }

    #[cfg(target_os = "macos")]
    {
        use aether_core::helper_proto::{DAEMON_LABEL, DAEMON_PLIST};
        std::fs::write(DAEMON_PLIST, plist(uid))?;
        make_root_owned(Path::new(DAEMON_PLIST), 0o644)?;

        let _ = launchctl(&["bootout", &format!("system/{DAEMON_LABEL}")]);
        // bootout is asynchronous; retry bootstrap briefly
        let mut last = Ok(());
        for _ in 0..20 {
            last = launchctl(&["bootstrap", "system", DAEMON_PLIST]);
            if last.is_ok() {
                break;
            }
            std::thread::sleep(Duration::from_millis(250));
        }
        last
    }

    #[cfg(target_os = "linux")]
    {
        use aether_core::helper_proto::{DAEMON_LABEL, DAEMON_UNIT};
        let tmp = format!("{DAEMON_UNIT}.new");
        std::fs::write(&tmp, systemd_unit(uid))?;
        make_root_owned(Path::new(&tmp), 0o644)?;
        std::fs::rename(&tmp, DAEMON_UNIT)?;

        systemctl(&["daemon-reload"])?;
        systemctl(&["enable", DAEMON_LABEL])?;
        systemctl(&["restart", DAEMON_LABEL])?;
        Ok(())
    }

    #[cfg(not(any(target_os = "macos", target_os = "linux")))]
    {
        bail!("the background service is only available on macOS and Linux")
    }
}

pub fn uninstall() -> Result<()> {
    require_root()?;

    #[cfg(target_os = "macos")]
    {
        use aether_core::helper_proto::{DAEMON_LABEL, DAEMON_PLIST};
        let _ = launchctl(&["bootout", &format!("system/{DAEMON_LABEL}")]);
        let _ = std::fs::remove_file(DAEMON_PLIST);
    }

    #[cfg(target_os = "linux")]
    {
        use aether_core::helper_proto::{DAEMON_LABEL, DAEMON_UNIT};
        let _ = systemctl(&["disable", "--now", DAEMON_LABEL]);
        let _ = std::fs::remove_file(DAEMON_UNIT);
        let _ = systemctl(&["daemon-reload"]);
    }

    let _ = std::fs::remove_file(DAEMON_SOCKET);
    let _ = std::fs::remove_dir_all(DAEMON_DIR);
    let _ = std::fs::remove_dir_all(STATE_DIR);
    #[cfg(target_os = "linux")]
    let _ = std::fs::remove_dir("/var/lib/aether-vpn");
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[cfg(target_os = "macos")]
    #[test]
    fn plist_runs_root_owned_copy() {
        let p = plist(501);
        assert!(p.contains("<string>/Library/PrivilegedHelperTools/app.aether.vpn/aether-helper</string>"));
        assert!(p.contains("<string>--uid</string>\n    <string>501</string>"));
    }

    #[cfg(target_os = "linux")]
    #[test]
    fn unit_runs_root_owned_copy() {
        let u = systemd_unit(1000);
        assert!(u.contains("ExecStart=/usr/lib/aether-vpn/aether-helper daemon --uid 1000"));
        assert!(u.contains("WantedBy=multi-user.target"));
    }

    #[test]
    fn uid_argument() {
        assert_eq!(uid_arg(["--uid".to_string(), "501".to_string()].into_iter()).unwrap(), 501);
        assert!(uid_arg(std::iter::empty()).is_err());
    }
}
