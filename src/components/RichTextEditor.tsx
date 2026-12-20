import React, { useRef, useState } from 'react';
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  Check,
  Copy,
  Eye,
  Italic,
  Pencil,
  Scissors,
  Underline,
} from 'lucide-react';
import { RichTextContent } from './RichTextContent';

type AlignMode = 'left' | 'center' | 'right' | 'justify';

interface RichTextEditorProps {
  id?: string;
  label?: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  rows?: number;
  maxLength: number;
  minLength?: number;
  required?: boolean;
  hidePreviewToggle?: boolean;
  defaultAlign?: AlignMode;
}

async function writeClipboard(text: string): Promise<boolean> {
  if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback below
    }
  }
  try {
    const temp = document.createElement('textarea');
    temp.value = text;
    temp.style.position = 'fixed';
    temp.style.opacity = '0';
    document.body.appendChild(temp);
    temp.focus();
    temp.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(temp);
    return ok;
  } catch {
    return false;
  }
}

export const RichTextEditor: React.FC<RichTextEditorProps> = ({
  id,
  label,
  value,
  onChange,
  placeholder,
  rows = 4,
  maxLength,
  minLength,
  required,
  hidePreviewToggle = false,
  defaultAlign = 'left',
}) => {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [previewMode, setPreviewMode] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const showFeedback = (msg: string) => {
    setFeedback(msg);
    window.setTimeout(() => setFeedback((cur) => (cur === msg ? null : cur)), 1800);
  };

  const applyUpdate = (nextValue: string, selStart: number, selEnd: number) => {
    const clamped = nextValue.slice(0, maxLength);
    onChange(clamped);
    window.requestAnimationFrame(() => {
      const el = textareaRef.current;
      if (!el) return;
      el.focus();
      const s = Math.min(selStart, clamped.length);
      const e = Math.min(selEnd, clamped.length);
      el.setSelectionRange(s, e);
    });
  };

  const wrapInline = (marker: '**' | '*' | '__', fallbackSample: string) => {
    const el = textareaRef.current;
    if (!el || previewMode) return;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const selected = value.slice(start, end);
    const mLen = marker.length;

    // Toggle off if selection is already wrapped with the same marker
    if (
      start >= mLen &&
      end + mLen <= value.length &&
      value.slice(start - mLen, start) === marker &&
      value.slice(end, end + mLen) === marker
    ) {
      const next =
        value.slice(0, start - mLen) + selected + value.slice(end + mLen);
      applyUpdate(next, start - mLen, end - mLen);
      return;
    }

    const content = selected || fallbackSample;
    const wrapped = `${marker}${content}${marker}`;
    if (value.length - selected.length + wrapped.length > maxLength) {
      showFeedback('Karakter hampir penuh');
      return;
    }
    const next = value.slice(0, start) + wrapped + value.slice(end);
    applyUpdate(next, start + mLen, start + mLen + content.length);
  };

  const applyAlign = (align: AlignMode) => {
    const el = textareaRef.current;
    if (!el || previewMode) return;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const hasSelection = end > start;

    const stripAlignTags = (str: string) =>
      str.replace(/^\s*\[(left|center|right|justify)\]([\s\S]*?)\[\/\1\]\s*$/i, '$2');

    if (!hasSelection) {
      // Apply alignment to the entire text cleanly
      const cleaned = value.replace(/\[\/?(left|center|right|justify)\]/gi, '').trim();
      if (align === defaultAlign) {
        applyUpdate(cleaned, cleaned.length, cleaned.length);
        return;
      }
      const next = `[${align}]${cleaned || 'Teks di sini'}[/${align}]`;
      if (next.length > maxLength) {
        showFeedback('Karakter hampir penuh');
        return;
      }
      const innerStart = align.length + 2;
      const innerLen = (cleaned || 'Teks di sini').length;
      applyUpdate(next, innerStart, innerStart + innerLen);
      return;
    }

    const selected = value.slice(start, end);
    const cleaned = stripAlignTags(selected);
    const replacement =
      align === defaultAlign ? cleaned : `[${align}]${cleaned}[/${align}]`;

    if (value.length - selected.length + replacement.length > maxLength) {
      showFeedback('Karakter hampir penuh');
      return;
    }
    const next = value.slice(0, start) + replacement + value.slice(end);
    applyUpdate(next, start, start + replacement.length);
  };

  const handleCopy = async () => {
    const el = textareaRef.current;
    const start = el ? el.selectionStart : 0;
    const end = el ? el.selectionEnd : 0;
    const targetText = end > start ? value.slice(start, end) : value;
    if (!targetText) {
      showFeedback('Tidak ada teks');
      return;
    }
    const ok = await writeClipboard(targetText);
    showFeedback(ok ? 'Tersalin!' : 'Gagal menyalin');
  };

  const handleCut = async () => {
    const el = textareaRef.current;
    const start = el ? el.selectionStart : 0;
    const end = el ? el.selectionEnd : 0;
    const hasSelection = end > start;
    const targetText = hasSelection ? value.slice(start, end) : value;
    if (!targetText) {
      showFeedback('Tidak ada teks');
      return;
    }
    const ok = await writeClipboard(targetText);
    if (ok) {
      const next = hasSelection
        ? value.slice(0, start) + value.slice(end)
        : '';
      applyUpdate(next, hasSelection ? start : 0, hasSelection ? start : 0);
      showFeedback('Dipotong!');
    } else {
      showFeedback('Gagal memotong');
    }
  };

  const toolbarBtn =
    'min-w-[34px] min-h-[34px] px-1.5 rounded-lg inline-flex items-center justify-center text-[#2A3F35] hover:bg-[#E2ECE6] hover:text-[#0F3D2B] active:bg-[#D2E2D8] disabled:opacity-40 transition-colors';

  return (
    <div className="space-y-1.5">
      {(label || feedback) && (
        <div className="flex items-center justify-between gap-2">
          {label ? (
            <label htmlFor={id} className="text-sm font-medium text-[#10291F]">
              {label}
            </label>
          ) : (
            <span />
          )}
          <div className="flex items-center gap-2 text-[11px] tabular-nums">
            {feedback && (
              <span className="inline-flex items-center gap-1 text-[#0F3D2B] font-semibold">
                <Check className="w-3 h-3" />
                {feedback}
              </span>
            )}
            <span className="text-[#53685E]">
              {value.length}/{maxLength}
            </span>
          </div>
        </div>
      )}

      <div className="rounded-xl border border-[#CBD5CF] bg-white overflow-hidden focus-within:border-[#0F3D2B] transition-colors">
        {/* Formatting Toolbar */}
        <div
          className="flex flex-wrap items-center justify-between gap-1 px-2 py-1.5 bg-[#F3F6F4] border-b border-[#DCE3DE]"
          role="toolbar"
          aria-label="Alat format teks"
        >
          <div className="flex flex-wrap items-center gap-0.5">
            <button
              type="button"
              onClick={() => wrapInline('**', 'teks tebal')}
              disabled={previewMode}
              title="Tebal (Bold)"
              aria-label="Bold"
              className={toolbarBtn}
            >
              <Bold className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => wrapInline('*', 'teks miring')}
              disabled={previewMode}
              title="Miring (Italic)"
              aria-label="Italic"
              className={toolbarBtn}
            >
              <Italic className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => wrapInline('__', 'garis bawah')}
              disabled={previewMode}
              title="Garis Bawah (Underline)"
              aria-label="Underline"
              className={toolbarBtn}
            >
              <Underline className="w-4 h-4" />
            </button>

            <span className="w-px h-5 bg-[#CBD5CF] mx-1" aria-hidden="true" />

            <button
              type="button"
              onClick={() => applyAlign('left')}
              disabled={previewMode}
              title="Rata Kiri (Left)"
              aria-label="Rata kiri"
              className={toolbarBtn}
            >
              <AlignLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => applyAlign('center')}
              disabled={previewMode}
              title="Rata Tengah (Center)"
              aria-label="Rata tengah"
              className={toolbarBtn}
            >
              <AlignCenter className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => applyAlign('right')}
              disabled={previewMode}
              title="Rata Kanan (Right)"
              aria-label="Rata kanan"
              className={toolbarBtn}
            >
              <AlignRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => applyAlign('justify')}
              disabled={previewMode}
              title="Rata Kanan-Kiri (Justify)"
              aria-label="Justify"
              className={toolbarBtn}
            >
              <AlignJustify className="w-4 h-4" />
            </button>

            <span className="w-px h-5 bg-[#CBD5CF] mx-1" aria-hidden="true" />

            <button
              type="button"
              onClick={handleCopy}
              title="Salin teks (Copy)"
              aria-label="Copy"
              className={toolbarBtn}
            >
              <Copy className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleCut}
              title="Potong teks (Cut)"
              aria-label="Cut"
              className={toolbarBtn}
            >
              <Scissors className="w-4 h-4" />
            </button>
          </div>

          {!hidePreviewToggle && (
            <button
              type="button"
              onClick={() => setPreviewMode((p) => !p)}
              className={`inline-flex items-center gap-1 min-h-[30px] px-2.5 rounded-lg text-[11px] font-semibold transition-colors ${
                previewMode
                  ? 'bg-[#0F3D2B] text-[#F6F2E7]'
                  : 'text-[#0F3D2B] hover:bg-[#E2ECE6]'
              }`}
            >
              {previewMode ? (
                <>
                  <Pencil className="w-3 h-3" />
                  Edit
                </>
              ) : (
                <>
                  <Eye className="w-3 h-3" />
                  Pratinjau
                </>
              )}
            </button>
          )}
        </div>

        {/* Editor or Preview Surface */}
        {previewMode ? (
          <div className="p-3.5 min-h-[104px] text-sm text-[#10291F] leading-relaxed bg-[#FAFBF9]">
            {value.trim() ? (
              <RichTextContent text={value} />
            ) : (
              <p className="text-[#72847B] italic">Belum ada isi teks untuk dipratinjau.</p>
            )}
          </div>
        ) : (
          <textarea
            ref={textareaRef}
            id={id}
            required={required}
            rows={rows}
            minLength={minLength}
            maxLength={maxLength}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder={placeholder}
            className="w-full p-3.5 bg-white text-[#10291F] placeholder:text-[#72847B] text-sm leading-relaxed focus:outline-none resize-y"
          />
        )}
      </div>

      {!label && (
        <div className="flex justify-end text-[11px] text-[#53685E] tabular-nums">
          {value.length}/{maxLength}
        </div>
      )}
    </div>
  );
};
