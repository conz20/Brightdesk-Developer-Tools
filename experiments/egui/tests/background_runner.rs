use std::sync::mpsc;
use std::time::Duration;

use brightdesk_egui_experiment::bridge::ToolRunResult;
use brightdesk_egui_experiment::runner::spawn_tool_run;
use eframe::egui::Context;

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
