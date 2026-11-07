# Brightdesk Developer Tools

Local developer utilities, SDKs, templates and command-line support for Brightdesk.

<badge>Bootstrap repository — implementation not yet present</badge>

## Purpose

Make Brightdesk development easier to reproduce and maintain without hiding how product builds, tests or releases work.

## Current status

The verified repository currently contains only this README. No CLI, SDK, templates, package metadata or tests have been confirmed.

## Planned responsibilities

- Repository bootstrap and validation helpers.
- Local commands for checking Node.js 24.22.2 and Rust toolchains.
- Product SDKs and documented integration examples.
- Templates for tests, documentation and safe feature branches.
- Local diagnostics that redact secrets and private file contents.
- Developer setup instructions that work without paid services.

## Boundaries

Build and release authority remains in the owning product or Suite repository. AI-specific autonomous workflows belong in Brightdesk-AI. Do not create a second release system or a broad credential manager here.

## Initial acceptance gate

Choose one repeated developer task, implement a small CLI with explicit inputs and safe defaults, and add unit and integration tests. Document installation, supported platforms, error handling and data access. Keep every operation local unless the user explicitly enables a supported connection.