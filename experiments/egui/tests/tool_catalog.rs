use std::collections::HashSet;

use brightdesk_egui_experiment::catalog::{TOOL_CATALOG, TOOL_CATEGORIES, ToolAccess};

#[test]
fn tool_catalog_has_unique_ids_and_complete_descriptions() {
    let mut ids = HashSet::new();

    assert!(!TOOL_CATALOG.is_empty());
    for tool in TOOL_CATALOG {
        assert!(ids.insert(tool.id), "duplicate tool id: {}", tool.id);
        assert!(!tool.title.trim().is_empty());
        assert!(!tool.description.trim().is_empty());
        assert!(TOOL_CATEGORIES.contains(&tool.category));
        assert!(!tool.cli_args.is_empty());
        assert_eq!(tool.cli_args.last(), Some(&"--json"));
    }
}

#[test]
fn every_gui_command_is_an_explicit_read_only_cli_mode() {
    let forbidden_arguments = [
        "--refresh-history",
        "--cache",
        "--clear-cache",
        "merge",
        "approve",
        "close",
        "release",
    ];

    for tool in TOOL_CATALOG {
        assert!(
            !tool
                .cli_args
                .iter()
                .any(|argument| forbidden_arguments.contains(argument)),
            "{} includes an excluded write-capable argument",
            tool.id
        );

        assert!(
            matches!(
                tool.access,
                ToolAccess::LocalOnly | ToolAccess::GitHubReadOnly
            ),
            "{} has an unsupported access mode",
            tool.id
        );
    }
}

#[test]
fn all_current_developer_tool_areas_are_available_in_the_gui() {
    let ids: HashSet<_> = TOOL_CATALOG.iter().map(|tool| tool.id).collect();

    for expected in [
        "doctor",
        "pull-request-queue",
        "pull-request-priorities",
        "saved-pull-request-history",
        "cached-pull-request-queue",
        "issue-queue",
        "issue-priorities",
        "duplicate-issue-candidates",
        "dependency-audit",
        "toolchain-audit",
        "github-access",
        "portfolio-integrity",
    ] {
        assert!(ids.contains(expected), "missing GUI tool: {expected}");
    }
}
