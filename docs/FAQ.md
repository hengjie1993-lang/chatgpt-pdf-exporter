# FAQ / 常见问题

## English

### Where is the export button?
On any ChatGPT conversation page, a floating bar with **Export PDF** and **Select content** stays visible at the bottom-right of the viewport (just above the message composer). You can also use the extension icon in the toolbar. If you don't see it, refresh the ChatGPT tab after installing or reloading the extension.

### Why does Chrome say "Extension is being debugged"?
Generating a high-fidelity vector PDF with embedded images requires Chromium's `Page.printToPDF` via the `debugger` permission. The notice is normal and disappears automatically once the PDF is saved.

### Some images were not embedded. What can I do?
The extension tries multiple strategies: background proxy (with and without cookies), `srcset` alternatives, and canvas export of already-rendered images. If an image URL has expired or requires separate authentication, a clickable **"View original image"** link is placed in the PDF instead of silently dropping it. Refreshing the ChatGPT page so images reload, then exporting again, usually fixes expired URLs.

### Does it work with long conversations?
Yes. The content script scrolls through the conversation to mount virtualized messages, including ChatGPT's `column-reverse` scroll containers, and reassembles messages in chronological order.

### Can I export only part of a conversation?
Yes. Click **Select content** on the floating bar (or in popup options), tick the messages you want, and click **Export selected**.

### Does the extension send my conversations anywhere?
No. Everything runs locally. See [PRIVACY.md](PRIVACY.md).

### Why does the exported PDF look different from ChatGPT?
The default **Native** theme is designed to match the ChatGPT page. If you want a formal archive layout with a cover and table of contents, switch to **Document** in the toolbar popup. If your settings still show the old Document theme, reload the extension once — old saved options are migrated automatically.

### Where is the PDF saved?
In your browser's default download folder, named after the conversation title (e.g. `My Conversation_ChatGPT_20261225.pdf`).

---

## 简体中文

### 导出按钮在哪里？
打开任意 ChatGPT 对话后，页面右下角（输入框上方）常驻「导出 PDF」和「选择内容」悬浮条；也可以点工具栏扩展图标。如果看不到，安装或重新加载扩展后刷新 ChatGPT 页面。

### 为什么提示「扩展程序正在调试」？
生成保留图片的高质量矢量 PDF 需要 `debugger` 权限调用 Chromium 的 `Page.printToPDF`，属于浏览器正常提示，导出结束自动消失。

### 为什么有图片没内嵌？
插件会依次尝试后台代理（带/不带 Cookie）、`srcset` 备用地址和已加载图像 canvas 导出。若图片链接本身已过期或需单独登录，PDF 中会保留可点击的「点击查看原图」占位，不会静默丢失。刷新页面让图片重新加载后再导出通常可解决。

### 长对话能完整导出吗？
可以。脚本会自动滚动挂载虚拟列表中的消息（兼容新版 `column-reverse` 容器），并按时间顺序重排。

### 能只导出一部分吗？
可以。点「选择内容」勾选需要的提问和回答，再点「导出所选」。

### 会上传我的对话吗？
不会，全部本地处理。详见 [PRIVACY.md](PRIVACY.md)。

### 导出的版式和 ChatGPT 不一致？
默认是「原貌还原」主题；如需要封面和目录，可在弹窗切换「文档排版」。若旧设置仍显示文档版，重载一次扩展即可自动迁移到新默认。
