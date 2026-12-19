import React, { useState } from 'react';
import { Check, Copy } from 'lucide-react';

interface CodeBlockProps {
  code: string;
  language: string;
}

function CodeBlock({ code, language }: CodeBlockProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard blocked
    }
  };

  return (
    <div className="my-3 overflow-hidden rounded-xl border border-[#232A3E] bg-[#0F1320] text-[#E2E8F0]">
      <div className="flex items-center justify-between border-b border-[#232A3E] px-3.5 py-2 text-xs text-[#94A3B8]">
        <span className="font-mono">{language || 'code'}</span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium text-[#CBD5E1] transition-colors hover:bg-white/10 hover:text-white whitespace-nowrap shrink-0"
        >
          {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
          <span>{copied ? 'Copied' : 'Copy'}</span>
        </button>
      </div>
      <pre className="overflow-x-auto p-3.5 text-[13px] leading-relaxed font-mono">
        <code>{code}</code>
      </pre>
    </div>
  );
}

function renderInline(line: string, keyPrefix: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  const tokenRegex = /(`[^`]+`|\*\*[^*]+\*\*|\[[^\]]+\]\(https?:\/\/[^)]+\)|https?:\/\/[^\s<]+)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let idx = 0;

  while ((match = tokenRegex.exec(line)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(line.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith('`') && token.endsWith('`')) {
      nodes.push(
        <code
          key={`${keyPrefix}-c-${idx++}`}
          className="rounded bg-[#E5E8F0]/80 px-1.5 py-0.5 font-mono text-[0.875em] text-[#1E293B] dark:bg-[#232A3E] dark:text-[#E2E8F0]"
        >
          {token.slice(1, -1)}
        </code>
      );
    } else if (token.startsWith('**') && token.endsWith('**')) {
      nodes.push(
        <strong key={`${keyPrefix}-b-${idx++}`} className="font-semibold text-[#111827] dark:text-white">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith('[')) {
      const linkMatch = /^\[([^\]]+)\]\((https?:\/\/[^)]+)\)$/.exec(token);
      if (linkMatch) {
        nodes.push(
          <a
            key={`${keyPrefix}-a-${idx++}`}
            href={linkMatch[2]}
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium text-[#4338CA] underline decoration-[#4338CA]/40 underline-offset-2 transition-colors hover:decoration-[#4338CA] dark:text-[#818CF8] dark:decoration-[#818CF8]/40"
          >
            {linkMatch[1]}
          </a>
        );
      }
    } else {
      nodes.push(
        <a
          key={`${keyPrefix}-u-${idx++}`}
          href={token}
          target="_blank"
          rel="noopener noreferrer"
          className="font-medium text-[#4338CA] underline decoration-[#4338CA]/40 underline-offset-2 break-all transition-colors hover:decoration-[#4338CA] dark:text-[#818CF8]"
        >
          {token}
        </a>
      );
    }
    lastIndex = match.index + token.length;
  }

  if (lastIndex < line.length) {
    nodes.push(line.slice(lastIndex));
  }
  return nodes;
}

interface MessageContentProps {
  text: string;
}

function isArabicHeavy(line: string): boolean {
  const arabicMatches = line.match(/[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/g);
  if (!arabicMatches) return false;
  const latinMatches = line.match(/[a-zA-Z]/g);
  return arabicMatches.length >= 6 && arabicMatches.length >= (latinMatches ? latinMatches.length : 0);
}

export function MessageContent({ text }: MessageContentProps) {
  const segments = text.split(/(```[\s\S]*?```)/g);

  return (
    <div className="space-y-2 text-[15px] leading-relaxed break-words">
      {segments.map((segment, segIdx) => {
        if (segment.startsWith('```') && segment.endsWith('```')) {
          const inner = segment.slice(3, -3);
          const firstNewline = inner.indexOf('\n');
          const language = firstNewline >= 0 ? inner.slice(0, firstNewline).trim() : '';
          const code = firstNewline >= 0 ? inner.slice(firstNewline + 1).replace(/\n$/, '') : inner.trim();
          return <CodeBlock key={`code-${segIdx}`} code={code} language={language} />;
        }

        const lines = segment.split('\n');
        const blocks: React.ReactNode[] = [];
        let listItems: { ordered: boolean; items: string[] } | null = null;

        const flushList = (key: string) => {
          if (!listItems) return;
          const allArabic = listItems.items.some((item) => isArabicHeavy(item));
          if (listItems.ordered) {
            blocks.push(
              <ol
                key={key}
                dir={allArabic ? 'auto' : undefined}
                className={`my-1.5 list-decimal space-y-1.5 pl-5 ${allArabic ? 'font-arabic text-[18px] leading-[1.95]' : ''}`}
              >
                {listItems.items.map((item, i) => {
                  const rtl = isArabicHeavy(item);
                  return (
                    <li key={i} dir="auto" className={rtl ? 'font-arabic text-[18px] leading-[1.95]' : undefined}>
                      {renderInline(item, `${key}-${i}`)}
                    </li>
                  );
                })}
              </ol>
            );
          } else {
            blocks.push(
              <ul
                key={key}
                dir={allArabic ? 'auto' : undefined}
                className={`my-1.5 list-disc space-y-1.5 pl-5 ${allArabic ? 'font-arabic text-[18px] leading-[1.95]' : ''}`}
              >
                {listItems.items.map((item, i) => {
                  const rtl = isArabicHeavy(item);
                  return (
                    <li key={i} dir="auto" className={rtl ? 'font-arabic text-[18px] leading-[1.95]' : undefined}>
                      {renderInline(item, `${key}-${i}`)}
                    </li>
                  );
                })}
              </ul>
            );
          }
          listItems = null;
        };

        lines.forEach((rawLine, lineIdx) => {
          const line = rawLine.trimEnd();
          const trimmed = line.trim();

          if (!trimmed) {
            flushList(`list-${segIdx}-${lineIdx}`);
            return;
          }

          if (trimmed === '---') {
            flushList(`list-${segIdx}-${lineIdx}`);
            blocks.push(
              <hr key={`hr-${segIdx}-${lineIdx}`} className="my-4 border-t border-[#E5E8F0] dark:border-[#232A3E]" />
            );
            return;
          }

          const rtlLine = isArabicHeavy(trimmed);
          const headingMatch = /^(#{1,3})\s+(.+)$/.exec(trimmed);
          if (headingMatch) {
            flushList(`list-${segIdx}-${lineIdx}`);
            const level = headingMatch[1].length;
            const cls = rtlLine
              ? level === 1
                ? 'mt-4 mb-2 font-arabic text-2xl font-bold leading-relaxed text-[#111827] dark:text-white'
                : 'mt-3.5 mb-1.5 font-arabic text-xl font-bold leading-relaxed text-[#111827] dark:text-white'
              : level === 1
                ? 'mt-3 mb-1 font-display text-lg font-semibold text-[#111827] dark:text-white'
                : 'mt-2.5 mb-1 font-display text-base font-semibold text-[#111827] dark:text-white';
            blocks.push(
              <h3 key={`h-${segIdx}-${lineIdx}`} dir="auto" className={cls}>
                {renderInline(headingMatch[2], `h-${segIdx}-${lineIdx}`)}
              </h3>
            );
            return;
          }

          const ulMatch = /^[-*•]\s+(.+)$/.exec(trimmed);
          if (ulMatch) {
            if (!listItems || listItems.ordered) {
              flushList(`list-${segIdx}-${lineIdx}`);
              listItems = { ordered: false, items: [] };
            }
            listItems.items.push(ulMatch[1]);
            return;
          }

          const olMatch = /^\d+[.)]\s+(.+)$/.exec(trimmed);
          if (olMatch) {
            if (!listItems || !listItems.ordered) {
              flushList(`list-${segIdx}-${lineIdx}`);
              listItems = { ordered: true, items: [] };
            }
            listItems.items.push(olMatch[1]);
            return;
          }

          flushList(`list-${segIdx}-${lineIdx}`);
          blocks.push(
            <p
              key={`p-${segIdx}-${lineIdx}`}
              dir="auto"
              className={
                rtlLine
                  ? 'font-arabic text-[19px] leading-[2.05] text-[#111827] dark:text-[#F8FAFC]'
                  : 'leading-relaxed'
              }
            >
              {renderInline(trimmed, `p-${segIdx}-${lineIdx}`)}
            </p>
          );
        });

        flushList(`list-end-${segIdx}`);
        return <React.Fragment key={`seg-${segIdx}`}>{blocks}</React.Fragment>;
      })}
    </div>
  );
}
