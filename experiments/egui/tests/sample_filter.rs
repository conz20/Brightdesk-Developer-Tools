use brightdesk_egui_experiment::{filter_sample_repositories, SAMPLE_REPOSITORIES};

#[test]
fn empty_search_returns_every_sample_repository() {
    let results = filter_sample_repositories(&SAMPLE_REPOSITORIES, "");

    assert_eq!(results.len(), SAMPLE_REPOSITORIES.len());
}

#[test]
fn search_is_case_insensitive_and_matches_repository_names() {
    let results = filter_sample_repositories(&SAMPLE_REPOSITORIES, "BRIGHTDESK-ENGINE");

    assert_eq!(results.len(), 1);
    assert_eq!(results[0].name, "Brightdesk-Engine");
}

#[test]
fn search_matches_descriptions_and_trims_surrounding_whitespace() {
    let results = filter_sample_repositories(&SAMPLE_REPOSITORIES, "  spelling  ");

    assert_eq!(results.len(), 1);
    assert_eq!(results[0].name, "Brightdesk-Engine");
}

#[test]
fn unmatched_search_returns_no_results() {
    let results = filter_sample_repositories(&SAMPLE_REPOSITORIES, "not-a-real-repository");

    assert!(results.is_empty());
}
