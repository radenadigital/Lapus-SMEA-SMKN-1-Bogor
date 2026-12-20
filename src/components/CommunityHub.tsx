import React, { useEffect, useMemo, useState } from 'react';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  writeBatch,
} from 'firebase/firestore';
import { Heart, MessageSquare, Plus, Send, Trash2, X } from 'lucide-react';
import {
  db,
  getFriendlyErrorMessage,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';
import { formatRelativeTime } from '../lib/format';
import {
  TOPIC_OPTIONS,
  type AlumniStatus,
  type CommunityPost,
  type CommunityTopic,
  type PostComment,
  type PublicProfile,
} from '../types/lapus';
import { StatusStoriesBar } from './StatusStoriesBar';
import { RichTextContent } from './RichTextContent';
import { RichTextEditor } from './RichTextEditor';

interface CommunityHubProps {
  posts: CommunityPost[];
  statuses: AlumniStatus[];
  directory: PublicProfile[];
  loading: boolean;
  userUid: string | null;
  profile: PublicProfile | null;
  isAdmin: boolean;
  onRefresh: () => void;
  onRefreshStatuses: () => void;
  onRequestLogin: () => void;
  onRequestRegister: () => void;
  onNotify?: (msg: string) => void;
  onOpenDisclaimer?: () => void;
}

export const CommunityHub: React.FC<CommunityHubProps> = ({
  posts,
  statuses,
  directory,
  loading,
  userUid,
  profile,
  isAdmin,
  onRefresh,
  onRefreshStatuses,
  onRequestLogin,
  onRequestRegister,
  onNotify,
  onOpenDisclaimer,
}) => {
  const [topicFilter, setTopicFilter] = useState<'Semua' | CommunityTopic>('Semua');
  const [showComposer, setShowComposer] = useState(false);
  const [newTopic, setNewTopic] = useState<CommunityTopic>('Sapa Alumni');
  const [newTitle, setNewTitle] = useState('');
  const [newContent, setNewContent] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [expandedPostId, setExpandedPostId] = useState<string | null>(null);
  const [commentsMap, setCommentsMap] = useState<Record<string, PostComment[]>>({});
  const [commentDraft, setCommentDraft] = useState<Record<string, string>>({});
  const [likedMap, setLikedMap] = useState<Record<string, boolean>>({});
  const [busyLike, setBusyLike] = useState<string | null>(null);

  const isVerified = profile?.verificationStatus === 'verified' || isAdmin;

  const filteredPosts = useMemo(() => {
    if (topicFilter === 'Semua') return posts;
    return posts.filter((p) => p.topic === topicFilter);
  }, [posts, topicFilter]);

  useEffect(() => {
    if (!userUid || posts.length === 0) return;
    let active = true;
    const checkLikes = async () => {
      const next: Record<string, boolean> = {};
      for (const p of posts.slice(0, 15)) {
        try {
          const snap = await getDoc(doc(db, 'community_posts', p.id, 'likes', userUid));
          next[p.id] = snap.exists();
        } catch {
          next[p.id] = false;
        }
      }
      if (active) setLikedMap(next);
    };
    checkLikes();
    return () => {
      active = false;
    };
  }, [userUid, posts]);

  const handleToggleComments = async (postId: string) => {
    if (expandedPostId === postId) {
      setExpandedPostId(null);
      return;
    }
    setExpandedPostId(postId);
    if (commentsMap[postId]) return;
    try {
      const q = query(
        collection(db, 'community_posts', postId, 'comments'),
        orderBy('createdAt', 'asc'),
        limit(30),
      );
      const snap = await getDocs(q);
      setCommentsMap((prev) => ({
        ...prev,
        [postId]: snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PostComment, 'id'>) })),
      }));
    } catch (err) {
      console.error(err);
    }
  };

  const handleToggleLike = async (post: CommunityPost) => {
    setErrorMsg(null);
    if (!userUid) {
      onRequestLogin();
      return;
    }
    if (busyLike === post.id) return;
    setBusyLike(post.id);

    const alreadyLiked = Boolean(likedMap[post.id]);
    const postRef = doc(db, 'community_posts', post.id);
    const likeRef = doc(db, 'community_posts', post.id, 'likes', userUid);

    try {
      const batch = writeBatch(db);
      if (alreadyLiked) {
        batch.delete(likeRef);
        batch.update(postRef, {
          likesCount: Math.max(0, post.likesCount - 1),
          updatedAt: serverTimestamp(),
        });
      } else {
        batch.set(likeRef, {
          userId: userUid,
          createdAt: serverTimestamp(),
        });
        batch.update(postRef, {
          likesCount: post.likesCount + 1,
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
      setLikedMap((prev) => ({ ...prev, [post.id]: !alreadyLiked }));
      onRefresh();
    } catch (err) {
      setErrorMsg(getFriendlyErrorMessage(err));
      try {
        handleFirestoreError(err, OperationType.UPDATE, `community_posts/${post.id}`);
      } catch {
        // Logged
      }
    } finally {
      setBusyLike(null);
    }
  };

  const handleCreatePost = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!userUid) return onRequestLogin();
    if (!profile) return onRequestRegister();
    if (!isVerified) {
      setErrorMsg('Fitur posting diskusi aktif setelah akun alumni diverifikasi Admin.');
      return;
    }

    const title = newTitle.trim();
    const content = newContent.trim();
    if (title.length < 4 || content.length < 10) {
      setErrorMsg('Judul minimal 4 karakter dan isi diskusi minimal 10 karakter.');
      return;
    }

    setSubmitting(true);
    try {
      await addDoc(collection(db, 'community_posts'), {
        authorUid: userUid,
        authorName: profile.displayName.slice(0, 80),
        authorAngkatan: profile.angkatan,
        authorJurusan: profile.jurusan,
        topic: newTopic,
        title: title.slice(0, 100),
        content: content.slice(0, 1500),
        status: 'active',
        likesCount: 0,
        commentsCount: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setNewTitle('');
      setNewContent('');
      setShowComposer(false);
      onRefresh();
    } catch (err) {
      setErrorMsg(getFriendlyErrorMessage(err));
      try {
        handleFirestoreError(err, OperationType.CREATE, 'community_posts');
      } catch {
        // Logged
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddReply = async (e: React.FormEvent, postId: string) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!userUid) return onRequestLogin();
    if (!profile) return onRequestRegister();
    if (!isVerified) {
      setErrorMsg('Komentar dibuka setelah akun alumni diverifikasi Admin.');
      return;
    }
    const body = (commentDraft[postId] || '').trim();
    if (body.length < 2) return;

    try {
      const ref = await addDoc(collection(db, 'community_posts', postId, 'comments'), {
        postId,
        authorUid: userUid,
        authorName: profile.displayName.slice(0, 80),
        authorAngkatan: profile.angkatan,
        body: body.slice(0, 500),
        createdAt: serverTimestamp(),
      });
      setCommentsMap((prev) => ({
        ...prev,
        [postId]: [
          ...(prev[postId] || []),
          {
            id: ref.id,
            postId,
            authorUid: userUid,
            authorName: profile.displayName,
            authorAngkatan: profile.angkatan,
            body: body.slice(0, 500),
            createdAt: { toDate: () => new Date() } as PostComment['createdAt'],
          },
        ],
      }));
      setCommentDraft((prev) => ({ ...prev, [postId]: '' }));
    } catch (err) {
      setErrorMsg(getFriendlyErrorMessage(err));
    }
  };

  const handleDeletePost = async (postId: string) => {
    try {
      await deleteDoc(doc(db, 'community_posts', postId));
      onRefresh();
    } catch (err) {
      setErrorMsg(getFriendlyErrorMessage(err));
    }
  };

  return (
    <section className="max-w-4xl mx-auto px-4 sm:px-6 py-8 sm:py-10">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#DCE3DE]">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#10291F] tracking-tight">
            Interaksi Alumni
          </h2>
          <p className="mt-1.5 text-sm text-[#53685E]">
            Ruang sapa, kabar reuni, lowongan kerja, info cari barang (WTB), dan tips usaha sesama alumnus.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            if (!userUid) return onRequestLogin();
            if (!profile) return onRequestRegister();
            setShowComposer(true);
          }}
          className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 rounded-xl bg-[#D4AF37] text-[#0B1F17] font-semibold text-sm hover:bg-[#E2C158] transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          Tulis Diskusi
        </button>
      </div>

      {errorMsg && (
        <div className="mt-4 p-3 rounded-xl bg-[#FEF2F2] text-[#991B1B] border border-[#FECACA] text-xs">{errorMsg}</div>
      )}

      {/* Status Update Strip (WA/FB-style) */}
      <div className="mt-5">
        <StatusStoriesBar
          statuses={statuses}
          directory={directory}
          userUid={userUid}
          profile={profile}
          isAdmin={isAdmin}
          onRefresh={onRefreshStatuses}
          onRequestLogin={onRequestLogin}
          onRequestRegister={onRequestRegister}
          onNotify={onNotify}
          onOpenDisclaimer={onOpenDisclaimer}
        />
      </div>

      {/* Interactive Topic Filter Tabs */}
      <div className="mt-5 flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
        {(['Semua', ...TOPIC_OPTIONS] as const).map((topic) => (
          <button
            key={topic}
            type="button"
            onClick={() => setTopicFilter(topic)}
            className={`min-h-[38px] px-3.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
              topicFilter === topic
                ? 'bg-[#0F3D2B] text-[#F6F2E7] font-semibold'
                : 'bg-white border border-[#D4DDD7] text-[#354B41] hover:border-[#0F3D2B] hover:text-[#0F3D2B]'
            }`}
          >
            {topic}
          </button>
        ))}
      </div>

      {/* Composer */}
      {showComposer && (
        <form
          onSubmit={handleCreatePost}
          className="mt-5 bg-white border border-[#DCE3DE] rounded-2xl p-5 space-y-3.5 shadow-sm shadow-black/[0.02]"
        >
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-semibold text-[#10291F]">
              Buat Obrolan / Pengumuman Baru
            </h3>
            <button
              type="button"
              onClick={() => setShowComposer(false)}
              className="p-2 text-[#53685E] hover:bg-[#F3F6F4] rounded-lg"
              aria-label="Tutup form diskusi"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <select
            value={newTopic}
            onChange={(e) => setNewTopic(e.target.value as CommunityTopic)}
            className="w-full sm:w-auto min-h-[42px] px-3.5 rounded-xl bg-white border border-[#CBD5CF] text-[#10291F] text-sm focus:outline-none focus:border-[#0F3D2B]"
          >
            {TOPIC_OPTIONS.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
          <input
            type="text"
            required
            minLength={4}
            maxLength={100}
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="Judul singkat..."
            className="w-full min-h-[44px] px-3.5 rounded-xl bg-white border border-[#CBD5CF] text-[#10291F] placeholder:text-[#72847B] text-sm focus:outline-none focus:border-[#0F3D2B]"
          />
          <RichTextEditor
            id="community-post-content"
            label="Isi Postingan / Diskusi"
            required
            rows={4}
            minLength={10}
            maxLength={1500}
            value={newContent}
            onChange={setNewContent}
            placeholder="Tuliskan pesan, barang yang dicari, atau kabar untuk rekan alumni..."
          />
          {onOpenDisclaimer && (
            <p className="text-[11px] text-[#53685E] leading-relaxed">
              Mohon jaga etika diskusi — hindari SARA, pornografi, kekerasan, dan pelanggaran norma.{' '}
              <button
                type="button"
                onClick={onOpenDisclaimer}
                className="font-semibold text-[#0F3D2B] underline underline-offset-2 hover:text-[#8C6B14]"
              >
                Baca Disclaimer
              </button>
            </p>
          )}
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowComposer(false)}
              className="min-h-[40px] px-4 rounded-xl bg-white border border-[#CBD5CF] text-xs font-medium text-[#354B41] hover:bg-[#F3F6F4]"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="min-h-[40px] px-5 rounded-xl bg-[#D4AF37] text-[#0B1F17] font-semibold text-xs hover:bg-[#E2C158] disabled:opacity-50"
            >
              {submitting ? 'Mengirim...' : 'Kirim Postingan'}
            </button>
          </div>
        </form>
      )}

      {/* Feed */}
      <div className="mt-6 space-y-4">
        {loading ? (
          <div className="space-y-4">
            {[1, 2].map((i) => (
              <div key={i} className="h-36 rounded-2xl bg-white border border-[#DCE3DE] animate-pulse" />
            ))}
          </div>
        ) : filteredPosts.length === 0 ? (
          <div className="rounded-2xl bg-white border border-[#DCE3DE] p-10 text-center">
            <p className="font-display text-base font-semibold text-[#10291F]">
              Belum ada diskusi di topik ini
            </p>
            <p className="mt-1 text-sm text-[#53685E]">
              Mulai sapa rekan angkatan atau bagikan kebutuhan usaha Anda.
            </p>
          </div>
        ) : (
          filteredPosts.map((post) => {
            const isLiked = Boolean(likedMap[post.id]);
            const isOpen = expandedPostId === post.id;
            const postComments = commentsMap[post.id] || [];

            return (
              <article
                key={post.id}
                className="bg-white border border-[#DCE3DE] rounded-2xl p-5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="text-xs text-[#53685E] tabular-nums">
                    <span className="font-semibold text-[#8C6B14]">{post.topic}</span>
                    <span className="mx-1.5" aria-hidden="true">·</span>
                    <span className="font-semibold text-[#10291F]">{post.authorName}</span>
                    <span className="mx-1.5" aria-hidden="true">·</span>
                    <span>Angk. {post.authorAngkatan}</span>
                    <span className="mx-1.5" aria-hidden="true">·</span>
                    <span>{formatRelativeTime(post.createdAt)}</span>
                  </div>
                  {(userUid === post.authorUid || isAdmin) && (
                    <button
                      type="button"
                      onClick={() => handleDeletePost(post.id)}
                      className="p-1.5 text-[#63786E] hover:text-[#991B1B] rounded-lg shrink-0"
                      aria-label="Hapus diskusi"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>

                <h3 className="mt-2 font-display text-lg font-bold text-[#10291F] leading-snug">
                  {post.title}
                </h3>
                <RichTextContent
                  text={post.content}
                  className="mt-1.5 text-sm text-[#2A3F35] leading-relaxed"
                />

                <div className="mt-4 pt-3 border-t border-[#E6ECE8] flex items-center gap-4">
                  <button
                    type="button"
                    onClick={() => handleToggleLike(post)}
                    disabled={busyLike === post.id}
                    className={`inline-flex items-center gap-1.5 min-h-[36px] text-xs font-medium transition-colors tabular-nums ${
                      isLiked ? 'text-[#8C6B14]' : 'text-[#53685E] hover:text-[#10291F]'
                    }`}
                  >
                    <Heart className={`w-4 h-4 ${isLiked ? 'fill-[#D4AF37] text-[#B58E22]' : ''}`} />
                    {post.likesCount} Apresiasi
                  </button>
                  <button
                    type="button"
                    onClick={() => handleToggleComments(post.id)}
                    className="inline-flex items-center gap-1.5 min-h-[36px] text-xs font-medium text-[#53685E] hover:text-[#10291F]"
                  >
                    <MessageSquare className="w-4 h-4" />
                    {isOpen ? 'Tutup Komentar' : 'Komentar'}
                  </button>
                </div>

                {isOpen && (
                  <div className="mt-3 pt-3 border-t border-[#E6ECE8] space-y-3">
                    {postComments.length === 0 ? (
                      <p className="text-xs text-[#53685E]">Belum ada balasan.</p>
                    ) : (
                      postComments.map((c) => (
                        <div key={c.id} className="rounded-xl bg-[#F3F6F4] border border-[#E3E9E5] p-3 text-sm">
                          <p className="text-xs text-[#53685E] tabular-nums">
                            <strong className="text-[#10291F]">{c.authorName}</strong> · Angk.{' '}
                            {c.authorAngkatan} · {formatRelativeTime(c.createdAt)}
                          </p>
                          <p className="mt-1 text-[#10291F]">{c.body}</p>
                        </div>
                      ))
                    )}

                    <form onSubmit={(e) => handleAddReply(e, post.id)} className="flex gap-2">
                      <input
                        type="text"
                        maxLength={500}
                        value={commentDraft[post.id] || ''}
                        onChange={(e) =>
                          setCommentDraft((prev) => ({ ...prev, [post.id]: e.target.value }))
                        }
                        placeholder="Tulis balasan untuk rekan alumni..."
                        className="flex-1 min-h-[40px] px-3.5 rounded-xl bg-white border border-[#CBD5CF] text-[#10291F] placeholder:text-[#72847B] text-sm focus:outline-none focus:border-[#0F3D2B]"
                      />
                      <button
                        type="submit"
                        className="min-h-[40px] min-w-[40px] px-3 rounded-xl bg-[#D4AF37] text-[#0B1F17] font-semibold flex items-center justify-center hover:bg-[#E2C158]"
                        aria-label="Kirim balasan"
                      >
                        <Send className="w-4 h-4" />
                      </button>
                    </form>
                  </div>
                )}
              </article>
            );
          })
        )}
      </div>
    </section>
  );
};
