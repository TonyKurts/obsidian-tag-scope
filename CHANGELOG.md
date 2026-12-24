# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## Unreleased

## [1.2.3] - 2026-12-24

### Added

- Add icons for plugin commands to make them easier to use on mobile.

## [1.2.2] - 2026-12-09

### Changed

- Rank text search results by relevance before the number of tags.
- Improve fuzzy search ranking when a query matches multiple fields.
- Update the demonstration video in the documentation.

## [1.2.1] - 2026-12-07

### Changed

- Make highlights for open notes more visible in search results.

## [1.2.0] - 2026-12-06

### Added

- Highlight notes already open in the workspace and briefly flash results when opening notes.

### Changed

- Suggest only tags that can narrow the current results.
- Render search results incrementally to improve responsiveness.
- Place the tag field above the file search field on phones.

## [1.1.0] - 2026-12-01

### Added

- Reopen tag suggestions after selecting a tag.
- Open notes in a background tab using keyboard shortcuts, the middle mouse button, or the context menu.
- Add a funding link to the plugin information.

### Changed

- Use browser-style controls for opening notes in the current or a new tab; switch to an existing tab when the note is already open.
- Reduce the spacing between note details and tags in search results.

### Fixed

- Prevent the information bar from extending beyond the bottom of the screen on mobile devices.

### Removed

- Remove the default note opening behavior setting.
