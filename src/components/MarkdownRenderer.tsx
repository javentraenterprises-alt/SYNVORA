import React from 'react';

interface MarkdownRendererProps {
  content: string;
  dark?: boolean;
}

/**
 * Lightweight, XSS-safe Markdown renderer built strictly with React elements
 * (zero dangerouslySetInnerHTML). Supports headings, paragraphs, bold/italic,
 * inline code, fenced code blocks, GFM tables, ordered/unordered lists, and blockquotes.
 */
function renderInline(text: string, dark: boolean): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  const regex = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let key = 0;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith('**') && token.endsWith('**')) {
      nodes.push(
        <strong key={key++} className={dark ? 'font-semibold text-white' : 'font-semibold text-slate-900'}>
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith('*') && token.endsWith('*')) {
      nodes.push(
        <em key={key++} className="italic">
          {token.slice(1, -1)}
        </em>
      );
    } else if (token.startsWith('`') && token.endsWith('`')) {
      nodes.push(
        <code
          key={key++}
          className={`px-1.5 py-0.5 rounded text-[12px] font-mono ${
            dark ? 'bg-slate-800 text-cyan-300 border border-slate-700' : 'bg-slate-100 text-blue-700 border border-slate-200'
          }`}
        >
          {token.slice(1, -1)}
        </code>
      );
    }
    lastIndex = regex.lastIndex;
  }
  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }
  return nodes;
}

function isTableSeparator(line: string): boolean {
  return /^\s*\|?\s*[-:]+(\s*\|\s*[-:]+)+\s*\|?\s*$/.test(line);
}

function splitTableRow(line: string): string[] {
  const trimmed = line.trim().replace(/^\|/, '').replace(/\|$/, '');
  return trimmed.split('|').map((c) => c.trim());
}

export function MarkdownRenderer({ content, dark = false }: MarkdownRendererProps) {
  const lines = content.replace(/\r\n/g, '\n').split('\n');
  const blocks: React.ReactNode[] = [];
  let i = 0;
  let key = 0;

  while (i < lines.length) {
    const line = lines[i];

    // Skip blank lines
    if (!line.trim()) {
      i += 1;
      continue;
    }

    // Fenced code block
    if (line.trim().startsWith('```')) {
      const lang = line.trim().slice(3).trim();
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i += 1;
      }
      i += 1;
      blocks.push(
        <div
          key={key++}
          className={`my-2.5 rounded-lg overflow-hidden border ${
            dark ? 'bg-slate-950 border-slate-800' : 'bg-slate-900 border-slate-800'
          }`}
        >
          {lang && (
            <div className="px-3 py-1 text-[10px] font-mono uppercase tracking-wider text-cyan-300 bg-slate-900 border-b border-slate-800">
              {lang}
            </div>
          )}
          <pre className="p-3 overflow-x-auto text-xs font-mono text-slate-200 leading-relaxed">
            <code>{codeLines.join('\n')}</code>
          </pre>
        </div>
      );
      continue;
    }

    // GFM table
    if (line.includes('|') && i + 1 < lines.length && isTableSeparator(lines[i + 1])) {
      const headers = splitTableRow(line);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && lines[i].includes('|') && lines[i].trim()) {
        rows.push(splitTableRow(lines[i]));
        i += 1;
      }
      blocks.push(
        <div
          key={key++}
          className={`my-3 overflow-x-auto rounded-lg border ${
            dark ? 'border-slate-700/80 bg-slate-950/60' : 'border-slate-200 bg-white'
          }`}
        >
          <table className="w-full text-left border-collapse text-xs">
            <thead className={dark ? 'bg-slate-800/80 text-slate-200' : 'bg-slate-50 text-slate-700'}>
              <tr>
                {headers.map((h, hi) => (
                  <th
                    key={hi}
                    className={`px-3 py-2 font-semibold whitespace-nowrap border-b ${
                      dark ? 'border-slate-700' : 'border-slate-200'
                    }`}
                  >
                    {renderInline(h, dark)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className={dark ? 'divide-y divide-slate-800' : 'divide-y divide-slate-100'}>
              {rows.map((r, ri) => (
                <tr key={ri} className={dark ? 'hover:bg-slate-800/40' : 'hover:bg-slate-50/70'}>
                  {r.map((cell, ci) => (
                    <td key={ci} className="px-3 py-2 tabular-nums align-top">
                      {renderInline(cell, dark)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
      continue;
    }

    // Headings
    const headingMatch = /^(#{1,3})\s+(.+)$/.exec(line);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const text = headingMatch[2];
      const cls =
        level === 1
          ? `text-base font-bold mt-3 mb-1.5 ${dark ? 'text-cyan-200' : 'text-slate-900'}`
          : level === 2
          ? `text-sm font-bold mt-3 mb-1 ${dark ? 'text-cyan-300' : 'text-blue-900'}`
          : `text-xs font-bold uppercase tracking-wider mt-2.5 mb-1 ${dark ? 'text-slate-300' : 'text-slate-700'}`;
      blocks.push(
        <div key={key++} className={cls}>
          {renderInline(text, dark)}
        </div>
      );
      i += 1;
      continue;
    }

    // Horizontal rule
    if (/^\s*---+\s*$/.test(line)) {
      blocks.push(<hr key={key++} className={dark ? 'my-3 border-slate-800' : 'my-3 border-slate-200'} />);
      i += 1;
      continue;
    }

    // Blockquote / key finding callout
    if (line.trim().startsWith('>')) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quoteLines.push(lines[i].replace(/^\s*>\s?/, ''));
        i += 1;
      }
      blocks.push(
        <div
          key={key++}
          className={`my-2.5 px-3.5 py-2 rounded-lg text-xs leading-relaxed border ${
            dark
              ? 'bg-cyan-950/30 border-cyan-500/30 text-cyan-100'
              : 'bg-blue-50/80 border-blue-200 text-blue-950'
          }`}
        >
          {quoteLines.map((ql, qi) => (
            <p key={qi} className={qi > 0 ? 'mt-1' : ''}>
              {renderInline(ql, dark)}
            </p>
          ))}
        </div>
      );
      continue;
    }

    // Ordered list
    if (/^\s*\d+\.\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*\d+\.\s+/, ''));
        i += 1;
      }
      blocks.push(
        <ol key={key++} className="my-2 pl-5 list-decimal space-y-1 text-[13px] leading-relaxed">
          {items.map((it, ii) => (
            <li key={ii}>{renderInline(it, dark)}</li>
          ))}
        </ol>
      );
      continue;
    }

    // Unordered list
    if (/^\s*[-*]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*[-*]\s+/, ''));
        i += 1;
      }
      blocks.push(
        <ul key={key++} className="my-2 pl-5 list-disc space-y-1 text-[13px] leading-relaxed">
          {items.map((it, ii) => (
            <li key={ii}>{renderInline(it, dark)}</li>
          ))}
        </ul>
      );
      continue;
    }

    // Paragraph
    const paraLines: string[] = [line];
    i += 1;
    while (
      i < lines.length &&
      lines[i].trim() &&
      !lines[i].trim().startsWith('#') &&
      !lines[i].trim().startsWith('```') &&
      !lines[i].trim().startsWith('>') &&
      !/^\s*[-*]\s+/.test(lines[i]) &&
      !/^\s*\d+\.\s+/.test(lines[i]) &&
      !(lines[i].includes('|') && i + 1 < lines.length && isTableSeparator(lines[i + 1]))
    ) {
      paraLines.push(lines[i]);
      i += 1;
    }
    blocks.push(
      <p key={key++} className="my-1.5 text-[13px] leading-relaxed">
        {renderInline(paraLines.join(' '), dark)}
      </p>
    );
  }

  return <div className="space-y-0.5 break-words">{blocks}</div>;
}
