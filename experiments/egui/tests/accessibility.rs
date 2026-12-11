use brightdesk_egui_experiment::{
    show_accessibility_controls, AccessibilityDemoState,
};
use egui_kittest::{kittest::Queryable, Harness};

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
fn visible_field_label_can_find_the_text_editor() {
    let harness = Harness::new_ui_state(
        show_accessibility_controls,
        AccessibilityDemoState::default(),
    );

    // The text editor uses Response::labelled_by to link it to this label.
    let _filter = harness.get_by_label("Filter sample repositories");
    let _slider = harness.get_by_label("Illustrative progress");
    let _progress = harness.get_by_label("Sample value, not a build status");
    let _checkbox = harness.get_by_label("Show optional controls");
    let _reset = harness.get_by_label("Reset demonstration controls");
}

#[test]
fn checkbox_can_be_found_and_toggled_by_its_accessible_name() {
    let mut harness = Harness::new_ui_state(
        show_accessibility_controls,
        AccessibilityDemoState::default(),
    );

    assert!(harness.state().show_optional_controls);

    harness.get_by_label("Show optional controls").click();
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

    harness.get_by_label("Reset demonstration controls").click();
    harness.run();

    assert_eq!(harness.state(), &AccessibilityDemoState::default());
}
