/**
 * 高保真打印版排版渲染器
 * 将结构化会话数据渲染成适合 Chromium printToPDF 的精美文档。
 */
import { highlightCode, detectLanguage } from './highlight.js';

function escapeHtml(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatDate(iso) {
  try {
    const d = new Date(iso);
    return new Intl.DateTimeFormat('zh-CN', {
      year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit',
    }).format(d);
  } catch (_) {
    return iso || '';
  }
}

function roleMeta(role) {
  switch (role) {
    case 'user': return { label: '我 · 提问', badge: 'U', cls: 'user' };
    case 'system': return { label: '系统', badge: 'S', cls: 'system' };
    case 'tool': return { label: '工具调用', badge: 'T', cls: 'tool' };
    default: return { label: 'ChatGPT · 回答', badge: 'AI', cls: 'assistant' };
  }
}

function safeFilename(title) {
  return (title || 'ChatGPT对话')
    .replace(/[\\/:*?"<>|\r\n\t]/g, '_')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80) || 'ChatGPT对话';
}

export function buildFilename(title, options = {}) {
  const d = new Date();
  const stamp = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
  return `${safeFilename(title)}_ChatGPT_${stamp}.pdf`;
}

function buildCss(options) {
  const fontSize = options.fontSize === 'compact' ? '9.2pt' : options.fontSize === 'large' ? '11pt' : '10pt';
  const pageRule = options.paperSize === 'letter'
    ? '@page { size: letter; margin: 16mm 14mm 18mm; }'
    : '@page { size: A4; margin: 16mm 14mm 18mm; }';

  const nativeCss = `
/* ============ ChatGPT 原貌还原主题（对齐网页正文排版） ============ */
body.theme-native {
  background: #ffffff; color: #0d0d0d;
  font-family: ui-sans-serif, -apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial,
    "PingFang SC", "Microsoft YaHei", "Noto Sans CJK SC", sans-serif;
  font-size: 11.5pt; line-height: 1.75;
}
body.theme-native .doc-header-band { display: none; }
body.theme-native .msg { margin: 0 0 20px; }
body.theme-native .msg-head { display: none; }
body.theme-native .msg-card {
  background: transparent !important; border: 0 !important;
  border-radius: 0 !important; padding: 0 !important;
}
body.theme-native .msg.user { display: flex; justify-content: flex-end; }
body.theme-native .msg.user .msg-card {
  background: #f4f4f4 !important; border-radius: 18px !important;
  padding: 9px 16px !important; max-width: 82%;
}
body.theme-native .msg.user .msg-body { white-space: pre-wrap; }
body.theme-native .msg.assistant .msg-body { width: 100%; }
/* ChatGPT 的 markdown 用语义标签排版，去掉 pre-wrap 产生的多余空行 */
body.theme-native .msg.assistant .msg-body .whitespace-pre-wrap,
body.theme-native .msg.assistant .msg-body [class*="whitespace-pre-wrap"] {
  white-space: normal !important;
}
body.theme-native .reasoning {
  background: #fafafa; border-color: #e8e8e8; color: #666; font-size: 9pt;
}
body.theme-native .reasoning-title { color: #888; }
body.theme-native .attachment-chip { background: #f4f4f4; border-color: #e5e5e5; font-size: 8pt; }
body.theme-native .msg-body h1, body.theme-native .msg-body h2, body.theme-native .msg-body h3,
body.theme-native .msg-body h4, body.theme-native .msg-body h5, body.theme-native .msg-body h6 {
  font-weight: 650; color: #0d0d0d; margin: 14px 0 6px;
}
body.theme-native .msg-body h1 { font-size: 15pt; border-bottom: 0; }
body.theme-native .msg-body h2 { font-size: 13pt; }
body.theme-native .msg-body h3 { font-size: 11.5pt; }
body.theme-native .msg-body p { margin: 0 0 9px; }
body.theme-native .msg-body ul, body.theme-native .msg-body ol { padding-left: 24px; margin: 6px 0 10px; }
body.theme-native .msg-body li { margin: 2.5px 0; }
body.theme-native .msg-body li > p { margin: 0 0 3px; }
body.theme-native .msg-body blockquote {
  border-left-color: #b4b4b4; border-left-width: 3px; background: transparent;
  color: #444; padding-left: 14px; margin: 8px 0;
}
body.theme-native .msg-body code:not(pre code) {
  background: #f4f4f4; color: #0d0d0d; padding: 2px 5px; border-radius: 4px;
}
body.theme-native .msg-body table { font-size: 9.5pt; }
body.theme-native .msg-body th, body.theme-native .msg-body td { border-color: #e5e5e5; padding: 7px 10px; }
body.theme-native .msg-body th { background: #f9f9f9; color: #0d0d0d; }
body.theme-native .msg-body tbody tr:nth-child(even) { background: #ffffff; }
/* ChatGPT 代码块为浅灰底、深色字 */
body.theme-native .msg-body pre {
  background: #f4f4f4; color: #24292f; border: 0; border-radius: 8px;
  padding: 12px 14px; font-size: 8.8pt; line-height: 1.55;
}
body.theme-native .code-cap {
  color: #6e7781; border-bottom-color: #e5e7eb;
}
body.theme-native .tok-keyword { color: #cf222e; }
body.theme-native .tok-string { color: #0a3069; }
body.theme-native .tok-number { color: #0550ae; }
body.theme-native .tok-comment { color: #6e7781; }
body.theme-native .tok-func { color: #8250df; }
body.theme-native .tok-tag { color: #116329; }
body.theme-native .tok-attr { color: #0550ae; }
body.theme-native .tok-punct { color: #57606a; }
body.theme-native .tok-meta { color: #0550ae; }
body.theme-native .msg-body a { color: #0b57d0; }
body.theme-native .msg-body img, body.theme-native .export-extra-images img {
  border: 0 !important; border-radius: 8px !important; margin: 9px 0 !important;
}
body.theme-native .export-extra-images { justify-content: flex-end; }
`;

  return `
${pageRule}
* { box-sizing: border-box; }
html, body {
  margin: 0; padding: 0;
  color: #1c2330;
  background: #ffffff;
  font-family: "PingFang SC", "Microsoft YaHei", "Hiragino Sans GB", "Noto Sans CJK SC", "Segoe UI", system-ui, -apple-system, sans-serif;
  font-size: ${fontSize};
  line-height: 1.68;
  -webkit-print-color-adjust: exact;
  print-color-adjust: exact;
}
a { color: #1d4ed8; text-decoration: underline; text-underline-offset: 2px; overflow-wrap: anywhere; }
a.ext-link::after { content: " ↗"; font-size: 0.76em; color: #64748b; text-decoration: none; }
a[href^="#"] { color: inherit; text-decoration: none; }

/* ---------- 封面 ---------- */
.cover {
  height: 246mm;
  display: flex; flex-direction: column; justify-content: space-between;
  page-break-after: always; break-after: page;
  position: relative; padding: 12mm 4mm 4mm;
}
.cover-top { display: flex; align-items: center; gap: 10px; }
.cover-mark {
  width: 34px; height: 34px; border-radius: 9px;
  background: linear-gradient(140deg, #10a37f, #0d8a6a);
  color: #fff; display: flex; align-items: center; justify-content: center;
  font-weight: 700; font-size: 15px; letter-spacing: -0.5px;
}
.cover-brand { font-size: 9pt; font-weight: 700; letter-spacing: 1.6px; color: #64748b; text-transform: uppercase; }
.cover-main { margin-top: 26mm; }
.cover-kicker {
  display: inline-block; font-size: 8.5pt; font-weight: 700; letter-spacing: 1.5px;
  color: #0d8a6a; background: #e7f6f1; padding: 4px 11px; border-radius: 999px; margin-bottom: 16px;
}
.cover-title {
  font-size: 26pt; line-height: 1.32; font-weight: 750; letter-spacing: -0.4px;
  color: #111827; margin: 0 0 14px; word-break: break-word;
}
.cover-rule { width: 56px; height: 4px; border-radius: 3px; background: linear-gradient(90deg, #10a37f, #3b82f6); margin-bottom: 22px; }
.cover-sub { color: #64748b; font-size: 10.5pt; margin: 0; }
.cover-stats {
  display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin-top: 26mm;
}
.stat-card {
  border: 1px solid #e5e9f0; border-radius: 10px; padding: 12px 14px; background: #f8fafc;
}
.stat-num { font-size: 19pt; font-weight: 750; color: #0f172a; line-height: 1.2; }
.stat-label { font-size: 8.2pt; color: #64748b; margin-top: 3px; }
.cover-meta {
  border-top: 1px solid #e5e9f0; padding-top: 12px; margin-top: 14mm;
  font-size: 8.5pt; color: #64748b; line-height: 1.9;
}
.cover-meta .label { display: inline-block; width: 76px; color: #94a3b8; }
.cover-meta a { color: #475569; text-decoration: none; }
.cover-footer {
  display: flex; justify-content: space-between; align-items: center;
  font-size: 8pt; color: #94a3b8; border-top: 1px solid #eef2f6; padding-top: 10px;
}

/* ---------- 目录 ---------- */
.toc { page-break-after: always; break-after: page; }
.toc-title { font-size: 18pt; font-weight: 750; margin: 0 0 4px; color: #111827; }
.toc-desc { color: #64748b; font-size: 9pt; margin: 0 0 18px; }
.toc-list { list-style: none; margin: 0; padding: 0; }
.toc-item {
  display: flex; align-items: baseline; gap: 10px;
  padding: 5px 0; border-bottom: 1px dashed #e5e9f0; font-size: 8.8pt;
  break-inside: avoid;
}
.toc-compact .toc-item { padding: 2.5px 0; font-size: 8pt; }
.toc-compact .toc-num { flex-basis: 22px; }
.toc-more { margin-top: 10px; font-size: 8pt; color: #94a3b8; }
.toc-num {
  flex: 0 0 26px; font-size: 8pt; font-weight: 700; color: #94a3b8;
  font-variant-numeric: tabular-nums;
}
.toc-role {
  flex: 0 0 58px; font-size: 7.8pt; font-weight: 700; text-align: center;
  padding: 1px 6px; border-radius: 4px;
}
.toc-role.user { background: #e8f1ff; color: #1d4ed8; }
.toc-role.assistant { background: #e7f6f1; color: #0d8a6a; }
.toc-text { color: #334155; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; flex: 1; }

/* ---------- 消息 ---------- */
.doc-header-band {
  display: flex; align-items: center; justify-content: space-between;
  border-bottom: 2px solid #10a37f; padding-bottom: 8px; margin-bottom: 16px;
}
.doc-header-band .t { font-size: 12pt; font-weight: 700; color: #0f172a; max-width: 72%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.doc-header-band .s { font-size: 8pt; color: #94a3b8; }

.msg { margin: 0 0 14px; padding: 0 0 6px; }
.msg-head {
  display: flex; align-items: center; gap: 9px;
  margin-bottom: 7px; break-after: avoid; page-break-after: avoid;
}
.msg-badge {
  width: 25px; height: 25px; border-radius: 7px; flex: 0 0 25px;
  display: flex; align-items: center; justify-content: center;
  font-size: 8pt; font-weight: 800; letter-spacing: -0.2px;
}
.msg.user .msg-badge { background: #2563eb; color: #fff; }
.msg.assistant .msg-badge { background: #10a37f; color: #fff; }
.msg.system .msg-badge, .msg.tool .msg-badge { background: #64748b; color: #fff; }
.msg-role { font-size: 9pt; font-weight: 750; color: #1e293b; }
.msg-index { font-size: 8pt; color: #94a3b8; font-variant-numeric: tabular-nums; }
.msg-tags { margin-left: auto; display: flex; gap: 5px; }
.msg-tag {
  font-size: 7.4pt; color: #64748b; background: #f1f5f9;
  padding: 1px 6px; border-radius: 4px;
}
.msg-card {
  border-radius: 9px; padding: 11px 15px;
  border: 1px solid #e8edf4;
  background: #ffffff;
}
.msg.user .msg-card { background: #f5f8ff; border-color: #dbe7ff; border-left: 3px solid #3b82f6; }
.msg.assistant .msg-card { border-left: 3px solid #10a37f; }
.msg.system .msg-card, .msg.tool .msg-card { background: #f8fafc; border-left: 3px solid #94a3b8; }
.msg-body > :first-child { margin-top: 0; }
.msg-body > :last-child { margin-bottom: 0; }

/* 思考过程 */
.reasoning {
  border: 1px solid #e9e5ff; background: #faf9ff; border-radius: 7px;
  padding: 8px 12px; margin: 0 0 10px; font-size: 8.7pt; color: #5b5678;
  break-inside: avoid;
}
.reasoning-title {
  font-size: 7.8pt; font-weight: 750; letter-spacing: 0.4px; color: #7c6fd6;
  margin-bottom: 4px; text-transform: uppercase;
}
.reasoning p { margin: 4px 0; }

/* 附件徽章 */
.attachments { display: flex; flex-wrap: wrap; gap: 6px; margin: 0 0 9px; }
.attachment-chip {
  display: inline-flex; align-items: center; gap: 5px;
  font-size: 8pt; color: #475569; background: #eef2f7;
  border: 1px solid #dde4ee; border-radius: 6px; padding: 3px 8px;
  break-inside: avoid; max-width: 100%; overflow-wrap: anywhere;
}

/* ---------- Markdown 内容 ---------- */
.msg-body p { margin: 0 0 8px; }
.msg-body h1, .msg-body h2, .msg-body h3, .msg-body h4, .msg-body h5, .msg-body h6 {
  margin: 14px 0 6px; line-height: 1.35; font-weight: 750; color: #0f172a;
  break-after: avoid; page-break-after: avoid;
}
.msg-body h1 { font-size: 15pt; border-bottom: 1px solid #e5e9f0; padding-bottom: 4px; }
.msg-body h2 { font-size: 13pt; }
.msg-body h3 { font-size: 11.5pt; }
.msg-body h4, .msg-body h5, .msg-body h6 { font-size: 10.5pt; }
.msg-body ul, .msg-body ol { margin: 6px 0 9px; padding-left: 22px; }
.msg-body li { margin: 3px 0; break-inside: avoid; }
.msg-body li > p { margin: 0 0 4px; }
.msg-body blockquote {
  margin: 8px 0; padding: 6px 12px; border-left: 3px solid #93c5fd;
  background: #f4f8ff; color: #334155; border-radius: 0 6px 6px 0;
  break-inside: avoid;
}
.msg-body blockquote p:last-child { margin-bottom: 0; }
.msg-body hr { border: 0; border-top: 1px solid #e5e9f0; margin: 12px 0; }
.msg-body strong { font-weight: 700; color: #0f172a; }
.msg-body code:not(pre code) {
  font-family: "Cascadia Code", "JetBrains Mono", Consolas, "SFMono-Regular", monospace;
  font-size: 0.88em; background: #eef2f8; color: #b91c5b;
  padding: 1px 4px; border-radius: 4px; overflow-wrap: anywhere;
}
.msg-body table {
  width: 100%; border-collapse: collapse; margin: 9px 0; font-size: 9pt;
}
.msg-body thead { display: table-header-group; }
.msg-body tr { break-inside: avoid; }
.msg-body th, .msg-body td {
  border: 1px solid #dce3ee; padding: 6px 9px; text-align: left; vertical-align: top;
  overflow-wrap: anywhere;
}
.msg-body th { background: #eef3fa; font-weight: 700; color: #1e293b; }
.msg-body tbody tr:nth-child(even) { background: #fafbfd; }
.msg-body pre {
  margin: 9px 0; padding: 11px 13px; border-radius: 8px;
  background: #111827; color: #e5e7eb;
  font-family: "Cascadia Code", "JetBrains Mono", Consolas, "SFMono-Regular", monospace;
  font-size: 8.3pt; line-height: 1.52;
  white-space: pre-wrap; overflow-wrap: anywhere; word-break: break-word;
  break-inside: avoid; page-break-inside: avoid;
  border: 1px solid #1f2937;
}
.msg-body pre code {
  font-family: inherit; font-size: inherit; background: none; color: inherit; padding: 0;
}
.code-cap {
  font-family: "Cascadia Code", Consolas, monospace;
  font-size: 7.2pt; color: #9ca3af; letter-spacing: 0.4px;
  display: flex; justify-content: space-between; margin-bottom: 6px;
  padding-bottom: 5px; border-bottom: 1px solid #273244;
}
.tok-keyword { color: #c792ea; font-weight: 600; }
.tok-string { color: #a5e075; }
.tok-number { color: #f78c6c; }
.tok-comment { color: #7d8797; font-style: italic; }
.tok-func { color: #82aaff; }
.tok-tag { color: #f07178; }
.tok-attr { color: #ffcb6b; }
.tok-punct { color: #89ddff; }
.tok-meta { color: #ffcb6b; }

/* 图片：强制回归正常文档流，杜绝 ChatGPT 的 absolute / 负边距 / 固定高度壳与文字交叠 */
.msg-body img, .export-extra-images img {
  display: block !important;
  position: static !important;
  float: none !important;
  clear: none !important;
  transform: none !important;
  z-index: auto !important;
  width: auto !important;
  max-width: 100% !important;
  height: auto !important;
  max-height: 195mm !important;
  margin: 10px 0 !important;
  border-radius: 7px; border: 1px solid #e2e8f0;
  break-inside: avoid; page-break-inside: avoid;
  background: #f8fafc;
}
.msg-body figure, .msg-body [data-testid*="image"],
.msg-body [class*="imagegen"], .msg-body [class*="image-gen"],
.msg-body [class~="group/imagegen-image"], .msg-body [class*="picture"] {
  position: static !important;
  float: none !important;
  display: block !important;
  width: auto !important;
  height: auto !important;
  max-height: none !important;
  min-height: 0 !important;
  margin: 0 !important;
  padding: 0 !important;
  overflow: visible !important;
  transform: none !important;
  break-inside: avoid;
}
.msg-body figure { margin: 9px 0 !important; text-align: center; }
.msg-body figcaption { font-size: 8pt; color: #64748b; margin-top: 4px; }
.export-extra-images {
  display: grid !important; grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px; margin: 0 0 10px !important; break-inside: avoid;
  position: static !important; height: auto !important; overflow: visible !important;
}
.export-extra-images:has(> :only-child) { grid-template-columns: minmax(0, 1fr); }
.export-extra-images img {
  width: 100% !important; max-width: 100% !important; max-height: 62mm !important;
  height: auto !important; object-fit: contain; margin: 0 !important;
}
.msg-body .whitespace-pre-wrap,
.msg-body [class*="whitespace-pre-wrap"] {
  white-space: pre-wrap; overflow-wrap: anywhere;
}
.image-fallback {
  display: inline-flex; align-items: center; gap: 6px;
  border: 1px dashed #94a3b8; border-radius: 7px; padding: 7px 11px;
  background: #f8fafc; font-size: 8.5pt; color: #475569; margin: 6px 0;
  break-inside: avoid;
}
.export-extra-images .image-fallback { max-width: 100%; }

/* 数学公式 */
.katex { font-size: 1.05em; }
.katex svg { max-width: 100%; height: auto; vertical-align: middle; }
math { font-size: 1.05em; }
sup, sub { line-height: 0; }
${nativeCss}
`;
}

function buildCover(payload, options) {
  const s = payload.stats || {};
  const url = payload.url || '';
  return `
<section class="cover">
  <div>
    <div class="cover-top">
      <div class="cover-mark">AI</div>
      <div class="cover-brand">ChatGPT Conversation Archive</div>
    </div>
    <div class="cover-main">
      <span class="cover-kicker">完整对话存档</span>
      <h1 class="cover-title">${escapeHtml(payload.title || 'ChatGPT 对话记录')}</h1>
      <div class="cover-rule"></div>
      <p class="cover-sub">包含全部提问与回答、图片、链接、代码、表格及附件</p>
    </div>
    <div class="cover-stats">
      <div class="stat-card"><div class="stat-num">${s.messages || 0}</div><div class="stat-label">消息总数</div></div>
      <div class="stat-card"><div class="stat-num">${s.images || 0}</div><div class="stat-label">内嵌图片</div></div>
      <div class="stat-card"><div class="stat-num">${s.links || 0}</div><div class="stat-label">超链接</div></div>
      <div class="stat-card"><div class="stat-num">${s.userMessages || 0}</div><div class="stat-label">我的提问</div></div>
    </div>
    <div class="cover-meta">
      <div><span class="label">导出时间</span>${escapeHtml(formatDate(payload.exportedAt))}</div>
      <div><span class="label">对话来源</span>${url ? `<a href="${escapeHtml(url)}">${escapeHtml(url)}</a>` : 'ChatGPT'}</div>
      ${s.failedImages ? `<div><span class="label">备注</span>有 ${s.failedImages} 张图片未能内嵌，已保留原始链接</div>` : ''}
    </div>
  </div>
  <div class="cover-footer">
    <span>全部内容在本地浏览器处理，不经过任何第三方服务器</span>
    <span>ChatGPT → PDF</span>
  </div>
</section>`;
}

function buildToc(payload) {
  const all = payload.messages || [];
  const compact = all.length > 20;
  const limit = compact ? 30 : all.length;
  const items = all.slice(0, limit).map((m, i) => {
    const meta = roleMeta(m.role);
    const excerpt = (m.plainText || '').replace(/\s+/g, ' ').slice(0, 74) || '（图片或附件消息）';
    return `<li class="toc-item">
      <span class="toc-num">${String(i + 1).padStart(2, '0')}</span>
      <span class="toc-role ${meta.cls}">${meta.cls === 'user' ? '提问' : '回答'}</span>
      <a class="toc-text" href="#msg-${i + 1}">${escapeHtml(excerpt)}</a>
    </li>`;
  }).join('');
  const more = all.length > limit
    ? `<p class="toc-more">目录仅列出前 ${limit} 条，完整对话共 ${all.length} 条消息，详见正文。</p>`
    : '';
  return `<section class="toc ${compact ? 'toc-compact' : ''}">
    <h2 class="toc-title">对话目录</h2>
    <p class="toc-desc">共 ${all.length} 条消息，点击条目可跳转至对应位置</p>
    <ul class="toc-list">${items}</ul>
    ${more}
  </section>`;
}

/** 对消息 HTML 做打印期后处理：代码高亮、图片降级、链接美化、清理残留控件 */
function polishContent(container, options) {
  // 先把失败图片转成可点击占位，避免被后续「隐藏元素」清理误删
  for (const img of Array.from(container.querySelectorAll('img[data-export-image-failed="1"]'))) {
    const fallback = document.createElement('span');
    fallback.className = 'image-fallback';
    fallback.setAttribute('data-gptpdf-fallback', '1');
    const src = img.getAttribute('src') || '#';
    fallback.innerHTML = `<span>图片未能内嵌，</span><a class="ext-link" href="${escapeHtml(src)}">点击查看原图</a>`;
    img.replaceWith(fallback);
  }

  // 移除残留的按钮/操作条/隐藏元素（但保留包裹失败图片占位的容器）
  const protect = (el) => el.querySelector('[data-gptpdf-fallback], .image-fallback');
  for (const el of Array.from(container.querySelectorAll('button, [role="button"], script, style, iframe, [aria-hidden="true"]'))) {
    if (el.tagName !== 'SVG' && !el.closest('.katex') && !protect(el)) el.remove();
  }
  for (const el of Array.from(container.querySelectorAll('[hidden], [style*="display: none"], [style*="display:none"]'))) {
    // KaTeX 的 MathML 隐藏副本需要保留（视觉 HTML 在其后）
    if (!el.closest('.katex') && el.tagName !== 'SEMANTICS' && el.tagName !== 'ANNOTATION' && !protect(el)) el.remove();
  }

  // 代码块高亮 + 语言标签
  for (const pre of Array.from(container.querySelectorAll('pre'))) {
    const codeEl = pre.querySelector('code') || pre;
    const raw = codeEl.textContent || '';
    const lang = detectLanguage(pre) || 'code';
    const highlighted = options.highlightCode === false ? escapeHtml(raw) : highlightCode(raw, lang);
    const cap = document.createElement('div');
    cap.className = 'code-cap';
    cap.innerHTML = `<span>${escapeHtml(lang.toUpperCase().slice(0, 28))}</span><span></span>`;
    const code = document.createElement('code');
    code.innerHTML = highlighted || ' ';
    pre.innerHTML = '';
    pre.appendChild(cap);
    pre.appendChild(code);
    // 包裹层避免复制按钮溢出
    pre.classList.add('export-code');
  }

  // 图片属性清理（失败占位已在开头处理）
  for (const img of Array.from(container.querySelectorAll('img'))) {
    const alt = img.getAttribute('data-alt') || img.getAttribute('alt');
    if (alt && !img.getAttribute('title')) img.setAttribute('title', alt);
    img.removeAttribute('data-export-image');
    img.removeAttribute('data-export-image-failed');
    img.removeAttribute('data-attachment-image');
    img.removeAttribute('data-width');
    img.removeAttribute('data-height');
    img.removeAttribute('data-alt');
  }

  // 链接
  for (const a of Array.from(container.querySelectorAll('a[href]'))) {
    const href = a.getAttribute('href') || '';
    if (/^https?:\/\//i.test(href)) a.classList.add('ext-link');
    a.setAttribute('rel', 'noopener noreferrer');
  }

  // KaTeX SVG 增加尺寸保护
  for (const svg of Array.from(container.querySelectorAll('svg'))) {
    if (!svg.getAttribute('viewBox') && svg.getAttribute('width') && svg.getAttribute('height')) {
      svg.setAttribute('viewBox', `0 0 ${svg.getAttribute('width')} ${svg.getAttribute('height')}`);
    }
    svg.removeAttribute('style');
  }

  // 兜底：清除任何残留的绝对定位 / 负边距 / 固定尺寸内联样式，防止图片与文字交叠
  for (const el of Array.from(container.querySelectorAll('[style]'))) {
    if (el.closest('.katex')) continue;
    const cleaned = (el.getAttribute('style') || '')
      .replace(/(?:^|;)\s*(?:position|inset|top|left|right|bottom|float|clear|transform|z-index|height|max-height|min-height|width|max-width|min-width|margin[^:]*|overflow[^:]*)(\s*:[^;]*)?;?/gi, ';')
      .replace(/;{2,}/g, ';')
      .replace(/^;+|;+$/g, '')
      .trim();
    if (cleaned) el.setAttribute('style', cleaned);
    else el.removeAttribute('style');
  }
  return container;
}

function renderMessage(msg, i, options) {
  const meta = roleMeta(msg.role);
  const tags = [];
  if (msg.imageCount) tags.push(`<span class="msg-tag">${msg.imageCount} 图</span>`);
  if (msg.attachments && msg.attachments.length) tags.push(`<span class="msg-tag">${msg.attachments.length} 附件</span>`);

  const parser = new DOMParser();
  const bodyDoc = parser.parseFromString(`<div class="msg-body">${msg.html || ''}</div>`, 'text/html');
  let body = bodyDoc.body.firstElementChild;
  polishContent(body, options);

  let reasoningHtml = '';
  if (options.includeReasoning !== false && msg.reasoningHtml) {
    const rDoc = parser.parseFromString(`<div class="reasoning-body">${msg.reasoningHtml}</div>`, 'text/html');
    const rBody = polishContent(rDoc.body.firstElementChild, options);
    reasoningHtml = `<div class="reasoning"><div class="reasoning-title">思考过程</div>${rBody.innerHTML}</div>`;
  }

  const attachmentsHtml = options.includeAttachments !== false && msg.attachments && msg.attachments.length
    ? `<div class="attachments">${msg.attachments.map((a) => `<span class="attachment-chip">📎 ${escapeHtml(a)}</span>`).join('')}</div>`
    : '';

  return `<article class="msg ${meta.cls}" id="msg-${i + 1}">
    <div class="msg-head">
      <span class="msg-badge">${meta.badge}</span>
      <span class="msg-role">${meta.label}</span>
      <span class="msg-index">#${String(i + 1).padStart(2, '0')}</span>
      <span class="msg-tags">${tags.join('')}</span>
    </div>
    <div class="msg-card">
      ${attachmentsHtml}
      ${reasoningHtml}
      <div class="msg-body">${body.innerHTML}</div>
    </div>
  </article>`;
}

export function renderDocument(doc, payload, options = {}) {
  const opts = {
    theme: options.theme || 'native',
    includeCover: options.includeCover === true,
    includeToc: options.includeToc === true,
    includeReasoning: options.includeReasoning !== false,
    includeAttachments: options.includeAttachments !== false,
    highlightCode: options.highlightCode !== false,
    paperSize: options.paperSize || 'A4',
    fontSize: options.fontSize || 'standard',
  };

  const title = payload.title || 'ChatGPT 对话记录';
  const bodyStart = opts.includeCover ? buildCover(payload, opts) : '';
  const toc = opts.includeToc ? buildToc(payload) : '';
  const messages = (payload.messages || []).map((m, i) => renderMessage(m, i, opts)).join('');

  // 不替换整个 document（document.open() 会销毁当前模块执行上下文，导致后续 async 中断）
  // 而是注入 <style> 并填充 body，保证打印页脚本生命周期完整。
  doc.title = title;
  const oldStyle = doc.getElementById('export-print-style');
  if (oldStyle) oldStyle.remove();
  const style = doc.createElement('style');
  style.id = 'export-print-style';
  style.textContent = buildCss(opts);
  doc.head.appendChild(style);

  const headerBand = (opts.includeCover || opts.includeToc)
    ? '<div class="doc-header-band"><span class="t">' + escapeHtml(title) + '</span><span class="s">' + escapeHtml(formatDate(payload.exportedAt)) + '</span></div>'
    : '';

  doc.body.className = opts.theme === 'native' ? 'theme-native' : 'theme-document';
  doc.body.innerHTML = `${bodyStart}${toc}<div class="doc">${headerBand}${messages}</div>`;
  return { title, filename: buildFilename(title, opts) };
}
