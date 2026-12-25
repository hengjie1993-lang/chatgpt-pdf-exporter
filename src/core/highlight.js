/**
 * 轻量、零依赖代码语法高亮器
 * 单次扫描分词，避免嵌套替换破坏 HTML 转义，适合打印导出。
 */

const KEYWORDS = {
  js: 'break case catch class const continue debugger default delete do else export extends finally for from function get if import in instanceof let new of return set static super switch this throw try typeof var void while with yield async await true false null undefined',
  ts: 'break case catch class const continue declare default delete do else enum export extends finally for from function get if implements import in infer instanceof interface keyof let new of private protected public readonly return set static super switch this throw try type typeof var void while with yield async await true false null undefined any number string boolean unknown never',
  py: 'False None True and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield match case',
  java: 'abstract assert boolean break byte case catch char class const continue default do double else enum extends final finally float for if implements import instanceof int interface long native new package private protected public return short static strictfp super switch synchronized this throw throws transient try void volatile while true false null',
  c: 'auto break case char const continue default do double else enum extern float for goto if inline int long register restrict return short signed sizeof static struct switch typedef union unsigned void volatile while true false NULL',
  cpp: 'alignas alignof auto bool break case catch char class const constexpr const_cast continue decltype default delete do double dynamic_cast else enum explicit export extern false float for friend goto if inline int long mutable namespace new noexcept nullptr operator private protected public register reinterpret_cast return short signed sizeof static static_assert static_cast struct switch template this thread_local throw true try typedef typeid typename union unsigned using virtual void volatile wchar_t while',
  cs: 'abstract as base bool break byte case catch char checked class const continue decimal default delegate do double else enum event explicit extern false finally fixed float for foreach get goto if implicit in int interface internal is lock long namespace new null object operator out override params private protected public readonly ref return sbyte sealed set short sizeof stackalloc static string struct switch this throw true try typeof uint ulong unchecked unsafe ushort using virtual void volatile while',
  go: 'break case chan const continue default defer else fallthrough for func go goto if import interface map package range return select struct switch type var true false nil iota',
  rs: 'as async await break const continue crate dyn else enum extern false fn for if impl in let loop match mod move mut pub ref return self Self static struct super trait true type unsafe use where while',
  php: 'abstract and array as break callable case catch class clone const continue declare default die do echo else elseif empty enddeclare endfor endforeach endif endswitch endwhile extends final finally fn for foreach function global goto if implements include include_once instanceof insteadof interface isset list match namespace new or print private protected public readonly require require_once return static switch throw trait try unset use var while xor yield true false null',
  rb: 'alias and begin break case class def defined? do else elsif end ensure false for if in module next nil not or redo rescue retry return self super then true undef unless until when while yield',
  sql: 'SELECT FROM WHERE INSERT INTO VALUES UPDATE SET DELETE CREATE TABLE ALTER DROP INDEX JOIN LEFT RIGHT INNER OUTER FULL ON AS AND OR NOT NULL IS IN BETWEEN LIKE GROUP BY ORDER BY HAVING LIMIT OFFSET UNION DISTINCT COUNT SUM AVG MIN MAX CASE WHEN THEN ELSE END WITH PRIMARY KEY FOREIGN REFERENCES DEFAULT CONSTRAINT ASC DESC',
  sh: 'if then else elif fi for while until do done case esac function in echo export local readonly return set unset trap exit source alias break continue',
  json: 'true false null',
  yaml: 'true false null yes no',
  html: 'html head body div span p a img script style link meta title h1 h2 h3 h4 h5 h6 ul ol li table thead tbody tr td th form input button section article header footer nav',
  css: 'important',
  md: '',
};

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function normalizeLang(lang) {
  const l = (lang || '').toLowerCase().replace(/^language-/, '').trim();
  const map = {
    javascript: 'js', jsx: 'js', mjs: 'js', cjs: 'js', node: 'js',
    typescript: 'ts', tsx: 'ts',
    python: 'py', py3: 'py', ipython: 'py',
    'c++': 'cpp', 'c#': 'cs', csharp: 'cs', cc: 'cpp', hpp: 'cpp',
    shell: 'sh', bash: 'sh', zsh: 'sh', console: 'sh',
    yml: 'yaml', markdown: 'md', text: 'plain', plaintext: 'plain', txt: 'plain',
    jsonc: 'json', sql: 'sql', postgresql: 'sql', mysql: 'sql',
  };
  return map[l] || l || 'plain';
}

const COMMENT_PATTERNS = {
  c: '\\/\\/[^\\n]*|\\/\\*[\\s\\S]*?\\*\\/',
  py: '#[^\\n]*',
  sql: '--[^\\n]*|\\/\\*[\\s\\S]*?\\*\\/',
  sh: '#[^\\n]*',
  rb: '#[^\\n]*',
  yaml: '#[^\\n]*',
  css: '\\/\\*[\\s\\S]*?\\*\\/',
  json: '(?!)',
  html: '<!--[\\s\\S]*?-->',
};

function commentPattern(lang) {
  if (COMMENT_PATTERNS[lang] !== undefined) return COMMENT_PATTERNS[lang];
  return '\\/\\/[^\\n]*|\\/\\*[\\s\\S]*?\\*\\/';
}

function tokenRegex(lang) {
  const kw = KEYWORDS[lang];
  const kwPattern = kw && kw.trim()
    ? '\\b(?:' + kw.trim().split(/\s+/).map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')\\b'
    : null;

  const parts = [];
  parts.push('(?<comment>' + commentPattern(lang) + ')');
  // 字符串（含模板字符串与三引号）
  parts.push('(?<string>"""[\\s\\S]*?"""|\'\'\'[\\s\\S]*?\'\'\'|"(?:\\\\.|[^"\\\\])*"|\'(?:\\\\.|[^\'\\\\])*\'|`(?:\\\\.|[^`\\\\])*`)');
  // 数字
  parts.push('(?<number>\\b0[xX][0-9a-fA-F]+\\b|\\b\\d+(?:\\.\\d+)?(?:[eE][+-]?\\d+)?\\b)');
  if (kwPattern) parts.push('(?<keyword>' + kwPattern + ')');
  // 函数调用 / 标识符
  parts.push('(?<func>\\b[A-Za-z_$][\\w$]*(?=\\s*\\())');
  // 装饰器 / 注解
  parts.push('(?<meta>@[A-Za-z_][\\w.]*)');
  return new RegExp(parts.join('|'), 'g');
}

export function highlightCode(code, lang) {
  const language = normalizeLang(lang);
  if (language === 'plain' || language === 'md' || !code) return escapeHtml(code);

  // HTML / XML 单独处理，避免注释与标签错位
  if (language === 'html' || language === 'xml' || language === 'svg') {
    return escapeHtml(code).replace(
      /(&lt;\/?)([A-Za-z][\w:-]*)([\s\S]*?)(\/?&gt;)/g,
      (m, open, tag, attrs, close) => {
        const highlightedAttrs = attrs.replace(/([A-Za-z_:][\w:.-]*)(=)/g, '<span class="tok-attr">$1</span>$2');
        return '<span class="tok-punct">' + open + '</span><span class="tok-tag">' + tag + '</span>' + highlightedAttrs + '<span class="tok-punct">' + close + '</span>';
      }
    );
  }

  const re = tokenRegex(language);
  let out = '';
  let last = 0;
  let match;
  while ((match = re.exec(code)) !== null) {
    if (match.index > last) out += escapeHtml(code.slice(last, match.index));
    const groups = match.groups || {};
    let kind = 'plain';
    let value = match[0];
    if (groups.comment !== undefined) kind = 'comment';
    else if (groups.string !== undefined) kind = 'string';
    else if (groups.number !== undefined) kind = 'number';
    else if (groups.keyword !== undefined) kind = 'keyword';
    else if (groups.func !== undefined) kind = 'func';
    else if (groups.meta !== undefined) kind = 'meta';
    out += '<span class="tok-' + kind + '">' + escapeHtml(value) + '</span>';
    last = match.index + value.length;
    if (value.length === 0) re.lastIndex += 1;
  }
  if (last < code.length) out += escapeHtml(code.slice(last));
  return out;
}

export function detectLanguage(pre) {
  const code = pre.querySelector('code');
  const candidates = [
    code && (code.getAttribute('data-language') || code.className),
    pre.getAttribute('data-language'),
    pre.className,
    pre.parentElement && pre.parentElement.getAttribute('data-language'),
  ];
  for (const c of candidates) {
    if (!c) continue;
    const m = String(c).match(/(?:language|lang|highlight)[-_\s]?([a-z0-9+#._-]+)/i);
    if (m) return m[1];
  }
  // ChatGPT 语言下拉标签
  const label = pre.parentElement && pre.parentElement.querySelector('[class*="language"], [data-testid*="language"]');
  if (label && label.textContent.trim()) return label.textContent.trim();
  return '';
}
