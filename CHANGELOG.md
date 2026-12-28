# Change Log

All notable changes to the "redos-checker-for-vscode" extension will be documented in this file.

Check [Keep a Changelog](http://keepachangelog.com/) for recommendations on how to structure this file.

## [Unreleased]

## [0.2.1]

### Added

- Support Restricted Mode (untrusted workspaces).

### Fixed

- Parse `/pattern/flags` selections. Vulnerable patterns selected with slashes were reported as safe.
- Escape values shown in the diagnostics webview and add a Content Security Policy.

### Changed

- Update recheck to 4.6 and use its in-process JavaScript build, so the package no longer ships native binaries or a JAR.

## [0.2.0]

- Initial release