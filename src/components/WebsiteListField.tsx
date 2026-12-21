import React from 'react';
import { Globe, Plus, Trash2 } from 'lucide-react';
import { MAX_WEBSITES } from '../lib/social';

interface WebsiteListFieldProps {
  websites: string[];
  onChange: (next: string[]) => void;
  compact?: boolean;
}

export const WebsiteListField: React.FC<WebsiteListFieldProps> = ({
  websites,
  onChange,
  compact = false,
}) => {
  const rows = websites.length > 0 ? websites : [''];
  const inputHeight = compact ? 'min-h-[42px]' : 'min-h-[44px]';
  const canAddMore = rows.length < MAX_WEBSITES;

  const handleUpdate = (index: number, value: string) => {
    const next = [...rows];
    next[index] = value;
    onChange(next);
  };

  const handleAdd = () => {
    if (!canAddMore) return;
    onChange([...rows, '']);
  };

  const handleRemove = (index: number) => {
    if (rows.length <= 1) {
      onChange(['']);
      return;
    }
    onChange(rows.filter((_, idx) => idx !== index));
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <label className={`${compact ? 'text-xs' : 'text-sm'} font-medium text-[#10291F] flex items-center gap-1.5`}>
          <Globe className="w-3.5 h-3.5 text-[#0F3D2B]" />
          <span>
            Website <span className="text-xs text-[#53685E] font-normal">(opsional, maks. {MAX_WEBSITES})</span>
          </span>
        </label>
        {canAddMore && (
          <button
            type="button"
            onClick={handleAdd}
            className="inline-flex items-center gap-1 min-h-[30px] px-2.5 rounded-lg bg-[#EEF5F1] border border-[#C6DDD0] text-[11px] font-semibold text-[#0F3D2B] hover:bg-[#DFECE5] transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            Tambah Website
          </button>
        )}
      </div>

      <div className="space-y-2">
        {rows.map((site, idx) => (
          <div key={idx} className="flex items-center gap-2">
            <input
              type="text"
              maxLength={150}
              value={site}
              onChange={(e) => handleUpdate(idx, e.target.value)}
              placeholder={
                idx === 0
                  ? 'Contoh: tokoku.com atau https://namausaha.id'
                  : `Alamat website ke-${idx + 1} (contoh: katalog.id)`
              }
              aria-label={`Alamat website ${idx + 1}`}
              className={`flex-1 ${inputHeight} px-3.5 rounded-xl bg-white border border-[#CBD5CF] text-[#10291F] placeholder:text-[#72847B] text-sm focus:outline-none focus:border-[#0F3D2B]`}
            />
            {(rows.length > 1 || site.trim().length > 0) && (
              <button
                type="button"
                onClick={() => handleRemove(idx)}
                aria-label={`Hapus website ${idx + 1}`}
                className={`${inputHeight} w-[42px] flex items-center justify-center rounded-xl bg-white border border-[#FECACA] text-[#991B1B] hover:bg-[#FEF2F2] shrink-0 transition-colors`}
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>
        ))}
      </div>

      {!canAddMore && (
        <p className="text-[11px] text-[#53685E]">
          Maksimal {MAX_WEBSITES} alamat website tercapai.
        </p>
      )}
    </div>
  );
};
