#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use brightdesk_egui_experiment::{filter_sample_repositories, SAMPLE_REPOSITORIES};
use eframe::egui::{self, Color32, RichText};

fn main() -> eframe::Result {
    let options = eframe::NativeOptions {
        viewport: egui::ViewportBuilder::default()
            .with_inner_size([1080.0, 720.0])
            .with_min_inner_size([760.0, 560.0]),
        ..Default::default()
    };

    eframe::run_native(
        "Brightdesk | Developer Tools experiment",
        options,
        Box::new(|creation_context| {
            apply_brightdesk_theme(&creation_context.egui_ctx);
            Ok(Box::<ExperimentApp>::default())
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

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum Page {
    Overview,
    Repositories,
    Components,
}

impl Page {
    const ALL: [(Self, &'static str); 3] = [
        (Self::Overview, "Overview"),
        (Self::Repositories, "Repositories"),
        (Self::Components, "Components"),
    ];
}

struct ExperimentApp {
    page: Page,
    repository_filter: String,
    demo_progress: f32,
    show_optional_controls: bool,
    refresh_count: u32,
    message: String,
}

impl Default for ExperimentApp {
    fn default() -> Self {
        Self {
            page: Page::Overview,
            repository_filter: String::new(),
            demo_progress: 0.65,
            show_optional_controls: true,
            refresh_count: 0,
            message: "Ready. This window uses sample data only.".to_owned(),
        }
    }
}

impl eframe::App for ExperimentApp {
    fn ui(&mut self, ui: &mut egui::Ui, _frame: &mut eframe::Frame) {
        ui.add_space(12.0);
        ui.horizontal(|ui| {
            ui.heading(
                RichText::new("brightdesk")
                    .strong()
                    .color(Color32::from_rgb(95, 185, 229)),
            );
            ui.separator();
            ui.label(RichText::new("Developer Tools").strong());
            ui.with_layout(
                egui::Layout::right_to_left(egui::Align::Center),
                |ui| {
                    ui.label(
                        RichText::new("LOCAL PROOF OF CONCEPT · SAMPLE DATA")
                            .small()
                            .color(Color32::from_rgb(255, 204, 120)),
                    );
                },
            );
        });

        ui.separator();
        ui.horizontal(|ui| {
            for (page, label) in Page::ALL {
                if ui.selectable_label(self.page == page, label).clicked() {
                    self.page = page;
                }
            }
        });
        ui.separator();

        match self.page {
            Page::Overview => self.show_overview(ui),
            Page::Repositories => self.show_repositories(ui),
            Page::Components => self.show_components(ui),
        }

        ui.add_space(8.0);
        ui.separator();
        ui.horizontal(|ui| {
            ui.label(RichText::new(&self.message).small());
        });
        ui.label(
            RichText::new(
                "No GitHub requests · No customer files · No network access · No telemetry",
            )
            .small()
            .color(Color32::from_rgb(154, 171, 195)),
        );
    }
}

impl ExperimentApp {
    fn show_overview(&mut self, ui: &mut egui::Ui) {
        ui.heading("A small native interface experiment");
        ui.label("This window tests egui controls and rendering in a standalone Rust desktop app.");
        ui.add_space(12.0);

        ui.columns(3, |columns| {
            columns[0].group(|ui| {
                ui.label(RichText::new("29").size(28.0).strong());
                ui.label("Portfolio size reference");
                ui.label(RichText::new("Illustrative only").small());
            });
            columns[1].group(|ui| {
                ui.label(RichText::new("10").size(28.0).strong());
                ui.label("Customer products");
                ui.label(RichText::new("Fixed Brightdesk catalogue").small());
            });
            columns[2].group(|ui| {
                ui.label(RichText::new("Local").size(28.0).strong());
                ui.label("Execution mode");
                ui.label(RichText::new("No services connected").small());
            });
        });

        ui.add_space(12.0);
        ui.group(|ui| {
            ui.heading("Try a safe sample action");
            ui.label("The button changes only this window's temporary demonstration state.");
            if ui.button("Refresh sample view").clicked() {
                self.refresh_count = self.refresh_count.saturating_add(1);
                self.message = format!(
                    "Sample view refreshed {} time(s). No repositories were contacted.",
                    self.refresh_count
                );
            }
            ui.label(format!("Sample refresh count: {}", self.refresh_count));
        });

        ui.add_space(8.0);
        ui.label(
            RichText::new(
                "This is not a live portfolio dashboard and does not read repository state.",
            )
            .color(Color32::from_rgb(255, 204, 120)),
        );
    }

    fn show_repositories(&mut self, ui: &mut egui::Ui) {
        ui.heading("Example repository list");
        ui.label("These six rows are compiled into the demo. They are not fetched from GitHub.");
        ui.add_space(8.0);

        let filter_label = ui.label("Filter the sample list");
        ui.add(
            egui::TextEdit::singleline(&mut self.repository_filter)
                .hint_text("Search by repository or description")
                .desired_width(360.0),
        )
        .labelled_by(filter_label.id);

        let results =
            filter_sample_repositories(&SAMPLE_REPOSITORIES, &self.repository_filter);

        ui.add_space(8.0);
        ui.label(format!("{} example row(s)", results.len()));
        egui::Grid::new("sample-repositories")
            .striped(true)
            .show(ui, |ui| {
                ui.strong("Repository");
                ui.strong("Example purpose");
                ui.end_row();

                for repository in results {
                    ui.label(repository.name);
                    ui.label(repository.description);
                    ui.end_row();
                }
            });
    }

    fn show_components(&mut self, ui: &mut egui::Ui) {
        ui.heading("Component playground");
        ui.label("A few built-in egui controls, labelled for keyboard and assistive-technology use.");
        ui.add_space(8.0);

        ui.group(|ui| {
            ui.checkbox(
                &mut self.show_optional_controls,
                "Show optional controls",
            );

            if self.show_optional_controls {
                ui.add(
                    egui::Slider::new(&mut self.demo_progress, 0.0..=1.0)
                        .text("Illustrative progress"),
                );
                ui.add(
                    egui::ProgressBar::new(self.demo_progress)
                        .show_percentage()
                        .text("Sample value, not a build status"),
                );
            }
        });

        ui.add_space(8.0);
        if ui.button("Reset demonstration controls").clicked() {
            self.demo_progress = 0.65;
            self.show_optional_controls = true;
            self.message = "Demonstration controls reset. No external state changed.".to_owned();
        }
    }
}
