import { useState } from 'react';

interface MarkdownViewProps {
  content: string;
}

type Block =
  | { type: 'heading'; level: number; text: string }
  | { type: 'code'; language: string; code: string }
  | { type: 'list'; items: string[] }
  | { type: 'paragraph'; text: string };

function parseBlocks(markdown: string): Block[] {
  const lines = markdown.split('\n');
  const blocks: Block[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i += 1;
      continue;
    }

    if (trimmed.startsWith('```')) {
      const language = trimmed.slice(3).trim() || 'text';
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i += 1;
      }
      i += 1;
      blocks.push({ type: 'code', language, code: codeLines.join('\n') });
      continue;
    }

    if (trimmed.startsWith('### ')) {
      blocks.push({ type: 'heading', level: 3, text: trimmed.slice(4) });
      i += 1;
      continue;
    }
    if (trimmed.startsWith('## ')) {
      blocks.push({ type: 'heading', level: 2, text: trimmed.slice(3) });
      i += 1;
      continue;
    }
    if (trimmed.startsWith('# ')) {
      blocks.push({ type: 'heading', level: 1, text: trimmed.slice(2) });
      i += 1;
      continue;
    }

    if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
      const items: string[] = [];
      while (i < lines.length) {
        const t = lines[i].trim();
        if (t.startsWith('- ') || t.startsWith('* ')) {
          items.push(t.slice(2));
          i += 1;
        } else {
          break;
        }
      }
      blocks.push({ type: 'list', items });
      continue;
    }

    const paraLines: string[] = [trimmed];
    i += 1;
    while (i < lines.length) {
      const next = lines[i].trim();
      if (
        !next ||
        next.startsWith('```') ||
        next.startsWith('#') ||
        next.startsWith('- ') ||
        next.startsWith('* ')
      ) {
        break;
      }
      paraLines.push(next);
      i += 1;
    }
    blocks.push({ type: 'paragraph', text: paraLines.join(' ') });
  }

  return blocks;
}

function renderInline(text: string) {
  const codeParts = text.split('`');
  return codeParts.map((segment, idx) => {
    if (idx % 2 === 1) {
      return (
        <code
          key={idx}
          className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-xs text-cyan-300"
        >
          {segment}
        </code>
      );
    }

    const boldParts = segment.split('**');
    return (
      <span key={idx}>
        {boldParts.map((b, bIdx) =>
          bIdx % 2 === 1 ? (
            <strong key={bIdx} className="font-semibold text-slate-100">
              {b}
            </strong>
          ) : (
            <span key={bIdx}>{b}</span>
          )
        )}
      </span>
    );
  });
}

function CodeBlock({ language, code }: { language: string; code: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="overflow-hidden rounded-xl border border-slate-700/70 bg-slate-950/90">
      <div className="flex items-center justify-between border-b border-slate-800 px-3 py-1.5 text-[11px] text-slate-400">
        <span className="font-mono uppercase">{language}</span>
        <button
          type="button"
          onClick={handleCopy}
          className="rounded-md px-2 py-0.5 text-xs text-cyan-300 transition hover:bg-cyan-500/15"
        >
          <i className={`fa-solid ${copied ? 'fa-check' : 'fa-copy'} mr-1`} />
          {copied ? 'Copiado' : 'Copiar'}
        </button>
      </div>
      <pre className="overflow-x-auto p-3 font-mono text-xs leading-relaxed text-slate-200">
        <code>{code}</code>
      </pre>
    </div>
  );
}

export function MarkdownView({ content }: MarkdownViewProps) {
  if (!content.trim()) {
    return (
      <div className="rounded-xl border border-dashed border-slate-700/70 p-6 text-center text-xs text-slate-400">
        Aún no hay resultado consolidado para esta misión. Pulsa{' '}
        <span className="font-semibold text-cyan-300">Simular Orquestación</span>{' '}
        para generar una entrega.
      </div>
    );
  }

  const blocks = parseBlocks(content);

  return (
    <div className="space-y-3 text-sm leading-relaxed text-slate-300">
      {blocks.map((block, index) => {
        if (block.type === 'heading') {
          if (block.level === 1) {
            return (
              <h2 key={index} className="text-lg font-bold text-slate-100">
                {renderInline(block.text)}
              </h2>
            );
          }
          if (block.level === 2) {
            return (
              <h3
                key={index}
                className="border-b border-slate-800 pb-1 text-base font-bold text-cyan-200"
              >
                {renderInline(block.text)}
              </h3>
            );
          }
          return (
            <h4 key={index} className="text-sm font-semibold text-amber-200">
              {renderInline(block.text)}
            </h4>
          );
        }

        if (block.type === 'code') {
          return (
            <CodeBlock
              key={index}
              language={block.language}
              code={block.code}
            />
          );
        }

        if (block.type === 'list') {
          return (
            <ul key={index} className="list-disc space-y-1 pl-5 text-xs sm:text-sm">
              {block.items.map((item, itemIdx) => (
                <li key={itemIdx}>{renderInline(item)}</li>
              ))}
            </ul>
          );
        }

        return (
          <p key={index} className="text-xs sm:text-sm">
            {renderInline(block.text)}
          </p>
        );
      })}
    </div>
  );
}
