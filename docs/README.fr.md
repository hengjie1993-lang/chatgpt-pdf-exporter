# ChatGPT to PDF Exporter

**Exportez n'importe quelle conversation ChatGPT en un PDF propre et consultable, en conservant toutes les images, liens, blocs de code, tableaux, pièces jointes et étapes de raisonnement. 100 % local, gratuit, open source, sans clé API ni compte.**

[English](../README.md) · [简体中文](README.zh-CN.md) · [日本語](README.ja.md) · [Español](README.es.md) · [Deutsch](README.de.md) · [Français](README.fr.md) · [한국어](README.ko.md)

![Chrome / Edge · MV3 · MIT](https://img.shields.io/badge/browsers-Chrome%20%7C%20Edge-4285F4?logo=googlechrome&logoColor=white)
![License: MIT](https://img.shields.io/badge/license-MIT-blue)
![Privacy: 100% local](https://img.shields.io/badge/privacy-100%25%20local-success)

## Aperçu

Une barre flottante reste visible en bas à droite, juste au-dessus du champ de saisie, sans avoir à faire défiler jusqu'à la fin d'une longue conversation.

![Bouton dans la page](../assets/demo.png)

Le PDF respecte l'apparence de ChatGPT : bulles utilisateur alignées à droite, réponses pleine largeur, listes compactes, blocs de code gris clair et images sans bordure.

![Aperçu du PDF](../assets/sample-page.png)

[Télécharger un PDF d'exemple (conversation fictive)](../assets/sample-export.pdf)

## Fonctionnalités

- **Contenu complet** : questions, réponses, Markdown, tableaux, code, liens, pièces jointes et raisonnement
- **Toutes les images intégrées** : images téléversées (y compris `blob:`), inline, générées et CDN externes récupérées en arrière-plan et encodées en base64 ; repli `srcset` et secours canvas
- **Mise en page fiable** : suppression des positionnements absolus, marges négatives et transformations
- **Deux thèmes** : *Native* (fidèle au web) et *Document* (couverture, sommaire, en-têtes)
- **Export sélectif** : ne sélectionner que les messages souhaités
- **Confidentialité totale** : aucun serveur, aucune télémétrie, aucune clé API

## Installation (Chrome / Edge)

1. Téléchargez et décompressez ce dépôt (ou `git clone`).
2. Ouvrez `chrome://extensions` ou `edge://extensions`.
3. Activez le **Mode développeur**.
4. Cliquez sur **Charger l'extension non empaquetée** et sélectionnez le dossier contenant directement `manifest.json` (racine du dépôt).
5. Rechargez [chatgpt.com](https://chatgpt.com) et ouvrez une conversation.

## Utilisation

- **Un clic** : cliquez sur « Export PDF » en bas à droite ; le téléchargement démarre sans popup gênant.
- **Exporter une partie** : cliquez sur « Select content », cochez les messages puis « Export selected ».
- **Options** : depuis l'icône de la barre d'outils (thème, couverture, sommaire, raisonnement, coloration syntaxique, A4 / Letter, taille de police).

> Pendant l'export, Chrome peut afficher brièvement « L'extension est en cours de débogage » : c'est une notification normale pour générer un PDF vectoriel.

## Confidentialité et autorisations

Aucune donnée ne quitte votre navigateur. Voir [PRIVACY.md](PRIVACY.md) et [FAQ.md](FAQ.md).

## Licence

[MIT](../LICENSE) · Contributions bienvenues : [CONTRIBUTING.md](../CONTRIBUTING.md)

---

⭐ Si ce projet vous fait gagner du temps, donnez-lui une étoile.
