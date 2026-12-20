import React, { useCallback, useEffect, useState } from 'react';
import {
  deleteDoc,
  doc,
  getDoc,
  serverTimestamp,
  writeBatch,
} from 'firebase/firestore';
import { ChevronLeft, ChevronRight, Heart, Trash2, X } from 'lucide-react';
import {
  db,
  getFriendlyErrorMessage,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';
import { formatRelativeTime, getInitials } from '../lib/format';
import {
  STATUS_THEME_OPTIONS,
  type AlumniStatus,
} from '../types/lapus';
import { RichTextContent } from './RichTextContent';

export interface StatusAuthorGroup {
  authorUid: string;
  authorName: string;
  authorAngkatan: number;
  authorJurusan: string;
  photoURL: string;
  items: AlumniStatus[];
}

interface StatusViewerModalProps {
  groups: StatusAuthorGroup[];
  initialGroupIndex: number;
  userUid: string | null;
  isAdmin: boolean;
  onClose: () => void;
  onStatusChanged: () => void;
  onMarkViewed: (statusId: string) => void;
  onRequestLogin: () => void;
}

const STORY_DURATION_MS = 6500;

export const StatusViewerModal: React.FC<StatusViewerModalProps> = ({
  groups,
  initialGroupIndex,
  userUid,
  isAdmin,
  onClose,
  onStatusChanged,
  onMarkViewed,
  onRequestLogin,
}) => {
  const [groupIdx, setGroupIdx] = useState(
    Math.min(Math.max(0, initialGroupIndex), Math.max(0, groups.length - 1)),
  );
  const [itemIdx, setItemIdx] = useState(0);
  const [progress, setProgress] = useState(0);
  const [paused, setPaused] = useState(false);

  const [likedMap, setLikedMap] = useState<Record<string, boolean>>({});
  const [likesCountMap, setLikesCountMap] = useState<Record<string, number>>({});
  const [busyLike, setBusyLike] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const activeGroup = groups[groupIdx];
  const activeStatus = activeGroup?.items[itemIdx];

  useEffect(() => {
    if (!activeStatus) {
      onClose();
      return;
    }
    onMarkViewed(activeStatus.id);
    setErrorMsg(null);
    setLikesCountMap((prev) =>
      prev[activeStatus.id] !== undefined
        ? prev
        : { ...prev, [activeStatus.id]: activeStatus.likesCount },
    );
  }, [activeStatus, onClose, onMarkViewed]);

  // Check whether current user liked the active status
  useEffect(() => {
    if (!userUid || !activeStatus) return;
    if (likedMap[activeStatus.id] !== undefined) return;
    let alive = true;
    getDoc(doc(db, 'alumni_statuses', activeStatus.id, 'likes', userUid))
      .then((snap) => {
        if (alive) {
          setLikedMap((prev) => ({ ...prev, [activeStatus.id]: snap.exists() }));
        }
      })
      .catch(() => {
        // Ignore read error
      });
    return () => {
      alive = false;
    };
  }, [userUid, activeStatus, likedMap]);

  const goNext = useCallback(() => {
    if (!activeGroup) {
      onClose();
      return;
    }
    if (itemIdx < activeGroup.items.length - 1) {
      setItemIdx((i) => i + 1);
      setProgress(0);
    } else if (groupIdx < groups.length - 1) {
      setGroupIdx((g) => g + 1);
      setItemIdx(0);
      setProgress(0);
    } else {
      onClose();
    }
  }, [activeGroup, itemIdx, groupIdx, groups.length, onClose]);

  const goPrev = useCallback(() => {
    if (itemIdx > 0) {
      setItemIdx((i) => i - 1);
      setProgress(0);
    } else if (groupIdx > 0) {
      const prevGroup = groups[groupIdx - 1];
      setGroupIdx((g) => g - 1);
      setItemIdx(Math.max(0, prevGroup.items.length - 1));
      setProgress(0);
    } else {
      setProgress(0);
    }
  }, [itemIdx, groupIdx, groups]);

  // Auto-advance timer
  useEffect(() => {
    if (!activeStatus || paused || deleting) return;
    setProgress(0);
    const stepMs = 100;
    const increment = (stepMs / STORY_DURATION_MS) * 100;
    const timer = window.setInterval(() => {
      setProgress((prev) => {
        if (prev + increment >= 100) {
          window.clearInterval(timer);
          goNext();
          return 100;
        }
        return prev + increment;
      });
    }, stepMs);
    return () => window.clearInterval(timer);
  }, [activeStatus?.id, paused, deleting, goNext]);

  // Keyboard navigation
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') goNext();
      if (e.key === 'ArrowLeft') goPrev();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, goNext, goPrev]);

  if (!activeGroup || !activeStatus) return null;

  const isOwner = userUid === activeStatus.authorUid;
  const canDelete = isOwner || isAdmin;
  const isLiked = Boolean(likedMap[activeStatus.id]);
  const displayLikes = likesCountMap[activeStatus.id] ?? activeStatus.likesCount;
  const theme =
    STATUS_THEME_OPTIONS.find((t) => t.id === activeStatus.bgTheme) ||
    STATUS_THEME_OPTIONS[0];

  const handleToggleLike = async () => {
    setErrorMsg(null);
    if (!userUid) {
      onRequestLogin();
      return;
    }
    if (busyLike) return;
    setBusyLike(true);

    const statusRef = doc(db, 'alumni_statuses', activeStatus.id);
    const likeRef = doc(db, 'alumni_statuses', activeStatus.id, 'likes', userUid);
    const currentCount = likesCountMap[activeStatus.id] ?? activeStatus.likesCount;

    try {
      const batch = writeBatch(db);
      if (isLiked) {
        batch.delete(likeRef);
        batch.update(statusRef, {
          likesCount: Math.max(0, currentCount - 1),
          updatedAt: serverTimestamp(),
        });
      } else {
        batch.set(likeRef, {
          userId: userUid,
          createdAt: serverTimestamp(),
        });
        batch.update(statusRef, {
          likesCount: currentCount + 1,
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
      setLikedMap((prev) => ({ ...prev, [activeStatus.id]: !isLiked }));
      setLikesCountMap((prev) => ({
        ...prev,
        [activeStatus.id]: isLiked ? Math.max(0, currentCount - 1) : currentCount + 1,
      }));
      onStatusChanged();
    } catch (err) {
      setErrorMsg(getFriendlyErrorMessage(err));
      try {
        handleFirestoreError(err, OperationType.UPDATE, `alumni_statuses/${activeStatus.id}`);
      } catch {
        // Logged
      }
    } finally {
      setBusyLike(false);
    }
  };

  const handleDelete = async () => {
    if (!canDelete || deleting) return;
    setDeleting(true);
    setErrorMsg(null);
    try {
      await deleteDoc(doc(db, 'alumni_statuses', activeStatus.id));
      onStatusChanged();
      onClose();
    } catch (err) {
      setErrorMsg(getFriendlyErrorMessage(err));
      setDeleting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/95 flex items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Status dari ${activeGroup.authorName}`}
    >
      {/* Desktop prev/next arrows outside card */}
      <button
        type="button"
        onClick={goPrev}
        disabled={groupIdx === 0 && itemIdx === 0}
        aria-label="Status sebelumnya"
        className="hidden sm:flex items-center justify-center w-11 h-11 rounded-full bg-white/15 hover:bg-white/25 text-white mr-4 disabled:opacity-25 transition-colors"
      >
        <ChevronLeft className="w-6 h-6" />
      </button>

      {/* Main Story Frame */}
      <div
        className="relative w-full h-full sm:w-[410px] sm:h-[710px] sm:max-h-[92vh] sm:rounded-3xl overflow-hidden bg-[#07150F] flex flex-col shadow-2xl border border-white/10"
        onMouseDown={() => setPaused(true)}
        onMouseUp={() => setPaused(false)}
        onMouseLeave={() => setPaused(false)}
        onTouchStart={() => setPaused(true)}
        onTouchEnd={() => setPaused(false)}
      >
        {/* Top Progress Bars + Author Header */}
        <div className="relative z-20 px-3 pt-3 pb-4 bg-gradient-to-b from-black/75 via-black/40 to-transparent">
          <div className="flex items-center gap-1 mb-3">
            {activeGroup.items.map((st, idx) => (
              <div key={st.id} className="h-1 flex-1 rounded-full bg-white/30 overflow-hidden">
                <div
                  className="h-full bg-[#D4AF37] rounded-full transition-[width] duration-100 ease-linear"
                  style={{
                    width:
                      idx < itemIdx ? '100%' : idx === itemIdx ? `${progress}%` : '0%',
                  }}
                />
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-full bg-[#0F3D2B] border border-[#D4AF37]/60 text-[#F6F2E7] text-xs font-bold flex items-center justify-center shrink-0 overflow-hidden">
                {activeGroup.photoURL ? (
                  <img
                    src={activeGroup.photoURL}
                    alt={activeGroup.authorName}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  getInitials(activeGroup.authorName)
                )}
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-white truncate leading-tight">
                  {activeGroup.authorName}
                </p>
                <p className="text-[11px] text-white/75 truncate tabular-nums">
                  Angk. {activeGroup.authorAngkatan} · {formatRelativeTime(activeStatus.createdAt)}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              {canDelete && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleDelete();
                  }}
                  disabled={deleting}
                  aria-label="Hapus status"
                  className="p-2 rounded-full text-white/80 hover:text-red-300 hover:bg-white/10 transition-colors"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onClose();
                }}
                aria-label="Tutup status"
                className="p-2 rounded-full text-white/85 hover:text-white hover:bg-white/15 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>

        {/* Status Content */}
        <div className="relative flex-1 flex items-center justify-center overflow-hidden">
          {activeStatus.type === 'image' ? (
            <img
              src={activeStatus.imageUrl}
              alt={activeStatus.caption || `Status ${activeGroup.authorName}`}
              className="w-full h-full object-contain"
            />
          ) : (
            <div
              className={`absolute inset-0 flex items-center justify-center p-8 ${theme.className}`}
            >
              <div className="font-display text-2xl sm:text-[26px] font-bold leading-snug w-full">
                <RichTextContent text={activeStatus.caption} defaultAlign="center" />
              </div>
            </div>
          )}

          {/* Left / Right tap zones */}
          <button
            type="button"
            onClick={goPrev}
            aria-label="Sebelumnya"
            className="absolute inset-y-0 left-0 w-1/3 z-10 cursor-pointer focus:outline-none"
          />
          <button
            type="button"
            onClick={goNext}
            aria-label="Berikutnya"
            className="absolute inset-y-0 right-0 w-2/3 z-10 cursor-pointer focus:outline-none"
          />
        </div>

        {/* Footer Caption & Like */}
        <div className="relative z-20 px-4 pt-3 pb-5 bg-gradient-to-t from-black/90 via-black/65 to-transparent space-y-2.5">
          {activeStatus.type === 'image' && activeStatus.caption && (
            <RichTextContent
              text={activeStatus.caption}
              defaultAlign="center"
              className="text-sm text-white leading-relaxed"
            />
          )}
          {errorMsg && (
            <p className="text-[11px] text-red-200 bg-red-900/60 px-3 py-1.5 rounded-lg text-center">
              {errorMsg}
            </p>
          )}
          <div className="flex items-center justify-between gap-3 pt-1">
            <span className="text-[11px] text-white/65 truncate">
              {activeGroup.authorJurusan}
            </span>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleToggleLike();
              }}
              disabled={busyLike}
              className={`inline-flex items-center gap-1.5 min-h-[38px] px-4 rounded-full text-xs font-semibold transition-colors tabular-nums ${
                isLiked
                  ? 'bg-[#D4AF37] text-[#0B1F17]'
                  : 'bg-white/15 text-white hover:bg-white/25'
              }`}
            >
              <Heart className={`w-4 h-4 ${isLiked ? 'fill-[#0B1F17]' : ''}`} />
              {displayLikes} Suka
            </button>
          </div>
        </div>
      </div>

      <button
        type="button"
        onClick={goNext}
        aria-label="Status berikutnya"
        className="hidden sm:flex items-center justify-center w-11 h-11 rounded-full bg-white/15 hover:bg-white/25 text-white ml-4 transition-colors"
      >
        <ChevronRight className="w-6 h-6" />
      </button>
    </div>
  );
};
