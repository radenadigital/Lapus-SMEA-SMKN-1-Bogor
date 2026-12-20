import React, { useMemo, useState } from 'react';
import { BadgeCheck, MapPin, Search, UserPlus } from 'lucide-react';
import { getInitials } from '../lib/format';
import { JURUSAN_OPTIONS, type PublicProfile } from '../types/lapus';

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

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return profiles.filter((p) => {
      if (jurusanFilter !== 'Semua' && p.jurusan !== jurusanFilter) return false;
      if (!q) return true;
      return (
        p.displayName.toLowerCase().includes(q) ||
        p.businessName.toLowerCase().includes(q) ||
        String(p.angkatan).includes(q) ||
        p.cityArea.toLowerCase().includes(q)
      );
    });
  }, [profiles, search, jurusanFilter]);

  return (
    <section className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-[#E2E7E4]">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#111816] tracking-tight">
            Direktori Alumni Terverifikasi
          </h2>
          <p className="mt-1.5 text-sm text-[#56635E] max-w-xl">
            Kenali sesama alumnus SMEA–SMKN 1 Bogor dari berbagai angkatan dan jurusan. Data pribadi seperti email dan nomor WA pendaftaran dijaga tetap privat.
          </p>
        </div>
        {!hasOwnProfile && (
          <button
            type="button"
            onClick={onOpenRegister}
            className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 rounded-xl bg-[#0F5A41] text-white text-sm font-medium hover:bg-[#0A4330] transition-colors whitespace-nowrap shrink-0"
          >
            <UserPlus className="w-4 h-4" />
            Daftar Sebagai Alumni
          </button>
        )}
      </div>

      <div className="mt-6 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#56635E] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama, angkatan, usaha, atau wilayah..."
            className="w-full min-h-[44px] pl-10 pr-4 rounded-xl bg-white border border-[#E2E7E4] text-sm text-[#111816] placeholder:text-[#7D8A84] focus:outline-none focus:border-[#0F5A41]"
          />
        </div>
        <select
          value={jurusanFilter}
          onChange={(e) => setJurusanFilter(e.target.value)}
          aria-label="Filter jurusan alumni"
          className="min-h-[44px] px-4 rounded-xl bg-white border border-[#E2E7E4] text-sm text-[#111816] focus:outline-none focus:border-[#0F5A41]"
        >
          <option value="Semua">Semua Jurusan</option>
          {JURUSAN_OPTIONS.map((j) => (
            <option key={j} value={j}>
              {j}
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-36 rounded-2xl bg-white border border-[#E2E7E4] animate-pulse" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="mt-8 rounded-2xl bg-white border border-[#E2E7E4] p-10 text-center">
          <p className="font-display text-base font-semibold text-[#111816]">
            Belum ada alumni terverifikasi yang cocok
          </p>
          <p className="mt-1 text-sm text-[#56635E]">
            Coba ubah filter jurusan atau ajak rekan seangkatan mendaftar di formulir anggota.
          </p>
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((member) => (
            <article
              key={member.uid}
              className="bg-white border border-[#E2E7E4] rounded-2xl p-5 flex flex-col"
            >
              <div className="flex items-start gap-3.5">
                <div className="w-12 h-12 rounded-xl bg-[#EAF3EF] text-[#0F5A41] font-display font-bold text-sm flex items-center justify-center shrink-0 overflow-hidden">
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
                    <h3 className="font-display text-[15px] font-semibold text-[#111816] truncate">
                      {member.displayName}
                    </h3>
                    <BadgeCheck className="w-4 h-4 text-[#0F5A41] shrink-0" aria-label="Alumni terverifikasi" />
                  </div>
                  <p className="text-xs text-[#56635E] mt-0.5 tabular-nums">
                    Angkatan {member.angkatan} · {member.jurusan}
                  </p>
                </div>
              </div>

              {member.businessName && (
                <p className="mt-3 text-sm font-medium text-[#111816] truncate">
                  {member.businessName}
                </p>
              )}
              {member.bio && (
                <p className="mt-1 text-sm text-[#56635E] line-clamp-2 leading-relaxed">
                  {member.bio}
                </p>
              )}

              <div className="mt-auto pt-3 flex items-center gap-1.5 text-xs text-[#56635E]">
                <MapPin className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{member.cityArea || 'Bogor'}</span>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
};
