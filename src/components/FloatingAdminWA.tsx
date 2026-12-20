import React from 'react';
import { MessageCircle } from 'lucide-react';
import { buildWaLink } from '../lib/format';
import type { AppSettings, PublicProfile } from '../types/lapus';

interface FloatingAdminWAProps {
  settings: AppSettings;
  profile: PublicProfile | null;
}

export const FloatingAdminWA: React.FC<FloatingAdminWAProps> = ({ settings, profile }) => {
  const greeting = profile
    ? profile.verificationStatus === 'pending'
      ? `Halo ${settings.adminName}, saya ${profile.displayName} (Angkatan ${profile.angkatan}, ${profile.jurusan}) sudah mengisi formulir pendaftaran alumni di web LAPUS SMKN 1 Bogor. Mohon bantu verifikasi akun saya ya.`
      : `Halo ${settings.adminName}, saya ${profile.displayName} (Angkatan ${profile.angkatan}) dari LAPUS SMKN 1 Bogor ingin bertanya.`
    : `Halo ${settings.adminName}, saya alumni SMEA/SMKN 1 Bogor ingin info pendaftaran anggota dan aturan lapak LAPUS.`;

  const href = buildWaLink(settings.adminWhatsapp, greeting);

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Hubungi Admin LAPUS via WhatsApp"
      className="fixed bottom-20 right-4 lg:bottom-6 lg:right-6 z-30 inline-flex items-center gap-2.5 min-h-[48px] px-4 py-3 rounded-full bg-[#0F5A41] text-white shadow-lg shadow-[#0F5A41]/25 hover:bg-[#0A4330] active:scale-[0.98] transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F5A41] focus-visible:ring-offset-2"
    >
      <MessageCircle className="w-5 h-5 shrink-0" />
      <span className="text-sm font-medium whitespace-nowrap hidden sm:inline">
        WA Admin
      </span>
    </a>
  );
};
