# ChatGPT to PDF Exporter

**Exportiere jede ChatGPT-Unterhaltung als sauberes, durchsuchbares PDF – mit allen Bildern, Links, Codeblöcken, Tabellen, Anhängen und Denkschritten. 100 % lokal, kostenlos, Open Source, ohne API-Key und ohne Login.**

[English](../README.md) · [简体中文](README.zh-CN.md) · [日本語](README.ja.md) · [Español](README.es.md) · [Deutsch](README.de.md) · [Français](README.fr.md) · [한국어](README.ko.md)

![Chrome / Edge · MV3 · MIT](https://img.shields.io/badge/browsers-Chrome%20%7C%20Edge-4285F4?logo=googlechrome&logoColor=white)
![License: MIT](https://img.shields.io/badge/license-MIT-blue)
![Privacy: 100% local](https://img.shields.io/badge/privacy-100%25%20local-success)

## Vorschau

Eine schwebende Exportleiste bleibt unten rechts direkt über dem Eingabefeld sichtbar, auch bei sehr langen Unterhaltungen.

![Schaltfläche in der Seite](../assets/demo.png)

Das PDF folgt dem ChatGPT-Original: rechtsbündige Nutzerblasen, vollbreite Antworten, kompakte Listen, hellgraue Codeblöcke und rahmenlose Bilder.

![PDF-Vorschau](../assets/sample-page.png)

[Beispiel-PDF herunterladen (fiktiver Dialog)](../assets/sample-export.pdf)

## Funktionen

- **Vollständiger Inhalt**: Fragen, Antworten, Markdown, Tabellen, Code, Links, Anhänge und Reasoning-Blöcke
- **Alle Bilder eingebettet**: Upload-, Inline-, KI-generierte und externe CDN-Bilder werden im Hintergrund geladen und als Base64 eingebettet; `srcset`-Fallback und Canvas-Rettung inklusive
- **Kein Überlappen**: absolute Positionierung, negative Abstände und Transformationen werden entfernt
- **Zwei Stile**: *Native* (ChatGPT-Optik) und *Document* (Titelblatt, Inhaltsverzeichnis, Archivstil)
- **Selektiver Export**: nur ausgewählte Nachrichten exportieren
- **Datenschutz**: kein Server, keine Telemetrie, kein API-Key

## Installation (Chrome / Edge)

1. Repository herunterladen und entpacken (oder `git clone`).
2. `chrome://extensions` bzw. `edge://extensions` öffnen.
3. **Entwicklermodus** aktivieren.
4. **Entpackte Erweiterung laden** wählen und den Ordner mit `manifest.json` direkt darin auswählen (Repository-Wurzel).
5. [chatgpt.com](https://chatgpt.com) neu laden und eine Unterhaltung öffnen.

## Verwendung

- **Ein Klick**: „Export PDF" unten rechts – der Download startet sofort, ohne störendes Popup.
- **Nur Teile exportieren**: „Select content" anklicken, Nachrichten auswählen und „Export selected" bestätigen.
- **Einstellungen**: über das Symbol in der Symbolleiste (Stil, Titelblatt, Inhaltsverzeichnis, Denkschritte, Syntax-Highlighting, A4 / Letter, Schriftgröße).

> Während des Exports kann Chrome kurz „Erweiterung wird gedebuggt" anzeigen – eine normale Berechtigungsmeldung für die Vektor-PDF-Erzeugung.

## Datenschutz & Berechtigungen

Keine Daten verlassen deinen Browser. Details: [PRIVACY.md](PRIVACY.md) und [FAQ.md](FAQ.md).

## Lizenz

[MIT](../LICENSE) · Beiträge willkommen: [CONTRIBUTING.md](../CONTRIBUTING.md)

---

⭐ Gefällt dir das Projekt? Gib ihm einen Star.
