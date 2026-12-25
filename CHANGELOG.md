# Changelog

All notable changes to this project are documented here.

## [1.0.0] - 2026-12-25

### Added

- Full ChatGPT conversation export to vector PDF via Chromium `Page.printToPDF`
- Support for both legacy (`data-message-author-role`) and current ChatGPT DOM (`h4.sr-only` / `data-conversation-role`, `column-reverse` virtual scrolling, `[data-turn-id-container]` anchors)
- Complete image embedding: uploaded images, `blob:` URLs, inline images, AI-generated images, cross-origin CDN images via background service worker proxy, `srcset` candidate fallback, canvas bitmap fallback, 40 MB / 25 s limits
- Verification of Markdown, clickable links, tables, 16+ language syntax highlighting, attachment chips, and reasoning blocks
- Floating in-page export bar anchored at the bottom-right of the viewport (visible at any scroll position)
- Selective export mode with per-message checkboxes and quick actions (all / only questions / only answers / clear)
- Toolbar popup that closes automatically after confirming export
- Two themes: **Native** (ChatGPT look, default) and **Document** (cover, clickable TOC, message headers)
- Option migration for users upgrading from earlier builds
- Localization: English, Simplified Chinese, Japanese, Spanish, German, French, Korean
- Privacy documentation, FAQ, contribution guide, security policy, and CI validation scripts

### Fixed

- Cross-origin images previously degraded to plain links
- Images with `position: absolute` / negative margins overlapping text
- Hidden image variants inflating image counts and masking failures
- Failed images silently dropped when wrapped in `aria-hidden` / `display:none` containers
- Large payload transfer via IndexedDB instead of `postMessage` limits
