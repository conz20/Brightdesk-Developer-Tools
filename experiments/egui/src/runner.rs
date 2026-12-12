//! Background execution for native Developer Tools commands.

use std::io;
use std::sync::mpsc::{self, Receiver};
use std::thread;

use eframe::egui::Context;

use crate::bridge::ToolRunResult;

/// Start a command without blocking the UI and return its result receiver.
pub fn spawn_tool_run(
    _context: Context,
    tool_id: &'static str,
    task: impl FnOnce() -> ToolRunResult + Send + 'static,
) -> io::Result<Receiver<ToolRunResult>> {
    let (sender, receiver) = mpsc::channel();

    thread::Builder::new()
        .name(format!("brightdesk-tool-{tool_id}"))
        .spawn(move || {
            let result = task();
            let _ = sender.send(result);
        })?;

    Ok(receiver)
}

#[cfg(test)]
mod tests {
    use std::sync::mpsc;
    use std::time::Duration;

    use eframe::egui::Context;

    use crate::bridge::ToolRunResult;

    use super::spawn_tool_run;

    #[test]
    fn completed_tool_requests_a_window_repaint() {
        let context = Context::default();
        let (repaint_sender, repaint_receiver) = mpsc::channel();

        context.set_request_repaint_callback(move |_| {
            let _ = repaint_sender.send(());
        });

        let result_receiver = spawn_tool_run(context, "repaint-test", || ToolRunResult {
            tool_id: "repaint-test",
            success: true,
            status: "Completed".to_owned(),
            output: "test result".to_owned(),
        })
        .expect("background task should start");

        let result = result_receiver
            .recv_timeout(Duration::from_secs(2))
            .expect("background task should return a result");

        assert_eq!(result.output, "test result");
        repaint_receiver
            .recv_timeout(Duration::from_secs(2))
            .expect("completed task should wake the egui window");
    }
}
