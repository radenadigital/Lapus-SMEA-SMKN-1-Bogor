import React, { useEffect, useMemo, useState } from 'react';
import { Check, Copy, ExternalLink, MessageCircle, ShieldCheck, X } from 'lucide-react';
import { buildWaLink, normalizeWhatsapp } from '../lib/format';
import { JURUSAN_OPTIONS, type AppSettings, type JurusanOption, type PublicProfile } from '../types/lapus';

export type AdminInquiryTopic =
  | 'Verifikasi Anggota Baru'
  | 'Tanya Produk / Bantuan COD'
  | 'Kendala Pasang Iklan'
  | 'Laporan Iklan Fiktif'
  | 'Laporan Pelanggaran Konten'
  | 'Info Grup & Kerjasama';

const ADMIN_TOPICS: AdminInquiryTopic[] = [
  'Verifikasi Anggota Baru',
  'Tanya Produk / Bantuan COD',
  'Kendala Pasang Iklan',
  'Laporan Iklan Fiktif',
  'Laporan Pelanggaran Konten',
  'Info Grup & Kerjasama',
];

export interface AdminWaPreset {
  topic?: AdminInquiryTopic;
  message?: string;
  productTitle?: string;
}

interface FloatingAdminWAProps {
  settings: AppSettings;
  profile: PublicProfile | null;
  isOpen: boolean;
  preset: AdminWaPreset | null;
  onOpen: (preset?: AdminWaPreset) => void;
  onClose: () => void;
}

export const FloatingAdminWA: React.FC<FloatingAdminWAProps> = ({
  settings,
  profile,
  isOpen,
  preset,
  onOpen,
  onClose,
}) => {
  const [name, setName] = useState('');
  const [angkatan, setAngkatan] = useState('');
  const [jurusan, setJurusan] = useState<string>('Akuntansi');
  const [customJurusan, setCustomJurusan] = useState<string>('');
  const [topic, setTopic] = useState<AdminInquiryTopic>('Verifikasi Anggota Baru');
  const [message, setMessage] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const effectiveAdminWa = useMemo(() => {
    const clean = normalizeWhatsapp(settings.adminWhatsapp);
    if (!clean || clean === '6281200001999') return '6285811391953';
    return clean;
  }, [settings.adminWhatsapp]);

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg(null);
    setCopied(false);

    setName(profile?.displayName || '');
    setAngkatan(profile?.angkatan ? String(profile.angkatan) : '');
    const savedJurusan = profile?.jurusan || 'Akuntansi';
    const isPreset = JURUSAN_OPTIONS.includes(savedJurusan as JurusanOption) && savedJurusan !== 'Lainnya';
    setJurusan(isPreset ? savedJurusan : 'Lainnya');
    setCustomJurusan(isPreset ? '' : savedJurusan === 'Lainnya' ? '' : savedJurusan);

    const defaultTopic: AdminInquiryTopic =
      preset?.topic ||
      (profile?.verificationStatus === 'pending'
        ? 'Verifikasi Anggota Baru'
        : 'Info Grup & Kerjasama');
    setTopic(defaultTopic);

    if (preset?.message) {
      setMessage(preset.message);
    } else if (defaultTopic === 'Verifikasi Anggota Baru' && profile) {
      setMessage(
        'Saya sudah mengisi formulir pendaftaran anggota alumni di website LAPUS. Mohon bantu verifikasi akun saya agar bisa mulai berjualan dan berdiskusi.',
      );
    } else {
      setMessage('');
    }
  }, [isOpen, preset, profile]);

  const resolvedJurusan =
    jurusan === 'Lainnya' ? customJurusan.trim() || 'Belum diisi' : jurusan;

  const formattedMessage = useMemo(() => {
    const senderName = name.trim() || '[Nama Anda]';
    const senderYear = angkatan.trim() ? `Angkatan ${angkatan.trim()}` : 'Belum diisi';
    const lines = [
      `Halo ${settings.adminName},`,
      '',
      `Perkenalkan saya alumni SMEA/SMKN 1 Bogor:`,
      `• Nama: ${senderName}`,
      `• Angkatan / Jurusan: ${senderYear} · ${resolvedJurusan}`,
      `• Keperluan: ${topic}`,
    ];
    if (preset?.productTitle) {
      lines.push(`• Terkait Lapak: ${preset.productTitle}`);
    }
    lines.push('');
    lines.push(`Pesan:`);
    lines.push(message.trim() || '[Tuliskan pesan Anda]');
    lines.push('');
    lines.push(`Dikirim melalui Formulir Resmi LAPUS SMKN 1 Bogor.`);
    return lines.join('\n');
  }, [settings.adminName, name, angkatan, resolvedJurusan, topic, preset?.productTitle, message]);

  const isFormValid = name.trim().length >= 2 && message.trim().length >= 5;
  const waHref = buildWaLink(effectiveAdminWa, formattedMessage);

  const handleLinkClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (name.trim().length < 2) {
      e.preventDefault();
      setErrorMsg('Mohon isi nama lengkap Anda minimal 2 karakter.');
      return;
    }
    if (message.trim().length < 5) {
      e.preventDefault();
      setErrorMsg('Mohon tulis pesan singkat minimal 5 karakter sebelum melanjutkan ke WhatsApp.');
      return;
    }
    setErrorMsg(null);
    window.setTimeout(() => onClose(), 250);
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(formattedMessage);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setErrorMsg('Gagal menyalin otomatis. Silakan tekan langsung tombol Lanjutkan ke WhatsApp.');
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => onOpen()}
        aria-label="Buka formulir hubungi Admin LAPUS via WhatsApp"
        className="fixed bottom-20 right-4 lg:bottom-6 lg:right-6 z-30 inline-flex items-center gap-2.5 min-h-[48px] px-4 py-3 rounded-full bg-[#D4AF37] text-[#0B1F17] shadow-lg shadow-black/45 hover:bg-[#E2C158] active:scale-[0.98] transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0B1F17]"
      >
        <MessageCircle className="w-5 h-5 shrink-0" />
        <span className="text-sm font-semibold whitespace-nowrap hidden sm:inline">
          WA Admin
        </span>
      </button>

      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/72 backdrop-blur-sm p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Formulir hubungi Admin LAPUS via WhatsApp"
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          <div className="w-full sm:max-w-lg max-h-[92vh] bg-white rounded-t-3xl sm:rounded-2xl overflow-hidden flex flex-col border border-[#DCE3DE] shadow-2xl shadow-black/35">
            {/* Green Forest Modal Header */}
            <div className="bg-[#0B1F17] border-b border-[#D4AF37]/25">
              <div className="w-10 h-1 bg-[#2C5E48] rounded-full mx-auto mt-2.5 sm:hidden" />
              <div className="flex items-start justify-between gap-4 px-5 py-4">
                <div className="flex items-center gap-3 min-w-0">
                  <img
                    src="/assets/aistudio/Logo_Lapus_Heulang_52980828.jfif"
                    alt="Logo LAPUS Heulang"
                    className="w-10 h-10 rounded-xl object-cover border border-[#D4AF37]/40 shrink-0"
                  />
                  <div className="min-w-0">
                    <h2 className="font-display text-base sm:text-lg font-bold text-[#F6F2E7] truncate">
                      Hubungi {settings.adminName}
                    </h2>
                    <p className="mt-0.5 text-xs text-[#B7C8BF]">
                      Formulir layanan resmi alumni SMEA/SMKN 1 Bogor
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#B7C8BF] hover:bg-[#18392B]"
                  aria-label="Tutup formulir WA Admin"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Form Body */}
            <div className="overflow-y-auto flex-1 p-5 space-y-4 bg-white">
              <div className="flex items-start gap-2.5 p-3 rounded-xl bg-[#EEF5F1] border border-[#C6DDD0] text-xs text-[#0F3D2B] leading-relaxed">
                <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5 text-[#0F3D2B]" />
                <span>
                  Isi data singkat di bawah agar pesan Anda terformat rapi dan cepat ditindaklanjuti oleh Admin saat masuk ke WhatsApp.
                </span>
              </div>

              {errorMsg && (
                <div className="p-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#991B1B]">
                  {errorMsg}
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-[#10291F] mb-1">
                  Nama Lengkap <span className="text-[#8C6B14]">*</span>
                </label>
                <input
                  type="text"
                  maxLength={80}
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (errorMsg) setErrorMsg(null);
                  }}
                  placeholder="Contoh: Budi Santoso"
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-white border border-[#CBD5CF] text-sm text-[#10291F] placeholder:text-[#72847B] focus:outline-none focus:border-[#0F3D2B]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#10291F] mb-1">
                    Angkatan
                  </label>
                  <input
                    type="number"
                    min={1960}
                    max={2030}
                    value={angkatan}
                    onChange={(e) => setAngkatan(e.target.value)}
                    placeholder="2005"
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-white border border-[#CBD5CF] text-sm text-[#10291F] placeholder:text-[#72847B] tabular-nums focus:outline-none focus:border-[#0F3D2B]"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-[#10291F] mb-1">
                    Jurusan
                  </label>
                  <select
                    value={jurusan}
                    onChange={(e) => setJurusan(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-white border border-[#CBD5CF] text-sm text-[#10291F] focus:outline-none focus:border-[#0F3D2B]"
                  >
                    {JURUSAN_OPTIONS.map((j) => (
                      <option key={j} value={j}>
                        {j === 'Lainnya' ? 'Lainnya (Ketik Manual)' : j}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {jurusan === 'Lainnya' && (
                <div>
                  <label className="block text-xs font-medium text-[#10291F] mb-1">
                    Ketik Nama Jurusan
                  </label>
                  <input
                    type="text"
                    maxLength={60}
                    value={customJurusan}
                    onChange={(e) => setCustomJurusan(e.target.value)}
                    placeholder="Contoh: Sekretaris / Tata Usaha / Perdagangan"
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-white border border-[#CBD5CF] text-sm text-[#10291F] placeholder:text-[#72847B] focus:outline-none focus:border-[#0F3D2B]"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-[#10291F] mb-1">
                  Keperluan
                </label>
                <select
                  value={topic}
                  onChange={(e) => setTopic(e.target.value as AdminInquiryTopic)}
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-white border border-[#CBD5CF] text-sm text-[#10291F] focus:outline-none focus:border-[#0F3D2B]"
                >
                  {ADMIN_TOPICS.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#10291F] mb-1">
                  Pesan Anda <span className="text-[#8C6B14]">*</span>
                </label>
                <textarea
                  rows={3}
                  maxLength={500}
                  value={message}
                  onChange={(e) => {
                    setMessage(e.target.value);
                    if (errorMsg) setErrorMsg(null);
                  }}
                  placeholder="Tuliskan pertanyaan, kendala, atau konfirmasi pendaftaran alumni..."
                  className="w-full p-3.5 rounded-xl bg-white border border-[#CBD5CF] text-sm text-[#10291F] placeholder:text-[#72847B] leading-relaxed focus:outline-none focus:border-[#0F3D2B]"
                />
              </div>

              {/* Compact Live Preview */}
              <div className="rounded-xl bg-[#F5F7F5] border border-[#DCE3DE] p-3.5">
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <p className="text-[11px] font-semibold text-[#0F3D2B]">
                    Pratinjau Pesan WhatsApp
                  </p>
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-[#53685E] hover:text-[#10291F]"
                  >
                    {copied ? <Check className="w-3.5 h-3.5 text-[#0F3D2B]" /> : <Copy className="w-3.5 h-3.5" />}
                    {copied ? 'Tersalin' : 'Salin'}
                  </button>
                </div>
                <pre className="text-[11px] text-[#354B41] whitespace-pre-wrap font-sans leading-relaxed max-h-28 overflow-y-auto">
                  {formattedMessage}
                </pre>
              </div>
            </div>

            {/* Footer Action */}
            <div className="px-5 py-4 border-t border-[#DCE3DE] bg-[#F5F7F5] flex flex-col sm:flex-row gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="sm:w-auto min-h-[44px] px-4 rounded-xl bg-white border border-[#CBD5CF] text-sm font-medium text-[#354B41] hover:bg-[#EDF1EE] transition-colors"
              >
                Batal
              </button>
              <a
                href={waHref}
                target="_blank"
                rel="noopener noreferrer"
                onClick={handleLinkClick}
                className={`flex-1 min-h-[46px] px-5 rounded-xl bg-[#D4AF37] text-[#0B1F17] text-sm font-semibold hover:bg-[#E2C158] transition-colors inline-flex items-center justify-center gap-2 ${
                  !isFormValid ? 'opacity-85' : ''
                }`}
              >
                <MessageCircle className="w-4 h-4 shrink-0" />
                <span>Lanjutkan ke WhatsApp Admin</span>
                <ExternalLink className="w-3.5 h-3.5 shrink-0" />
              </a>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
