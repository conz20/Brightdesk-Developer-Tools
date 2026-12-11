//! Sample-only data and filtering helpers for the Brightdesk egui experiment.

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
