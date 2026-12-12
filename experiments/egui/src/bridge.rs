//! Safe local bridge from egui panels to the existing Node.js CLI.

use std::env;
use std::path::PathBuf;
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

        let repository_root = env::var_os("BRIGHTDESK_DEV_ROOT")
            .map(PathBuf::from)
            .unwrap_or(default_root);

        let cli_entry = env::var_os("BRIGHTDESK_DEV_ENTRY")
            .map(PathBuf::from)
            .unwrap_or_else(|| repository_root.join("bin").join("brightdesk-dev.mjs"));

        let node_executable = env::var_os("BRIGHTDESK_DEV_NODE")
            .map(PathBuf::from)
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
                "The Developer Tools repository folder could not be found. Launch the window with brightdesk-dev gui from the repository checkout.",
            );
        }

        if !self.cli_entry.is_file() {
            return ToolRunResult::failed(
                tool.id,
                "The Brightdesk Developer Tools CLI entry point could not be found. Check that bin/brightdesk-dev.mjs exists in this checkout.",
            );
        }

        let result = Command::new(&self.node_executable)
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
                    "Could not start the existing Brightdesk CLI. Make sure Node.js is installed and available to this application. Details: {error}"
                ),
            ),
        }
    }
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
