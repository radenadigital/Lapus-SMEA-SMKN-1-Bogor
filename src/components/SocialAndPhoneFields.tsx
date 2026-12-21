import React from 'react';
import { Globe, Lock, Phone, Share2 } from 'lucide-react';
import { SOCIAL_PLATFORM_META, type SocialPlatform } from '../lib/social';
import type { PrivacySettings, SocialLinks } from '../types/lapus';

interface PrivacyToggleProps {
  isPublic: boolean;
  onToggle: () => void;
  fieldLabel: string;
}

const PrivacyToggle: React.FC<PrivacyToggleProps> = ({ isPublic, onToggle, fieldLabel }) => (
  <button
    type="button"
    onClick={onToggle}
    aria-pressed={isPublic}
    aria-label={`Ubah privasi ${fieldLabel}, saat ini ${isPublic ? 'Publik' : 'Privat'}`}
    className={`inline-flex items-center gap-1 min-h-[30px] px-2.5 rounded-lg border text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
      isPublic
        ? 'bg-[#EEF5F1] border-[#9EC5B0] text-[#0F3D2B] hover:bg-[#DFECE5]'
        : 'bg-[#F5F6F5] border-[#CBD5CF] text-[#53685E] hover:bg-[#E9ECEA]'
    }`}
  >
    {isPublic ? <Globe className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
    <span>{isPublic ? 'Publik' : 'Privat'}</span>
  </button>
);

interface SocialAndPhoneFieldsProps {
  phone: string;
  onPhoneChange: (val: string) => void;
  socialLinks: Required<SocialLinks>;
  onSocialChange: (platform: SocialPlatform, val: string) => void;
  privacySettings: PrivacySettings;
  onTogglePrivacy: (field: keyof PrivacySettings) => void;
  compact?: boolean;
}

export const SocialAndPhoneFields: React.FC<SocialAndPhoneFieldsProps> = ({
  phone,
  onPhoneChange,
  socialLinks,
  onSocialChange,
  privacySettings,
  onTogglePrivacy,
  compact = false,
}) => {
  const inputHeight = compact ? 'min-h-[42px]' : 'min-h-[44px]';

  return (
    <div className="p-4 rounded-2xl bg-[#F5F7F5] border border-[#DCE3DE] space-y-3.5">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-[#10291F] flex items-center gap-1.5">
            <Share2 className="w-4 h-4 text-[#8C6B14]" />
            Kontak &amp; Media Sosial{' '}
            <span className="text-xs font-normal text-[#53685E]">(opsional)</span>
          </h3>
          <p className="text-[11px] text-[#53685E] mt-0.5 leading-relaxed">
            Pilih <strong className="text-[#0F3D2B]">Publik</strong> agar tampil di Direktori Alumni, atau{' '}
            <strong className="text-[#354B41]">Privat</strong> agar hanya dapat dilihat Anda &amp; Admin.
          </p>
        </div>
      </div>

      {/* No. HP (opsional) */}
      <div>
        <div className="flex items-center justify-between gap-2 mb-1">
          <label className="text-xs font-medium text-[#10291F] flex items-center gap-1.5">
            <Phone className="w-3.5 h-3.5 text-[#0F3D2B]" />
            No. HP <span className="text-[#53685E] font-normal">(opsional)</span>
          </label>
          <PrivacyToggle
            isPublic={privacySettings.phone}
            onToggle={() => onTogglePrivacy('phone')}
            fieldLabel="No. HP"
          />
        </div>
        <input
          type="tel"
          maxLength={20}
          value={phone}
          onChange={(e) => onPhoneChange(e.target.value)}
          placeholder="Contoh: 0812xxxxxxxx"
          className={`w-full ${inputHeight} px-3.5 rounded-xl bg-white border border-[#CBD5CF] text-[#10291F] placeholder:text-[#72847B] text-sm tabular-nums focus:outline-none focus:border-[#0F3D2B]`}
        />
      </div>

      {/* Medsos: IG, FB, YT, X */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
        {SOCIAL_PLATFORM_META.map((item) => (
          <div key={item.key}>
            <div className="flex items-center justify-between gap-2 mb-1">
              <label className="text-xs font-medium text-[#10291F] truncate">
                {item.label}
              </label>
              <PrivacyToggle
                isPublic={privacySettings[item.key]}
                onToggle={() => onTogglePrivacy(item.key)}
                fieldLabel={item.label}
              />
            </div>
            <input
              type="text"
              maxLength={150}
              value={socialLinks[item.key]}
              onChange={(e) => onSocialChange(item.key, e.target.value)}
              placeholder={item.placeholder}
              className={`w-full ${inputHeight} px-3.5 rounded-xl bg-white border border-[#CBD5CF] text-[#10291F] placeholder:text-[#72847B] text-xs sm:text-sm focus:outline-none focus:border-[#0F3D2B]`}
            />
          </div>
        ))}
      </div>
    </div>
  );
};
