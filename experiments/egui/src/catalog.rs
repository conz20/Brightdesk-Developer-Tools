//! One place to register existing Brightdesk Developer Tools CLI commands.

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum ToolAccess {
    LocalOnly,
    GitHubReadOnly,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct ToolDefinition {
    pub id: &'static str,
    pub category: &'static str,
    pub title: &'static str,
    pub description: &'static str,
    pub access: ToolAccess,
    /// Static arguments only. User-entered text is never interpreted as a command.
    pub cli_args: &'static [&'static str],
}

pub const TOOL_CATEGORIES: [&str; 3] = [
    "Local diagnostics",
    "Pull requests and issues",
    "Portfolio checks",
];

/// GUI actions call existing CLI commands. Write-capable modes are intentionally
/// excluded so the native interface remains read-only by default.
pub const TOOL_CATALOG: &[ToolDefinition] = &[
    ToolDefinition {
        id: "doctor",
        category: "Local diagnostics",
        title: "Project doctor",
        description: "Check the local project, operating system and Node.js runtime. This check stays on this computer.",
        access: ToolAccess::LocalOnly,
        cli_args: &["doctor", "--json"],
    },
    ToolDefinition {
        id: "pull-request-queue",
        category: "Pull requests and issues",
        title: "Open pull requests",
        description: "Read the open pull-request queue from the approved Brightdesk repository inventory.",
        access: ToolAccess::GitHubReadOnly,
        cli_args: &["prs", "--json"],
    },
    ToolDefinition {
        id: "pull-request-priorities",
        category: "Pull requests and issues",
        title: "Pull-request priorities",
        description: "Review current pull-request evidence and produce the existing deterministic, read-only priority assessment.",
        access: ToolAccess::GitHubReadOnly,
        cli_args: &["prs", "--rank", "--json"],
    },
    ToolDefinition {
        id: "saved-pull-request-history",
        category: "Pull requests and issues",
        title: "Saved pull-request history",
        description: "Read previously saved pull-request history. This action does not refresh or write history.",
        access: ToolAccess::GitHubReadOnly,
        cli_args: &["prs", "--history", "--json"],
    },
    ToolDefinition {
        id: "cached-pull-request-queue",
        category: "Pull requests and issues",
        title: "Offline pull-request queue",
        description: "Read an existing local queue cache without contacting GitHub. The cache may be out of date.",
        access: ToolAccess::LocalOnly,
        cli_args: &["prs", "--cached", "--json"],
    },
    ToolDefinition {
        id: "issue-queue",
        category: "Pull requests and issues",
        title: "Open issues",
        description: "Read open issue metadata from the approved Brightdesk repository inventory.",
        access: ToolAccess::GitHubReadOnly,
        cli_args: &["issues", "--json"],
    },
    ToolDefinition {
        id: "issue-priorities",
        category: "Pull requests and issues",
        title: "Issue priorities",
        description: "Rank open issues for human review using the existing deterministic assessment.",
        access: ToolAccess::GitHubReadOnly,
        cli_args: &["issues", "--rank", "--json"],
    },
    ToolDefinition {
        id: "duplicate-issue-candidates",
        category: "Pull requests and issues",
        title: "Similar issue suggestions",
        description: "Find possible duplicate issues for a person to review. No issue is changed or closed.",
        access: ToolAccess::GitHubReadOnly,
        cli_args: &["issues", "--duplicates", "--json"],
    },
    ToolDefinition {
        id: "dependency-audit",
        category: "Portfolio checks",
        title: "Dependency inventory",
        description: "Read dependency declarations and lockfiles from the approved Brightdesk repository inventory.",
        access: ToolAccess::GitHubReadOnly,
        cli_args: &["packages", "--json"],
    },
    ToolDefinition {
        id: "toolchain-audit",
        category: "Portfolio checks",
        title: "Toolchain inventory",
        description: "Read stable runtime, compiler and toolchain evidence from the approved Brightdesk repositories.",
        access: ToolAccess::GitHubReadOnly,
        cli_args: &["toolchains", "--json"],
    },
    ToolDefinition {
        id: "github-access",
        category: "Portfolio checks",
        title: "GitHub access check",
        description: "Check the signed-in GitHub CLI identity and read access to approved repositories. Credentials are not displayed.",
        access: ToolAccess::GitHubReadOnly,
        cli_args: &["auth-check", "--json"],
    },
    ToolDefinition {
        id: "portfolio-integrity",
        category: "Portfolio checks",
        title: "Portfolio integrity",
        description: "Compare the live Brightdesk repository inventory with the checked-in approved inventory.",
        access: ToolAccess::GitHubReadOnly,
        cli_args: &["portfolio-check", "--json"],
    },
];

pub fn find_tool(id: &str) -> Option<&'static ToolDefinition> {
    TOOL_CATALOG.iter().find(|tool| tool.id == id)
}
