import React, { useRef, useState } from 'react';
import { addDoc, collection, serverTimestamp, Timestamp } from 'firebase/firestore';
import { ImagePlus, Send, Type, X } from 'lucide-react';
import {
  db,
  getFriendlyErrorMessage,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';
import { compressStatusImage } from '../lib/imageTools';
import {
  STATUS_THEME_OPTIONS,
  type PublicProfile,
  type StatusBgTheme,
  type StatusType,
} from '../types/lapus';

interface StatusComposerModalProps {
  userUid: string;
  profile: PublicProfile;
  onClose: () => void;
  onCreated: () => void;
}

export const StatusComposerModal: React.FC<StatusComposerModalProps> = ({
  userUid,
  profile,
  onClose,
  onCreated,
}) => {
  const [mode, setMode] = useState<StatusType>('text');
  const [caption, setCaption] = useState('');
  const [bgTheme, setBgTheme] = useState<StatusBgTheme>('forest');
  const [imageUrl, setImageUrl] = useState('');
  const [compressing, setCompressing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const activeTheme =
    STATUS_THEME_OPTIONS.find((t) => t.id === bgTheme) || STATUS_THEME_OPTIONS[0];

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setErrorMsg(null);
    setCompressing(true);
    try {
      const compressed = await compressStatusImage(file);
      setImageUrl(compressed);
      setMode('image');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memproses gambar.');
    } finally {
      setCompressing(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const cleanCaption = caption.trim().slice(0, 400);
    if (mode === 'text' && cleanCaption.length < 1) {
      setErrorMsg('Tuliskan kata-kata status Anda terlebih dahulu.');
      return;
    }
    if (mode === 'image' && !imageUrl) {
      setErrorMsg('Pilih gambar untuk status foto Anda.');
      return;
    }

    setSubmitting(true);
    try {
      const expiresAt = Timestamp.fromMillis(Date.now() + 24 * 60 * 60 * 1000);
      await addDoc(collection(db, 'alumni_statuses'), {
        authorUid: userUid,
        authorName: profile.displayName.slice(0, 80),
        authorAngkatan: profile.angkatan,
        authorJurusan: profile.jurusan.slice(0, 60),
        type: mode,
        caption: cleanCaption,
        imageUrl: mode === 'image' ? imageUrl : '',
        bgTheme,
        status: 'active',
        likesCount: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        expiresAt,
      });
      onCreated();
      onClose();
    } catch (err) {
      setErrorMsg(getFriendlyErrorMessage(err));
      try {
        handleFirestoreError(err, OperationType.CREATE, 'alumni_statuses');
      } catch {
        // Logged
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Buat Status Baru"
    >
      <div className="w-full sm:max-w-lg max-h-[94vh] flex flex-col bg-white rounded-t-3xl sm:rounded-2xl overflow-hidden shadow-2xl border border-[#DCE3DE]">
        {/* Header */}
        <div className="bg-[#0B1F17] text-[#F6F2E7] px-5 py-4 flex items-center justify-between border-b border-[#D4AF37]/25 shrink-0">
          <div>
            <h2 className="font-display text-base font-bold text-[#D4AF37]">
              Update Status Alumni
            </h2>
            <p className="text-[11px] text-[#B7C8BF]">
              Tayang selama 24 jam seperti Status WA & FB Stories
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-[#B7C8BF] hover:text-white hover:bg-[#18392B] transition-colors"
            aria-label="Tutup"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto p-5 space-y-4">
          {/* Mode Tabs */}
          <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-[#EEF2EF] border border-[#DCE3DE]">
            <button
              type="button"
              onClick={() => setMode('text')}
              className={`min-h-[40px] rounded-lg inline-flex items-center justify-center gap-2 text-xs font-semibold transition-colors ${
                mode === 'text'
                  ? 'bg-[#0F3D2B] text-[#F6F2E7] shadow-sm'
                  : 'text-[#354B41] hover:text-[#0F3D2B]'
              }`}
            >
              <Type className="w-4 h-4" />
              Kata-kata
            </button>
            <button
              type="button"
              onClick={() => setMode('image')}
              className={`min-h-[40px] rounded-lg inline-flex items-center justify-center gap-2 text-xs font-semibold transition-colors ${
                mode === 'image'
                  ? 'bg-[#0F3D2B] text-[#F6F2E7] shadow-sm'
                  : 'text-[#354B41] hover:text-[#0F3D2B]'
              }`}
            >
              <ImagePlus className="w-4 h-4" />
              Foto + Caption
            </button>
          </div>

          {errorMsg && (
            <div className="p-3 rounded-xl bg-[#FEF2F2] text-[#991B1B] border border-[#FECACA] text-xs">
              {errorMsg}
            </div>
          )}

          {mode === 'text' ? (
            <>
              {/* Live Text Status Preview */}
              <div
                className={`relative rounded-2xl min-h-[210px] p-6 flex items-center justify-center text-center shadow-inner ${activeTheme.className}`}
              >
                <p className="font-display text-xl sm:text-2xl font-bold leading-snug whitespace-pre-line break-words max-w-full">
                  {caption.trim() || 'Tulis kabar, promo singkat, atau sapaan untuk alumni...'}
                </p>
              </div>

              {/* Theme Picker */}
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="text-xs font-medium text-[#53685E]">Pilih latar:</span>
                <div className="flex items-center gap-2">
                  {STATUS_THEME_OPTIONS.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setBgTheme(t.id)}
                      title={t.label}
                      aria-label={t.label}
                      style={{ backgroundColor: t.swatch }}
                      className={`w-8 h-8 rounded-full transition-transform ${
                        bgTheme === t.id
                          ? 'ring-2 ring-offset-2 ring-[#D4AF37] scale-110'
                          : 'opacity-80 hover:opacity-100'
                      }`}
                    />
                  ))}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label htmlFor="status-text" className="text-xs font-semibold text-[#10291F]">
                    Isi Status
                  </label>
                  <span className="text-[11px] text-[#53685E] tabular-nums">
                    {caption.length}/400
                  </span>
                </div>
                <textarea
                  id="status-text"
                  rows={3}
                  maxLength={400}
                  value={caption}
                  onChange={(e) => setCaption(e.target.value)}
                  placeholder="Contoh: Ready Lapis Talas hangat sore ini area Stasiun Bogor!"
                  className="w-full p-3.5 rounded-xl bg-white border border-[#CBD5CF] text-[#10291F] placeholder:text-[#72847B] text-sm focus:outline-none focus:border-[#0F3D2B]"
                />
              </div>
            </>
          ) : (
            <>
              <input
                ref={fileRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleFileChange}
                className="hidden"
              />

              {imageUrl ? (
                <div className="relative rounded-2xl overflow-hidden bg-[#07150F] max-h-[300px] flex items-center justify-center">
                  <img
                    src={imageUrl}
                    alt="Preview status"
                    className="w-full max-h-[300px] object-contain"
                  />
                  <button
                    type="button"
                    onClick={() => setImageUrl('')}
                    className="absolute top-2.5 right-2.5 p-2 rounded-full bg-black/65 text-white hover:bg-black/85"
                    aria-label="Hapus gambar"
                  >
                    <X className="w-4 h-4" />
                  </button>
                  {caption.trim() && (
                    <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/85 via-black/55 to-transparent px-4 py-3">
                      <p className="text-xs sm:text-sm text-white leading-snug line-clamp-3">
                        {caption}
                      </p>
                    </div>
                  )}
                </div>
              ) : (
                <button
                  type="button"
                  disabled={compressing}
                  onClick={() => fileRef.current?.click()}
                  className="w-full min-h-[200px] rounded-2xl border-2 border-dashed border-[#BFD0C6] bg-[#F6F9F7] hover:border-[#0F3D2B] hover:bg-[#EEF5F1] transition-colors flex flex-col items-center justify-center gap-2 p-6 text-center"
                >
                  <ImagePlus className="w-9 h-9 text-[#0F3D2B]" />
                  <p className="text-sm font-semibold text-[#10291F]">
                    {compressing ? 'Mengompres foto...' : 'Pilih Foto dari Galeri / Kamera'}
                  </p>
                  <p className="text-xs text-[#53685E]">
                    JPG, PNG, atau WebP (maks. 8 MB, dikompres otomatis)
                  </p>
                </button>
              )}

              {imageUrl && (
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="text-xs font-semibold text-[#0F3D2B] hover:underline"
                >
                  Ganti foto lain
                </button>
              )}

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label htmlFor="status-caption" className="text-xs font-semibold text-[#10291F]">
                    Caption (Opsional)
                  </label>
                  <span className="text-[11px] text-[#53685E] tabular-nums">
                    {caption.length}/400
                  </span>
                </div>
                <textarea
                  id="status-caption"
                  rows={2}
                  maxLength={400}
                  value={caption}
                  onChange={(e) => setCaption(e.target.value)}
                  placeholder="Tambahkan keterangan singkat..."
                  className="w-full p-3 rounded-xl bg-white border border-[#CBD5CF] text-[#10291F] placeholder:text-[#72847B] text-sm focus:outline-none focus:border-[#0F3D2B]"
                />
              </div>
            </>
          )}

          {/* Actions */}
          <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#E6ECE8]">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[42px] px-4 rounded-xl bg-white border border-[#CBD5CF] text-xs font-medium text-[#354B41] hover:bg-[#F3F6F4]"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting || compressing}
              className="inline-flex items-center gap-2 min-h-[42px] px-5 rounded-xl bg-[#D4AF37] text-[#0B1F17] font-semibold text-xs hover:bg-[#E2C158] disabled:opacity-50 transition-colors"
            >
              <Send className="w-4 h-4" />
              {submitting ? 'Memposting...' : 'Posting Status'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
