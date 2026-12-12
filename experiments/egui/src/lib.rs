//! Shared components and local sample data for the Brightdesk egui interface.

pub mod app;
pub mod bridge;
pub mod catalog;
pub mod runner;

use eframe::egui;

/// A static example row shown by the local demonstration.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct SampleRepository {
    /// Example repository name.
    pub name: &'static str,
    /// Short explanation of the example repository's role.
    pub description: &'static str,
}

/// Fixed, illustrative records. These are not fetched from GitHub.
pub const SAMPLE_REPOSITORIES: [SampleRepository; 6] = [
    SampleRepository {
        name: "Brightdesk-Engine",
        description: "Local Rust language and native foundations, including spelling support.",
    },
    SampleRepository {
        name: "Brightdesk-Design-System",
        description: "Shared Brightdesk visual foundation and interface standards.",
    },
    SampleRepository {
        name: "Brightdesk-Fonts",
        description: "Font provenance, licence records and approved font resources.",
    },
    SampleRepository {
        name: "Brightdesk-Common-Libs",
        description: "Small shared language-native libraries with tested contracts.",
    },
    SampleRepository {
        name: "Brightdesk-Release-Tools",
        description: "Release artifact inventories, checksums and verification.",
    },
    SampleRepository {
        name: "Brightdesk-Assets",
        description: "Original approved artwork, provenance and integrity records.",
    },
];

/// State for the accessible component demonstration.
#[derive(Debug, Clone, PartialEq)]
pub struct AccessibilityDemoState {
    /// User-entered local filter text.
    pub filter: String,
    /// Whether optional sample controls are visible.
    pub show_optional_controls: bool,
    /// Demonstration-only slider value.
    pub progress: f32,
}

impl Default for AccessibilityDemoState {
    fn default() -> Self {
        Self {
            filter: String::new(),
            show_optional_controls: true,
            progress: 0.65,
        }
    }
}

/// Draw the same labelled component panel used by the native app and its UI tests.
///
/// The text field is explicitly linked to its visible label with
/// `Response::labelled_by`. Built-in egui controls provide AccessKit roles and
/// names through their normal widget APIs. The reset button changes only the
/// in-memory demonstration state.
pub fn show_accessibility_controls(ui: &mut egui::Ui, state: &mut AccessibilityDemoState) {
    ui.group(|ui| {
        ui.heading("Accessible controls");

        let filter_label = ui.label("Filter sample repositories");
        ui.add(
            egui::TextEdit::singleline(&mut state.filter)
                .hint_text("Search by repository or description")
                .desired_width(360.0),
        )
        .labelled_by(filter_label.id);

        let matching_repositories =
            filter_sample_repositories(&SAMPLE_REPOSITORIES, &state.filter);
        ui.add_space(6.0);
        ui.label(format!(
            "{} sample repositories",
            matching_repositories.len()
        ));
        if matching_repositories.is_empty() {
            ui.label("No sample repositories match.");
        } else {
            for repository in matching_repositories {
                ui.group(|ui| {
                    ui.label(repository.name);
                    ui.label(repository.description);
                });
            }
        }

        ui.checkbox(&mut state.show_optional_controls, "Show optional controls");

        if state.show_optional_controls {
            ui.add(egui::Slider::new(&mut state.progress, 0.0..=1.0).text("Illustrative progress"));
            ui.add(
                egui::ProgressBar::new(state.progress)
                    .show_percentage()
                    .text("Sample value, not a build status"),
            );
        }

        if ui.button("Reset demonstration controls").clicked() {
            *state = AccessibilityDemoState::default();
        }
    });
}

/// Return sample records whose name or description contains the search text.
///
/// Matching is case-insensitive for the ASCII-only sample catalogue. Surrounding
/// whitespace is ignored. An empty search returns every supplied record.
pub fn filter_sample_repositories<'a>(
    repositories: &'a [SampleRepository],
    query: &str,
) -> Vec<&'a SampleRepository> {
    let needle = query.trim().to_ascii_lowercase();

    if needle.is_empty() {
        return repositories.iter().collect();
    }

    repositories
        .iter()
        .filter(|repository| {
            repository.name.to_ascii_lowercase().contains(&needle)
                || repository
                    .description
                    .to_ascii_lowercase()
                    .contains(&needle)
        })
        .collect()
}
