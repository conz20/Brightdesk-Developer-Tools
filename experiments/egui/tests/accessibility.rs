use brightdesk_egui_experiment::{
    AccessibilityDemoState, SAMPLE_REPOSITORIES, filter_sample_repositories,
    show_accessibility_controls,
};
use eframe::egui::Role;
use egui_kittest::{Harness, kittest::Queryable};

#[test]
fn all_interactive_controls_have_accessible_names() {
    // Harness enables AccessKit and its accessibility check by default.
    // A missing accessible name on an interactive widget fails this test.
    let _harness = Harness::new_ui_state(
        show_accessibility_controls,
        AccessibilityDemoState::default(),
    );
}

#[test]
fn text_field_is_exposed_as_a_named_text_input() {
    let harness = Harness::new_ui_state(
        show_accessibility_controls,
        AccessibilityDemoState::default(),
    );

    let _filter = harness.get_by_role_and_label(Role::TextInput, "Filter sample repositories");
}

#[test]
fn slider_is_exposed_with_its_accessible_name() {
    let harness = Harness::new_ui_state(
        show_accessibility_controls,
        AccessibilityDemoState::default(),
    );

    let _slider = harness.get_by_role_and_label(Role::Slider, "Illustrative progress");
}

#[test]
fn progress_indicator_is_exposed_with_its_accessible_name() {
    let harness = Harness::new_ui_state(
        show_accessibility_controls,
        AccessibilityDemoState::default(),
    );

    let _progress =
        harness.get_by_role_and_label(Role::ProgressIndicator, "Sample value, not a build status");
}

#[test]
fn checkbox_is_exposed_with_its_accessible_name() {
    let harness = Harness::new_ui_state(
        show_accessibility_controls,
        AccessibilityDemoState::default(),
    );

    let _checkbox = harness.get_by_role_and_label(Role::CheckBox, "Show optional controls");
}

#[test]
fn reset_button_is_exposed_with_its_accessible_name() {
    let harness = Harness::new_ui_state(
        show_accessibility_controls,
        AccessibilityDemoState::default(),
    );

    let _reset = harness.get_by_role_and_label(Role::Button, "Reset demonstration controls");
}

#[test]
fn sample_repository_filter_matches_names_and_descriptions_case_insensitively() {
    let by_name = filter_sample_repositories(&SAMPLE_REPOSITORIES, " FONTS ");
    assert_eq!(by_name.len(), 1);
    assert_eq!(by_name[0].name, "Brightdesk-Fonts");

    let by_description = filter_sample_repositories(&SAMPLE_REPOSITORIES, "SPELLING SUPPORT");
    assert_eq!(by_description.len(), 1);
    assert_eq!(by_description[0].name, "Brightdesk-Engine");

    let no_matches = filter_sample_repositories(&SAMPLE_REPOSITORIES, "not-a-repository");
    assert!(no_matches.is_empty());
}

#[test]
fn accessibility_preview_displays_matching_sample_repository_rows() {
    let mut initial = AccessibilityDemoState::default();
    initial.filter = "fonts".to_owned();

    let harness = Harness::new_ui_state(show_accessibility_controls, initial);

    let _matching_repository = harness.get_by_role_and_label(Role::Label, "Brightdesk-Fonts");
}

#[test]
fn checkbox_can_be_found_and_toggled_by_its_accessible_name() {
    let mut harness = Harness::new_ui_state(
        show_accessibility_controls,
        AccessibilityDemoState::default(),
    );

    assert!(harness.state().show_optional_controls);

    harness
        .get_by_role_and_label(Role::CheckBox, "Show optional controls")
        .click();
    harness.run();

    assert!(!harness.state().show_optional_controls);
}

#[test]
fn reset_button_restores_the_accessible_panel_state() {
    let mut initial = AccessibilityDemoState::default();
    initial.filter = "engine".to_owned();
    initial.show_optional_controls = false;
    initial.progress = 0.2;

    let mut harness = Harness::new_ui_state(show_accessibility_controls, initial);

    harness
        .get_by_role_and_label(Role::Button, "Reset demonstration controls")
        .click();
    harness.run();

    assert_eq!(harness.state(), &AccessibilityDemoState::default());
}
