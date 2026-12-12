//! Native desktop interface for the Brightdesk Developer Tools CLI.

use std::sync::mpsc::{self, Receiver, TryRecvError};
use std::thread;

use eframe::egui::{self, Color32, RichText};

use crate::bridge::{CliBridge, ToolRunResult};
use crate::catalog::{find_tool, ToolAccess, TOOL_CATALOG, TOOL_CATEGORIES};
use crate::{show_accessibility_controls, AccessibilityDemoState};

pub fn run() -> eframe::Result {
    let options = eframe::NativeOptions {
        viewport: egui::ViewportBuilder::default()
            .with_inner_size([1180.0, 780.0])
            .with_min_inner_size([820.0, 600.0]),
        ..Default::default()
    };

    eframe::run_native(
        "Brightdesk Developer Tools",
        options,
        Box::new(|creation_context| {
            apply_brightdesk_theme(&creation_context.egui_ctx);
            Ok(Box::<DeveloperToolsApp>::default())
        }),
    )
}

fn apply_brightdesk_theme(context: &egui::Context) {
    let mut visuals = egui::Visuals::dark();
    visuals.panel_fill = Color32::from_rgb(13, 20, 38);
    visuals.window_fill = Color32::from_rgb(19, 28, 49);
    visuals.extreme_bg_color = Color32::from_rgb(9, 15, 29);
    visuals.faint_bg_color = Color32::from_rgb(24, 35, 57);
    visuals.selection.bg_fill = Color32::from_rgb(35, 105, 150);
    visuals.widgets.inactive.bg_fill = Color32::from_rgb(30, 43, 66);
    visuals.widgets.hovered.bg_fill = Color32::from_rgb(42, 63, 91);
    visuals.widgets.active.bg_fill = Color32::from_rgb(35, 105, 150);
    context.set_visuals(visuals);
}

struct DeveloperToolsApp {
    bridge: CliBridge,
    selected_tool_id: &'static str,
    show_accessibility: bool,
    accessibility: AccessibilityDemoState,
    pending: Option<Receiver<ToolRunResult>>,
    running_tool_id: Option<&'static str>,
    last_result: Option<ToolRunResult>,
}

impl Default for DeveloperToolsApp {
    fn default() -> Self {
        Self {
            bridge: CliBridge::from_environment(),
            selected_tool_id: "doctor",
            show_accessibility: false,
            accessibility: AccessibilityDemoState::default(),
            pending: None,
            running_tool_id: None,
            last_result: None,
        }
    }
}

impl DeveloperToolsApp {
    fn collect_finished_run(&mut self) {
        let received = self.pending.as_ref().map(|receiver| receiver.try_recv());
        match received {
            Some(Ok(result)) => {
                self.last_result = Some(result);
                self.pending = None;
                self.running_tool_id = None;
            }
            Some(Err(TryRecvError::Disconnected)) => {
                let tool_id = self.running_tool_id.unwrap_or(self.selected_tool_id);
                self.last_result = Some(ToolRunResult::failed(
                    tool_id,
                    "The background command stopped before it returned a result.",
                ));
                self.pending = None;
                self.running_tool_id = None;
            }
            Some(Err(TryRecvError::Empty)) | None => {}
        }
    }

    fn start_selected_tool(&mut self) {
        if self.pending.is_some() {
            return;
        }

        let Some(tool) = find_tool(self.selected_tool_id).copied() else {
            return;
        };

        let bridge = self.bridge.clone();
        let (sender, receiver) = mpsc::channel();
        let thread_name = format!("brightdesk-tool-{}", tool.id);

        match thread::Builder::new().name(thread_name).spawn(move || {
            let result = bridge.run(tool);
            let _ = sender.send(result);
        }) {
            Ok(_) => {
                self.pending = Some(receiver);
                self.running_tool_id = Some(tool.id);
                self.last_result = None;
            }
            Err(error) => {
                self.last_result = Some(ToolRunResult::failed(
                    tool.id,
                    format!("Could not start the background task: {error}"),
                ));
            }
        }
    }

    fn show_navigation(&mut self, ui: &mut egui::Ui) {
        ui.heading("Developer tools");
        ui.label(
            RichText::new("Choose an existing CLI tool. Nothing runs until you select Run.")
                .small()
                .color(Color32::from_rgb(166, 183, 207)),
        );
        ui.add_space(10.0);

        for category in TOOL_CATEGORIES {
            egui::CollapsingHeader::new(category)
                .default_open(true)
                .show(ui, |ui| {
                    for tool in TOOL_CATALOG.iter().filter(|tool| tool.category == category) {
                        if ui
                            .selectable_label(
                                !self.show_accessibility && self.selected_tool_id == tool.id,
                                tool.title,
                            )
                            .clicked()
                        {
                            self.selected_tool_id = tool.id;
                            self.show_accessibility = false;
                        }
                    }
                });
        }

        ui.separator();
        if ui
            .selectable_label(self.show_accessibility, "Accessibility preview")
            .clicked()
        {
            self.show_accessibility = true;
        }

        ui.with_layout(egui::Layout::bottom_up(egui::Align::Min), |ui| {
            ui.label(
                RichText::new("Internal engineering utility")
                    .small()
                    .color(Color32::from_rgb(166, 183, 207)),
            );
            ui.label(RichText::new("No separate GitHub client").small());
        });
    }

    fn show_selected_tool(&mut self, ui: &mut egui::Ui) {
        if self.show_accessibility {
            ui.heading("Accessibility preview");
            ui.label("A local component preview used by the shared AccessKit UI tests.");
            ui.label("Automated widget tests do not replace real screen-reader acceptance.");
            ui.add_space(12.0);
            egui::ScrollArea::vertical().show(ui, |ui| {
                show_accessibility_controls(ui, &mut self.accessibility);
            });
            return;
        }

        let Some(tool) = find_tool(self.selected_tool_id) else {
            ui.heading("Tool not found");
            ui.label("Choose a tool from the navigation panel.");
            return;
        };

        ui.heading(tool.title);
        ui.label(tool.description);
        ui.add_space(8.0);

        let access_label = match tool.access {
            ToolAccess::LocalOnly => "LOCAL ONLY",
            ToolAccess::GitHubReadOnly => "GITHUB · READ ONLY",
        };
        ui.label(
            RichText::new(access_label)
                .small()
                .strong()
                .color(Color32::from_rgb(120, 190, 225)),
        );
        ui.monospace(format!("brightdesk-dev {}", tool.cli_args.join(" ")));
        ui.separator();

        let is_running = self.pending.is_some();
        if ui
            .add_enabled(!is_running, egui::Button::new("Run this tool"))
            .clicked()
        {
            self.start_selected_tool();
        }

        if let Some(running_tool_id) = self.running_tool_id {
            if is_running && running_tool_id == tool.id {
                ui.horizontal(|ui| {
                    ui.spinner();
                    ui.label("Working in the background. The window remains responsive.");
                });
            }
        }

        if let Some(result) = self.last_result.as_mut() {
            if result.tool_id == tool.id {
                ui.add_space(8.0);
                ui.horizontal(|ui| {
                    let status_color = if result.success {
                        Color32::from_rgb(116, 205, 151)
                    } else {
                        Color32::from_rgb(245, 151, 133)
                    };
                    ui.label(RichText::new(&result.status).strong().color(status_color));
                    ui.label(RichText::new("Latest result").small());
                });
                egui::ScrollArea::both()
                    .auto_shrink([false, false])
                    .show(ui, |ui| {
                        ui.add(
                            egui::TextEdit::multiline(&mut result.output)
                                .font(egui::TextStyle::Monospace)
                                .desired_width(f32::INFINITY)
                                .desired_rows(24)
                                .interactive(false),
                        );
                    });
            }
        } else {
            ui.add_space(10.0);
            ui.weak("Run this tool to see its current result here.");
        }

        ui.add_space(8.0);
        ui.separator();
        ui.label(
            RichText::new(
                "The window calls the existing local Node.js CLI. GitHub data is read through its existing approved, read-only access path.",
            )
            .small()
            .color(Color32::from_rgb(166, 183, 207)),
        );
    }
}

impl eframe::App for DeveloperToolsApp {
    fn ui(&mut self, ui: &mut egui::Ui, _frame: &mut eframe::Frame) {
        self.collect_finished_run();

        egui::TopBottomPanel::top("application-header").show_inside(ui, |ui| {
            ui.horizontal(|ui| {
                ui.heading(
                    RichText::new("brightdesk")
                        .strong()
                        .color(Color32::from_rgb(95, 185, 229)),
                );
                ui.separator();
                ui.label(RichText::new("Developer Tools").strong());
                ui.with_layout(egui::Layout::right_to_left(egui::Align::Center), |ui| {
                    ui.label(
                        RichText::new("NATIVE DESKTOP · CONNECTED TO LOCAL CLI")
                            .small()
                            .color(Color32::from_rgb(166, 183, 207)),
                    );
                });
            });
        });

        egui::SidePanel::left("tool-navigation")
            .resizable(true)
            .default_width(245.0)
            .show_inside(ui, |ui| self.show_navigation(ui));

        egui::CentralPanel::default().show_inside(ui, |ui| {
            self.show_selected_tool(ui);
        });
    }
}
