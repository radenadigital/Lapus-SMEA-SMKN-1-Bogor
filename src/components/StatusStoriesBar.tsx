import React, { useMemo, useState } from 'react';
import { Plus } from 'lucide-react';
import { getInitials } from '../lib/format';
import {
  STATUS_THEME_OPTIONS,
  type AlumniStatus,
  type PublicProfile,
} from '../types/lapus';
import { StatusComposerModal } from './StatusComposerModal';
import { StatusViewerModal, type StatusAuthorGroup } from './StatusViewerModal';
import { stripRichText } from './RichTextContent';

const VIEWED_STORAGE_KEY = 'lapus_viewed_statuses_v1';

function readViewedIds(): Set<string> {
  try {
    const raw = window.localStorage.getItem(VIEWED_STORAGE_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? new Set(parsed.filter((x) => typeof x === 'string')) : new Set();
  } catch {
    return new Set();
  }
}

function writeViewedIds(ids: Set<string>) {
  try {
    const arr = Array.from(ids).slice(-200);
    window.localStorage.setItem(VIEWED_STORAGE_KEY, JSON.stringify(arr));
  } catch {
    // Ignore storage error
  }
}

interface StatusStoriesBarProps {
  statuses: AlumniStatus[];
  directory: PublicProfile[];
  userUid: string | null;
  profile: PublicProfile | null;
  isAdmin: boolean;
  onRefresh: () => void;
  onRequestLogin: () => void;
  onRequestRegister: () => void;
  onNotify?: (msg: string) => void;
  onOpenDisclaimer?: () => void;
}

export const StatusStoriesBar: React.FC<StatusStoriesBarProps> = ({
  statuses,
  directory,
  userUid,
  profile,
  isAdmin,
  onRefresh,
  onRequestLogin,
  onRequestRegister,
  onNotify,
  onOpenDisclaimer,
}) => {
  const [viewedIds, setViewedIds] = useState<Set<string>>(() => readViewedIds());
  const [showComposer, setShowComposer] = useState(false);
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);

  const isVerified = profile?.verificationStatus === 'verified' || isAdmin;

  // Map UID -> profile photoURL to avoid duplicating base64 avatars in status docs
  const photoMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of directory) {
      if (p.photoURL) map.set(p.uid, p.photoURL);
    }
    if (profile && profile.photoURL) {
      map.set(profile.uid, profile.photoURL);
    }
    return map;
  }, [directory, profile]);

  // Filter active non-expired statuses and group by author
  const groups = useMemo<StatusAuthorGroup[]>(() => {
    const now = Date.now();
    const activeItems = statuses.filter((s) => {
      if (s.status !== 'active') return false;
      const exp = s.expiresAt?.toMillis?.();
      if (exp && exp <= now) return false;
      return true;
    });

    const map = new Map<string, StatusAuthorGroup>();
    for (const item of activeItems) {
      const existing = map.get(item.authorUid);
      if (existing) {
        existing.items.push(item);
      } else {
        map.set(item.authorUid, {
          authorUid: item.authorUid,
          authorName: item.authorName,
          authorAngkatan: item.authorAngkatan,
          authorJurusan: item.authorJurusan,
          photoURL: photoMap.get(item.authorUid) || '',
          items: [item],
        });
      }
    }

    // Order each author's stories oldest -> newest (like WA/FB)
    const list = Array.from(map.values()).map((g) => ({
      ...g,
      items: [...g.items].sort(
        (a, b) => (a.createdAt?.toMillis?.() || 0) - (b.createdAt?.toMillis?.() || 0),
      ),
    }));

    // Put current user's own status first if present, then unviewed, then viewed
    return list.sort((a, b) => {
      if (userUid) {
        if (a.authorUid === userUid) return -1;
        if (b.authorUid === userUid) return 1;
      }
      const aUnviewed = a.items.some((i) => !viewedIds.has(i.id));
      const bUnviewed = b.items.some((i) => !viewedIds.has(i.id));
      if (aUnviewed !== bUnviewed) return aUnviewed ? -1 : 1;
      const aLatest = a.items[a.items.length - 1]?.createdAt?.toMillis?.() || 0;
      const bLatest = b.items[b.items.length - 1]?.createdAt?.toMillis?.() || 0;
      return bLatest - aLatest;
    });
  }, [statuses, photoMap, userUid, viewedIds]);

  const handleMarkViewed = (statusId: string) => {
    setViewedIds((prev) => {
      if (prev.has(statusId)) return prev;
      const next = new Set(prev);
      next.add(statusId);
      writeViewedIds(next);
      return next;
    });
  };

  const handleOpenComposer = () => {
    if (!userUid) {
      onRequestLogin();
      return;
    }
    if (!profile) {
      onRequestRegister();
      return;
    }
    if (!isVerified) {
      onNotify?.('Fitur Update Status aktif setelah akun alumni diverifikasi Admin.');
      return;
    }
    setShowComposer(true);
  };

  return (
    <div className="bg-white border border-[#DCE3DE] rounded-2xl p-4">
      <div className="flex items-center justify-between gap-2 mb-3">
        <div>
          <h3 className="font-display text-sm sm:text-base font-bold text-[#10291F] leading-tight">
            Status Alumni
          </h3>
          <p className="text-[11px] text-[#53685E]">
            Bagikan foto atau kata-kata harian (tayang 24 jam)
          </p>
        </div>
        <button
          type="button"
          onClick={handleOpenComposer}
          className="inline-flex items-center gap-1 min-h-[34px] px-3 rounded-lg bg-[#EEF5F1] border border-[#C6DDD0] text-[11px] font-semibold text-[#0F3D2B] hover:bg-[#E0EDE5] transition-colors shrink-0"
        >
          <Plus className="w-3.5 h-3.5" />
          Buat Status
        </button>
      </div>

      <div className="flex items-start gap-3.5 overflow-x-auto no-scrollbar pb-1">
        {/* Add Status Tile */}
        <button
          type="button"
          onClick={handleOpenComposer}
          className="flex flex-col items-center gap-1.5 w-[72px] shrink-0 group focus:outline-none"
        >
          <div className="relative w-16 h-16 rounded-full p-[3px] bg-[#EEF2EF] border-2 border-dashed border-[#0F3D2B]/40 group-hover:border-[#D4AF37] transition-colors">
            <div className="w-full h-full rounded-full overflow-hidden bg-[#EEF5F1] text-[#0F3D2B] font-display font-bold text-sm flex items-center justify-center">
              {profile?.photoURL ? (
                <img
                  src={profile.photoURL}
                  alt="Status saya"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                getInitials(profile?.displayName || 'AL')
              )}
            </div>
            <span className="absolute -bottom-0.5 -right-0.5 w-6 h-6 rounded-full bg-[#D4AF37] text-[#0B1F17] border-2 border-white flex items-center justify-center shadow-sm">
              <Plus className="w-3.5 h-3.5 stroke-[2.75]" />
            </span>
          </div>
          <span className="text-[11px] font-medium text-[#10291F] truncate w-full text-center">
            Update
          </span>
        </button>

        {/* Alumni Status Rings */}
        {groups.map((group, idx) => {
          const latest = group.items[group.items.length - 1];
          const hasUnviewed = group.items.some((i) => !viewedIds.has(i.id));
          const isMine = group.authorUid === userUid;
          const theme =
            STATUS_THEME_OPTIONS.find((t) => t.id === latest?.bgTheme) ||
            STATUS_THEME_OPTIONS[0];
          const shortName = isMine
            ? 'Status Saya'
            : group.authorName.split(' ')[0];

          return (
            <button
              key={group.authorUid}
              type="button"
              onClick={() => setViewerIndex(idx)}
              className="flex flex-col items-center gap-1.5 w-[72px] shrink-0 group focus:outline-none"
            >
              <div
                className={`relative w-16 h-16 rounded-full p-[3px] transition-transform group-hover:scale-105 ${
                  hasUnviewed
                    ? 'bg-gradient-to-tr from-[#0F3D2B] via-[#1E7553] to-[#D4AF37]'
                    : 'bg-[#CBD5CF]'
                }`}
              >
                <div className="w-full h-full rounded-full p-[2px] bg-white overflow-hidden">
                  {latest?.type === 'image' && latest.imageUrl ? (
                    <img
                      src={latest.imageUrl}
                      alt={group.authorName}
                      className="w-full h-full rounded-full object-cover"
                    />
                  ) : group.photoURL ? (
                    <img
                      src={group.photoURL}
                      alt={group.authorName}
                      referrerPolicy="no-referrer"
                      className="w-full h-full rounded-full object-cover"
                    />
                  ) : (
                    <div
                      className={`w-full h-full rounded-full flex items-center justify-center px-1 text-center text-[9px] font-bold leading-tight ${theme.className}`}
                    >
                      {latest?.caption
                        ? stripRichText(latest.caption).slice(0, 14)
                        : getInitials(group.authorName)}
                    </div>
                  )}
                </div>
                {group.items.length > 1 && (
                  <span className="absolute -bottom-0.5 -right-0.5 min-w-[20px] h-5 px-1 rounded-full bg-[#0F3D2B] text-[#F6F2E7] border-2 border-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                    {group.items.length}
                  </span>
                )}
              </div>
              <span
                className={`text-[11px] truncate w-full text-center ${
                  hasUnviewed ? 'font-semibold text-[#10291F]' : 'text-[#53685E]'
                }`}
              >
                {shortName}
              </span>
            </button>
          );
        })}

        {groups.length === 0 && (
          <div className="flex items-center px-3 py-2 text-xs text-[#53685E] min-h-[64px]">
            Belum ada status aktif hari ini. Jadilah yang pertama berbagi kabar!
          </div>
        )}
      </div>

      {showComposer && userUid && profile && (
        <StatusComposerModal
          userUid={userUid}
          profile={profile}
          onClose={() => setShowComposer(false)}
          onCreated={() => {
            onRefresh();
            onNotify?.('Status berhasil diposting! Tayang selama 24 jam.');
          }}
          onOpenDisclaimer={onOpenDisclaimer}
        />
      )}

      {viewerIndex !== null && groups.length > 0 && (
        <StatusViewerModal
          groups={groups}
          initialGroupIndex={viewerIndex}
          userUid={userUid}
          isAdmin={isAdmin}
          onClose={() => setViewerIndex(null)}
          onStatusChanged={onRefresh}
          onMarkViewed={handleMarkViewed}
          onRequestLogin={onRequestLogin}
        />
      )}
    </div>
  );
};
