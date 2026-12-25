# ChatGPT 对话完整导出 PDF

**把任意一段 ChatGPT 对话完整导出为排版清爽、可搜索的 PDF：文字、图片、链接、代码块、表格、附件与思考过程全部保留。100% 本地运行，免费开源，无需 API Key、无需登录。**

[English](../README.md) · [简体中文](README.zh-CN.md) · [日本語](README.ja.md) · [Español](README.es.md) · [Deutsch](README.de.md) · [Français](README.fr.md) · [한국어](README.ko.md)

![Chrome / Edge · Manifest V3 · MIT](https://img.shields.io/badge/browsers-Chrome%20%7C%20Edge-4285F4?logo=googlechrome&logoColor=white)
![Manifest V3](https://img.shields.io/badge/Manifest-V3-10A37F?logo=chromium&logoColor=white)
![License: MIT](https://img.shields.io/badge/license-MIT-blue)
![隐私：纯本地](https://img.shields.io/badge/privacy-100%25%20local-success)

---

## 效果预览

打开任意 ChatGPT 对话，页面右下角（输入框上方）常驻悬浮导出条，长对话也不用拉到最底部找按钮。

![页内悬浮导出按钮](../assets/demo.png)

导出的 PDF 贴近 ChatGPT 网页原貌：用户提问右对齐灰底气泡、回答全宽无框、列表紧凑、代码块浅灰底、图片无边框、链接可直接点击。

![导出 PDF 预览](../assets/sample-page.png)

[下载脱敏示例 PDF](../assets/sample-export.pdf)（虚构演示对话，不含任何真实个人信息）。

---

## 为什么做这个插件？

直接用浏览器 `Ctrl+P` 打印 ChatGPT，经常出现图片被裁切、表格错乱、段落间距巨大、只剩纯文字等问题；不少「ChatGPT 导出 PDF」工具要么要 API Key、要么把对话上传到第三方服务器、要么丢失内嵌图片。

本扩展全部在浏览器本地完成：

- **内容完整**：提问、回答、Markdown 标题与列表、引用、表格、行内/围栏代码、链接、文件附件、思考过程。
- **图片全部内嵌**：上传图（含 `blob:` 临时链接）、对话内嵌图、AI 生成图、跨域 CDN 图片统统由后台 Service Worker 代理抓取并转 base64；支持 `srcset` 多候选回退、带/不带 Cookie 重试、已加载图像 canvas 兜底，避免图片悄悄丢失。
- **杜绝图文重叠**：剥离 ChatGPT 图片上的绝对定位、负边距、transform、固定尺寸容器，让图片回归正常文档流。
- **版式可选**：默认「原貌还原」贴近网页；需要正式存档可切「文档排版」，附封面、目录与消息头。
- **自由选择导出**：勾选想导出的提问/回答，不必整段一箩筐下载。
- **隐私优先**：无遥测、无服务器、无 API Key、无登录，对话内容永远不离开本机。

## 功能一览

| 功能 | 说明 |
| --- | --- |
| 长对话抓取 | 自动滚动加载，兼容新版 `column-reverse` 与虚拟滚动 DOM |
| 图片 | 上传图、内嵌图、生成图、跨域图、`srcset` 回退，全部 base64 内嵌 |
| 链接 | 正文链接与引用来源在 PDF 中可直接点击 |
| 代码 | 16+ 语言语法高亮、自动换行、语言标签 |
| Markdown | 标题、加粗/斜体、有序/无序列表、引用、表格、分隔线 |
| 附件与思考 | 文件附件徽章、可展开的思考过程 |
| 三种导出方式 | 页内悬浮按钮、勾选部分内容、工具栏弹窗 |
| 版式主题 | **原貌还原**（默认）与 **文档排版**（封面 + 目录 + 消息头） |
| 纸张与字号 | A4 / Letter，紧凑 / 标准 / 舒适，可选封面与目录 |
| 输出 | 基于 Chromium `Page.printToPDF` 的矢量 PDF，支持中文文件名 |

## 安装（Chrome / Edge）

1. 下载并解压本仓库（或 `git clone`）。
2. Chrome 打开 `chrome://extensions`，Edge 打开 `edge://extensions`。
3. 开启右上角「开发者模式」。
4. 点击「加载已解压的扩展程序」，选择**直接包含 `manifest.json` 的文件夹**（即本仓库根目录，不要多套一层）。
5. 打开 [chatgpt.com](https://chatgpt.com) 刷新一次，进入任意对话即可使用。

> 建议把扩展图标固定到工具栏，方便调整导出设置。

## 使用

### 1. 一键导出
打开对话，点击右下角悬浮「导出 PDF」。确认后自动开始下载，弹窗不会遮挡下载结果。

### 2. 只导出选中的内容
点悬浮条「选择内容」，逐条勾选需要的提问和回答，再点「导出所选」。提供全选、仅提问、仅回答、清空快捷操作。

### 3. 弹窗设置
点击工具栏图标，可切换版式（原貌还原 / 文档排版）、封面、目录、思考过程、代码高亮、附件徽章、纸张和字号。设置本地保存。

> 导出时浏览器可能短暂提示「扩展程序正在调试」，这是生成高质量矢量 PDF 所需的正常权限提示，结束后自动消失。

## 选项

| 选项 | 默认 | 说明 |
| --- | --- | --- |
| 版式风格 | 原貌还原 | 原貌还原贴近网页；文档排版适合正式存档 |
| 封面页 | 关 | 标题、统计与导出信息（文档排版） |
| 对话目录 | 关 | 可点击跳转的消息目录（文档排版） |
| 思考过程 | 开 | 包含 reasoning / thinking 区块 |
| 代码高亮 | 开 | 代码块语法着色 |
| 附件徽章 | 开 | 显示上传文件名称 |
| 纸张 | A4 | A4 或 Letter |
| 字号 | 标准 | 紧凑 / 标准 / 舒适 |

## 隐私与权限

所有处理都在本机浏览器完成，不上传任何对话、图片或文件。各权限用途详见 [docs/PRIVACY.md](PRIVACY.md)，常见问题见 [docs/FAQ.md](FAQ.md)。

| 权限 | 用途 |
| --- | --- |
| `debugger` | 调用 `Page.printToPDF` 生成含内嵌图片的矢量 PDF |
| `downloads` | 以可读的中文/Unicode 文件名保存 PDF |
| `storage` | 记住导出设置，并临时存放大体积 base64 数据 |
| `host_permissions` | 读取 ChatGPT 页面并在页面上下文中代理跨域图片 |

## 开发

```bash
node scripts/validate.mjs     # 校验 manifest 与脚本语法
node scripts/build-zip.mjs    # 打包发布用 zip
```

欢迎提交 Issue、翻译与 PR，见 [CONTRIBUTING.md](../CONTRIBUTING.md)。

## 更新日志

见 [CHANGELOG.md](../CHANGELOG.md)。

## 许可

[MIT](../LICENSE)，可自由用于个人与商业用途。

---

⭐ 如果这个项目帮到了你，欢迎点个 Star，让更多人找到它。
