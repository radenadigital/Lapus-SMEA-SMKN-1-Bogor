import React, { useEffect, useState } from 'react';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
} from 'firebase/firestore';
import {
  BadgeCheck,
  ChevronLeft,
  ChevronRight,
  MapPin,
  MessageCircle,
  Send,
  ShieldCheck,
  ShoppingBag,
  Trash2,
  X,
} from 'lucide-react';
import {
  db,
  getFriendlyErrorMessage,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';
import { buildWaLink, formatRelativeTime, formatRupiah, normalizeWhatsapp } from '../lib/format';
import type {
  AppSettings,
  Listing,
  ListingComment,
  MemberPrivate,
  PublicProfile,
} from '../types/lapus';

interface ListingDetailModalProps {
  listing: Listing;
  settings: AppSettings;
  userUid: string | null;
  profile: PublicProfile | null;
  privateProfile: MemberPrivate | null;
  isAdmin: boolean;
  onClose: () => void;
  onEdit: (listing: Listing) => void;
  onRequestLogin: () => void;
  onRequestRegister: () => void;
  onListingChanged: () => void;
}

export const ListingDetailModal: React.FC<ListingDetailModalProps> = ({
  listing,
  settings,
  userUid,
  profile,
  privateProfile,
  isAdmin,
  onClose,
  onEdit,
  onRequestLogin,
  onRequestRegister,
  onListingChanged,
}) => {
  const [photoIdx, setPhotoIdx] = useState(0);
  const [imgErrors, setImgErrors] = useState<Record<number, boolean>>({});
  const [comments, setComments] = useState<ListingComment[]>([]);
  const [loadingComments, setLoadingComments] = useState(true);
  const [commentText, setCommentText] = useState('');
  const [submittingComment, setSubmittingComment] = useState(false);

  const [showCodForm, setShowCodForm] = useState(false);
  const [qty, setQty] = useState(1);
  const [buyerWa, setBuyerWa] = useState(privateProfile?.whatsapp || '');
  const [meetingPoint, setMeetingPoint] = useState(listing.codArea);
  const [orderNote, setOrderNote] = useState('');
  const [submittingCod, setSubmittingCod] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const isOwner = Boolean(userUid && userUid === listing.sellerUid);
  const isVerified = profile?.verificationStatus === 'verified' || isAdmin;
  const photos = listing.photos.slice(0, 3);

  useEffect(() => {
    setBuyerWa(privateProfile?.whatsapp || '');
  }, [privateProfile?.whatsapp]);

  useEffect(() => {
    let active = true;
    const loadComments = async () => {
      setLoadingComments(true);
      const path = `listings/${listing.id}/comments`;
      try {
        const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(25));
        const snap = await getDocs(q);
        if (!active) return;
        setComments(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ListingComment, 'id'>) })),
        );
      } catch (err) {
        if (!active) return;
        console.error(err);
      } finally {
        if (active) setLoadingComments(false);
      }
    };
    loadComments();
    return () => {
      active = false;
    };
  }, [listing.id]);

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!userUid) {
      onRequestLogin();
      return;
    }
    if (!profile) {
      onRequestRegister();
      return;
    }
    if (!isVerified) {
      setErrorMsg('Komentar dibuka setelah akun alumni diverifikasi Admin LAPUS.');
      return;
    }
    const body = commentText.trim();
    if (body.length < 2) {
      setErrorMsg('Komentar minimal 2 karakter.');
      return;
    }

    setSubmittingComment(true);
    const path = `listings/${listing.id}/comments`;
    try {
      const payload = {
        listingId: listing.id,
        authorUid: userUid,
        authorName: profile.displayName,
        authorAngkatan: profile.angkatan,
        body: body.slice(0, 400),
        createdAt: serverTimestamp(),
      };
      const ref = await addDoc(collection(db, path), payload);
      setComments((prev) => [
        {
          id: ref.id,
          listingId: listing.id,
          authorUid: userUid,
          authorName: profile.displayName,
          authorAngkatan: profile.angkatan,
          body: body.slice(0, 400),
          createdAt: { toDate: () => new Date() } as ListingComment['createdAt'],
        },
        ...prev,
      ]);
      setCommentText('');
    } catch (err) {
      setErrorMsg(getFriendlyErrorMessage(err));
      try {
        handleFirestoreError(err, OperationType.CREATE, path);
      } catch {
        // Logged
      }
    } finally {
      setSubmittingComment(false);
    }
  };

  const handleDeleteComment = async (commentId: string) => {
    const path = `listings/${listing.id}/comments/${commentId}`;
    try {
      await deleteDoc(doc(db, 'listings', listing.id, 'comments', commentId));
      setComments((prev) => prev.filter((c) => c.id !== commentId));
    } catch (err) {
      setErrorMsg(getFriendlyErrorMessage(err));
      try {
        handleFirestoreError(err, OperationType.DELETE, path);
      } catch {
        // Logged
      }
    }
  };

  const handleSubmitCod = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setFeedback(null);
    if (!userUid) {
      onRequestLogin();
      return;
    }
    if (!profile) {
      onRequestRegister();
      return;
    }
    const waClean = normalizeWhatsapp(buyerWa);
    if (waClean.length < 8 || waClean.length > 20) {
      setErrorMsg('Masukkan nomor WhatsApp aktif (minimal 8 digit).');
      return;
    }
    if (meetingPoint.trim().length < 3) {
      setErrorMsg('Sebutkan titik temu COD di area Bogor atau sekitar.');
      return;
    }

    setSubmittingCod(true);
    try {
      await addDoc(collection(db, 'cod_inquiries'), {
        listingId: listing.id,
        listingTitle: listing.title.slice(0, 90),
        listingPrice: listing.price,
        sellerUid: listing.sellerUid,
        sellerName: listing.sellerName.slice(0, 80),
        buyerUid: userUid,
        buyerName: profile.displayName.slice(0, 80),
        buyerWa: waClean,
        quantity: Math.max(1, Math.min(999, Math.round(qty))),
        meetingPoint: meetingPoint.trim().slice(0, 160),
        note: orderNote.trim().slice(0, 300),
        status: 'diajukan',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setFeedback(
        'Permintaan COD tersimpan di menu Transaksi Anda. Anda juga dapat langsung mengonfirmasi lewat WhatsApp.',
      );
      setShowCodForm(false);
    } catch (err) {
      setErrorMsg(getFriendlyErrorMessage(err));
      try {
        handleFirestoreError(err, OperationType.CREATE, 'cod_inquiries');
      } catch {
        // Logged
      }
    } finally {
      setSubmittingCod(false);
    }
  };

  const handleToggleSold = async () => {
    setErrorMsg(null);
    const nextStatus = listing.status === 'active' ? 'sold' : 'active';
    try {
      await updateDoc(doc(db, 'listings', listing.id), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
      onListingChanged();
      onClose();
    } catch (err) {
      setErrorMsg(getFriendlyErrorMessage(err));
      try {
        handleFirestoreError(err, OperationType.UPDATE, `listings/${listing.id}`);
      } catch {
        // Logged
      }
    }
  };

  const handleDeleteListing = async () => {
    setErrorMsg(null);
    try {
      await deleteDoc(doc(db, 'listings', listing.id));
      onListingChanged();
      onClose();
    } catch (err) {
      setErrorMsg(getFriendlyErrorMessage(err));
      try {
        handleFirestoreError(err, OperationType.DELETE, `listings/${listing.id}`);
      } catch {
        // Logged
      }
    }
  };

  const targetWa = listing.contactWa || settings.adminWhatsapp;
  const waGreeting = listing.contactWa
    ? `Halo Kak ${listing.sellerName} (Angk. ${listing.sellerAngkatan}), saya tertarik dengan "${listing.title}" (${formatRupiah(listing.price)}) di LAPUS SMKN 1 Bogor. Apakah masih tersedia untuk ${listing.paymentMethod} area ${listing.codArea}?`
    : `Halo ${settings.adminName}, saya ingin dibantu hubungkan ke penjual "${listing.title}" atas nama Kak ${listing.sellerName} (Angk. ${listing.sellerAngkatan}) di LAPUS SMKN 1 Bogor.`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={listing.title}
    >
      <div className="w-full sm:max-w-4xl max-h-[92vh] bg-white rounded-t-3xl sm:rounded-2xl overflow-hidden flex flex-col border border-[#E2E7E4]">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#E2E7E4] shrink-0">
          <p className="text-xs font-medium text-[#56635E] truncate">
            {listing.category} · {listing.condition}
          </p>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#56635E] hover:bg-[#EFF2F0]"
            aria-label="Tutup detail produk"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="overflow-y-auto flex-1">
          <div className="grid grid-cols-1 lg:grid-cols-12">
            {/* Gallery (Max 3 photos) */}
            <div className="lg:col-span-7 bg-[#EFF2F0] p-4 sm:p-6 flex flex-col">
              <div className="relative aspect-[4/3] w-full rounded-xl overflow-hidden bg-white">
                {!imgErrors[photoIdx] && photos[photoIdx] ? (
                  <img
                    src={photos[photoIdx]}
                    alt={`${listing.title} — foto ${photoIdx + 1}`}
                    referrerPolicy="no-referrer"
                    onError={() => setImgErrors((prev) => ({ ...prev, [photoIdx]: true }))}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center text-[#56635E]">
                    <ShoppingBag className="w-10 h-10 mb-2 opacity-60" />
                    <span className="text-xs">Foto tidak tersedia</span>
                  </div>
                )}

                {photos.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={() => setPhotoIdx((p) => (p - 1 + photos.length) % photos.length)}
                      className="absolute left-3 top-1/2 -translate-y-1/2 min-h-[40px] min-w-[40px] rounded-full bg-white/90 text-[#111816] flex items-center justify-center shadow-sm hover:bg-white"
                      aria-label="Foto sebelumnya"
                    >
                      <ChevronLeft className="w-5 h-5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setPhotoIdx((p) => (p + 1) % photos.length)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 min-h-[40px] min-w-[40px] rounded-full bg-white/90 text-[#111816] flex items-center justify-center shadow-sm hover:bg-white"
                      aria-label="Foto berikutnya"
                    >
                      <ChevronRight className="w-5 h-5" />
                    </button>
                  </>
                )}
              </div>

              {photos.length > 1 && (
                <div className="mt-3 flex items-center gap-2.5">
                  {photos.map((src, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => setPhotoIdx(i)}
                      className={`w-20 aspect-[4/3] rounded-lg overflow-hidden border-2 transition-colors ${
                        i === photoIdx ? 'border-[#0F5A41]' : 'border-transparent opacity-70 hover:opacity-100'
                      }`}
                    >
                      <img src={src} alt={`Thumbnail ${i + 1}`} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                    </button>
                  ))}
                  {listing.isCollage && (
                    <span className="ml-auto text-xs text-[#56635E]">Termasuk foto kolase</span>
                  )}
                </div>
              )}
              {photos.length === 1 && listing.isCollage && (
                <p className="mt-2.5 text-xs text-[#56635E]">
                  Penjual menggunakan format 1 kolase sesuai aturan maks. 3 foto LAPUS.
                </p>
              )}
            </div>

            {/* Purchase & Seller Module */}
            <div className="lg:col-span-5 p-5 sm:p-6 flex flex-col">
              {listing.status === 'sold' && (
                <p className="mb-2 text-xs font-semibold text-[#8A4B00]">Status: Sudah Terjual</p>
              )}

              <h2 className="font-display text-xl sm:text-2xl font-bold text-[#111816] leading-snug">
                {listing.title}
              </h2>

              <p className="mt-2 font-mono text-2xl font-semibold text-[#0F5A41] tabular-nums">
                {formatRupiah(listing.price)}
              </p>

              <div className="mt-4 py-3.5 border-y border-[#E2E7E4] space-y-2 text-sm">
                <div className="flex items-center gap-2 text-[#111816]">
                  <BadgeCheck className="w-4 h-4 text-[#0F5A41] shrink-0" />
                  <span className="font-medium truncate">{listing.sellerName}</span>
                  <span className="text-[#56635E] text-xs shrink-0 tabular-nums">
                    Angk. {listing.sellerAngkatan}
                  </span>
                </div>
                <p className="text-xs text-[#56635E] pl-6">{listing.sellerJurusan}</p>
                <div className="flex items-center gap-2 text-sm text-[#111816] pt-1">
                  <MapPin className="w-4 h-4 text-[#56635E] shrink-0" />
                  <span>{listing.codArea}</span>
                </div>
                <div className="flex items-start gap-2 text-xs text-[#0F5A41] pt-1">
                  <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{listing.paymentMethod} — utamakan cek barang sebelum bayar.</span>
                </div>
              </div>

              <p className="mt-4 text-sm text-[#394540] leading-relaxed whitespace-pre-line">
                {listing.description}
              </p>

              {feedback && (
                <div className="mt-4 p-3 rounded-xl bg-[#EAF3EF] text-[#0F5A41] text-xs leading-relaxed">
                  {feedback}
                </div>
              )}
              {errorMsg && (
                <div className="mt-4 p-3 rounded-xl bg-[#FDECEC] text-[#8F1D1D] text-xs leading-relaxed">
                  {errorMsg}
                </div>
              )}

              {/* Actions */}
              <div className="mt-5 space-y-2.5">
                {isOwner ? (
                  <>
                    <div className="grid grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={() => onEdit(listing)}
                        className="min-h-[44px] rounded-xl border border-[#E2E7E4] text-sm font-medium text-[#111816] hover:bg-[#EFF2F0] transition-colors"
                      >
                        Edit Lapak
                      </button>
                      <button
                        type="button"
                        onClick={handleToggleSold}
                        className="min-h-[44px] rounded-xl bg-[#0F5A41] text-white text-sm font-medium hover:bg-[#0A4330] transition-colors"
                      >
                        {listing.status === 'active' ? 'Tandai Terjual' : 'Aktifkan Lagi'}
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={handleDeleteListing}
                      className="w-full min-h-[40px] rounded-xl text-xs font-medium text-[#8F1D1D] hover:bg-[#FDECEC] transition-colors"
                    >
                      Hapus Postingan
                    </button>
                  </>
                ) : (
                  <>
                    {listing.status === 'active' && !showCodForm && (
                      <button
                        type="button"
                        onClick={() => {
                          if (!userUid) return onRequestLogin();
                          if (!profile) return onRequestRegister();
                          setShowCodForm(true);
                        }}
                        className="w-full min-h-[46px] rounded-xl bg-[#0F5A41] text-white text-sm font-medium hover:bg-[#0A4330] transition-colors"
                      >
                        Ajukan Pesanan COD
                      </button>
                    )}

                    <a
                      href={buildWaLink(targetWa, waGreeting)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full min-h-[44px] rounded-xl border border-[#E2E7E4] bg-white text-[#111816] text-sm font-medium hover:bg-[#EFF2F0] transition-colors inline-flex items-center justify-center gap-2"
                    >
                      <MessageCircle className="w-4 h-4 text-[#0F5A41]" />
                      {listing.contactWa ? 'Chat WA Penjual' : 'Hubungi Lewat WA Admin'}
                    </a>

                    {isAdmin && (
                      <button
                        type="button"
                        onClick={handleDeleteListing}
                        className="w-full min-h-[40px] rounded-xl text-xs font-medium text-[#8F1D1D] hover:bg-[#FDECEC] transition-colors"
                      >
                        Hapus Iklan (Moderasi Admin)
                      </button>
                    )}
                  </>
                )}
              </div>

              {showCodForm && (
                <form onSubmit={handleSubmitCod} className="mt-4 pt-4 border-t border-[#E2E7E4] space-y-3">
                  <p className="text-xs font-semibold text-[#111816]">Formulir Pengajuan COD</p>
                  <div className="grid grid-cols-3 gap-2.5">
                    <div>
                      <label className="block text-xs text-[#56635E] mb-1">Jumlah</label>
                      <input
                        type="number"
                        min={1}
                        max={999}
                        value={qty}
                        onChange={(e) => setQty(Number(e.target.value))}
                        className="w-full min-h-[40px] px-3 rounded-lg border border-[#E2E7E4] text-sm tabular-nums"
                      />
                    </div>
                    <div className="col-span-2">
                      <label className="block text-xs text-[#56635E] mb-1">No. WA Pembeli</label>
                      <input
                        type="tel"
                        required
                        value={buyerWa}
                        onChange={(e) => setBuyerWa(e.target.value)}
                        placeholder="0812xxxxxxxx"
                        className="w-full min-h-[40px] px-3 rounded-lg border border-[#E2E7E4] text-sm tabular-nums"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs text-[#56635E] mb-1">Titik Temu COD</label>
                    <input
                      type="text"
                      required
                      maxLength={160}
                      value={meetingPoint}
                      onChange={(e) => setMeetingPoint(e.target.value)}
                      className="w-full min-h-[40px] px-3 rounded-lg border border-[#E2E7E4] text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[#56635E] mb-1">Catatan (opsional)</label>
                    <input
                      type="text"
                      maxLength={300}
                      value={orderNote}
                      onChange={(e) => setOrderNote(e.target.value)}
                      placeholder="Ukuran, rasa, atau jam ketemuan"
                      className="w-full min-h-[40px] px-3 rounded-lg border border-[#E2E7E4] text-sm"
                    />
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setShowCodForm(false)}
                      className="flex-1 min-h-[40px] rounded-lg border border-[#E2E7E4] text-xs font-medium text-[#56635E]"
                    >
                      Batal
                    </button>
                    <button
                      type="submit"
                      disabled={submittingCod}
                      className="flex-1 min-h-[40px] rounded-lg bg-[#0F5A41] text-white text-xs font-medium disabled:opacity-50"
                    >
                      {submittingCod ? 'Menyimpan...' : `Kirim (${formatRupiah(listing.price * Math.max(1, qty))})`}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>

          {/* Comments Section */}
          <div className="p-5 sm:p-6 border-t border-[#E2E7E4] bg-[#F7F8F7]">
            <h3 className="font-display text-base font-semibold text-[#111816]">
              Tanya & Ulasan Alumni ({comments.length})
            </h3>

            <form onSubmit={handleAddComment} className="mt-3 flex gap-2">
              <input
                type="text"
                maxLength={400}
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                placeholder={
                  isVerified
                    ? 'Tanya stok, varian, atau jadwal COD...'
                    : 'Login & verifikasi alumni untuk menulis komentar'
                }
                className="flex-1 min-h-[44px] px-4 rounded-xl bg-white border border-[#E2E7E4] text-sm focus:outline-none focus:border-[#0F5A41]"
              />
              <button
                type="submit"
                disabled={submittingComment}
                className="min-h-[44px] min-w-[44px] px-4 rounded-xl bg-[#0F5A41] text-white text-sm font-medium inline-flex items-center justify-center gap-1.5 hover:bg-[#0A4330] disabled:opacity-50 shrink-0"
                aria-label="Kirim komentar"
              >
                <Send className="w-4 h-4" />
                <span className="hidden sm:inline">Kirim</span>
              </button>
            </form>

            <div className="mt-4 space-y-3">
              {loadingComments ? (
                <p className="text-xs text-[#56635E]">Memuat komentar...</p>
              ) : comments.length === 0 ? (
                <p className="text-xs text-[#56635E]">
                  Belum ada pertanyaan. Jadilah alumni pertama yang menyapa penjual.
                </p>
              ) : (
                comments.map((c) => (
                  <div
                    key={c.id}
                    className="bg-white border border-[#E2E7E4] rounded-xl p-3.5 flex items-start justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-xs text-[#56635E] tabular-nums">
                        <span className="font-semibold text-[#111816]">{c.authorName}</span> · Angk.{' '}
                        {c.authorAngkatan} · {formatRelativeTime(c.createdAt)}
                      </p>
                      <p className="mt-1 text-sm text-[#111816] leading-relaxed">{c.body}</p>
                    </div>
                    {(userUid === c.authorUid || isAdmin) && (
                      <button
                        type="button"
                        onClick={() => handleDeleteComment(c.id)}
                        className="p-2 text-[#56635E] hover:text-[#8F1D1D] shrink-0"
                        aria-label="Hapus komentar"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
