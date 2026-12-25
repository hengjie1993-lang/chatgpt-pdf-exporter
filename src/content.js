/**
 * ChatGPT 对话完整导出 PDF — Content Script
 * 运行在 chatgpt.com / chat.openai.com 页面，负责：
 *  1. 自动滚动加载整段对话（兼容虚拟滚动 / 懒加载）
 *  2. 深度提取每条消息的语义 HTML、图片（转 data URL）、链接、附件、思考过程
 *  3. 将结构化数据交给打印页排版
 */
(() => {
  'use strict';

  const CHATGPT_HOST = /^https?:\/\/(chatgpt\.com|chat\.openai\.com)(?:\/|$)/i;
  const MAX_IMAGE_BYTES = 40 * 1024 * 1024; // 单图上限 40MB，避免大图被拒
  const IMAGE_FETCH_TIMEOUT = 25000;
  const MAX_MESSAGES = 1200;

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  function isChatGPT() {
    return CHATGPT_HOST.test(location.href);
  }

  function emitProgress(payload) {
    try {
      chrome.runtime.sendMessage({ type: 'EXPORT_PROGRESS', ...payload }).catch(() => {});
    } catch (_) { /* popup 未打开时忽略 */ }
  }

  /* ------------------------------------------------------------------ */
  /* 标题                                                                */
  /* ------------------------------------------------------------------ */
  function getConversationTitle() {
    const candidates = [
      document.querySelector('[data-testid="conversation-title"]'),
      document.querySelector('header h1'),
      document.querySelector('nav h1'),
      document.querySelector('h1'),
    ];
    for (const el of candidates) {
      const t = el && el.textContent.trim();
      if (t && t.length < 200 && !/^chatgpt$/i.test(t)) return t;
    }
    const raw = document.title || '';
    const cleaned = raw
      .replace(/\s*[|–—-]\s*ChatGPT\s*$/i, '')
      .replace(/^ChatGPT\s*[-–—|]\s*/i, '')
      .trim();
    return cleaned && !/^chatgpt$/i.test(cleaned) ? cleaned : 'ChatGPT 对话记录';
  }

  /* ------------------------------------------------------------------ */
  /* 滚动容器                                                            */
  /* ------------------------------------------------------------------ */
  function isWindowContainer(c) {
    return c === window || c === document.scrollingElement || c === document.documentElement;
  }

  function scrollHeightOf(c) {
    return isWindowContainer(c)
      ? Math.max(document.documentElement.scrollHeight, document.body.scrollHeight)
      : c.scrollHeight;
  }

  function clientHeightOf(c) {
    return isWindowContainer(c)
      ? (window.innerHeight || document.documentElement.clientHeight || 0)
      : c.clientHeight;
  }

  function getScrollTop(c) {
    return isWindowContainer(c)
      ? (window.scrollY || document.documentElement.scrollTop || document.body.scrollTop || 0)
      : c.scrollTop;
  }

  function setScrollTop(c, value) {
    if (isWindowContainer(c)) window.scrollTo(0, value);
    else c.scrollTop = value;
  }

  /** ChatGPT 新版使用 flex-direction: column-reverse，scrollTop 范围为 [-extent, 0] */
  function isReversed(c) {
    return !isWindowContainer(c) && getComputedStyle(c).flexDirection === 'column-reverse';
  }

  function getScrollRange(c) {
    const extent = Math.max(0, scrollHeightOf(c) - clientHeightOf(c));
    return isReversed(c) ? { top: -extent, bottom: 0, reversed: true } : { top: 0, bottom: extent, reversed: false };
  }

  function getScrollContainer() {
    // 优先从任意消息节点向上找真正带滚动条的祖先（最适配新版 DOM）
    const firstMessage =
      document.querySelector('[data-message-author-role], [data-turn-id-container], [data-conversation-role], h4.sr-only') ||
      document.querySelector('[data-testid^="conversation-turn-"]');
    for (let node = firstMessage && firstMessage.parentElement; node; node = node.parentElement) {
      const style = getComputedStyle(node);
      if (/(auto|scroll)/.test(style.overflowY) && node.scrollHeight > node.clientHeight + 1) return node;
    }
    const selectors = [
      'div[data-testid="conversation-turns"]',
      'div[aria-label="Chat history"]',
      '[data-testid="conversation-turn-scroll"]',
      'div.flex.h-full.flex-col.overflow-y-auto',
      'div.flex.h-full.w-full.flex-col.overflow-y-auto',
      'main div.flex-1.overflow-y-auto',
      'main div.overflow-y-auto',
      '#main',
      'main',
      'div[role="main"]',
      '.overflow-y-auto',
      'div[class*="overflow-y-auto"]',
    ];
    let best = null;
    let bestScore = -1;
    for (const sel of selectors) {
      for (const el of document.querySelectorAll(sel)) {
        const hasMessages = el.querySelector(
          '[data-message-author-role], [data-conversation-role], h4.sr-only, [data-testid^="conversation-turn-"]'
        );
        const scrollable = el.scrollHeight > el.clientHeight + 40;
        const score = (hasMessages ? 100 : 0) + (scrollable ? 50 : 0) + Math.min(el.scrollHeight / 10000, 20);
        if (score > bestScore && (hasMessages || scrollable)) {
          bestScore = score;
          best = el;
        }
      }
    }
    return best || document.scrollingElement;
  }

  /* ------------------------------------------------------------------ */
  /* 消息元素识别                                                        */
  /* ------------------------------------------------------------------ */
  function normalizeText(s) {
    return (s || '').replace(/\s+/g, ' ').trim().slice(0, 600);
  }

  function roleFromHeading(el) {
    const label = normalizeText(el.textContent).replace(/[：:]$/, '').trim();
    if (/^(?:You said|你说|您说|Human said|User said)$/i.test(label)) return 'user';
    if (/^(?:ChatGPT(?: said| 说| 说了)?|Assistant said|Model said|AI said)$/i.test(label)) return 'assistant';
    const attr = el.getAttribute('data-conversation-role');
    if (attr && /^(user|assistant|system|tool)$/i.test(attr)) return attr.toLowerCase();
    return null;
  }

  function inferRole(el) {
    const explicit = el.getAttribute('data-message-author-role') || el.getAttribute('data-conversation-role') || el.getAttribute('data-turn');
    if (explicit && /^(user|assistant|system|tool)$/i.test(explicit)) return explicit.toLowerCase();
    const heading = el.querySelector('h4.sr-only, h4[data-conversation-role], .sr-only');
    if (heading) {
      const r = roleFromHeading(heading);
      if (r) return r;
    }
    const testid = el.getAttribute('data-testid') || '';
    if (/user/i.test(testid)) return 'user';
    if (/assistant|system|tool/i.test(testid)) return 'assistant';
    if (el.querySelector('.markdown, .prose')) return 'assistant';
    return 'user';
  }

  /** 四级兼容：旧版 role 属性 → 新版语义标题 → turn 容器 → Markdown 兜底 */
  function getMessageElements() {
    const found = [];
    const add = (el, role) => {
      if (el && role) found.push({ el, role });
    };

    // 1) 旧版稳定属性
    for (const el of document.querySelectorAll('[data-message-author-role]')) add(el, inferRole(el));
    // 2) 新版语义角色标题（h4.sr-only / data-conversation-role）
    for (const h of document.querySelectorAll('h4.sr-only, h4[data-conversation-role], [data-conversation-role]')) {
      const role = roleFromHeading(h);
      if (role && h.parentElement) add(h.parentElement, role);
    }
    // 3) turn 容器（含图片生成轮次）
    for (const el of document.querySelectorAll('[data-testid^="conversation-turn-"], .agent-turn, [class~="group/turn-messages"]')) {
      add(el, inferRole(el));
    }
    // 4) Markdown 内容兜底
    if (!found.length) {
      for (const m of document.querySelectorAll('.markdown, .prose')) {
        const turn = m.closest('[data-testid^="conversation-turn-"], article, div[class*="turn"]') || m.parentElement;
        add(turn, inferRole(turn));
      }
    }

    const uniq = [];
    for (const item of found) {
      if (uniq.some((u) => u.el === item.el)) continue;
      uniq.push(item);
    }
    // 去掉包含其他消息节点的外层容器，保留最内层精确消息节点
    return uniq.filter((x, i) => !uniq.some((y, j) => j !== i && y.el !== x.el && y.el.contains(x.el)));
  }

  function fingerprint(el, role) {
    const id = el.getAttribute('data-message-id') ||
      el.getAttribute('data-turn-key') ||
      el.getAttribute('data-id') ||
      el.id;
    if (id) return `${role}::id:${id}`;
    const text = normalizeText(el.textContent);
    const imgs = el.querySelectorAll('img').length;
    return `${role}::${text.length}:${imgs}:${text.slice(0, 120)}:${text.slice(-80)}`;
  }

  /* ------------------------------------------------------------------ */
  /* 图片处理                                                            */
  /* ------------------------------------------------------------------ */
  function isLikelyIcon(img, inMarkdown) {
    const src = img.getAttribute('src') || img.getAttribute('data-src') || '';
    const alt = (img.getAttribute('alt') || '').toLowerCase();
    const cls = (img.getAttribute('class') || '').toLowerCase();
    // 注意：clone 节点不在文档流中，getBoundingClientRect() 恒为 0；用 naturalWidth 判断尺寸
    const size = Math.max(img.naturalWidth || 0, Number(img.getAttribute('width')) || 0);

    if (inMarkdown) {
      // Markdown 正文中的图片属于内容，尽量全部保留（仅排除已知的极小装饰图标）
      if (/(favicon|emoji|avatar)/i.test(alt + ' ' + cls) && size > 0 && size < 32) return true;
      return false;
    }
    // 非 Markdown 区域：头像、UI 图标、加载动画一律丢弃；其余（含用户上传图片）保留
    if (/(avatar|profile|logo|icon|favicon|emoji|spinner|loading|checkmark|thumb)/i.test(alt + ' ' + cls)) return true;
    if (img.getAttribute('aria-hidden') === 'true') return true;
    if (src.startsWith('data:image/svg+xml')) return true;
    if (size > 0 && size < 48) return true;
    return false;
  }

  function imageUrlCandidates(img) {
    const list = [];
    const add = (u) => {
      const s = String(u || '').trim();
      if (s && !list.includes(s)) list.push(s);
    };
    const srcset = img.getAttribute('srcset') || '';
    if (srcset) {
      const parts = srcset.split(',').map((s) => s.trim().split(/\s+/));
      parts.sort((a, b) => (parseFloat(b[1]) || 1) - (parseFloat(a[1]) || 1));
      for (const [url] of parts) add(url);
    }
    add(img.getAttribute('src'));
    add(img.getAttribute('data-src'));
    add(img.getAttribute('data-original'));
    add(img.getAttribute('data-url'));
    return list;
  }

  function bestImageUrl(img) {
    return imageUrlCandidates(img)[0] || '';
  }

  const IMAGE_CACHE = new Map(); // 同一 URL 只抓一次

  async function waitForImageLoaded(img, timeout = 2500) {
    if (!img) return false;
    if (img.complete && img.naturalWidth > 0) return true;
    if (typeof img.decode === 'function') {
      try {
        await Promise.race([img.decode(), sleep(timeout).then(() => null)]);
        if (img.naturalWidth > 0) return true;
      } catch (_) { /* 解码失败，继续其他路径 */ }
    }
    return new Promise((resolve) => {
      let done = false;
      const finish = (ok) => {
        if (done) return;
        done = true;
        img.removeEventListener('load', onLoad);
        img.removeEventListener('error', onErr);
        clearTimeout(timer);
        resolve(ok && img.naturalWidth > 0);
      };
      const onLoad = () => finish(true);
      const onErr = () => finish(false);
      const timer = setTimeout(() => finish(false), timeout);
      img.addEventListener('load', onLoad);
      img.addEventListener('error', onErr);
      if (img.complete && img.naturalWidth > 0) finish(true);
    });
  }

  function canvasDataUrl(img) {
    if (!img || !img.naturalWidth || !img.naturalHeight) return null;
    try {
      const c = document.createElement('canvas');
      c.width = img.naturalWidth;
      c.height = img.naturalHeight;
      const ctx = c.getContext('2d');
      ctx.drawImage(img, 0, 0);
      return c.toDataURL('image/png');
    } catch (_) {
      return null; // 跨域污染画布
    }
  }

  async function localFetchToDataUrl(url) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), IMAGE_FETCH_TIMEOUT);
      const response = await fetch(url, { signal: controller.signal, credentials: 'include' });
      clearTimeout(timer);
      if (!response.ok) return null;
      const blob = await response.blob();
      if (!blob.type.startsWith('image/') || blob.size > MAX_IMAGE_BYTES) return null;
      return await new Promise((resolve) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(typeof reader.result === 'string' ? reader.result : null);
        reader.onerror = () => resolve(null);
        reader.readAsDataURL(blob);
      });
    } catch (_) {
      return null;
    }
  }

  async function fetchViaBackground(url) {
    try {
      const resp = await chrome.runtime.sendMessage({ type: 'FETCH_IMAGE', url });
      return resp && resp.ok && typeof resp.dataUrl === 'string' ? resp.dataUrl : null;
    } catch (_) {
      return null;
    }
  }

  async function fetchOneImageUrl(url, originalImg) {
    if (!url) return null;
    if (url.startsWith('data:image/')) return url;
    if (IMAGE_CACHE.has(url)) return IMAGE_CACHE.get(url);

    const absolute = new URL(url, location.href).href;
    if (IMAGE_CACHE.has(absolute)) return IMAGE_CACHE.get(absolute);

    let result = null;
    if (absolute.startsWith('blob:') || absolute.startsWith(location.origin + '/')) {
      // 同源 / blob：content script 直接抓取最快；过期 blob 优先尝试已渲染 bitmap
      result = await localFetchToDataUrl(absolute);
      if (!result) result = canvasDataUrl(originalImg);
      if (!result) result = await fetchViaBackground(absolute);
    } else {
      // 跨域图片（files.oaiusercontent.com / Azure Blob 等）：
      // 必须走后台代理，content script 的 fetch 受页面 CORS 限制
      result = await fetchViaBackground(absolute);
      if (!result) result = await localFetchToDataUrl(absolute);
      if (!result) result = canvasDataUrl(originalImg);
    }

    if (result) {
      IMAGE_CACHE.set(url, result);
      IMAGE_CACHE.set(absolute, result);
    }
    return result;
  }

  async function urlToDataUrl(url, originalImg, candidates) {
    const urls = (candidates && candidates.length ? candidates : [url]).filter(Boolean);
    for (const u of urls) {
      const result = await fetchOneImageUrl(u, originalImg);
      if (result) return result;
    }
    // 所有候选 URL 都失败时，等待页面图片解码后再从 bitmap 导出一次
    if (originalImg) {
      await waitForImageLoaded(originalImg);
      const bitmap = canvasDataUrl(originalImg);
      if (bitmap) return bitmap;
    }
    return null;
  }

  async function processImages(root, stats, originalImgMap) {
    const images = Array.from(root.querySelectorAll('img'));
    const jobs = [];
    for (const img of images) {
      const inMarkdown = !!img.closest('.markdown, .prose, [data-testid="markdown-content"]');
      const candidates = imageUrlCandidates(img);
      const src = candidates[0] || '';
      const original = originalImgMap && originalImgMap.get(src);
      const hidden = original && (
        original.closest('[hidden]') ||
        (() => {
          try {
            const cs = getComputedStyle(original);
            return cs.display === 'none' || cs.visibility === 'hidden';
          } catch (_) { return false; }
        })()
      );
      if (!src || hidden || isLikelyIcon(img, inMarkdown)) {
        img.remove();
        continue;
      }
      jobs.push({ img, src, candidates, inMarkdown });
    }
    await Promise.all(jobs.map(async ({ img, src, candidates, inMarkdown }) => {
      const dataUrl = await urlToDataUrl(src, originalImgMap && originalImgMap.get(src), candidates);
      const rect = img.getBoundingClientRect();
      const w = Math.round(rect.width || img.naturalWidth || 0);
      const h = Math.round(rect.height || img.naturalHeight || 0);
      img.removeAttribute('srcset');
      img.removeAttribute('data-src');
      img.removeAttribute('loading');
      if (dataUrl) {
        img.setAttribute('src', dataUrl);
        img.setAttribute('data-export-image', '1');
        stats.images += 1;
      } else {
        // 保留原始 URL，避免图片彻底丢失；打印页会给出可点击占位提示
        const abs = new URL(src, location.href).href;
        img.setAttribute('src', abs);
        img.setAttribute('data-export-image-failed', '1');
        stats.failedImages += 1;
        if (!stats.failedImageUrls) stats.failedImageUrls = [];
        stats.failedImageUrls.push(abs.slice(0, 400));
      }
      if (!inMarkdown) img.setAttribute('data-attachment-image', '1');
      if (w > 0) img.setAttribute('data-width', String(w));
      if (h > 0) img.setAttribute('data-height', String(h));
      const alt = img.getAttribute('alt');
      if (alt) img.setAttribute('data-alt', alt);
    }));
  }

  /* ------------------------------------------------------------------ */
  /* HTML 清洗                                                           */
  /* ------------------------------------------------------------------ */
  const DROP_TAGS = new Set([
    'SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'EMBED', 'FORM', 'INPUT',
    'BUTTON', 'SELECT', 'TEXTAREA', 'VIDEO', 'AUDIO', 'CANVAS', 'NOSCRIPT',
    'TEMPLATE', 'LINK', 'META', 'HEAD',
  ]);
  const KEEP_ATTRS = new Set([
    'href', 'src', 'alt', 'title', 'class', 'style', 'width', 'height',
    'colspan', 'rowspan', 'align', 'start', 'type', 'lang', 'dir',
    'data-export-image', 'data-export-image-failed', 'data-attachment-image',
    'data-width', 'data-height', 'data-alt', 'data-citation',
  ]);

  function sanitizeNode(root) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT, null);
    const toRemove = [];
    while (walker.nextNode()) {
      const el = walker.currentNode;
      if (DROP_TAGS.has(el.tagName) || el.hasAttribute('data-gptpdf-ui')) {
        toRemove.push(el);
        continue;
      }
      // 移除 ChatGPT 无障碍角色标题（"你说"/"ChatGPT 说"），避免混入正文
      if (el.matches('h4.sr-only, h4[data-conversation-role], .sr-only') &&
          /^(?:You said|你说|您说|Human said|User said|ChatGPT(?: said| 说| 说了)?|Assistant said|Model said)/i.test(normalizeText(el.textContent))) {
        toRemove.push(el);
        continue;
      }
      // 图片只保留内容相关属性，彻底剥离 width/height/style/class 等会导致错位重叠的布局属性
      if (el.tagName === 'IMG') {
        const IMG_KEEP = new Set([
          'src', 'alt', 'title', 'data-export-image', 'data-export-image-failed',
          'data-attachment-image', 'data-width', 'data-height', 'data-alt',
        ]);
        for (const attr of Array.from(el.attributes)) {
          if (!IMG_KEEP.has(attr.name.toLowerCase())) el.removeAttribute(attr.name);
        }
        continue;
      }
      // 移除交互控件与操作栏
      const cls = (el.getAttribute('class') || '');
      const testid = el.getAttribute('data-testid') || '';
      if (
        el.matches('button, [role="button"]') ||
        /copy|feedback|action|toolbar|thumbs|menu|share|regenerate|read-aloud/i.test(testid) ||
        /(^|\s)(text-xs|pointer-events-none)(\s|$)/.test(cls) && el.querySelector('button')
      ) {
        // 只有确认为按钮容器时删除
        if (el.matches('button, [role="button"]') || /copy|feedback|thumbs|regenerate|read-aloud/i.test(testid)) {
          toRemove.push(el);
          continue;
        }
      }
      for (const attr of Array.from(el.attributes)) {
        const name = attr.name.toLowerCase();
        if (!KEEP_ATTRS.has(name) && !name.startsWith('aria-') && !name.startsWith('data-')) {
          el.removeAttribute(attr.name);
        } else if (name.startsWith('on')) {
          el.removeAttribute(attr.name);
        }
      }
      // 清理会导致元素脱离文档流、与文字交叠的内联样式（绝对定位、负边距、固定尺寸、浮动等）
      const style = el.getAttribute('style');
      if (style && !el.closest('.katex')) {
        const cleaned = style
          .replace(/(?:^|;)\s*(?:position|inset|top|left|right|bottom|float|clear|transform|z-index|flex|flex-grow|flex-shrink|flex-basis|grid-area|grid-column|grid-row|overflow|overflow-x|overflow-y)\s*:[^;]*;?/gi, ';')
          .replace(/(?:^|;)\s*(?:width|height|min-width|max-width|min-height|max-height)\s*:[^;]*;?/gi, ';')
          .replace(/(?:^|;)\s*margin(?:-top|-right|-bottom|-left|-block|-inline)?\s*:[^;]*;?/gi, ';')
          .replace(/(?:^|;)\s*background\s*:\s*(?!none|transparent|#|rgb|rgba|linear|radial)[^;]*;?/gi, ';')
          .replace(/;{2,}/g, ';')
          .replace(/^;+|;+$/g, '')
          .trim();
        if (cleaned) el.setAttribute('style', cleaned);
        else el.removeAttribute('style');
      }
      // 链接安全化
      if (el.tagName === 'A') {
        const href = el.getAttribute('href') || '';
        if (!href || /^(javascript|data|vbscript):/i.test(href)) {
          el.removeAttribute('href');
        } else {
          try {
            el.setAttribute('href', new URL(href, location.href).href);
          } catch (_) { el.removeAttribute('href'); }
        }
      }
    }
    for (const el of toRemove) el.remove();
    return root;
  }

  /* ------------------------------------------------------------------ */
  /* 单条消息提取                                                        */
  /* ------------------------------------------------------------------ */
  function findBody(el, role) {
    if (role === 'assistant') {
      const candidates = [
        el.querySelector('.markdown'),
        el.querySelector('[data-testid="markdown-content"]'),
        el.querySelector('.prose'),
        el.querySelector('[class*="markdown"]'),
      ];
      for (const c of candidates) if (c && c.textContent.trim()) return c;
    }
    const candidates = [
      el.querySelector('.whitespace-pre-wrap'),
      el.querySelector('[data-testid="user-message"]'),
      el.querySelector('[class*="whitespace-pre-wrap"]'),
      el.querySelector('.markdown'),
      el.querySelector('.prose'),
    ];
    for (const c of candidates) if (c && c.textContent.trim()) return c;
    return el;
  }

  function collectAttachments(el) {
    const names = new Set();
    const nodes = el.querySelectorAll(
      '[data-testid*="attachment"], [data-testid*="file-card"], [class*="attachment"], [class~="group/file-tile"], a[download]'
    );
    for (const n of nodes) {
      const t = (n.textContent || '').replace(/\s+/g, ' ').trim();
      if (!t || t.length > 180) continue;
      const file = t.match(/[\p{L}\p{N}][\p{L}\p{N} ._-]*\.(?:csv|docx?|html|json|md|pdf|pptx?|txt|xlsx?|xml|zip|png|jpe?g|webp|gif)\b/iu);
      if (file) names.add(file[0].trim());
      else if (/[📎📄]|附件|file/i.test(t) && !/^(upload|attach|download|copy|close)$/i.test(t)) {
        names.add(t.replace(/^[📎📄\s]+/, '').slice(0, 120));
      }
    }
    return Array.from(names);
  }

  async function extractMessage(el, index, explicitRole) {
    const role = explicitRole || inferRole(el);
    const clone = el.cloneNode(true);
    const stats = { images: 0, failedImages: 0 };

    // 真实 ChatGPT 中，用户上传的图片有时位于消息节点之外的 turn 容器内
    const orphanImgs = [];
    const turnHost = el.closest('[data-testid^="conversation-turn"], [data-turn-id-container]') || el.parentElement;
    if (turnHost && turnHost !== el) {
      const found = Array.from(turnHost.querySelectorAll('img'))
        .filter((img) => !el.contains(img) && !img.closest('[data-message-author-role], [data-conversation-role], h4.sr-only'));
      for (const img of found) {
        orphanImgs.push(img);
        clone.insertBefore(img.cloneNode(true), clone.firstChild);
      }
    }
    // 记录原始已加载 img，供 canvas 兜底导出
    const originalImgMap = new Map();
    for (const img of Array.from(el.querySelectorAll('img')).concat(orphanImgs)) {
      const src = bestImageUrl(img);
      if (src && !originalImgMap.has(src)) originalImgMap.set(src, img);
    }

    // 1) 先剥离思考过程（reasoning / thinking）—— 其内部的 .markdown 不能干扰正文定位
    let reasoningHtml = '';
    const reasoningAll = Array.from(clone.querySelectorAll(
      'details, [data-testid*="reasoning"], [class*="reasoning"], [class*="thinking"]'
    )).filter((n) => n !== clone && n.textContent.trim());
    // 只保留最外层 reasoning 容器，避免嵌套节点重复提取
    const reasoningNodes = reasoningAll.filter((n) => !reasoningAll.some((other) => other !== n && other.contains(n)));
    if (reasoningNodes.length) {
      const rc = document.createElement('div');
      for (const n of reasoningNodes) {
        if (!n.parentNode) continue;
        const inner = n.querySelector('.markdown, .prose') || n;
        rc.appendChild(inner.cloneNode(true));
        n.remove();
      }
      await processImages(rc, stats, originalImgMap);
      sanitizeNode(rc);
      reasoningHtml = rc.innerHTML.trim();
    }

    // 2) 在已剥离思考过程的干净 clone 上定位正文
    const body = findBody(clone, role);

    // 3) 用户上传的图片往往在正文节点之外，需要在整个 clone 上处理
    await processImages(clone, stats, originalImgMap);
    sanitizeNode(clone);

    // 4) 将正文之外的图片移到正文前面（图片应在提问文字上方展示）
    const extraImages = Array.from(clone.querySelectorAll('img[data-export-image], img[data-export-image-failed]'))
      .filter((img) => !body.contains(img));
    let extraHtml = '';
    if (extraImages.length) {
      const wrap = document.createElement('div');
      wrap.className = 'export-extra-images';
      for (const img of extraImages) {
        img.remove();
        wrap.appendChild(img);
      }
      extraHtml = wrap.outerHTML;
    }
    const bodyHtml = body && body !== clone ? body.innerHTML.trim() : clone.innerHTML.trim();
    const html = extraHtml + bodyHtml;

    const plainText = normalizeText((body || clone).textContent);
    const attachments = collectAttachments(el);
    return {
      index,
      role: role === 'user' ? 'user' : role === 'system' ? 'system' : role === 'tool' ? 'tool' : 'assistant',
      html,
      reasoningHtml,
      attachments,
      plainText,
      imageCount: stats.images,
      failedImageCount: stats.failedImages,
      failedImageUrls: stats.failedImageUrls || [],
    };
  }

  /* ------------------------------------------------------------------ */
  /* 全量滚动抓取                                                        */
  /* ------------------------------------------------------------------ */
  async function extractConversation(options = {}, onProgress = () => {}) {
    if (!isChatGPT()) {
      throw new Error('请先打开 chatgpt.com 的对话页面');
    }
    IMAGE_CACHE.clear();
    const container = getScrollContainer();
    const originalScroll = getScrollTop(container);
    const originalRange = getScrollRange(container);
    const distFromBottom = Math.abs(originalRange.bottom - originalScroll);
    const seen = new Map();
    const collected = [];
    let stats = { images: 0, failedImages: 0, failedImageUrls: [], links: 0 };
    let stalled = 0;
    let step = 0;
    const maxSteps = 500;

    const anchorIndexMap = new Map();
    Array.from(document.querySelectorAll('[data-turn-id-container]'))
      .forEach((a, i) => anchorIndexMap.set(a, i));

    const selectedKeys = Array.isArray(options.selectedKeys) ? new Set(options.selectedKeys) : null;
    const sample = async (scope) => {
      let added = 0;
      for (const { el, role } of getMessageElements()) {
        if (scope && !scope.contains(el)) continue;
        if (collected.length >= MAX_MESSAGES) break;
        const key = fingerprint(el, role);
        if (selectedKeys && !selectedKeys.has(key)) continue;
        if (seen.has(key)) continue;
        seen.set(key, true);
        const msg = await extractMessage(el, collected.length, role);
        msg.index = collected.length;
        const turnNode = el.closest('[data-testid^="conversation-turn-"]');
        const turnMatch = turnNode && String(turnNode.getAttribute('data-testid')).match(/^conversation-turn-(\d+)$/);
        const anchorNode = el.closest('[data-turn-id-container]');
        msg.turnIndex = turnMatch ? Number(turnMatch[1]) : anchorNode ? anchorIndexMap.get(anchorNode) : undefined;
        collected.push(msg);
        stats.images += msg.imageCount;
        stats.failedImages += msg.failedImageCount;
        if (msg.failedImageUrls && msg.failedImageUrls.length) stats.failedImageUrls.push(...msg.failedImageUrls);
        added += 1;
      }
      return added;
    };

    onProgress({ phase: 'scan', percent: 5, message: '正在定位对话内容…' });

    try {
      // 策略 A：新版持久化 turn 锚点，逐个滚入视口触发虚拟挂载
      const anchors = Array.from(document.querySelectorAll('[data-turn-id-container]'));
      if (anchors.length > 1) {
        for (let i = 0; i < anchors.length; i++) {
          const anchor = anchors[i];
          try { anchor.scrollIntoView({ block: 'center' }); } catch (_) {}
          await sleep(120);
          await sample(anchor);
          if (i % 4 === 0) {
            onProgress({
              phase: 'scan', percent: Math.min(70, 8 + Math.round((i / anchors.length) * 60)),
              message: `已读取 ${collected.length} 条消息 · ${stats.images} 张图片`,
              messages: collected.length, images: stats.images,
            });
          }
        }
      }

      // 策略 B：从最旧边界滚到最新边界（自动兼容 column-reverse 的负 scrollTop）
      setScrollTop(container, getScrollRange(container).top);
      await sleep(260);

      while (step < maxSteps) {
        await sample(null);
        const r = getScrollRange(container);
        const current = getScrollTop(container);
        const atBottom = Math.abs(current - r.bottom) <= 4;

        if (atBottom) {
          await sleep(360);
          const added = await sample(null);
          if (!added) stalled += 1;
          else stalled = 0;
          if (stalled >= 2) break;
        } else {
          stalled = 0;
        }

        const span = Math.abs(r.bottom - r.top);
        const pct = Math.min(92, 8 + Math.round((Math.abs(r.bottom - current) / Math.max(span, 1)) * 78));
        onProgress({
          phase: 'scan',
          percent: pct,
          message: `已读取 ${collected.length} 条消息 · ${stats.images} 张图片`,
          messages: collected.length,
          images: stats.images,
        });

        const delta = Math.sign(r.bottom - current) * Math.max(240, Math.round(clientHeightOf(container) * 0.7));
        let next = current + delta;
        next = delta > 0 ? Math.min(r.bottom, next) : Math.max(r.bottom, next);
        if (Math.abs(next - current) < 1) await sleep(120);
        setScrollTop(container, next);
        await sleep(180);
        step += 1;
      }

      if (!collected.length) {
        const diag = {
          url: location.href,
          title: document.title,
          roleNodes: document.querySelectorAll('[data-message-author-role]').length,
          semanticHeadings: document.querySelectorAll('h4.sr-only, h4[data-conversation-role]').length,
          turnNodes: document.querySelectorAll('[data-testid^="conversation-turn-"]').length,
          anchors: document.querySelectorAll('[data-turn-id-container]').length,
          markdowns: document.querySelectorAll('.markdown, .prose').length,
          scroller: container.tagName + (container.className ? '.' + String(container.className).split(' ').slice(0, 3).join('.') : ''),
          range: getScrollRange(container),
          scrollTop: getScrollTop(container),
        };
        throw new Error('未检测到对话消息（诊断：' + JSON.stringify(diag) + '）');
      }

      // 有轮次序号时按对话时序重排，避免反向滚动（column-reverse）导致倒序
      const indexed = collected.filter((m) => m.turnIndex != null);
      if (indexed.length >= Math.max(2, collected.length * 0.5)) {
        collected.sort((a, b) => (a.turnIndex ?? Number.MAX_SAFE_INTEGER) - (b.turnIndex ?? Number.MAX_SAFE_INTEGER));
        collected.forEach((m, i) => { m.index = i; });
      }

      // 统计链接数
      const linkSet = new Set();
      for (const m of collected) {
        const doc = document.createElement('div');
        doc.innerHTML = m.html + (m.reasoningHtml || '');
        for (const a of doc.querySelectorAll('a[href]')) linkSet.add(a.getAttribute('href'));
        stats.links = linkSet.size;
      }

      const title = getConversationTitle();
      onProgress({ phase: 'done', percent: 100, message: '内容提取完成' });

      return {
        title,
        url: location.href,
        exportedAt: new Date().toISOString(),
        messages: collected,
        stats: {
          messages: collected.length,
          userMessages: collected.filter((m) => m.role === 'user').length,
          assistantMessages: collected.filter((m) => m.role === 'assistant').length,
          images: stats.images,
          failedImages: stats.failedImages,
          links: stats.links,
        },
        options,
      };
    } finally {
      // 按「距底部距离」恢复，兼容 column-reverse 的负 scrollTop
      try { setScrollTop(container, getScrollRange(container).bottom - distFromBottom); } catch (_) {}
    }
  }

  /* ------------------------------------------------------------------ */
  /* 消息通道                                                            */
  /* ------------------------------------------------------------------ */
  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (!msg || typeof msg.type !== 'string') return false;
    switch (msg.type) {
      case 'PING': {
        sendResponse({ ok: isChatGPT(), url: location.href, title: isChatGPT() ? getConversationTitle() : '' });
        return false;
      }
      case 'QUICK_SCAN': {
        const els = getMessageElements();
        sendResponse({
          ok: isChatGPT(),
          title: isChatGPT() ? getConversationTitle() : '',
          visibleMessages: els.length,
        });
        return false;
      }
      case 'EXTRACT': {
        extractConversation(msg.options || {}, (p) => emitProgress(p))
          .then((data) => sendResponse({ ok: true, data }))
          .catch((err) => sendResponse({ ok: false, error: err && err.message ? err.message : String(err) }));
        return true;
      }
      default:
        return false;
    }
  });

  /* ------------------------------------------------------------------ */
  /* 页内导出条 + 内容选择模式                                            */
  /* ------------------------------------------------------------------ */
  const INPAGE_DEFAULT_OPTIONS = {
    theme: 'native',
    includeCover: false,
    includeToc: false,
    includeReasoning: true,
    includeAttachments: true,
    highlightCode: true,
    paperSize: 'A4',
    fontSize: 'standard',
  };

  let selectMode = false;
  let exporting = false;
  const selectedKeys = new Set();
  let ensureTimer = null;

  function injectInpageStyle() {
    if (document.getElementById('gptpdf-inpage-style')) return;
    const style = document.createElement('style');
    style.id = 'gptpdf-inpage-style';
    style.textContent = `
      .gptpdf-dock {
        position: fixed; right: 22px; bottom: 104px; z-index: 999998;
        display: flex; flex-direction: column; align-items: stretch; gap: 7px;
        padding: 10px; margin: 0; border-radius: 14px;
        background: #ffffff; border: 1px solid #e5e7eb;
        box-shadow: 0 10px 32px rgba(0,0,0,.16);
        font-family: "PingFang SC", "Microsoft YaHei", system-ui, -apple-system, sans-serif;
      }
      body[data-gptpdf-selecting="1"] .gptpdf-dock { display: none !important; }
      .gptpdf-dock-actions { display: flex; align-items: center; gap: 7px; }
      .gptpdf-btn {
        display: inline-flex; align-items: center; justify-content: center; gap: 6px;
        border: 1px solid #d9d9d9; background: #ffffff; color: #1f2937;
        border-radius: 9px; padding: 8px 12px; font-size: 12.5px; font-weight: 600;
        white-space: nowrap; cursor: pointer; transition: all .15s ease;
        box-shadow: 0 1px 3px rgba(0,0,0,.05);
      }
      .gptpdf-btn:hover:not(:disabled) { background: #f5f5f5; border-color: #bdbdbd; }
      .gptpdf-btn:disabled { opacity: .55; cursor: not-allowed; }
      .gptpdf-btn.primary {
        background: linear-gradient(135deg, #10a37f, #0b8a6a);
        color: #fff; border-color: transparent; box-shadow: 0 3px 10px rgba(16,163,127,.22);
      }
      .gptpdf-btn.primary:hover:not(:disabled) { filter: brightness(1.06); }
      .gptpdf-status { font-size: 11.5px; color: #0d8a6a; font-weight: 600; max-width: 230px; text-align: center; }
      .gptpdf-status:empty { display: none; }
      .gptpdf-status.err { color: #dc2626; }
      .dark .gptpdf-dock, html.dark .gptpdf-dock { background: #262626; border-color: #444; box-shadow: 0 10px 32px rgba(0,0,0,.45); }
      .dark .gptpdf-btn, html.dark .gptpdf-btn { background: #2f2f2f; color: #ececec; border-color: #4a4a4a; }
      .dark .gptpdf-btn:hover:not(:disabled), html.dark .gptpdf-btn:hover:not(:disabled) { background: #3a3a3a; }
      .dark .gptpdf-status, html.dark .gptpdf-status { color: #34d399; }
      .dark .gptpdf-status.err, html.dark .gptpdf-status.err { color: #f87171; }
      @media (max-width: 720px) {
        .gptpdf-dock { right: 12px; bottom: 96px; }
        .gptpdf-selectbar { bottom: 96px; }
      }
      [data-gptpdf-selecting] { position: relative !important; }
      .gptpdf-check {
        position: absolute; top: 8px; right: 8px; z-index: 999998;
        width: 24px; height: 24px; cursor: pointer; display: flex; align-items: center; justify-content: center;
        border-radius: 7px; background: rgba(255,255,255,.94); border: 2px solid #cbd5e1;
        box-shadow: 0 2px 6px rgba(0,0,0,.12); transition: all .12s;
      }
      .gptpdf-check input { position: absolute; opacity: 0; pointer-events: none; }
      .gptpdf-check.checked { background: #10a37f; border-color: #10a37f; }
      .gptpdf-check.checked::after {
        content: ""; width: 6px; height: 11px; border: solid #fff;
        border-width: 0 2px 2px 0; transform: rotate(45deg) translate(-1px, -1px);
      }
      .gptpdf-check:hover { transform: scale(1.08); }
      .gptpdf-selectbar {
        position: fixed; bottom: 104px; left: 50%; transform: translateX(-50%);
        z-index: 999999; display: flex; align-items: center; gap: 8px; flex-wrap: wrap;
        padding: 10px 14px; border-radius: 14px;
        background: #ffffff; color: #1f2937; border: 1px solid #e5e7eb;
        box-shadow: 0 12px 36px rgba(0,0,0,.18);
        font-family: "PingFang SC", "Microsoft YaHei", system-ui, sans-serif; font-size: 12.5px;
      }
      .dark .gptpdf-selectbar, html.dark .gptpdf-selectbar { background: #262626; color: #ececec; border-color: #444; }
      .gptpdf-selectbar .sb-count { font-weight: 600; margin-right: 4px; }
      .gptpdf-selectbar .sb-count b { color: #0d8a6a; }
      .gptpdf-selectbar button {
        border: 1px solid #e5e7eb; background: #f8fafc; color: #334155;
        border-radius: 8px; padding: 5px 10px; font-size: 12px; font-weight: 600;
        cursor: pointer; font-family: inherit;
      }
      .gptpdf-selectbar button:hover { background: #eef2f7; }
      .gptpdf-selectbar button.primary { background: #10a37f; color: #fff; border-color: transparent; }
      .gptpdf-selectbar button.primary:hover { filter: brightness(1.06); }
      .dark .gptpdf-selectbar button, html.dark .gptpdf-selectbar button { background: #333; color: #ddd; border-color: #4a4a4a; }
      .dark .gptpdf-selectbar button.primary, html.dark .gptpdf-selectbar button.primary { background: #10a37f; color: #fff; }
    `;
    document.head.appendChild(style);
  }

  function setDockStatus(text, isErr = false) {
    const el = document.querySelector('[data-gptpdf-status]');
    if (!el) return;
    el.textContent = text || '';
    el.className = 'gptpdf-status' + (isErr ? ' err' : '');
  }

  async function getInpageOptions() {
    try {
      const saved = await chrome.storage.local.get(['exportOptions', 'exportOptionsVersion']);
      const s = saved.exportOptions || {};
      // 旧版保存的「文档排版 + 封面 + 目录」不再覆盖新的原貌默认设置
      if (saved.exportOptionsVersion !== 2) {
        delete s.theme; delete s.includeCover; delete s.includeToc;
      }
      return { ...INPAGE_DEFAULT_OPTIONS, ...s };
    } catch (_) {
      return { ...INPAGE_DEFAULT_OPTIONS };
    }
  }

  async function runPageExport(extraOptions = {}) {
    if (exporting) return;
    exporting = true;
    const dock = document.querySelector('[data-gptpdf-dock]');
    if (dock) dock.querySelectorAll('button').forEach((b) => { b.disabled = true; });
    setDockStatus('正在读取对话内容…');
    try {
      const options = { ...(await getInpageOptions()), ...extraOptions };
      const payload = await extractConversation(options, (p) => {
        if (p.message) setDockStatus(p.message);
      });
      setDockStatus('正在生成 PDF…');
      const res = await chrome.runtime.sendMessage({ type: 'EXPORT_FROM_PAGE', payload, options });
      if (!res || !res.ok) throw new Error(res && res.error ? res.error : '导出失败');
      setDockStatus('PDF 已下载 ✓');
      setTimeout(() => setDockStatus(''), 4000);
    } catch (err) {
      const msg = err && err.message ? err.message : String(err);
      const short = msg.length > 140 ? msg.slice(0, 140) + '…' : msg;
      setDockStatus('导出失败：' + short, true);
      setTimeout(() => setDockStatus(''), 7000);
    } finally {
      exporting = false;
      if (dock) dock.querySelectorAll('button').forEach((b) => { b.disabled = false; });
    }
  }

  function updateSelectBar() {
    const bar = document.querySelector('[data-gptpdf-selectbar]');
    if (!bar) return;
    const b = bar.querySelector('.sb-count b');
    if (b) b.textContent = String(selectedKeys.size);
  }

  function applySelectionUI() {
    const entries = getMessageElements();
    for (const { el, role } of entries) {
      const key = fingerprint(el, role);
      el.setAttribute('data-gptpdf-key', key);
      let box = el.querySelector(':scope > [data-gptpdf-check]');
      if (selectMode && !box) {
        box = document.createElement('label');
        box.className = 'gptpdf-check' + (selectedKeys.has(key) ? ' checked' : '');
        box.setAttribute('data-gptpdf-check', '1');
        box.setAttribute('data-gptpdf-ui', '1');
        box.innerHTML = '<input type="checkbox"><span></span>';
        el.insertBefore(box, el.firstChild);
        el.setAttribute('data-gptpdf-selecting', '1');
      }
      if (box) {
        box.classList.toggle('checked', selectedKeys.has(key));
        const input = box.querySelector('input');
        if (input) input.checked = selectedKeys.has(key);
        if (box.dataset.key !== key) {
          box.dataset.key = key;
          box.onclick = (e) => {
            e.stopPropagation();
            e.preventDefault();
            if (selectedKeys.has(key)) selectedKeys.delete(key);
            else selectedKeys.add(key);
            applySelectionUI();
            updateSelectBar();
          };
        }
      }
      if (!selectMode) el.removeAttribute('data-gptpdf-selecting');
    }
  }

  function exitSelectMode() {
    selectMode = false;
    document.body.removeAttribute('data-gptpdf-selecting');
    document.querySelectorAll('[data-gptpdf-check], [data-gptpdf-selectbar]').forEach((el) => el.remove());
    document.querySelectorAll('[data-gptpdf-selecting]').forEach((el) => el.removeAttribute('data-gptpdf-selecting'));
    const dock = document.querySelector('[data-gptpdf-dock]');
    if (dock) dock.querySelector('[data-gptpdf-action="select"]').textContent = '选择内容';
  }

  function enterSelectMode() {
    selectMode = true;
    document.body.setAttribute('data-gptpdf-selecting', '1');
    selectedKeys.clear();
    let bar = document.querySelector('[data-gptpdf-selectbar]');
    if (!bar) {
      bar = document.createElement('div');
      bar.className = 'gptpdf-selectbar';
      bar.setAttribute('data-gptpdf-selectbar', '1');
      bar.setAttribute('data-gptpdf-ui', '1');
      bar.innerHTML = `
        <span class="sb-count">已选 <b>0</b> 条</span>
        <button type="button" data-sel="all">全选</button>
        <button type="button" data-sel="user">仅提问</button>
        <button type="button" data-sel="ai">仅回答</button>
        <button type="button" data-sel="clear">清空</button>
        <button type="button" class="primary" data-sel="export">导出所选</button>
        <button type="button" data-sel="exit">退出</button>`;
      bar.addEventListener('click', async (e) => {
        const btn = e.target.closest('button[data-sel]');
        if (!btn) return;
        const action = btn.dataset.sel;
        const entries = getMessageElements();
        if (action === 'all') entries.forEach((x) => selectedKeys.add(fingerprint(x.el, x.role)));
        else if (action === 'user') {
          selectedKeys.clear();
          entries.filter((x) => x.role === 'user').forEach((x) => selectedKeys.add(fingerprint(x.el, x.role)));
        } else if (action === 'ai') {
          selectedKeys.clear();
          entries.filter((x) => x.role === 'assistant').forEach((x) => selectedKeys.add(fingerprint(x.el, x.role)));
        } else if (action === 'clear') selectedKeys.clear();
        else if (action === 'exit') { exitSelectMode(); return; }
        else if (action === 'export') {
          if (!selectedKeys.size) {
            setDockStatus('请先勾选要导出的内容', true);
            return;
          }
          const keys = Array.from(selectedKeys);
          exitSelectMode();
          await runPageExport({ selectedKeys: keys });
          return;
        }
        applySelectionUI();
        updateSelectBar();
      });
      document.body.appendChild(bar);
    }
    const dock = document.querySelector('[data-gptpdf-dock]');
    if (dock) dock.querySelector('[data-gptpdf-action="select"]').textContent = '选择内容';
    applySelectionUI();
    updateSelectBar();
  }

  function ensureDock() {
    if (!isChatGPT()) return;
    injectInpageStyle();
    let dock = document.querySelector('[data-gptpdf-dock]');
    if (!dock) {
      dock = document.createElement('div');
      dock.className = 'gptpdf-dock';
      dock.setAttribute('data-gptpdf-dock', '1');
      dock.setAttribute('data-gptpdf-ui', '1');
      dock.innerHTML = `
        <div class="gptpdf-dock-actions">
          <button type="button" class="gptpdf-btn primary" data-gptpdf-action="export">
            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
            导出 PDF
          </button>
          <button type="button" class="gptpdf-btn" data-gptpdf-action="select">选择内容</button>
        </div>
        <span class="gptpdf-status" data-gptpdf-status></span>`;
      dock.addEventListener('click', (e) => {
        const btn = e.target.closest('button[data-gptpdf-action]');
        if (!btn) return;
        if (btn.dataset.gptpdfAction === 'export') runPageExport();
        else if (btn.dataset.gptpdfAction === 'select') {
          if (selectMode) exitSelectMode(); else enterSelectMode();
        }
      });
    }
    // 固定悬浮在视口右下角（输入框上方），任何滚动位置都可见可点
    if (dock.parentElement !== document.body) document.body.appendChild(dock);
    if (selectMode) applySelectionUI();
  }

  function scheduleEnsure() {
    if (ensureTimer) return;
    ensureTimer = setTimeout(() => {
      ensureTimer = null;
      try { ensureDock(); } catch (_) {}
    }, 220);
  }

  if (isChatGPT()) {
    ensureDock();
    try {
      new MutationObserver((mutations) => {
        for (const m of mutations) {
          const t = m.target;
          if (t && t.closest && t.closest('[data-gptpdf-ui]')) continue;
          if (m.addedNodes && Array.from(m.addedNodes).some((n) => n.nodeType === 1 && n.hasAttribute('data-gptpdf-ui'))) continue;
          scheduleEnsure();
          break;
        }
      }).observe(document.documentElement, { childList: true, subtree: true });
    } catch (_) {}
  }
})();
