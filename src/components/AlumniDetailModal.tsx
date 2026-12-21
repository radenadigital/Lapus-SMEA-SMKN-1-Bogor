import React, { useEffect } from 'react';
import {
  BadgeCheck,
  Briefcase,
  CalendarClock,
  ExternalLink,
  Globe,
  MapPin,
  Phone,
  ShieldCheck,
  X,
} from 'lucide-react';
import { formatDateTimeId, getInitials } from '../lib/format';
import {
  formatPhoneDisplay,
  formatSocialDisplay,
  resolveWebsites,
  SOCIAL_PLATFORM_META,
  toSafeSocialHref,
  toSafeWebsiteHref,
} from '../lib/social';
import type { PublicProfile } from '../types/lapus';

interface AlumniDetailModalProps {
  member: PublicProfile;
  onClose: () => void;
}

export const AlumniDetailModal: React.FC<AlumniDetailModalProps> = ({ member, onClose }) => {
  const sites = resolveWebsites(member);
  const publicSocials = SOCIAL_PLATFORM_META.map((item) => ({
    ...item,
    raw: (member.socialLinks?.[item.key] || '').trim(),
  })).filter((item) => item.raw.length > 0);
  const hasPublicContacts = Boolean(member.publicPhone) || publicSocials.length > 0;

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/65 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Detail profil ${member.displayName}`}
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-lg max-h-[90vh] bg-white rounded-t-3xl sm:rounded-2xl overflow-hidden flex flex-col border border-[#DCE3DE] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 px-5 py-4 bg-[#0B1F17] border-b border-[#D4AF37]/25 shrink-0">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-14 h-14 rounded-2xl bg-[#EEF5F1] border-2 border-[#D4AF37]/60 text-[#0F3D2B] font-display font-bold text-lg flex items-center justify-center shrink-0 overflow-hidden">
              {member.photoURL ? (
                <img
                  src={member.photoURL}
                  alt={member.displayName}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                getInitials(member.displayName)
              )}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h2 className="font-display text-lg font-bold text-[#F6F2E7] leading-snug break-words">
                  {member.displayName}
                </h2>
                <BadgeCheck
                  className="w-4 h-4 text-[#D4AF37] shrink-0"
                  aria-label="Alumni terverifikasi"
                />
              </div>
              {member.nickname && (
                <p className="text-xs text-[#D4AF37] font-medium">
                  Panggilan: {member.nickname}
                </p>
              )}
              <p className="text-xs text-[#B7C8BF] mt-0.5 tabular-nums">
                Angkatan {member.angkatan} · {member.jurusan}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#B7C8BF] hover:bg-[#18392B] shrink-0"
            aria-label="Tutup detail alumni"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="overflow-y-auto flex-1 p-5 space-y-4 bg-white">
          {/* Usaha & Domisili */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="p-3.5 rounded-xl bg-[#F5F7F5] border border-[#DCE3DE]">
              <p className="text-[11px] font-medium text-[#53685E] flex items-center gap-1.5">
                <Briefcase className="w-3.5 h-3.5 text-[#8C6B14]" />
                Usaha / Profesi
              </p>
              <p className="mt-1 text-sm font-semibold text-[#10291F] break-words">
                {member.businessName || '-'}
              </p>
            </div>
            <div className="p-3.5 rounded-xl bg-[#F5F7F5] border border-[#DCE3DE]">
              <p className="text-[11px] font-medium text-[#53685E] flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-[#8C6B14]" />
                Wilayah / Domisili
              </p>
              <p className="mt-1 text-sm font-semibold text-[#10291F] break-words">
                {member.cityArea || 'Bogor'}
              </p>
            </div>
          </div>

          {/* Bio Lengkap */}
          {member.bio && (
            <div className="p-4 rounded-xl bg-white border border-[#DCE3DE]">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-[#53685E]">
                Tentang Alumni / Usaha
              </p>
              <p className="mt-1.5 text-sm text-[#10291F] leading-relaxed whitespace-pre-line break-words">
                {member.bio}
              </p>
            </div>
          )}

          {/* Website */}
          {sites.length > 0 && (
            <div className="p-4 rounded-xl bg-white border border-[#DCE3DE] space-y-2">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-[#53685E] flex items-center gap-1.5">
                <Globe className="w-3.5 h-3.5 text-[#0F3D2B]" />
                Website ({sites.length})
              </p>
              <div className="space-y-1.5">
                {sites.map((site, idx) => {
                  const href = toSafeWebsiteHref(site);
                  const label = site.replace(/^https?:\/\//i, '').replace(/\/+$/, '');
                  return href ? (
                    <a
                      key={`${site}-${idx}`}
                      href={href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-[#EEF5F1] border border-[#C6DDD0] text-sm font-medium text-[#0F3D2B] hover:bg-[#DFECE5] transition-colors"
                    >
                      <span className="truncate">{label}</span>
                      <ExternalLink className="w-4 h-4 shrink-0 text-[#0F3D2B]" />
                    </a>
                  ) : (
                    <div
                      key={`${site}-${idx}`}
                      className="flex items-center gap-2 px-3 py-2.5 rounded-xl bg-[#F5F7F5] border border-[#DCE3DE] text-sm text-[#53685E]"
                    >
                      <span className="truncate">{label}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Kontak Publik & Media Sosial */}
          {hasPublicContacts && (
            <div className="p-4 rounded-xl bg-white border border-[#DCE3DE] space-y-2.5">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-[#53685E]">
                Kontak &amp; Media Sosial Publik
              </p>
              <div className="space-y-2">
                {member.publicPhone && (
                  <a
                    href={`tel:${member.publicPhone.replace(/\D/g, '')}`}
                    className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-[#EEF5F1] border border-[#C6DDD0] text-sm font-medium text-[#0F3D2B] hover:bg-[#DFECE5] transition-colors tabular-nums"
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <Phone className="w-4 h-4 shrink-0 text-[#0F3D2B]" />
                      <span className="truncate">{formatPhoneDisplay(member.publicPhone)}</span>
                    </span>
                    <span className="text-xs font-semibold shrink-0">Hubungi</span>
                  </a>
                )}

                {publicSocials.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {publicSocials.map((item) => {
                      const href = toSafeSocialHref(item.key, item.raw);
                      const display = formatSocialDisplay(item.key, item.raw);
                      return href ? (
                        <a
                          key={item.key}
                          href={href}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-[#F5F7F5] border border-[#CBD5CF] text-sm text-[#10291F] hover:border-[#0F3D2B] hover:bg-[#EEF5F1] transition-colors"
                        >
                          <span className="flex items-center gap-2 min-w-0">
                            <span className="text-xs font-bold text-[#8C6B14] shrink-0">
                              {item.shortLabel}
                            </span>
                            <span className="truncate text-xs sm:text-sm font-medium">
                              {display}
                            </span>
                          </span>
                          <ExternalLink className="w-3.5 h-3.5 shrink-0 text-[#53685E]" />
                        </a>
                      ) : (
                        <div
                          key={item.key}
                          className="flex items-center gap-2 px-3 py-2.5 rounded-xl bg-[#F5F7F5] border border-[#DCE3DE] text-sm text-[#53685E]"
                        >
                          <span className="text-xs font-bold text-[#8C6B14] shrink-0">
                            {item.shortLabel}
                          </span>
                          <span className="truncate text-xs sm:text-sm">{display}</span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Waktu Bergabung & Verifikasi */}
          {(member.joinedAt || member.verifiedAt) && (
            <div className="p-3.5 rounded-xl bg-[#F5F7F5] border border-[#DCE3DE] space-y-1.5 text-xs text-[#354B41] tabular-nums">
              {member.joinedAt && (
                <p className="flex items-center gap-2">
                  <CalendarClock className="w-3.5 h-3.5 text-[#8C6B14] shrink-0" />
                  <span>Bergabung: {formatDateTimeId(member.joinedAt)}</span>
                </p>
              )}
              {member.verifiedAt && (
                <p className="flex items-center gap-2">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#0F3D2B] shrink-0" />
                  <span>Terverifikasi: {formatDateTimeId(member.verifiedAt)}</span>
                </p>
              )}
            </div>
          )}

          {!hasPublicContacts && sites.length === 0 && (
            <p className="text-xs text-[#53685E] text-center py-2">
              Alumni ini belum menampilkan kontak publik atau website tambahan.
            </p>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 bg-[#F5F7F5] border-t border-[#DCE3DE] flex items-center justify-between gap-3 shrink-0">
          <p className="text-[11px] text-[#53685E]">
            Hanya informasi yang dipilih <strong>Publik</strong> yang ditampilkan.
          </p>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] px-5 rounded-xl bg-[#0F3D2B] text-[#F6F2E7] text-sm font-semibold hover:bg-[#18392B] transition-colors shrink-0"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
};
