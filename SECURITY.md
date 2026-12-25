# Security Policy

## Supported versions

The latest release on `main` is the only supported version.

## Reporting a vulnerability

Please report security issues privately via **GitHub Security Advisories** ("Report a vulnerability" on the repository's Security tab) rather than opening a public issue.

Do **not** include real ChatGPT conversations, authentication tokens, cookies, or signed CDN URLs in a report. A minimal reproduction description is enough.

## Threat model

- The extension runs entirely in the user's browser and has no backend.
- Conversation content is processed in memory / IndexedDB and written only to the local PDF download.
- The `debugger` permission is used solely for `Page.printToPDF` on the internal print page; no remote debugging port is opened.
- Cross-origin image requests are made from the extension's service worker using `host_permissions` to embed images the user already sees in the chat.

## Disclosure

We aim to acknowledge reports within 7 days and coordinate a fix before public disclosure.
