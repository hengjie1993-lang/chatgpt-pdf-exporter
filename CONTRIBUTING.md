# Contributing

Thanks for helping improve ChatGPT to PDF Exporter! Bug reports, documentation, translations, and code contributions are all welcome.

## Getting started

1. Fork the repository and clone your fork.
2. Open `chrome://extensions` (or `edge://extensions`), enable **Developer mode**, and choose **Load unpacked** on the repository root.
3. Make your change, then click **Reload** on the extension card and refresh the ChatGPT tab to test it.
4. Run the checks before opening a pull request:

```bash
node scripts/validate.mjs
node scripts/build-zip.mjs
```

## Project structure

| Path | Responsibility |
| --- | --- |
| `manifest.json` | MV3 manifest, permissions, content script registration |
| `src/content.js` | ChatGPT DOM detection, virtual-scroll collection, image embedding, in-page UI |
| `src/background.js` | Cross-origin image proxy, `Page.printToPDF`, download handling |
| `src/core/template.js` | Print HTML/CSS (`native` and `document` themes) |
| `src/core/highlight.js` | Zero-dependency syntax highlighting |
| `src/core/store.js` | IndexedDB handoff for large base64 payloads |
| `src/popup/` | Toolbar popup |
| `src/print/` | Internal print page |
| `docs/` | Translations, privacy policy, FAQ |

## Guidelines

- **Privacy first**: never add analytics, remote endpoints, or conversation logging.
- **Keep it dependency-free at runtime**: the extension ships with zero third-party runtime libraries.
- **Respect ChatGPT DOM changes**: use defensive selectors and keep fallbacks for both legacy and current layouts.
- **Test with real conversations that contain no personal or sensitive data** (use fictional examples).
- **Translate thoughtfully**: if you add a language, add a link row in `README.md` and all translated READMEs.

## Reporting a bug

Please include browser version, extension version, a minimal description of the conversation structure (e.g. "long thread, 3 uploaded images"), and the console error if any. **Never paste real conversations, API keys, or signed image URLs into an issue.**

See [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) and [SECURITY.md](SECURITY.md).
