# ChatGPT to PDF Exporter

**Exporta cualquier conversación de ChatGPT a un PDF limpio y buscable, conservando todas las imágenes, enlaces, bloques de código, tablas, archivos adjuntos y pasos de razonamiento. 100 % local, gratis, de código abierto, sin API key ni cuenta.**

[English](../README.md) · [简体中文](README.zh-CN.md) · [日本語](README.ja.md) · [Español](README.es.md) · [Deutsch](README.de.md) · [Français](README.fr.md) · [한국어](README.ko.md)

![Chrome / Edge · MV3 · MIT](https://img.shields.io/badge/browsers-Chrome%20%7C%20Edge-4285F4?logo=googlechrome&logoColor=white)
![License: MIT](https://img.shields.io/badge/license-MIT-blue)
![Privacy: 100% local](https://img.shields.io/badge/privacy-100%25%20local-success)

## Vista previa

Una barra flotante permanece visible abajo a la derecha, justo sobre el cuadro de entrada, sin tener que desplazarte hasta el final de una conversación larga.

![Botón en la página](../assets/demo.png)

El PDF conserva el aspecto de ChatGPT: burbujas de usuario alineadas a la derecha, respuestas a ancho completo, listas compactas, bloques de código gris claro e imágenes sin borde.

![Vista previa del PDF](../assets/sample-page.png)

[Descargar PDF de ejemplo (conversación ficticia)](../assets/sample-export.pdf)

## Características

- **Contenido completo**: preguntas, respuestas, Markdown, tablas, código, enlaces, adjuntos y razonamiento.
- **Todas las imágenes incrustadas**: imágenes subidas (incluidas `blob:`), imágenes en línea, generadas y de CDN externo se obtienen en segundo plano y se incrustan en base64; incluye respaldo `srcset` y canvas.
- **Sin solapamientos**: se eliminan posicionamientos absolutos, márgenes negativos y transformaciones de ChatGPT.
- **Dos estilos**: *Native* (idéntico a la web) y *Document* (portada, índice y encabezados para archivo).
- **Exportación selectiva**: marca solo los mensajes que necesitas.
- **Privacidad total**: sin servidores remotos, telemetría ni API key.

## Instalación (Chrome / Edge)

1. Descarga y descomprime este repositorio (o `git clone`).
2. Abre `chrome://extensions` o `edge://extensions`.
3. Activa **Modo de desarrollador**.
4. Pulsa **Cargar extensión sin empaquetar** y selecciona la carpeta que contiene directamente `manifest.json` (la raíz del repositorio).
5. Recarga [chatgpt.com](https://chatgpt.com) y abre una conversación.

## Uso

- **Un clic**: pulsa «Export PDF» abajo a la derecha; la descarga comienza sin que la ventana emergente estorbe.
- **Solo parte del chat**: pulsa «Select content», elige los mensajes y confirma con «Export selected».
- **Opciones**: desde el icono de la barra de herramientas configura estilo, portada, índice, razonamiento, resaltado de código, papel (A4 / Letter) y tamaño de fuente.

> Durante la exportación puede aparecer brevemente «La extensión se está depurando»: es el aviso normal del navegador para generar un PDF vectorial.

## Privacidad y permisos

Nada sale de tu navegador. Consulta [PRIVACY.md](PRIVACY.md) y [FAQ.md](FAQ.md).

## Licencia

[MIT](../LICENSE) · Contribuciones bienvenidas: [CONTRIBUTING.md](../CONTRIBUTING.md)

---

⭐ Si te ahorra tiempo, dale una estrella al repositorio.
