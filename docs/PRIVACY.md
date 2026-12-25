# Privacy & Permissions / 隐私与权限

**Short version: everything happens in your browser. Your conversations are never uploaded anywhere.**

**一句话：全部处理都在你的浏览器本地完成，对话内容不会上传到任何服务器。**

---

## What the extension does with your data

| Data | Where it goes |
| --- | --- |
| Conversation text, Markdown, code, links | Read from the open ChatGPT tab in memory, rendered into a local PDF |
| Images in the conversation | Fetched by the extension's background service worker (with `host_permissions`) and embedded as base64 in the PDF |
| Export preferences | Saved in `chrome.storage.local` on your device |
| Large PDF payload | Temporarily stored in IndexedDB (`chatgpt_pdf_export_db`) on your device, deleted after export |
| Generated PDF | Saved via `chrome.downloads.download` to your chosen download folder |

No analytics, no telemetry, no remote API, no account, no API key, no background upload. The source code is public so you can verify this.

| 数据 | 去向 |
| --- | --- |
| 对话文字、Markdown、代码、链接 | 在当前 ChatGPT 标签页内存中读取，渲染成本地 PDF |
| 对话图片 | 由扩展后台 Service Worker 抓取并转 base64 内嵌到 PDF |
| 导出设置 | 保存在本机 `chrome.storage.local` |
| 大体积 PDF 数据 | 临时保存在本机 IndexedDB，导出后清理 |
| 生成的 PDF | 由 `chrome.downloads.download` 保存到本机下载目录 |

无统计、无遥测、无远程接口、无账号、无 API Key、无后台上传，源码完全公开可审计。

---

## Why each permission is requested

| Permission | Reason |
| --- | --- |
| `activeTab`, `tabs`, `scripting` | Detect the active ChatGPT conversation tab and inject the content script |
| `debugger` | Call `Page.printToPDF` on the extension's own print page to generate a vector PDF with embedded images. No remote debugging port is opened; the debugger detaches as soon as printing finishes. |
| `downloads` | Save the PDF with a readable Unicode filename |
| `storage` | Remember export options and hand large base64 payloads between contexts |
| `host_permissions` (`chatgpt.com`, `chat.openai.com`, `*.oaiusercontent.com`, `*.openaiusercontent.com`, `*.openai.com`, `*.blob.core.windows.net`, `https://*/*`) | Read the conversation page and fetch the cross-origin images that the page itself displays so they can be embedded |

> The broad `https://*/*` host permission exists because ChatGPT may serve images from different CDN domains over time. It is used only to fetch `<img>` URLs present in the conversation you are exporting; it is never used to read other websites' content.

| 权限 | 用途 |
| --- | --- |
| `activeTab`、`tabs`、`scripting` | 定位当前 ChatGPT 对话标签页并注入内容脚本 |
| `debugger` | 在扩展内部打印页调用 `Page.printToPDF` 生成矢量 PDF；不开启远程调试端口，结束后立即 detach |
| `downloads` | 以可读的 Unicode 文件名保存 PDF |
| `storage` | 记住导出设置，并在不同上下文间传递大体积 base64 数据 |
| `host_permissions` | 读取对话页面并抓取页面中展示的跨域图片以便内嵌 |

> 放宽到 `https://*/*` 是因为 ChatGPT 的图片 CDN 域名会变化；仅用于抓取当前导出对话中实际出现的 `<img>` 地址，不会读取其他网站内容。

---

## Browser notices

Chrome and Edge briefly display **"Extension is being debugged"** while `Page.printToPDF` runs. This is a standard browser notice for the `debugger` permission and disappears automatically when the PDF is ready.
