import React, { useMemo, useState } from 'react';
import { BadgeCheck, Globe, MapPin, Search, UserPlus } from 'lucide-react';
import { getInitials } from '../lib/format';
import { JURUSAN_OPTIONS, type PublicProfile } from '../types/lapus';

function toSafeWebsiteHref(raw?: string): string | null {
  const val = (raw || '').trim();
  if (!val) return null;
  if (/^https?:\/\/\S+$/i.test(val)) return val;
  if (/^[a-zA-Z0-9-]+(\.[a-zA-Z0-9-]+)+(\/.*)?$/.test(val)) return `https://${val}`;
  return null;
}

interface AlumniDirectoryProps {
  profiles: PublicProfile[];
  loading: boolean;
  onOpenRegister: () => void;
  hasOwnProfile: boolean;
}

export const AlumniDirectory: React.FC<AlumniDirectoryProps> = ({
  profiles,
  loading,
  onOpenRegister,
  hasOwnProfile,
}) => {
  const [search, setSearch] = useState('');
  const [jurusanFilter, setJurusanFilter] = useState('Semua');
  const [angkatanFilter, setAngkatanFilter] = useState('Semua');

  const jurusanFilterOptions = useMemo(() => {
    const custom = profiles.map((p) => p.jurusan).filter(Boolean);
    return Array.from(new Set([...JURUSAN_OPTIONS.filter((j) => j !== 'Lainnya'), ...custom]));
  }, [profiles]);

  const angkatanFilterOptions = useMemo(() => {
    const years = profiles
      .map((p) => Number(p.angkatan))
      .filter((y) => Number.isFinite(y) && y > 0);
    return Array.from(new Set(years)).sort((a, b) => b - a);
  }, [profiles]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return profiles.filter((p) => {
      if (jurusanFilter !== 'Semua' && p.jurusan !== jurusanFilter) return false;
      if (angkatanFilter !== 'Semua' && String(p.angkatan) !== angkatanFilter) return false;
      if (!q) return true;
      return (
        p.displayName.toLowerCase().includes(q) ||
        (p.nickname || '').toLowerCase().includes(q) ||
        p.businessName.toLowerCase().includes(q) ||
        String(p.angkatan).includes(q) ||
        p.cityArea.toLowerCase().includes(q)
      );
    });
  }, [profiles, search, jurusanFilter, angkatanFilter]);

  return (
    <section className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-10">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-[#DCE3DE]">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#10291F] tracking-tight">
            Direktori Alumni Terverifikasi
          </h2>
          <p className="mt-1.5 text-sm text-[#53685E] max-w-xl">
            Kenali sesama alumnus SMEA–SMKN 1 Bogor dari berbagai angkatan dan jurusan. Data pribadi seperti email dan nomor WA pendaftaran dijaga tetap privat.
          </p>
        </div>
        {!hasOwnProfile && (
          <button
            type="button"
            onClick={onOpenRegister}
            className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 rounded-xl bg-[#D4AF37] text-[#0B1F17] text-sm font-semibold hover:bg-[#E2C158] transition-colors whitespace-nowrap shrink-0"
          >
            <UserPlus className="w-4 h-4" />
            Daftar Sebagai Alumni
          </button>
        )}
      </div>

      <div className="mt-6 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#63786E] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama, nama panggilan, angkatan, usaha, atau wilayah..."
            className="w-full min-h-[44px] pl-10 pr-4 rounded-xl bg-white border border-[#CBD5CF] text-sm text-[#10291F] placeholder:text-[#72847B] focus:outline-none focus:border-[#0F3D2B]"
          />
        </div>
        <div className="grid grid-cols-2 sm:flex gap-3">
          <select
            value={angkatanFilter}
            onChange={(e) => setAngkatanFilter(e.target.value)}
            aria-label="Filter angkatan kelulusan"
            className="min-h-[44px] px-4 rounded-xl bg-white border border-[#CBD5CF] text-sm text-[#10291F] tabular-nums focus:outline-none focus:border-[#0F3D2B]"
          >
            <option value="Semua">Semua Angkatan</option>
            {angkatanFilterOptions.map((year) => (
              <option key={year} value={String(year)}>
                Angkatan {year}
              </option>
            ))}
          </select>
          <select
            value={jurusanFilter}
            onChange={(e) => setJurusanFilter(e.target.value)}
            aria-label="Filter jurusan alumni"
            className="min-h-[44px] px-4 rounded-xl bg-white border border-[#CBD5CF] text-sm text-[#10291F] focus:outline-none focus:border-[#0F3D2B]"
          >
            <option value="Semua">Semua Jurusan</option>
            {jurusanFilterOptions.map((j) => (
              <option key={j} value={j}>
                {j}
              </option>
            ))}
          </select>
        </div>
      </div>

      {loading ? (
        <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-36 rounded-2xl bg-white border border-[#DCE3DE] animate-pulse" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="mt-8 rounded-2xl bg-white border border-[#DCE3DE] p-10 text-center">
          <p className="font-display text-base font-semibold text-[#10291F]">
            Belum ada alumni terverifikasi yang cocok
          </p>
          <p className="mt-1 text-sm text-[#53685E]">
            Coba ubah filter angkatan atau jurusan, atau ajak rekan seangkatan mendaftar di formulir anggota.
          </p>
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((member) => (
            <article
              key={member.uid}
              className="bg-white border border-[#DCE3DE] rounded-2xl p-5 flex flex-col hover:border-[#0F3D2B]/45 hover:shadow-sm transition-all"
            >
              <div className="flex items-start gap-3.5">
                <div className="w-12 h-12 rounded-xl bg-[#EEF5F1] border border-[#C6DDD0] text-[#0F3D2B] font-display font-bold text-sm flex items-center justify-center shrink-0 overflow-hidden">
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
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <h3 className="font-display text-[15px] font-semibold text-[#10291F] truncate">
                      {member.displayName}
                      {member.nickname ? (
                        <span className="text-[#53685E] font-normal"> ({member.nickname})</span>
                      ) : null}
                    </h3>
                    <BadgeCheck className="w-4 h-4 text-[#8C6B14] shrink-0" aria-label="Alumni terverifikasi" />
                  </div>
                  <p className="text-xs text-[#53685E] mt-0.5 tabular-nums">
                    Angkatan {member.angkatan} · {member.jurusan}
                  </p>
                </div>
              </div>

              {member.businessName && (
                <p className="mt-3 text-sm font-semibold text-[#0F3D2B] truncate">
                  {member.businessName}
                </p>
              )}
              {member.bio && (
                <p className="mt-1 text-sm text-[#53685E] line-clamp-2 leading-relaxed">
                  {member.bio}
                </p>
              )}

              <div className="mt-auto pt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[#53685E]">
                <div className="flex items-center gap-1.5 min-w-0">
                  <MapPin className="w-3.5 h-3.5 text-[#8C6B14] shrink-0" />
                  <span className="truncate">{member.cityArea || 'Bogor'}</span>
                </div>
                {member.website && (() => {
                  const href = toSafeWebsiteHref(member.website);
                  return href ? (
                    <a
                      href={href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[#0F3D2B] font-medium hover:underline truncate max-w-[160px]"
                    >
                      <Globe className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{member.website.replace(/^https?:\/\//i, '')}</span>
                    </a>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-[#53685E] truncate max-w-[160px]">
                      <Globe className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{member.website}</span>
                    </span>
                  );
                })()}
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
};
