/**
 * 打印页：从 IndexedDB 读取会话数据，渲染高保真打印版，并通知后台生成 PDF
 */
import { loadPayload, deletePayload } from '../core/store.js';
import { renderDocument, buildFilename } from '../core/template.js';

async function waitForImages() {
  const imgs = Array.from(document.images);
  const all = Promise.all(imgs.map((img) => {
    if (img.complete && img.naturalWidth > 0) return Promise.resolve();
    return new Promise((resolve) => {
      const timer = setTimeout(resolve, 2500);
      const done = () => { clearTimeout(timer); resolve(); };
      if (img.decode) img.decode().then(done, done);
      else { img.onload = done; img.onerror = done; }
    });
  }));
  // 兜底超时，避免个别损坏/跨域图片阻塞整个导出
  await Promise.race([all, new Promise((r) => setTimeout(r, 6000))]);
}

async function main() {
  const params = new URLSearchParams(location.search);
  const token = params.get('token');
  const mode = params.get('mode') || 'export';
  if (!token) {
    document.body.textContent = '缺少导出令牌，请重新点击插件按钮。';
    return;
  }
  const record = await loadPayload(token);
  if (!record) {
    document.body.textContent = '会话数据已失效，请重新导出。';
    return;
  }
  const { payload, options } = record;
  const info = renderDocument(document, payload, options);
  document.title = info.title;
  await waitForImages();
  try { await document.fonts.ready; } catch (_) {}
  // document.open() 会替换文档，旧文档中的 requestAnimationFrame 不再触发，必须使用 setTimeout
  await new Promise((r) => setTimeout(r, 180));

  if (mode === 'preview') {
    await deletePayload(token);
    window.print();
    return;
  }

  try {
    await chrome.runtime.sendMessage({
      type: 'PRINT_READY',
      token,
      filename: buildFilename(info.title, options),
      title: info.title,
    });
  } catch (err) {
    document.body.textContent = '通知后台失败：' + (err && err.message ? err.message : String(err));
  }
}

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (!msg || msg.type !== 'SAVE_PDF') return false;
  (async () => {
    const bytes = Uint8Array.from(atob(msg.base64), (c) => c.charCodeAt(0));
    const blob = new Blob([bytes], { type: 'application/pdf' });
    const url = URL.createObjectURL(blob);
    try {
      const downloadId = await chrome.downloads.download({
        url,
        filename: msg.filename,
        saveAs: false,
        conflictAction: 'uniquify',
      });
      setTimeout(() => URL.revokeObjectURL(url), 60000);
      return { ok: true, downloadId };
    } catch (err) {
      URL.revokeObjectURL(url);
      throw err;
    }
  })().then(sendResponse).catch((err) => sendResponse({ ok: false, error: err && err.message ? err.message : String(err) }));
  return true;
});

main().catch((err) => {
  document.body.textContent = '排版失败：' + (err && err.message ? err.message : String(err));
  try {
    chrome.runtime.sendMessage({ type: 'PRINT_ERROR', error: String(err && err.message || err) });
  } catch (_) {}
});
