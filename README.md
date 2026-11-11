# Brightdesk Developer-Tools

## Repository purpose

Local developer utilities, repository diagnostics, project templates, and command-line support for Brightdesk engineering.

## Current status

Bootstrap scope recorded; implementation is under development on the existing draft pull request.

## Immediate engineering goals

Build a read-only repository doctor, safe diagnostics, documented CLI contracts, and tests before adding any write-capable operations.

## Scope and safety boundaries

Developer tooling only. Diagnostics must not modify repositories or customer data unless a separately reviewed command explicitly requests it.

## Supported development platforms

Brightdesk customer software is desktop-only: Windows, macOS, and Linux. This repository does not create Android, iPhone, iPad, or other mobile editions.

## Contribution and completion standard

Work is developed on a feature branch and reviewed through a pull request. Do not merge unverified changes or bypass required checks. Keep tests, documentation, and implementation aligned. Mark work complete only when the relevant current commit has passed its required verification.

## Brightdesk portfolio

This repository is part of the Brightdesk engineering portfolio. The customer suite contains exactly ten products: Pages, Sheets, Decks, Notes, Database, Forms, Lists, Planner, To Do, and Workspace. Brightdesk-AI and shared engineering repositories are not additional customer products.
