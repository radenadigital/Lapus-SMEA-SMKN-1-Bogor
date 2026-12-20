import React from 'react';

type TextAlign = 'left' | 'center' | 'right' | 'justify';

interface RichBlock {
  align: TextAlign;
  text: string;
}

const ALIGN_CLASS: Record<TextAlign, string> = {
  left: 'text-left',
  center: 'text-center',
  right: 'text-right',
  justify: 'text-justify',
};

const BLOCK_REGEX = /\[(left|center|right|justify)\]([\s\S]*?)\[\/\1\]/gi;

function parseBlocks(input: string, defaultAlign: TextAlign = 'left'): RichBlock[] {
  const blocks: RichBlock[] = [];
  let lastIndex = 0;
  BLOCK_REGEX.lastIndex = 0;

  let match: RegExpExecArray | null;
  while ((match = BLOCK_REGEX.exec(input)) !== null) {
    if (match.index > lastIndex) {
      const before = input.slice(lastIndex, match.index);
      if (before.length > 0) {
        blocks.push({ align: defaultAlign, text: before });
      }
    }
    const align = match[1].toLowerCase() as TextAlign;
    blocks.push({ align, text: match[2] });
    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < input.length) {
    blocks.push({ align: defaultAlign, text: input.slice(lastIndex) });
  }

  return blocks.length > 0 ? blocks : [{ align: defaultAlign, text: input }];
}

function renderInline(text: string, depth = 0, keyPrefix = 'rt'): React.ReactNode[] {
  if (!text || depth > 4) return [text];

  const nodes: React.ReactNode[] = [];
  let i = 0;
  let plain = '';

  const flushPlain = () => {
    if (plain) {
      nodes.push(plain);
      plain = '';
    }
  };

  while (i < text.length) {
    // Bold: **...**
    if (text.startsWith('**', i)) {
      const end = text.indexOf('**', i + 2);
      if (end > i + 2) {
        flushPlain();
        nodes.push(
          <strong key={`${keyPrefix}-b-${i}`} className="font-bold">
            {renderInline(text.slice(i + 2, end), depth + 1, `${keyPrefix}-b-${i}`)}
          </strong>,
        );
        i = end + 2;
        continue;
      }
    }

    // Underline: __...__
    if (text.startsWith('__', i)) {
      const end = text.indexOf('__', i + 2);
      if (end > i + 2) {
        flushPlain();
        nodes.push(
          <u key={`${keyPrefix}-u-${i}`} className="underline underline-offset-2">
            {renderInline(text.slice(i + 2, end), depth + 1, `${keyPrefix}-u-${i}`)}
          </u>,
        );
        i = end + 2;
        continue;
      }
    }

    // Italic: *...* (require non-space immediately after opening '*' and before closing '*')
    if (text[i] === '*' && i + 1 < text.length && text[i + 1] !== ' ' && text[i + 1] !== '*') {
      const end = text.indexOf('*', i + 1);
      if (end > i + 1 && text[end - 1] !== ' ' && text[end - 1] !== '\n') {
        flushPlain();
        nodes.push(
          <em key={`${keyPrefix}-i-${i}`} className="italic">
            {renderInline(text.slice(i + 1, end), depth + 1, `${keyPrefix}-i-${i}`)}
          </em>,
        );
        i = end + 1;
        continue;
      }
    }

    plain += text[i];
    i += 1;
  }

  flushPlain();
  return nodes;
}

export function stripRichText(input: string): string {
  return input
    .replace(/\[\/?(center|right|justify|left)\]/gi, '')
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/__(.+?)__/g, '$1')
    .replace(/(^|\s)\*(\S(?:.*?\S)?)\*(?=\s|$)/g, '$1$2');
}

interface RichTextContentProps {
  text: string;
  className?: string;
  defaultAlign?: TextAlign;
}

export const RichTextContent: React.FC<RichTextContentProps> = ({
  text,
  className = '',
  defaultAlign = 'left',
}) => {
  if (!text) return null;
  const blocks = parseBlocks(text, defaultAlign);

  return (
    <div className={`space-y-1 break-words ${className}`}>
      {blocks.map((block, idx) => {
        const trimmed =
          block.align !== defaultAlign ? block.text.replace(/^\n+|\n+$/g, '') : block.text;
        return (
          <div
            key={idx}
            className={`whitespace-pre-line ${ALIGN_CLASS[block.align]}`}
          >
            {renderInline(trimmed, 0, `blk-${idx}`)}
          </div>
        );
      })}
    </div>
  );
};
