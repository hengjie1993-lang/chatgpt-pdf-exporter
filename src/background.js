/**
 * 后台服务：协调内容抓取 → 打印页排版 → CDP 生成矢量 PDF → 下载
 * 全部在本机浏览器内完成，不向任何外部服务器发送数据。
 */
import { savePayload, deletePayload } from './core/store.js';

const CHATGPT_ORIGIN = /^https?:\/\/(chatgpt\.com|chat\.openai\.com)(?:\/|$)/i;
const PRINT_TIMEOUT = 60000;

let activeExport = null; // { token, printTabId, resolve, reject, timer, options, payload }

function escapeHtml(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function notify(type, data = {}) {
  try {
    chrome.runtime.sendMessage({ type, ...data }).catch(() => {});
  } catch (_) {}
}

/* ------------------------------------------------------------------ */
/* 图片代理抓取：Service Worker 享有 host_permissions，可绕过页面 CORS   */
/* ------------------------------------------------------------------ */
const MAX_IMAGE_BYTES = 40 * 1024 * 1024;
const IMAGE_TIMEOUT = 25000;

function arrayBufferToBase64(buffer) {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

async function fetchImageOnce(url, credentials) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), IMAGE_TIMEOUT);
  try {
    const resp = await fetch(url, {
      credentials,
      signal: controller.signal,
      referrer: 'https://chatgpt.com/',
      headers: { Accept: 'image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8' },
    });
    if (!resp.ok) throw new Error('HTTP ' + resp.status);
    const blob = await resp.blob();
    const isImage = (blob.type || '').startsWith('image/') ||
      /\.(png|jpe?g|gif|webp|avif|svg)(\?|$)/i.test(url);
    if (!isImage) throw new Error('not an image');
    if (blob.size > MAX_IMAGE_BYTES) throw new Error('image too large');
    const mime = (blob.type || '').startsWith('image/') ? blob.type : 'image/png';
    return 'data:' + mime + ';base64,' + arrayBufferToBase64(await blob.arrayBuffer());
  } finally {
    clearTimeout(timer);
  }
}

async function fetchImageAsDataUrl(url) {
  let lastErr;
  // 带 Cookie 与不带 Cookie 各试一次：部分签名 CDN 链接附带 Cookie 反而会鉴权失败
  for (const credentials of ['include', 'omit']) {
    try {
      return await fetchImageOnce(url, credentials);
    } catch (err) {
      lastErr = err;
      if (String(err && err.message).includes('image too large')) break;
    }
  }
  throw lastErr || new Error('fetch failed');
}

async function ensureContentScript(tabId) {
  try {
    const resp = await chrome.tabs.sendMessage(tabId, { type: 'PING' });
    if (resp && resp.ok) return true;
  } catch (_) { /* 需要注入 */ }
  await chrome.scripting.executeScript({ target: { tabId }, files: ['src/content.js'] });
  const resp = await chrome.tabs.sendMessage(tabId, { type: 'PING' });
  return !!(resp && resp.ok);
}

function buildPrintParams(title, options = {}) {
  const letter = options.paperSize === 'letter';
  const native = options.theme !== 'document';
  const footer = native
    ? `<div style="width:100%;font-family:'PingFang SC','Microsoft YaHei',system-ui,sans-serif;font-size:8px;color:#cbd5e1;padding:0 14mm;display:flex;justify-content:flex-end;">
    <span><span class="pageNumber"></span> / <span class="totalPages"></span></span>
  </div>`
    : `<div style="width:100%;font-family:'PingFang SC','Microsoft YaHei',system-ui,sans-serif;font-size:8px;color:#94a3b8;padding:0 14mm;display:flex;justify-content:space-between;align-items:center;">
    <span>ChatGPT 对话存档 · 本地导出</span>
    <span>第 <span class="pageNumber"></span> 页 / 共 <span class="totalPages"></span> 页</span>
  </div>`;
  const header = native
    ? '<div></div>'
    : `<div style="width:100%;font-family:'PingFang SC','Microsoft YaHei',system-ui,sans-serif;font-size:8px;color:#cbd5e1;padding:0 14mm;display:flex;justify-content:flex-end;">
    <span>${escapeHtml(title)}</span>
  </div>`;
  return {
    printBackground: true,
    preferCSSPageSize: true,
    paperWidth: letter ? 8.5 : 8.27,
    paperHeight: letter ? 11 : 11.69,
    marginTop: 0.55,
    marginBottom: 0.62,
    marginLeft: 0.55,
    marginRight: 0.55,
    displayHeaderFooter: true,
    headerTemplate: header,
    footerTemplate: footer,
    transferMode: 'ReturnAsBase64',
  };
}

function detachDebugger(tabId) {
  return new Promise((resolve) => {
    try {
      chrome.debugger.detach({ tabId }, () => resolve());
    } catch (_) { resolve(); }
  });
}

async function printToPdf(tabId, title, options) {
  const target = { tabId };
  await new Promise((resolve, reject) => {
    chrome.debugger.attach(target, '1.3', () => {
      const err = chrome.runtime.lastError;
      if (err) reject(new Error(err.message || '无法连接浏览器打印引擎'));
      else resolve();
    });
  });
  try {
    const result = await chrome.debugger.sendCommand(target, 'Page.printToPDF', buildPrintParams(title, options));
    if (!result || !result.data) throw new Error('浏览器未返回 PDF 数据');
    return result.data;
  } finally {
    await detachDebugger(tabId);
  }
}

async function downloadPdfViaPrintTab(tabId, base64, filename) {
  // MV3 Service Worker 不支持 URL.createObjectURL，且 data URL 下载会丢失自定义文件名；
  // 由打印页（完整 DOM 上下文）创建 Blob URL 并调用 downloads API，保证文件名与大文件支持。
  const resp = await chrome.tabs.sendMessage(tabId, { type: 'SAVE_PDF', base64, filename });
  if (!resp || !resp.ok) throw new Error(resp && resp.error ? resp.error : '保存 PDF 失败');
  return resp.downloadId;
}

function waitForPrintReady(token) {
  return new Promise((resolve, reject) => {
    activeExport = {
      token,
      printTabId: null,
      timer: setTimeout(() => {
        const cur = activeExport;
        activeExport = null;
        if (cur) reject(new Error('排版超时，请重试'));
      }, PRINT_TIMEOUT),
      resolve,
      reject,
    };
  });
}

async function findTargetChatTab() {
  const [active] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (active && CHATGPT_ORIGIN.test(active.url || '')) return active;
  const all = await chrome.tabs.query({});
  const candidates = all
    .filter((t) => CHATGPT_ORIGIN.test(t.url || '') && t.status !== 'loading')
    .sort((a, b) => (b.lastAccessed || 0) - (a.lastAccessed || 0));
  return candidates[0] || null;
}

async function renderAndDownload(payload, options = {}) {
  if (!payload || !payload.messages || !payload.messages.length) {
    throw new Error('未读取到任何对话消息');
  }

  notify('EXPORT_PROGRESS', { phase: 'render', percent: 95, message: '正在排版并生成 PDF…' });

  const token = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  await savePayload(token, { payload, options });

  const readyPromise = waitForPrintReady(token);
  const printTab = await chrome.tabs.create({
    url: chrome.runtime.getURL(`src/print/print.html?token=${encodeURIComponent(token)}`),
    active: false,
  });
  if (activeExport) activeExport.printTabId = printTab.id;

  const printInfo = await readyPromise;
  if (activeExport && activeExport.timer) clearTimeout(activeExport.timer);
  activeExport = null;

  let base64;
  try {
    base64 = await printToPdf(printTab.id, printInfo.title, options);
  } catch (cdpErr) {
    // 回退：打开打印预览，由用户使用系统「另存为 PDF」
    notify('EXPORT_FALLBACK', { reason: cdpErr.message || '一键生成不可用' });
    await chrome.tabs.remove(printTab.id).catch(() => {});
    const previewTab = await chrome.tabs.create({
      url: chrome.runtime.getURL(`src/print/print.html?token=${encodeURIComponent(token)}&mode=preview`),
      active: true,
    });
    notify('EXPORT_PROGRESS', {
      phase: 'preview', percent: 100,
      message: '请在打印窗口中选择「另存为 PDF」',
      previewTabId: previewTab.id,
    });
    return { ok: true, fallback: true, filename: printInfo.filename };
  }

  await downloadPdfViaPrintTab(printTab.id, base64, printInfo.filename);
  await chrome.tabs.remove(printTab.id).catch(() => {});
  await deletePayload(token).catch(() => {});
  return { ok: true, filename: printInfo.filename, stats: payload.stats, size: Math.round(base64.length * 0.75) };
}

async function handleExport(message) {
  const tab = await findTargetChatTab();
  if (!tab) throw new Error('请先打开 chatgpt.com 的具体对话页面');
  const options = message.options || {};
  notify('EXPORT_PROGRESS', { phase: 'init', percent: 2, message: '正在连接对话页面…' });
  const ready = await ensureContentScript(tab.id);
  if (!ready) throw new Error('无法在 ChatGPT 页面注入读取脚本，请刷新页面后重试');
  const extractResp = await chrome.tabs.sendMessage(tab.id, { type: 'EXTRACT', options });
  if (!extractResp || !extractResp.ok) {
    throw new Error(extractResp && extractResp.error ? extractResp.error : '读取对话内容失败');
  }
  return await renderAndDownload(extractResp.data, options);
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (!msg || typeof msg.type !== 'string') return false;

  if (msg.type === 'START_EXPORT') {
    handleExport(msg)
      .then((res) => {
        notify('EXPORT_DONE', res);
        sendResponse(res);
      })
      .catch((err) => {
        const error = err && err.message ? err.message : String(err);
        notify('EXPORT_ERROR', { error });
        sendResponse({ ok: false, error });
      });
    return true;
  }

  if (msg.type === 'EXPORT_FROM_PAGE') {
    renderAndDownload(msg.payload, msg.options || {})
      .then((res) => { notify('EXPORT_DONE', res); sendResponse(res); })
      .catch((err) => {
        const error = err && err.message ? err.message : String(err);
        notify('EXPORT_ERROR', { error });
        sendResponse({ ok: false, error });
      });
    return true;
  }

  if (msg.type === 'FETCH_IMAGE') {
    fetchImageAsDataUrl(msg.url)
      .then((dataUrl) => sendResponse({ ok: true, dataUrl }))
      .catch((err) => sendResponse({ ok: false, error: err && err.message ? err.message : String(err) }));
    return true;
  }

  if (msg.type === 'PRINT_READY' && activeExport && msg.token === activeExport.token) {
    activeExport.resolve({ token: msg.token, filename: msg.filename, title: msg.title });
    return false;
  }

  if (msg.type === 'PRINT_ERROR' && activeExport) {
    const cur = activeExport;
    activeExport = null;
    clearTimeout(cur.timer);
    cur.reject(new Error(msg.error || '打印页渲染失败'));
    return false;
  }

  if (msg.type === 'OPEN_PRINT_PREVIEW') {
    // 手动打印预览入口（用户主动选择）
    (async () => {
      const tab = await findTargetChatTab();
      if (!tab) throw new Error('请先打开 ChatGPT 对话页');
      await ensureContentScript(tab.id);
      const resp = await chrome.tabs.sendMessage(tab.id, { type: 'EXTRACT', options: msg.options || {} });
      if (!resp || !resp.ok) throw new Error(resp && resp.error ? resp.error : '读取失败');
      const token = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
      await savePayload(token, { payload: resp.data, options: msg.options || {} });
      await chrome.tabs.create({
        url: chrome.runtime.getURL(`src/print/print.html?token=${encodeURIComponent(token)}&mode=preview`),
        active: true,
      });
      return { ok: true };
    })().then((r) => sendResponse(r)).catch((e) => sendResponse({ ok: false, error: e.message }));
    return true;
  }

  return false;
});

chrome.tabs.onRemoved.addListener((tabId) => {
  if (activeExport && activeExport.printTabId === tabId) {
    const cur = activeExport;
    activeExport = null;
    clearTimeout(cur.timer);
    cur.reject(new Error('排版页面被关闭，导出已取消'));
  }
});

// 安装后自动注入（已打开的页面刷新后生效）
chrome.runtime.onInstalled.addListener(() => {
  chrome.storage.local.set({ installedAt: Date.now() }).catch(() => {});
});
