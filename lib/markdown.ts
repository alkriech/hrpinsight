/**
 * Small, dependency-free Markdown subset used for blog posts.
 * Raw HTML is always escaped and link/image targets are allow-listed, so the
 * generated string is safe to render with dangerouslySetInnerHTML.
 */
const ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, character => ESCAPES[character] ?? character);
}

function safeLink(raw: string): string | null {
  const value = raw.trim();
  if (!value || value.startsWith('//')) return null;
  if (value.startsWith('/')) return value;
  try {
    const parsed = new URL(value);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') return parsed.href;
  } catch {
    return null;
  }
  return null;
}

function safeMedia(raw: string): string | null {
  const value = raw.trim();
  if (/^\/api\/blog\/media\/[A-Za-z0-9_-]+$/.test(value)) return value;
  if (/^\/images\/[A-Za-z0-9._-]+$/.test(value)) return value;
  return null;
}

const INLINE_TOKEN = /(!?\[[^\]]*\]\([^)]+\))|(`[^`]+`)|(\*\*[^*]+\*\*)|(\*[^*\n]+\*)/g;

function inline(source: string): string {
  let result = '';
  let cursor = 0;
  for (const match of source.matchAll(INLINE_TOKEN)) {
    const index = match.index ?? 0;
    result += escapeHtml(source.slice(cursor, index));
    const token = match[0];
    if (token.startsWith('![')) {
      const image = /^!\[([^\]]*)\]\(([^)]+)\)$/.exec(token);
      const href = image ? safeMedia(image[2]) : null;
      result += href
        ? `<img src="${escapeHtml(href)}" alt="${escapeHtml(image?.[1] ?? '')}" loading="lazy" />`
        : escapeHtml(token);
    } else if (token.startsWith('[')) {
      const link = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(token);
      const href = link ? safeLink(link[2]) : null;
      result += href
        ? `<a href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer">${escapeHtml(link?.[1] ?? '')}</a>`
        : escapeHtml(token);
    } else if (token.startsWith('`')) {
      result += `<code>${escapeHtml(token.slice(1, -1))}</code>`;
    } else if (token.startsWith('**')) {
      result += `<strong>${escapeHtml(token.slice(2, -2))}</strong>`;
    } else {
      result += `<em>${escapeHtml(token.slice(1, -1))}</em>`;
    }
    cursor = index + token.length;
  }
  return result + escapeHtml(source.slice(cursor));
}

export function renderMarkdown(source: string): string {
  const lines = String(source ?? '').replace(/\r\n?/g, '\n').split('\n');
  const output: string[] = [];
  let paragraph: string[] = [];
  let list: 'ul' | 'ol' | null = null;
  let code: string[] | null = null;
  let codeLang = '';

  const flushParagraph = () => {
    if (!paragraph.length) return;
    output.push(`<p>${inline(paragraph.join(' '))}</p>`);
    paragraph = [];
  };
  const flushList = () => {
    if (!list) return;
    output.push(`</${list}>`);
    list = null;
  };

  for (const line of lines) {
    if (code) {
      if (/^```/.test(line.trim())) {
        const language = codeLang ? ` class="language-${escapeHtml(codeLang)}"` : '';
        output.push(`<pre><code${language}>${escapeHtml(code.join('\n'))}</code></pre>`);
        code = null;
        codeLang = '';
      } else {
        code.push(line);
      }
      continue;
    }

    const fence = /^```\s*([A-Za-z0-9_-]*)\s*$/.exec(line.trim());
    if (fence) {
      flushParagraph();
      flushList();
      code = [];
      codeLang = fence[1] ?? '';
      continue;
    }

    if (!line.trim()) {
      flushParagraph();
      flushList();
      continue;
    }

    const heading = /^(#{1,6})\s+(.+)$/.exec(line);
    if (heading) {
      flushParagraph();
      flushList();
      const level = heading[1].length;
      output.push(`<h${level}>${inline(heading[2].trim())}</h${level}>`);
      continue;
    }

    if (/^(-{3,}|\*{3,}|_{3,})\s*$/.test(line.trim())) {
      flushParagraph();
      flushList();
      output.push('<hr />');
      continue;
    }

    const unordered = /^[-*]\s+(.+)$/.exec(line);
    const ordered = /^\d+\.\s+(.+)$/.exec(line);
    if (unordered || ordered) {
      flushParagraph();
      const next = unordered ? 'ul' : 'ol';
      if (list !== next) {
        flushList();
        output.push(`<${next}>`);
        list = next;
      }
      output.push(`<li>${inline((unordered ?? ordered)?.[1] ?? '')}</li>`);
      continue;
    }

    if (/^>\s?/.test(line)) {
      flushParagraph();
      flushList();
      output.push(`<blockquote>${inline(line.replace(/^>\s?/, ''))}</blockquote>`);
      continue;
    }

    flushList();
    paragraph.push(line.trim());
  }

  if (code) output.push(`<pre><code>${escapeHtml(code.join('\n'))}</code></pre>`);
  flushParagraph();
  flushList();
  return output.join('\n');
}

export function readingMinutes(source: string): number {
  const words = String(source ?? '').trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.ceil(words / 200));
}
