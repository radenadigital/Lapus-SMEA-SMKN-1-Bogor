import {
  DEFAULT_PRIVACY_SETTINGS,
  type PrivacySettings,
  type SocialLinks,
} from '../types/lapus';

export type SocialPlatform = keyof SocialLinks;

export const SOCIAL_PLATFORM_META: Array<{
  key: SocialPlatform;
  label: string;
  shortLabel: string;
  placeholder: string;
}> = [
  {
    key: 'instagram',
    label: 'Instagram',
    shortLabel: 'IG',
    placeholder: '@username atau instagram.com/username',
  },
  {
    key: 'facebook',
    label: 'Facebook',
    shortLabel: 'FB',
    placeholder: 'nama.profil atau facebook.com/namaprofil',
  },
  {
    key: 'youtube',
    label: 'YouTube',
    shortLabel: 'YT',
    placeholder: '@namachannel atau youtube.com/@namachannel',
  },
  {
    key: 'x',
    label: 'X (Twitter)',
    shortLabel: 'X',
    placeholder: '@username atau x.com/username',
  },
];

export function normalizeOptionalPhone(raw: string): string {
  return raw.replace(/\D/g, '').slice(0, 20);
}

export function cleanSocialLinks(raw?: SocialLinks): Required<SocialLinks> {
  return {
    instagram: (raw?.instagram || '').trim().slice(0, 150),
    facebook: (raw?.facebook || '').trim().slice(0, 150),
    youtube: (raw?.youtube || '').trim().slice(0, 150),
    x: (raw?.x || '').trim().slice(0, 150),
  };
}

export function resolvePrivacySettings(raw?: Partial<PrivacySettings>): PrivacySettings {
  return {
    phone: Boolean(raw?.phone ?? DEFAULT_PRIVACY_SETTINGS.phone),
    instagram: Boolean(raw?.instagram ?? DEFAULT_PRIVACY_SETTINGS.instagram),
    facebook: Boolean(raw?.facebook ?? DEFAULT_PRIVACY_SETTINGS.facebook),
    youtube: Boolean(raw?.youtube ?? DEFAULT_PRIVACY_SETTINGS.youtube),
    x: Boolean(raw?.x ?? DEFAULT_PRIVACY_SETTINGS.x),
  };
}

/**
 * Filter values strictly by privacySettings so private fields never leak into public_profiles.
 */
export function buildPublicContactPayload(
  phoneDigits: string,
  social: Required<SocialLinks>,
  privacy: PrivacySettings,
): { publicPhone: string; publicSocialLinks: Required<SocialLinks> } {
  return {
    publicPhone: privacy.phone ? phoneDigits : '',
    publicSocialLinks: {
      instagram: privacy.instagram ? social.instagram : '',
      facebook: privacy.facebook ? social.facebook : '',
      youtube: privacy.youtube ? social.youtube : '',
      x: privacy.x ? social.x : '',
    },
  };
}

/**
 * Safely convert a user-provided social handle or URL into an https/http link.
 * Rejects javascript:, data:, vbscript:, and malformed inputs.
 */
export function toSafeSocialHref(platform: SocialPlatform, raw?: string): string | null {
  const val = (raw || '').trim();
  if (!val) return null;

  if (/^https?:\/\//i.test(val)) {
    try {
      const parsed = new URL(val);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        return parsed.toString();
      }
      return null;
    } catch {
      return null;
    }
  }

  // Reject any explicit URI scheme like javascript:, data:, file:
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(val)) {
    return null;
  }

  // If user pasted domain without protocol (e.g., instagram.com/user)
  if (/^(www\.)?(instagram\.com|facebook\.com|fb\.com|youtube\.com|youtu\.be|x\.com|twitter\.com)\//i.test(val)) {
    try {
      return new URL(`https://${val}`).toString();
    } catch {
      return null;
    }
  }

  const handle = val.replace(/^@+/, '').replace(/^\/+/, '');
  if (!handle || /\s/.test(handle)) return null;

  switch (platform) {
    case 'instagram':
      return `https://instagram.com/${encodeURIComponent(handle)}`;
    case 'facebook':
      return `https://facebook.com/${encodeURIComponent(handle)}`;
    case 'youtube':
      return `https://youtube.com/@${encodeURIComponent(handle)}`;
    case 'x':
      return `https://x.com/${encodeURIComponent(handle)}`;
  }
}

export function formatSocialDisplay(platform: SocialPlatform, raw?: string): string {
  const val = (raw || '').trim();
  if (!val) return '';
  if (/^https?:\/\//i.test(val)) {
    try {
      const parsed = new URL(val);
      const path = parsed.pathname.replace(/^\/+|\/+$/g, '');
      if (path) {
        if (platform === 'instagram' || platform === 'x') {
          return `@${path.split('/')[0]}`;
        }
        return path.split('/')[0];
      }
    } catch {
      // fall through
    }
  }
  const clean = val.replace(/^www\./i, '');
  if ((platform === 'instagram' || platform === 'x') && !clean.startsWith('@') && !clean.includes('/')) {
    return `@${clean}`;
  }
  return clean;
}

export function formatPhoneDisplay(raw?: string): string {
  const digits = normalizeOptionalPhone(raw || '');
  if (!digits) return '';
  if (digits.startsWith('62') && digits.length >= 10) {
    return `0${digits.slice(2)}`;
  }
  return digits;
}

export const MAX_WEBSITES = 5;

export function resolveWebsites(source?: { website?: string; websites?: string[] } | null): string[] {
  if (!source) return [];
  const list = Array.isArray(source.websites)
    ? source.websites.map((w) => (typeof w === 'string' ? w.trim() : '')).filter(Boolean)
    : [];
  if (list.length > 0) return list.slice(0, MAX_WEBSITES);
  const single = (source.website || '').trim();
  return single ? [single] : [];
}

export function cleanWebsitesList(raw: string[]): string[] {
  return raw
    .map((w) => w.trim().slice(0, 150))
    .filter((w) => w.length > 0)
    .slice(0, MAX_WEBSITES);
}

export function toSafeWebsiteHref(raw?: string): string | null {
  const val = (raw || '').trim();
  if (!val) return null;
  if (/^https?:\/\//i.test(val)) {
    try {
      const parsed = new URL(val);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        return parsed.toString();
      }
      return null;
    } catch {
      return null;
    }
  }
  // Block explicit dangerous schemes such as javascript:, data:, vbscript:
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(val)) {
    return null;
  }
  if (/^[a-zA-Z0-9-]+(\.[a-zA-Z0-9-]+)+(\/.*)?$/.test(val)) {
    return `https://${val}`;
  }
  return null;
}
