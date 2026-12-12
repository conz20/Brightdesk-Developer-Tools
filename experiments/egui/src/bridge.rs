//! Safe local bridge from egui panels to the existing Node.js CLI.

use std::env;
use std::ffi::OsString;
use std::path::{Path, PathBuf};
use std::process::Command;

use crate::catalog::ToolDefinition;

const MAX_OUTPUT_BYTES: usize = 512 * 1024;

#[derive(Debug, Clone)]
pub struct CliBridge {
    node_executable: PathBuf,
    cli_entry: PathBuf,
    repository_root: PathBuf,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ToolRunResult {
    pub tool_id: &'static str,
    pub success: bool,
    pub status: String,
    pub output: String,
}

impl ToolRunResult {
    pub fn failed(tool_id: &'static str, message: impl Into<String>) -> Self {
        Self {
            tool_id,
            success: false,
            status: "Could not run".to_owned(),
            output: message.into(),
        }
    }
}

impl CliBridge {
    /// Read launcher-provided paths. The fallbacks also support running the
    /// Cargo project directly from a checkout with Node.js on PATH.
    pub fn from_environment() -> Self {
        let manifest_dir = PathBuf::from(env!("CARGO_MANIFEST_DIR"));
        let default_root = manifest_dir
            .parent()
            .and_then(|path| path.parent())
            .unwrap_or(&manifest_dir)
            .to_path_buf();
        let packaged_root = env::current_exe()
            .ok()
            .as_deref()
            .and_then(find_bundled_root);

        let repository_root = env::var_os("BRIGHTDESK_DEV_ROOT")
            .map(PathBuf::from)
            .or_else(|| packaged_root.clone())
            .unwrap_or(default_root);

        let cli_entry = env::var_os("BRIGHTDESK_DEV_ENTRY")
            .map(PathBuf::from)
            .unwrap_or_else(|| repository_root.join("bin").join("brightdesk-dev.mjs"));

        let node_executable = env::var_os("BRIGHTDESK_DEV_NODE")
            .map(PathBuf::from)
            .or_else(|| {
                packaged_root.map(|root| {
                    root.join("runtime")
                        .join(if cfg!(windows) { "node.exe" } else { "node" })
                })
            })
            .unwrap_or_else(|| PathBuf::from("node"));

        Self {
            node_executable,
            cli_entry,
            repository_root,
        }
    }

    /// Execute a registered static command without invoking a shell.
    pub fn run(&self, tool: ToolDefinition) -> ToolRunResult {
        if !self.repository_root.is_dir() {
            return ToolRunResult::failed(
                tool.id,
                "The Developer Tools folder could not be found. Run the native app from its complete bundle or launch brightdesk-dev gui from a repository checkout.",
            );
        }

        if !self.cli_entry.is_file() {
            return ToolRunResult::failed(
                tool.id,
                "The Brightdesk Developer Tools CLI entry point could not be found. Check that bin/brightdesk-dev.mjs is included in the app bundle or repository checkout.",
            );
        }

        let result = Command::new(&self.node_executable)
            .env("PATH", child_process_path())
            .arg(&self.cli_entry)
            .args(tool.cli_args)
            .current_dir(&self.repository_root)
            .output();

        match result {
            Ok(output) => {
                let success = output.status.success();
                let status = if success {
                    "Completed".to_owned()
                } else {
                    match output.status.code() {
                        Some(value) => format!("Finished with exit code {value}"),
                        None => "Stopped before completion".to_owned(),
                    }
                };

                let mut text = String::from_utf8_lossy(&output.stdout).into_owned();
                let stderr = String::from_utf8_lossy(&output.stderr);
                if !stderr.trim().is_empty() {
                    if !text.is_empty() {
                        text.push_str("\n\n");
                    }
                    text.push_str("CLI diagnostics:\n");
                    text.push_str(stderr.trim());
                }

                if text.trim().is_empty() {
                    text = if success {
                        "The command completed without additional output.".to_owned()
                    } else {
                        "The command failed without returning output. Check that the required local tools and GitHub CLI access are available.".to_owned()
                    };
                }

                truncate_output(&mut text);
                ToolRunResult {
                    tool_id: tool.id,
                    success,
                    status,
                    output: text,
                }
            }
            Err(error) => ToolRunResult::failed(
                tool.id,
                format!(
                    "Could not start the existing Brightdesk CLI. Check that the bundled Node.js runtime is present or that Node.js is available on PATH. Details: {error}"
                ),
            ),
        }
    }
}

fn child_process_path() -> OsString {
    let candidates = if cfg!(target_os = "macos") {
        [
            PathBuf::from("/opt/homebrew/bin"),
            PathBuf::from("/usr/local/bin"),
        ]
        .into_iter()
        .collect::<Vec<_>>()
    } else {
        Vec::new()
    };

    append_existing_paths(env::var_os("PATH"), &candidates)
        .or_else(|| env::var_os("PATH"))
        .unwrap_or_default()
}

fn append_existing_paths(current: Option<OsString>, candidates: &[PathBuf]) -> Option<OsString> {
    let mut paths = current
        .map(env::split_paths)
        .map(|paths| paths.collect::<Vec<_>>())
        .unwrap_or_default();

    for candidate in candidates {
        if candidate.is_dir() && !paths.iter().any(|path| path == candidate) {
            paths.push(candidate.clone());
        }
    }

    env::join_paths(paths).ok()
}

fn find_bundled_root(executable_path: &Path) -> Option<PathBuf> {
    let executable_directory = executable_path.parent()?;
    let contents_directory = executable_directory.parent()?;
    let runtime_name = if cfg!(windows) { "node.exe" } else { "node" };
    let candidates = [
        contents_directory.to_path_buf(),
        contents_directory.join("Resources"),
    ];

    candidates.into_iter().find(|root| {
        root.join("bin").join("brightdesk-dev.mjs").is_file()
            && root.join("runtime").join(runtime_name).is_file()
    })
}

fn truncate_output(output: &mut String) {
    if output.len() <= MAX_OUTPUT_BYTES {
        return;
    }

    let mut end = MAX_OUTPUT_BYTES;
    while !output.is_char_boundary(end) {
        end -= 1;
    }
    output.truncate(end);
    output.push_str("\n\n[Output shortened to keep the application responsive.]");
}

#[cfg(test)]
mod tests {
    use super::CliBridge;
    use crate::catalog::find_tool;
    use std::fs;
    use std::path::PathBuf;
    use std::time::{SystemTime, UNIX_EPOCH};

    struct TemporaryRepository(PathBuf);

    impl Drop for TemporaryRepository {
        fn drop(&mut self) {
            let _ = fs::remove_dir_all(&self.0);
        }
    }

    #[test]
    fn child_path_preserves_every_inherited_path_entry() {
        let inherited = std::env::var_os("PATH").unwrap_or_default();
        let inherited_entries = std::env::split_paths(&inherited).collect::<Vec<_>>();
        let child_entries =
            std::env::split_paths(&super::child_process_path()).collect::<Vec<_>>();

        for entry in inherited_entries {
            assert!(
                child_entries.contains(&entry),
                "child PATH should preserve inherited entry: {}",
                entry.display()
            );
        }
    }

    #[cfg(target_os = "macos")]
    #[test]
    fn child_path_includes_existing_homebrew_directories() {
        let child_entries =
            std::env::split_paths(&super::child_process_path()).collect::<Vec<_>>();

        for candidate in ["/opt/homebrew/bin", "/usr/local/bin"] {
            let path = PathBuf::from(candidate);
            if path.is_dir() {
                assert!(
                    child_entries.contains(&path),
                    "child PATH should include the existing Homebrew directory: {}",
                    path.display()
                );
            }
        }
    }

    #[test]
    fn appends_only_existing_unique_tool_directories_to_child_path() {
        let unique = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .expect("system clock should be after the Unix epoch")
            .as_nanos();
        let root = std::env::temp_dir().join(format!(
            "brightdesk-egui-path-{}-{unique}",
            std::process::id()
        ));
        let _temporary_repository = TemporaryRepository(root.clone());
        let base = root.join("base");
        let extra = root.join("extra");
        let missing = root.join("missing");
        fs::create_dir_all(&base).expect("base directory should be created");
        fs::create_dir_all(&extra).expect("extra directory should be created");

        let current = std::env::join_paths([base.as_path()]).expect("base path should be encoded");
        let result =
            super::append_existing_paths(Some(current), &[extra.clone(), base.clone(), missing])
                .expect("combined PATH should be encoded");
        let actual = std::env::split_paths(&result).collect::<Vec<_>>();

        assert_eq!(actual, vec![base, extra]);
    }

    #[test]
    fn detects_bundled_runtime_next_to_the_native_executable() {
        let root = std::env::temp_dir().join(format!(
            "brightdesk-egui-bundle-root-{}",
            std::process::id()
        ));
        let _temporary_repository = TemporaryRepository(root.clone());
        let runtime_name = if cfg!(windows) { "node.exe" } else { "node" };
        let executable = root.join("app").join(if cfg!(windows) {
            "brightdesk-egui-experiment.exe"
        } else {
            "brightdesk-egui-experiment"
        });
        fs::create_dir_all(executable.parent().expect("app folder should exist"))
            .expect("app folder should be created");
        fs::create_dir_all(root.join("bin")).expect("bin folder should be created");
        fs::create_dir_all(root.join("runtime")).expect("runtime folder should be created");
        fs::write(&executable, "native executable fixture")
            .expect("native executable fixture should be written");
        fs::write(
            root.join("bin").join("brightdesk-dev.mjs"),
            "console.log('fixture');",
        )
        .expect("CLI entry fixture should be written");
        fs::write(
            root.join("runtime").join(runtime_name),
            "node runtime fixture",
        )
        .expect("Node runtime fixture should be written");

        assert_eq!(super::find_bundled_root(&executable), Some(root));
    }

    #[test]
    fn detects_bundled_runtime_inside_macos_app_resources() {
        let app_bundle = std::env::temp_dir().join(format!(
            "Brightdesk Developer Tools-{}.app",
            std::process::id()
        ));
        let _temporary_repository = TemporaryRepository(app_bundle.clone());
        let contents = app_bundle.join("Contents");
        let resources = contents.join("Resources");
        let executable = contents.join("MacOS").join("BrightdeskDeveloperTools");
        fs::create_dir_all(executable.parent().expect("MacOS folder should exist"))
            .expect("MacOS folder should be created");
        fs::create_dir_all(resources.join("bin")).expect("Resources/bin should be created");
        fs::create_dir_all(resources.join("runtime")).expect("Resources/runtime should be created");
        fs::write(&executable, "native executable fixture")
            .expect("native executable fixture should be written");
        fs::write(
            resources.join("bin").join("brightdesk-dev.mjs"),
            "console.log('fixture');",
        )
        .expect("CLI entry fixture should be written");
        fs::write(
            resources
                .join("runtime")
                .join(if cfg!(windows) { "node.exe" } else { "node" }),
            "node runtime fixture",
        )
        .expect("Node runtime fixture should be written");

        assert_eq!(super::find_bundled_root(&executable), Some(resources));
    }

    #[test]
    fn ignores_an_executable_without_a_complete_bundled_runtime() {
        let root = std::env::temp_dir().join(format!(
            "brightdesk-egui-incomplete-bundle-{}",
            std::process::id()
        ));
        let _temporary_repository = TemporaryRepository(root.clone());
        let executable = root.join("app").join("brightdesk-egui-experiment");
        fs::create_dir_all(root.join("app")).expect("app folder should be created");
        fs::create_dir_all(root.join("runtime")).expect("runtime folder should be created");
        fs::write(&executable, "native executable fixture")
            .expect("native executable fixture should be written");
        fs::write(
            root.join("runtime")
                .join(if cfg!(windows) { "node.exe" } else { "node" }),
            "node runtime fixture",
        )
        .expect("Node runtime fixture should be written");

        assert_eq!(super::find_bundled_root(&executable), None);
    }

    #[test]
    fn bridge_runs_existing_brightdesk_doctor_cli() {
        let repository_root = PathBuf::from(env!("CARGO_MANIFEST_DIR"))
            .parent()
            .and_then(|experiments| experiments.parent())
            .expect("egui manifest should be inside the Developer Tools repository")
            .to_path_buf();
        let bridge = CliBridge {
            node_executable: PathBuf::from("node"),
            cli_entry: repository_root.join("bin").join("brightdesk-dev.mjs"),
            repository_root,
        };
        let tool = *find_tool("doctor").expect("project doctor should be registered");
        let result = bridge.run(tool);

        assert!(
            result.success,
            "existing brightdesk-dev doctor command should complete: {}",
            result.output
        );
        assert!(result.output.contains("brightdesk-dev"));
        assert!(result.output.contains("checks"));
    }

    #[test]
    fn bridge_runs_registered_cli_command_with_node_in_repository_root() {
        let unique = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .expect("system clock should be after the Unix epoch")
            .as_nanos();
        let root = std::env::temp_dir().join(format!(
            "brightdesk-egui-cli-bridge-{}-{unique}",
            std::process::id()
        ));
        fs::create_dir_all(root.join("bin")).expect("temporary CLI folder should be created");
        let _temporary_repository = TemporaryRepository(root.clone());

        let cli_entry = root.join("bin").join("brightdesk-dev.mjs");
        fs::write(
            &cli_entry,
            "console.log(process.argv.slice(2).join('|'));\nconsole.log(process.cwd());\n",
        )
        .expect("temporary CLI script should be written");

        let bridge = CliBridge {
            node_executable: PathBuf::from("node"),
            cli_entry,
            repository_root: root.clone(),
        };
        let tool = find_tool("doctor").expect("project doctor should be registered");
        let result = bridge.run(*tool);

        assert!(
            result.success,
            "Node CLI should complete: {}",
            result.output
        );
        assert!(result.output.contains("doctor|--json"));
        assert!(
            result.output.contains(&root.to_string_lossy().to_string()),
            "CLI should run from the repository root: {}",
            result.output
        );
    }
}
