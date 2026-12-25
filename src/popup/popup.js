const $ = (id) => document.getElementById(id);
const DEFAULT_OPTIONS = {
  theme: 'native',
  includeCover: false,
  includeToc: false,
  includeReasoning: true,
  includeAttachments: true,
  highlightCode: true,
  paperSize: 'A4',
  fontSize: 'standard',
};

let options = { ...DEFAULT_OPTIONS };
let onChatGPT = false;
let busy = false;
let keepAlivePort = null;

const CHECKBOX_MAP = {
  optCover: 'includeCover',
  optToc: 'includeToc',
  optReasoning: 'includeReasoning',
  optHighlight: 'highlightCode',
  optAttachments: 'includeAttachments',
};

function setStatus(text, state = 'ok') {
  $('statusText').textContent = text;
  $('statusPill').className = 'status-pill' + (state === 'off' ? ' off' : state === 'busy' ? ' busy' : '');
}

function showAlert(text, warn = false) {
  const box = $('alertBox');
  box.textContent = text;
  box.className = 'alert' + (warn ? ' warn' : '');
  box.hidden = false;
}
function hideAlert() { $('alertBox').hidden = true; }

function setProgress(percent, text) {
  $('progressWrap').hidden = false;
  $('progressFill').style.width = Math.max(0, Math.min(100, percent)) + '%';
  $('progressPct').textContent = Math.round(percent) + '%';
  if (text) $('progressText').textContent = text;
}
function hideProgress() { $('progressWrap').hidden = true; }

function setBusy(isBusy) {
  busy = isBusy;
  $('exportBtn').disabled = isBusy || !onChatGPT;
  $('previewBtn').disabled = isBusy || !onChatGPT;
  $('exportBtnText').textContent = isBusy ? '正在导出…' : '导出为 PDF';
  setStatus(isBusy ? '导出中' : onChatGPT ? '已就绪' : '非对话页', isBusy ? 'busy' : onChatGPT ? 'ok' : 'off');
}

async function loadOptions() {
  try {
    const saved = await chrome.storage.local.get(['exportOptions', 'exportOptionsVersion']);
    if (saved.exportOptions) {
      const s = { ...saved.exportOptions };
      // 旧版保存的「文档排版 + 封面 + 目录」不再覆盖新的原貌默认设置
      if (saved.exportOptionsVersion !== 2) {
        delete s.theme; delete s.includeCover; delete s.includeToc;
      }
      options = { ...DEFAULT_OPTIONS, ...s };
    }
    chrome.storage.local.set({ exportOptions: options, exportOptionsVersion: 2 }).catch(() => {});
  } catch (_) {}
  for (const [id, key] of Object.entries(CHECKBOX_MAP)) {
    $(id).checked = options[key] !== false;
  }
  document.querySelectorAll('.segmented').forEach((group) => {
    const key = group.dataset.key;
    group.querySelectorAll('button').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.value === options[key]);
    });
  });
}

function saveOptions() {
  chrome.storage.local.set({ exportOptions: options, exportOptionsVersion: 2 }).catch(() => {});
}

const CHATGPT_RE = /^https?:\/\/(chatgpt\.com|chat\.openai\.com)(?:\/|$)/i;

async function detectPage() {
  const [active] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
  let tab = active && CHATGPT_RE.test(active.url || '') ? active : null;
  if (!tab) {
    const all = await chrome.tabs.query({});
    tab = all
      .filter((t) => CHATGPT_RE.test(t.url || ''))
      .sort((a, b) => (b.lastAccessed || 0) - (a.lastAccessed || 0))[0] || null;
  }
  if (!tab) {
    onChatGPT = false;
    $('pageNotice').hidden = false;
    $('convTitle').textContent = '未检测到 ChatGPT 对话';
    $('statMessages').textContent = '—';
    $('statUser').textContent = '—';
    $('statImages').textContent = '—';
    $('statLinks').textContent = '—';
    setBusy(false);
    return;
  }
  onChatGPT = true;
  $('pageNotice').hidden = true;
  try {
    let resp;
    try {
      resp = await chrome.tabs.sendMessage(tab.id, { type: 'QUICK_SCAN' });
    } catch (_) {
      await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['src/content.js'] });
      resp = await chrome.tabs.sendMessage(tab.id, { type: 'QUICK_SCAN' });
    }
    if (resp && resp.ok) {
      $('convTitle').textContent = resp.title || 'ChatGPT 对话';
      $('statMessages').textContent = resp.visibleMessages || '—';
      $('statUser').textContent = '—';
      $('statImages').textContent = '—';
      $('statLinks').textContent = '—';
      $('scanHint').textContent = '导出时会自动滚动读取整段对话并内嵌全部图片';
    } else {
      $('convTitle').textContent = '请打开具体的对话页面';
    }
  } catch (_) {
    $('convTitle').textContent = '请刷新页面后重试';
  }
  setBusy(false);
}

function connectKeepAlive() {
  try { keepAlivePort = chrome.runtime.connect({ name: 'export-keepalive' }); } catch (_) {}
}
function disconnectKeepAlive() {
  try { keepAlivePort && keepAlivePort.disconnect(); } catch (_) {}
  keepAlivePort = null;
}

function startExport(previewOnly = false) {
  if (busy || !onChatGPT) return;
  hideAlert();
  setBusy(true);
  setProgress(3, previewOnly ? '正在准备打印预览…' : '正在读取对话内容…');
  connectKeepAlive();
  chrome.runtime.sendMessage({
    type: previewOnly ? 'OPEN_PRINT_PREVIEW' : 'START_EXPORT',
    options: { ...options },
  }, (res) => {
    if (!res && chrome.runtime.lastError) {
      showAlert('后台连接失败：' + chrome.runtime.lastError.message);
      setBusy(false);
      hideProgress();
      disconnectKeepAlive();
      return;
    }
    // 确认后台已接手后立即收起弹窗，不遮挡下载结果
    setTimeout(() => window.close(), 80);
  });
}

chrome.runtime.onMessage.addListener((msg) => {
  if (!msg) return;
  switch (msg.type) {
    case 'EXPORT_PROGRESS': {
      setProgress(msg.percent != null ? msg.percent : 5, msg.message || '处理中…');
      if (msg.messages != null) {
        $('statMessages').textContent = msg.messages;
        $('statImages').textContent = msg.images != null ? msg.images : '—';
      }
      break;
    }
    case 'EXPORT_DONE': {
      if (msg.fallback) return; // 已由 EXPORT_PROGRESS 提示
      setProgress(100, 'PDF 已生成');
      if (msg.stats) {
        $('statMessages').textContent = msg.stats.messages;
        $('statUser').textContent = msg.stats.userMessages;
        $('statImages').textContent = msg.stats.images;
        $('statLinks').textContent = msg.stats.links;
        $('scanHint').textContent = msg.stats.failedImages
          ? `已完整导出 · ${msg.stats.failedImages} 张图片保留了原链接`
          : '已完整导出当前对话的全部内容';
      }
      setBusy(false);
      hideProgress();
      disconnectKeepAlive();
      break;
    }
    case 'EXPORT_FALLBACK': {
      showAlert('一键生成不可用（' + (msg.reason || '浏览器限制') + '），已自动打开打印预览，请选择「另存为 PDF」。', true);
      setBusy(false);
      hideProgress();
      disconnectKeepAlive();
      break;
    }
    case 'EXPORT_ERROR': {
      const raw = msg.error || '导出失败，请重试';
      const diagMatch = raw.match(/^(.*?)（诊断：(.*)）$/s);
      showAlert(diagMatch
        ? `${diagMatch[1]}（请刷新 ChatGPT 页面后重试；若仍失败，请把以下诊断发给我：${diagMatch[2]}）`
        : raw);
      setBusy(false);
      hideProgress();
      disconnectKeepAlive();
      break;
    }
  }
});

for (const [id, key] of Object.entries(CHECKBOX_MAP)) {
  $(id).addEventListener('change', (e) => {
    options[key] = e.target.checked;
    saveOptions();
  });
}
document.querySelectorAll('.segmented').forEach((group) => {
  group.querySelectorAll('button').forEach((btn) => {
    btn.addEventListener('click', () => {
      group.querySelectorAll('button').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      options[group.dataset.key] = btn.dataset.value;
      saveOptions();
    });
  });
});

$('exportBtn').addEventListener('click', () => startExport(false));
$('previewBtn').addEventListener('click', () => startExport(true));

(async function init() {
  await loadOptions();
  await detectPage();
})();
