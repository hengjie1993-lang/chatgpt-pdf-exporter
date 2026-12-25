# ChatGPT to PDF Exporter

**Export any ChatGPT conversation to a clean, searchable PDF — with every image, link, code block, table, attachment and reasoning step intact. 100% local, free, open source, no API key, no account.**

[English](README.md) · [简体中文](docs/README.zh-CN.md) · [日本語](docs/README.ja.md) · [Español](docs/README.es.md) · [Deutsch](docs/README.de.md) · [Français](docs/README.fr.md) · [한국어](docs/README.ko.md)

![Chrome / Edge · Manifest V3 · MIT License](https://img.shields.io/badge/browsers-Chrome%20%7C%20Edge-4285F4?logo=googlechrome&logoColor=white)
![Manifest V3](https://img.shields.io/badge/Manifest-V3-10A37F?logo=chromium&logoColor=white)
![License: MIT](https://img.shields.io/badge/license-MIT-blue)
![Privacy: 100% local](https://img.shields.io/badge/privacy-100%25%20local-success)

---

## Preview

A floating export bar stays visible at the bottom-right of any ChatGPT conversation, right above the composer. No need to hunt for a button at the end of a long thread.

![In-page export button](assets/demo.png)

The exported PDF keeps ChatGPT's native look: right-aligned user bubbles, full-width answers, compact lists, light code blocks, borderless images and clickable links.

![Exported PDF preview](assets/sample-page.png)

[Download a sanitized sample PDF](assets/sample-export.pdf) (fictional demo conversation).

---

## Why this project?

Printing a ChatGPT page with `Ctrl+P` usually produces clipped images, broken tables, huge blank gaps, or text-only dumps. Most "ChatGPT to PDF" tools require an API key, upload your private conversations to a third-party server, or lose embedded images entirely.

This extension solves all of that **inside your browser**:

- **Complete content** — prompts, replies, Markdown headings, lists, blockquotes, tables, inline & fenced code, links, file attachments, and thinking/reasoning blocks.
- **Every image embedded** — uploaded images (including `blob:` URLs), inline images, AI-generated images, and cross-origin CDN images are fetched via a background service worker and embedded as base64. `srcset` fallbacks, cookie/no-cookie retries, and already-rendered canvas bitmaps are used so images do not silently disappear.
- **No layout overlap** — ChatGPT's absolute positioning, negative margins, transforms and fixed-size image wrappers are stripped so images always flow cleanly with the text.
- **Faithful typography** — the default *Native* theme mirrors the ChatGPT web layout; an optional *Document* theme adds a cover page, table of contents and message headers for formal archives.
- **Selective export** — tick only the messages you want instead of exporting the whole thread.
- **Private by design** — no telemetry, no remote server, no API key, no login. Conversations never leave your machine.

## Features

| Feature | Details |
| --- | --- |
| Full-thread capture | Auto-scrolls through long conversations, including virtualized / `column-reverse` ChatGPT DOM |
| Images | Uploaded, inline, generated, cross-origin and `srcset` images embedded as base64 |
| Links | Clickable hyperlinks and citation links preserved in the PDF |
| Code | Syntax highlighting for 16+ languages, line wrapping, language labels |
| Markdown | Headings, bold/italic, lists, blockquotes, tables, horizontal rules |
| Extras | File attachment chips and collapsible reasoning / thinking steps |
| Export modes | Floating in-page button, selective checkbox mode, or toolbar popup |
| Themes | **Native** (ChatGPT look) and **Document** (cover + TOC + archive style) |
| Paper | A4 / Letter, compact / standard / comfortable font size, optional cover & TOC |
| Output | Vector PDF generated via Chromium `Page.printToPDF`, with Chinese/Unicode filenames |

## Install (Chrome / Edge)

1. Download and unzip this repository (or clone it).
2. Open `chrome://extensions` (Chrome) or `edge://extensions` (Edge).
3. Enable **Developer mode** in the top-right corner.
4. Click **Load unpacked** and select the folder that directly contains `manifest.json` (the repository root, not a parent folder).
5. Open [chatgpt.com](https://chatgpt.com), refresh once, and scroll to any conversation.

> Tip: Pin the extension to your toolbar for quick access to the settings popup.

## Usage

### 1. One-click export
Open a conversation and click the floating **Export PDF** button at the bottom-right of the page. The download starts automatically and the popup never blocks your view.

### 2. Export only selected messages
Click **Select content** on the floating bar, tick the prompts and answers you need, then click **Export selected**. Quick actions: *Select all*, *Only questions*, *Only answers*, *Clear*.

### 3. Customize in the popup
Click the extension icon to choose **Native** vs **Document** theme, cover page, table of contents, reasoning steps, code highlighting, attachment badges, paper size and font size. Preferences are saved locally.

> During export, Chrome may briefly show *"Extension is being debugged"*. This is the normal browser permission notice required to generate a high-quality vector PDF; it disappears automatically.

## Options

| Option | Default | Description |
| --- | --- | --- |
| Theme | Native | `Native` reproduces the ChatGPT page; `Document` adds archive styling |
| Cover page | Off | Title, stats and export metadata (Document theme) |
| Table of contents | Off | Clickable message index (Document theme) |
| Reasoning | On | Include thinking / reasoning blocks |
| Code highlighting | On | Syntax highlighting for code blocks |
| Attachments | On | Show uploaded file badges |
| Paper size | A4 | A4 or US Letter |
| Font size | Standard | Compact / Standard / Comfortable |

## Privacy & Permissions

Everything runs locally in your browser. No conversation content, image, or file is sent to any server. See [docs/PRIVACY.md](docs/PRIVACY.md) for a full breakdown of each requested permission and [docs/FAQ.md](docs/FAQ.md) for troubleshooting.

| Permission | Why it is needed |
| --- | --- |
| `debugger` | Calls `Page.printToPDF` to produce a vector PDF with embedded images |
| `downloads` | Saves the generated PDF with a readable Unicode filename |
| `storage` | Remembers your export preferences and temporarily holds large payloads |
| `host_permissions` | Loads ChatGPT pages and proxies cross-origin images from the page context |

## Development

```bash
npm --version        # Node.js 18+ for the validation / packaging scripts
node scripts/validate.mjs
node scripts/build-zip.mjs
```

Project layout:

```text
manifest.json          Extension manifest (MV3)
src/content.js         DOM detection, virtual-scroll capture, image embedding, in-page UI
src/background.js      Image proxy, PDF generation, download coordination
src/core/template.js   Print HTML/CSS renderer (Native & Document themes)
src/core/highlight.js  Zero-dependency syntax highlighter
src/core/store.js      IndexedDB transfer for large base64 payloads
src/popup/             Toolbar popup UI
src/print/             Internal print page and download handler
scripts/               Validation and release packaging
docs/                  Translations, privacy policy and FAQ
```

Contributions, translations and issue reports are welcome — see [CONTRIBUTING.md](CONTRIBUTING.md).

## Changelog

See [CHANGELOG.md](CHANGELOG.md).

## License

[MIT](LICENSE) — free for personal and commercial use.

---

⭐ **If this saved you time, star the repo so more people can find it.**
