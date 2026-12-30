//! Background execution for native Developer Tools commands.

use std::io;
use std::sync::mpsc::{self, Receiver};
use std::thread;

use eframe::egui::Context;

use crate::bridge::ToolRunResult;

/// Start a command without blocking the UI and wake the window when it completes.
pub fn spawn_tool_run(
    context: Context,
    tool_id: &'static str,
    task: impl FnOnce() -> ToolRunResult + Send + 'static,
) -> io::Result<Receiver<ToolRunResult>> {
    let (sender, receiver) = mpsc::channel();

    thread::Builder::new()
        .name(format!("brightdesk-tool-{tool_id}"))
        .spawn(move || {
            let result = task();
            let _ = sender.send(result);
            context.request_repaint();
        })?;

    Ok(receiver)
}
