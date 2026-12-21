import React, { useEffect, useMemo, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  CalendarClock,
  Check,
  Database,
  FileDown,
  MessageCircle,
  Pencil,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import {
  db,
  getFriendlyErrorMessage,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';
import { buildWaLink, formatDateTimeId, formatRupiah, normalizeWhatsapp } from '../lib/format';
import {
  exportAlumniPdf,
  exportCompleteReportPdf,
  exportListingsPdf,
} from '../lib/pdfExport';
import {
  SEED_LISTINGS_TEMPLATE,
  SEED_POSTS_TEMPLATE,
  type AppSettings,
  type Listing,
  type MemberPrivate,
  type VerificationStatus,
} from '../types/lapus';
import { AdminAlumniFormModal } from './AdminAlumniFormModal';
import { AdminOperatorsTab } from './AdminOperatorsTab';

interface AdminPanelProps {
  adminUid: string;
  isSuperAdmin: boolean;
  settings: AppSettings;
  listings: Listing[];
  onClose: () => void;
  onDataUpdated: () => void;
  onCreateListing: () => void;
  onEditListing: (listing: Listing) => void;
}

export const AdminPanel: React.FC<AdminPanelProps> = ({
  adminUid,
  isSuperAdmin,
  settings,
  listings,
  onClose,
  onDataUpdated,
  onCreateListing,
  onEditListing,
}) => {
  const [tab, setTab] = useState<'verifikasi' | 'lapak' | 'pengurus' | 'pengaturan'>('verifikasi');
  const [members, setMembers] = useState<MemberPrivate[]>([]);
  const [loadingMembers, setLoadingMembers] = useState(true);
  const [noteDraft, setNoteDraft] = useState<Record<string, string>>({});
  const [busyUid, setBusyUid] = useState<string | null>(null);

  // Alumni search, filter & CRUD modal state
  const [alumniSearch, setAlumniSearch] = useState('');
  const [alumniStatusFilter, setAlumniStatusFilter] = useState<'all' | VerificationStatus>('all');
  const [showAlumniForm, setShowAlumniForm] = useState(false);
  const [editingAlumni, setEditingAlumni] = useState<MemberPrivate | null>(null);
  const [confirmDeleteAlumniUid, setConfirmDeleteAlumniUid] = useState<string | null>(null);

  // Listings search, filter & delete confirmation state
  const [listingSearch, setListingSearch] = useState('');
  const [listingStatusFilter, setListingStatusFilter] = useState<'all' | Listing['status']>('all');
  const [confirmDeleteListingId, setConfirmDeleteListingId] = useState<string | null>(null);

  // Group settings state
  const [groupName, setGroupName] = useState(settings.groupName);
  const [groupTagline, setGroupTagline] = useState(settings.groupTagline);
  const [adminName, setAdminName] = useState(settings.adminName);
  const [adminWhatsapp, setAdminWhatsapp] = useState(settings.adminWhatsapp);
  const [codGuidance, setCodGuidance] = useState(settings.codGuidance);
  const [savingSettings, setSavingSettings] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadMembers = async () => {
    setLoadingMembers(true);
    try {
      const q = query(
        collection(db, 'members_private'),
        orderBy('createdAt', 'desc'),
        limit(100),
      );
      const snap = await getDocs(q);
      setMembers(snap.docs.map((d) => d.data() as MemberPrivate));
    } catch (err) {
      setErrorMsg(getFriendlyErrorMessage(err));
      try {
        handleFirestoreError(err, OperationType.LIST, 'members_private');
      } catch {
        // Logged
      }
    } finally {
      setLoadingMembers(false);
    }
  };

  useEffect(() => {
    loadMembers();
  }, []);

  const filteredMembers = useMemo(() => {
    const q = alumniSearch.trim().toLowerCase();
    return members.filter((m) => {
      if (alumniStatusFilter !== 'all' && m.verificationStatus !== alumniStatusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        m.fullName.toLowerCase().includes(q) ||
        (m.nickname || '').toLowerCase().includes(q) ||
        (m.contactEmail || m.email).toLowerCase().includes(q) ||
        m.whatsapp.includes(q) ||
        m.jurusan.toLowerCase().includes(q) ||
        String(m.angkatan).includes(q)
      );
    });
  }, [members, alumniSearch, alumniStatusFilter]);

  const filteredListings = useMemo(() => {
    const q = listingSearch.trim().toLowerCase();
    return listings.filter((item) => {
      if (listingStatusFilter !== 'all' && item.status !== listingStatusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.sellerName.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.codArea.toLowerCase().includes(q)
      );
    });
  }, [listings, listingSearch, listingStatusFilter]);

  const handleSetVerification = async (
    member: MemberPrivate,
    status: VerificationStatus,
  ) => {
    setBusyUid(member.uid);
    setErrorMsg(null);
    setNotice(null);
    try {
      const batch = writeBatch(db);
      const adminNote = (noteDraft[member.uid] ?? member.adminNote ?? '').slice(0, 240);
      const stampVerified = status === 'verified';
      batch.update(doc(db, 'members_private', member.uid), {
        verificationStatus: status,
        adminNote,
        ...(stampVerified ? { verifiedAt: serverTimestamp() } : {}),
        updatedAt: serverTimestamp(),
      });
      batch.update(doc(db, 'public_profiles', member.uid), {
        verificationStatus: status,
        ...(stampVerified ? { verifiedAt: serverTimestamp() } : {}),
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      const nowMockTs = { toDate: () => new Date() } as MemberPrivate['verifiedAt'];
      setMembers((prev) =>
        prev.map((m) =>
          m.uid === member.uid
            ? {
                ...m,
                verificationStatus: status,
                adminNote,
                ...(stampVerified ? { verifiedAt: nowMockTs } : {}),
              }
            : m,
        ),
      );
      setNotice(
        `Status ${member.fullName} diubah menjadi ${
          status === 'verified'
            ? 'Terverifikasi'
            : status === 'rejected'
              ? 'Perlu Revisi / Ditolak'
              : 'Menunggu'
        }.`,
      );
      onDataUpdated();
    } catch (err) {
      setErrorMsg(getFriendlyErrorMessage(err));
    } finally {
      setBusyUid(null);
    }
  };

  const handleDeleteAlumni = async (member: MemberPrivate) => {
    setBusyUid(member.uid);
    setErrorMsg(null);
    setNotice(null);
    try {
      const batch = writeBatch(db);
      batch.delete(doc(db, 'members_private', member.uid));
      batch.delete(doc(db, 'public_profiles', member.uid));
      await batch.commit();
      setMembers((prev) => prev.filter((m) => m.uid !== member.uid));
      setConfirmDeleteAlumniUid(null);
      setNotice(`Data alumni ${member.fullName} berhasil dihapus.`);
      onDataUpdated();
    } catch (err) {
      setErrorMsg(getFriendlyErrorMessage(err));
    } finally {
      setBusyUid(null);
    }
  };

  const handleModerateListing = async (
    listingId: string,
    nextStatus: 'active' | 'sold' | 'removed',
  ) => {
    setErrorMsg(null);
    setNotice(null);
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'listings', listingId), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      onDataUpdated();
      setNotice(
        nextStatus === 'removed'
          ? 'Produk/jasa disembunyikan dari lapak.'
          : nextStatus === 'sold'
            ? 'Produk/jasa ditandai terjual.'
            : 'Produk/jasa diaktifkan kembali.',
      );
    } catch (err) {
      setErrorMsg(getFriendlyErrorMessage(err));
    }
  };

  const handleDeleteListing = async (item: Listing) => {
    setErrorMsg(null);
    setNotice(null);
    try {
      await deleteDoc(doc(db, 'listings', item.id));
      setConfirmDeleteListingId(null);
      setNotice(`Listing "${item.title}" berhasil dihapus permanen.`);
      onDataUpdated();
    } catch (err) {
      setErrorMsg(getFriendlyErrorMessage(err));
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setNotice(null);
    const waClean = normalizeWhatsapp(adminWhatsapp);
    if (waClean.length < 8 || waClean.length > 20) {
      setErrorMsg('Nomor WA Admin tidak valid (minimal 8 digit).');
      return;
    }

    setSavingSettings(true);
    try {
      await setDoc(doc(db, 'settings', 'app'), {
        groupName: groupName.trim().slice(0, 80),
        groupTagline: groupTagline.trim().slice(0, 180),
        adminName: adminName.trim().slice(0, 60),
        adminWhatsapp: waClean,
        codGuidance: codGuidance.trim().slice(0, 240),
        updatedAt: serverTimestamp(),
      });
      setNotice('Pengaturan grup & tombol WA Admin berhasil diperbarui.');
      onDataUpdated();
    } catch (err) {
      setErrorMsg(getFriendlyErrorMessage(err));
    } finally {
      setSavingSettings(false);
    }
  };

  const handleSeedDemoData = async () => {
    setSeeding(true);
    setErrorMsg(null);
    setNotice(null);
    try {
      const batch = writeBatch(db);
      for (const item of SEED_LISTINGS_TEMPLATE) {
        const ref = doc(collection(db, 'listings'));
        batch.set(ref, {
          ...item,
          sellerUid: adminUid,
          status: 'active',
          ordersCount: 0,
          likesCount: 0,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      for (const post of SEED_POSTS_TEMPLATE) {
        const ref = doc(collection(db, 'community_posts'));
        batch.set(ref, {
          ...post,
          authorUid: adminUid,
          status: 'active',
          likesCount: 0,
          commentsCount: 0,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
      setNotice('Contoh 5 lapak alumni & 3 diskusi komunitas berhasil ditambahkan.');
      onDataUpdated();
    } catch (err) {
      setErrorMsg(getFriendlyErrorMessage(err));
    } finally {
      setSeeding(false);
    }
  };

  const handleExportAlumni = () => {
    setErrorMsg(null);
    try {
      exportAlumniPdf(filteredMembers, settings);
      setNotice(`PDF data alumni (${filteredMembers.length} baris) berhasil diunduh.`);
    } catch {
      setErrorMsg('Gagal membuat file PDF data alumni.');
    }
  };

  const handleExportListings = () => {
    setErrorMsg(null);
    try {
      exportListingsPdf(filteredListings, settings);
      setNotice(`PDF data lapak (${filteredListings.length} baris) berhasil diunduh.`);
    } catch {
      setErrorMsg('Gagal membuat file PDF data lapak.');
    }
  };

  const handleExportComplete = () => {
    setErrorMsg(null);
    try {
      exportCompleteReportPdf(members, listings, settings);
      setNotice('Laporan PDF lengkap (Alumni + Lapak) berhasil diunduh.');
    } catch {
      setErrorMsg('Gagal membuat laporan PDF lengkap.');
    }
  };

  const pendingCount = members.filter((m) => m.verificationStatus === 'pending').length;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/65 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Panel Admin LAPUS"
    >
      <div className="w-full sm:max-w-4xl max-h-[92vh] bg-white rounded-t-3xl sm:rounded-2xl overflow-hidden flex flex-col border border-[#DCE3DE] shadow-2xl">
        <div className="flex items-center justify-between px-5 py-4 bg-[#0B1F17] border-b border-[#D4AF37]/25 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <ShieldCheck className="w-5 h-5 text-[#E2C158] shrink-0" />
            <div className="min-w-0">
              <h2 className="font-display text-lg font-bold text-[#F6F2E7] truncate">
                Panel Admin LAPUS
              </h2>
              <p className="text-xs text-[#B7C8BF] truncate">
                CRUD Alumni &amp; Lapak, Export PDF, serta Pengaturan WA Admin.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#B7C8BF] hover:bg-[#18392B] shrink-0"
            aria-label="Tutup panel admin"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-5 pt-4 pb-2 flex flex-wrap items-center justify-between gap-2 bg-white border-b border-[#E6ECE8]">
          <div className="flex items-center gap-1 p-1 bg-[#F0F4F1] rounded-xl w-full sm:w-auto">
            <button
              type="button"
              onClick={() => setTab('verifikasi')}
              className={`flex-1 sm:flex-initial min-h-[38px] px-4 rounded-lg text-xs font-medium whitespace-nowrap ${
                tab === 'verifikasi'
                  ? 'bg-white text-[#0F3D2B] font-semibold shadow-sm'
                  : 'text-[#53685E]'
              }`}
            >
              Alumni ({members.length}{pendingCount > 0 ? ` · ${pendingCount} baru` : ''})
            </button>
            <button
              type="button"
              onClick={() => setTab('lapak')}
              className={`flex-1 sm:flex-initial min-h-[38px] px-4 rounded-lg text-xs font-medium whitespace-nowrap ${
                tab === 'lapak'
                  ? 'bg-white text-[#0F3D2B] font-semibold shadow-sm'
                  : 'text-[#53685E]'
              }`}
            >
              Lapak ({listings.length})
            </button>
            {isSuperAdmin && (
              <button
                type="button"
                onClick={() => setTab('pengurus')}
                className={`flex-1 sm:flex-initial min-h-[38px] px-4 rounded-lg text-xs font-medium whitespace-nowrap ${
                  tab === 'pengurus'
                    ? 'bg-white text-[#0F3D2B] font-semibold shadow-sm'
                    : 'text-[#53685E]'
                }`}
              >
                Pengurus
              </button>
            )}
            <button
              type="button"
              onClick={() => setTab('pengaturan')}
              className={`flex-1 sm:flex-initial min-h-[38px] px-4 rounded-lg text-xs font-medium whitespace-nowrap ${
                tab === 'pengaturan'
                  ? 'bg-white text-[#0F3D2B] font-semibold shadow-sm'
                  : 'text-[#53685E]'
              }`}
            >
              Export &amp; Pengaturan
            </button>
          </div>

          <button
            type="button"
            onClick={handleExportComplete}
            className="hidden sm:inline-flex items-center gap-1.5 min-h-[38px] px-3.5 rounded-xl bg-[#0F3D2B] text-[#F6F2E7] text-xs font-semibold hover:bg-[#165039] transition-colors whitespace-nowrap"
          >
            <FileDown className="w-3.5 h-3.5 text-[#E2C158]" />
            Export PDF Lengkap
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4 bg-[#F7F9F7]">
          {notice && (
            <div className="p-3 rounded-xl bg-[#EEF5F1] text-[#0F3D2B] border border-[#C6DDD0] text-xs">
              {notice}
            </div>
          )}
          {errorMsg && (
            <div className="p-3 rounded-xl bg-[#FEF2F2] text-[#991B1B] border border-[#FECACA] text-xs">
              {errorMsg}
            </div>
          )}

          {tab === 'verifikasi' && (
            <div className="space-y-3">
              {/* Toolbar CRUD + PDF Alumni */}
              <div className="flex flex-col sm:flex-row gap-2">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-[#63786E] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={alumniSearch}
                    onChange={(e) => setAlumniSearch(e.target.value)}
                    placeholder="Cari nama, panggilan, email, WA, angkatan, jurusan..."
                    className="w-full min-h-[40px] pl-9 pr-3 rounded-xl bg-white border border-[#CBD5CF] text-xs text-[#10291F] placeholder:text-[#72847B] focus:outline-none focus:border-[#0F3D2B]"
                  />
                </div>
                <select
                  value={alumniStatusFilter}
                  onChange={(e) =>
                    setAlumniStatusFilter(e.target.value as 'all' | VerificationStatus)
                  }
                  aria-label="Filter status alumni"
                  className="min-h-[40px] px-3 rounded-xl bg-white border border-[#CBD5CF] text-xs text-[#10291F] focus:outline-none focus:border-[#0F3D2B]"
                >
                  <option value="all">Semua Status</option>
                  <option value="pending">Menunggu</option>
                  <option value="verified">Terverifikasi</option>
                  <option value="rejected">Ditolak / Revisi</option>
                </select>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingAlumni(null);
                      setShowAlumniForm(true);
                    }}
                    className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3.5 rounded-xl bg-[#D4AF37] text-[#0B1F17] text-xs font-semibold hover:bg-[#E2C158] whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Tambah Alumni
                  </button>
                  <button
                    type="button"
                    onClick={handleExportAlumni}
                    className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3.5 rounded-xl bg-white border border-[#0F3D2B]/30 text-[#0F3D2B] text-xs font-semibold hover:bg-[#EEF5F1] whitespace-nowrap"
                  >
                    <FileDown className="w-3.5 h-3.5" />
                    PDF
                  </button>
                </div>
              </div>

              {loadingMembers ? (
                <p className="text-sm text-[#53685E]">Memuat data alumni...</p>
              ) : filteredMembers.length === 0 ? (
                <div className="p-8 rounded-2xl bg-white border border-[#DCE3DE] text-center text-sm text-[#53685E]">
                  Belum ada data alumni yang sesuai.
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredMembers.map((m) => (
                    <div
                      key={m.uid}
                      className="rounded-2xl border border-[#DCE3DE] p-4 bg-white space-y-2.5"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-display text-sm font-semibold text-[#10291F]">
                            {m.fullName}
                            {m.nickname ? (
                              <span className="text-[#8C6B14] font-normal"> ({m.nickname})</span>
                            ) : null}
                          </p>
                          <p className="text-xs text-[#53685E] tabular-nums break-all">
                            Angkatan {m.angkatan} · {m.jurusan} · {m.contactEmail || m.email}
                            {m.contactEmail && m.contactEmail !== m.email
                              ? ` (Akun: ${m.email})`
                              : ''}
                          </p>
                          <p className="text-xs text-[#53685E] tabular-nums">WA: {m.whatsapp}</p>
                          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-[#53685E] tabular-nums">
                            {m.createdAt && (
                              <span className="inline-flex items-center gap-1">
                                <CalendarClock className="w-3 h-3 text-[#8C6B14] shrink-0" />
                                Mendaftar: {formatDateTimeId(m.createdAt)}
                              </span>
                            )}
                            {m.verificationStatus === 'verified' && (m.verifiedAt || m.updatedAt) && (
                              <span className="inline-flex items-center gap-1 text-[#0F3D2B] font-medium">
                                <Check className="w-3 h-3 shrink-0" />
                                Diverifikasi: {formatDateTimeId(m.verifiedAt || m.updatedAt)}
                              </span>
                            )}
                          </div>
                        </div>
                        <span
                          className={`text-xs font-semibold shrink-0 ${
                            m.verificationStatus === 'verified'
                              ? 'text-[#0F3D2B]'
                              : m.verificationStatus === 'rejected'
                                ? 'text-[#991B1B]'
                                : 'text-[#8C6B14]'
                          }`}
                        >
                          {m.verificationStatus === 'verified'
                            ? 'Terverifikasi'
                            : m.verificationStatus === 'rejected'
                              ? 'Ditolak / Revisi'
                              : 'Menunggu Verifikasi'}
                        </span>
                      </div>

                      <p className="text-xs text-[#2A3F35] bg-[#F5F7F5] border border-[#E3E9E5] rounded-xl p-3">
                        <strong>Bukti Alumni:</strong> {m.proofNote}
                      </p>

                      <input
                        type="text"
                        maxLength={240}
                        value={noteDraft[m.uid] ?? m.adminNote ?? ''}
                        onChange={(e) =>
                          setNoteDraft((prev) => ({ ...prev, [m.uid]: e.target.value }))
                        }
                        placeholder="Catatan admin (opsional, terlihat oleh pendaftar)"
                        className="w-full min-h-[38px] px-3 rounded-lg bg-white border border-[#CBD5CF] text-[#10291F] placeholder:text-[#72847B] text-xs"
                      />

                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap gap-2">
                          <a
                            href={buildWaLink(
                              m.whatsapp,
                              `Halo ${m.fullName} (Angkatan ${m.angkatan}), saya Admin LAPUS SMEA/SMKN 1 Bogor ingin mengonfirmasi pendaftaran anggota Anda.`,
                            )}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-lg bg-white border border-[#CBD5CF] text-xs font-medium text-[#0F3D2B] hover:bg-[#EEF5F1]"
                          >
                            <MessageCircle className="w-3.5 h-3.5 text-[#0F3D2B]" />
                            Cek via WA
                          </a>
                          {m.verificationStatus !== 'verified' && (
                            <button
                              type="button"
                              disabled={busyUid === m.uid}
                              onClick={() => handleSetVerification(m, 'verified')}
                              className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-lg bg-[#D4AF37] text-[#0B1F17] font-semibold text-xs hover:bg-[#E2C158] disabled:opacity-50"
                            >
                              <Check className="w-3.5 h-3.5" />
                              Setujui
                            </button>
                          )}
                          {m.verificationStatus !== 'rejected' && (
                            <button
                              type="button"
                              disabled={busyUid === m.uid}
                              onClick={() => handleSetVerification(m, 'rejected')}
                              className="min-h-[36px] px-3 rounded-lg border border-[#EED79A] bg-[#FEF9EC] text-[#7A5708] text-xs font-medium disabled:opacity-50"
                            >
                              Tolak / Revisi
                            </button>
                          )}
                        </div>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingAlumni(m);
                              setShowAlumniForm(true);
                            }}
                            className="inline-flex items-center gap-1 min-h-[36px] px-3 rounded-lg bg-white border border-[#CBD5CF] text-xs font-medium text-[#0F3D2B] hover:bg-[#EEF5F1]"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            Edit
                          </button>

                          {confirmDeleteAlumniUid === m.uid ? (
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                disabled={busyUid === m.uid}
                                onClick={() => handleDeleteAlumni(m)}
                                className="min-h-[36px] px-2.5 rounded-lg bg-[#991B1B] text-white text-xs font-semibold hover:bg-[#7F1D1D] disabled:opacity-50"
                              >
                                Ya, Hapus
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteAlumniUid(null)}
                                className="min-h-[36px] px-2.5 rounded-lg bg-white border border-[#CBD5CF] text-xs text-[#53685E]"
                              >
                                Batal
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteAlumniUid(m.uid)}
                              className="inline-flex items-center gap-1 min-h-[36px] px-3 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-xs font-medium text-[#991B1B] hover:bg-[#FEE2E2]"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              Hapus
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'lapak' && (
            <div className="space-y-3">
              {/* Toolbar CRUD + PDF Lapak */}
              <div className="flex flex-col sm:flex-row gap-2">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-[#63786E] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={listingSearch}
                    onChange={(e) => setListingSearch(e.target.value)}
                    placeholder="Cari produk/jasa, penjual, kategori, area..."
                    className="w-full min-h-[40px] pl-9 pr-3 rounded-xl bg-white border border-[#CBD5CF] text-xs text-[#10291F] placeholder:text-[#72847B] focus:outline-none focus:border-[#0F3D2B]"
                  />
                </div>
                <select
                  value={listingStatusFilter}
                  onChange={(e) =>
                    setListingStatusFilter(e.target.value as 'all' | Listing['status'])
                  }
                  aria-label="Filter status lapak"
                  className="min-h-[40px] px-3 rounded-xl bg-white border border-[#CBD5CF] text-xs text-[#10291F] focus:outline-none focus:border-[#0F3D2B]"
                >
                  <option value="all">Semua Status</option>
                  <option value="active">Aktif</option>
                  <option value="sold">Terjual</option>
                  <option value="removed">Disembunyikan</option>
                </select>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={onCreateListing}
                    className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3.5 rounded-xl bg-[#D4AF37] text-[#0B1F17] text-xs font-semibold hover:bg-[#E2C158] whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Tambah Produk/Jasa
                  </button>
                  <button
                    type="button"
                    onClick={handleExportListings}
                    className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3.5 rounded-xl bg-white border border-[#0F3D2B]/30 text-[#0F3D2B] text-xs font-semibold hover:bg-[#EEF5F1] whitespace-nowrap"
                  >
                    <FileDown className="w-3.5 h-3.5" />
                    PDF
                  </button>
                </div>
              </div>

              {filteredListings.length === 0 ? (
                <div className="p-8 rounded-2xl bg-white border border-[#DCE3DE] text-center text-sm text-[#53685E]">
                  Belum ada postingan lapak yang sesuai.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {filteredListings.map((item) => (
                    <div
                      key={item.id}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl border border-[#DCE3DE] bg-white"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {item.photos?.[0] && (
                          <img
                            src={item.photos[0]}
                            alt={item.title}
                            className="w-12 h-12 rounded-lg object-cover border border-[#E3E9E5] shrink-0"
                          />
                        )}
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-[#10291F] truncate">
                            {item.title}
                          </p>
                          <p className="text-xs text-[#8C6B14] font-semibold tabular-nums">
                            {formatRupiah(item.price)}
                            {item.unit ? ` / ${item.unit}` : ''}
                            {item.variants && item.variants.length > 0
                              ? ` (${item.variants.length} varian)`
                              : ''}{' '}
                            ·{' '}
                            <span className="text-[#53685E] font-normal">{item.category}</span>
                          </p>
                          <p className="text-[11px] text-[#53685E] truncate">
                            {item.sellerName} (Angk. {item.sellerAngkatan}) ·{' '}
                            <span
                              className={
                                item.status === 'active'
                                  ? 'text-[#0F3D2B] font-semibold'
                                  : item.status === 'sold'
                                    ? 'text-[#8C6B14] font-semibold'
                                    : 'text-[#991B1B] font-semibold'
                              }
                            >
                              {item.status === 'active'
                                ? 'Aktif'
                                : item.status === 'sold'
                                  ? 'Terjual'
                                  : 'Disembunyikan'}
                            </span>
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => onEditListing(item)}
                          className="inline-flex items-center gap-1 min-h-[34px] px-2.5 rounded-lg bg-white border border-[#CBD5CF] text-xs font-medium text-[#0F3D2B] hover:bg-[#EEF5F1]"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          Edit
                        </button>
                        {item.status === 'active' ? (
                          <button
                            type="button"
                            onClick={() => handleModerateListing(item.id, 'sold')}
                            className="min-h-[34px] px-2.5 rounded-lg bg-[#FEF9EC] border border-[#EED79A] text-xs font-medium text-[#7A5708]"
                          >
                            Terjual
                          </button>
                        ) : null}
                        <button
                          type="button"
                          onClick={() =>
                            handleModerateListing(
                              item.id,
                              item.status === 'removed' ? 'active' : 'removed',
                            )
                          }
                          className="min-h-[34px] px-2.5 rounded-lg bg-white border border-[#CBD5CF] text-xs font-medium text-[#354B41] hover:bg-[#F3F6F4]"
                        >
                          {item.status === 'removed' ? 'Pulihkan' : item.status === 'sold' ? 'Aktifkan' : 'Sembunyikan'}
                        </button>
                        {confirmDeleteListingId === item.id ? (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleDeleteListing(item)}
                              className="min-h-[34px] px-2.5 rounded-lg bg-[#991B1B] text-white text-xs font-semibold hover:bg-[#7F1D1D]"
                            >
                              Ya, Hapus
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteListingId(null)}
                              className="min-h-[34px] px-2 rounded-lg bg-white border border-[#CBD5CF] text-xs text-[#53685E]"
                            >
                              Batal
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteListingId(item.id)}
                            className="inline-flex items-center gap-1 min-h-[34px] px-2.5 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-xs font-medium text-[#991B1B] hover:bg-[#FEE2E2]"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            Hapus
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'pengaturan' && (
            <div className="space-y-4">
              {/* Export PDF Card */}
              <div className="bg-white rounded-2xl border border-[#DCE3DE] p-5 space-y-3">
                <div>
                  <h3 className="font-display text-sm font-semibold text-[#10291F]">
                    Export Laporan PDF
                  </h3>
                  <p className="mt-0.5 text-xs text-[#53685E]">
                    Unduh rekap data alumni dan lapak produk/jasa dalam format PDF siap cetak atau arsip.
                  </p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <button
                    type="button"
                    onClick={handleExportAlumni}
                    className="inline-flex items-center justify-center gap-2 min-h-[42px] px-4 rounded-xl bg-white border border-[#0F3D2B]/30 text-xs font-semibold text-[#0F3D2B] hover:bg-[#EEF5F1]"
                  >
                    <FileDown className="w-4 h-4 text-[#8C6B14]" />
                    Export PDF Alumni
                  </button>
                  <button
                    type="button"
                    onClick={handleExportListings}
                    className="inline-flex items-center justify-center gap-2 min-h-[42px] px-4 rounded-xl bg-white border border-[#0F3D2B]/30 text-xs font-semibold text-[#0F3D2B] hover:bg-[#EEF5F1]"
                  >
                    <FileDown className="w-4 h-4 text-[#8C6B14]" />
                    Export PDF Lapak
                  </button>
                  <button
                    type="button"
                    onClick={handleExportComplete}
                    className="inline-flex items-center justify-center gap-2 min-h-[42px] px-4 rounded-xl bg-[#0F3D2B] text-xs font-semibold text-[#F6F2E7] hover:bg-[#165039]"
                  >
                    <FileDown className="w-4 h-4 text-[#E2C158]" />
                    PDF Lengkap
                  </button>
                </div>
              </div>

              {/* Group Settings & Seed */}
              <div className="space-y-6 bg-white rounded-2xl border border-[#DCE3DE] p-5">
                <form onSubmit={handleSaveSettings} className="space-y-3.5">
                  <div>
                    <label className="block text-xs font-medium text-[#10291F] mb-1">
                      Nama Grup
                    </label>
                    <input
                      type="text"
                      required
                      value={groupName}
                      onChange={(e) => setGroupName(e.target.value)}
                      className="w-full min-h-[42px] px-3.5 rounded-xl bg-white border border-[#CBD5CF] text-[#10291F] placeholder:text-[#72847B] text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#10291F] mb-1">
                      Deskripsi Singkat
                    </label>
                    <input
                      type="text"
                      required
                      value={groupTagline}
                      onChange={(e) => setGroupTagline(e.target.value)}
                      className="w-full min-h-[42px] px-3.5 rounded-xl bg-white border border-[#CBD5CF] text-[#10291F] placeholder:text-[#72847B] text-sm"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-[#10291F] mb-1">
                        Nama Admin
                      </label>
                      <input
                        type="text"
                        required
                        value={adminName}
                        onChange={(e) => setAdminName(e.target.value)}
                        className="w-full min-h-[42px] px-3.5 rounded-xl bg-white border border-[#CBD5CF] text-[#10291F] placeholder:text-[#72847B] text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#10291F] mb-1">
                        Nomor WA Melayang Admin
                      </label>
                      <input
                        type="tel"
                        required
                        value={adminWhatsapp}
                        onChange={(e) => setAdminWhatsapp(e.target.value)}
                        placeholder="62812xxxxxxxx"
                        className="w-full min-h-[42px] px-3.5 rounded-xl bg-white border border-[#CBD5CF] text-[#10291F] placeholder:text-[#72847B] text-sm tabular-nums"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#10291F] mb-1">
                      Aturan COD Grup
                    </label>
                    <textarea
                      rows={2}
                      required
                      value={codGuidance}
                      onChange={(e) => setCodGuidance(e.target.value)}
                      className="w-full p-3.5 rounded-xl bg-white border border-[#CBD5CF] text-[#10291F] placeholder:text-[#72847B] text-sm"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={savingSettings}
                    className="min-h-[44px] px-5 rounded-xl bg-[#D4AF37] text-[#0B1F17] font-semibold text-sm hover:bg-[#E2C158] disabled:opacity-50"
                  >
                    {savingSettings ? 'Menyimpan...' : 'Simpan Pengaturan Grup'}
                  </button>
                </form>

                <div className="pt-5 border-t border-[#E6ECE8]">
                  <h3 className="font-display text-sm font-semibold text-[#10291F]">
                    Contoh Katalog Awal
                  </h3>
                  <p className="mt-1 text-xs text-[#53685E]">
                    Muat 5 contoh produk alumni Bogor (Lapis Talas, Batik Bogor, Kopi Salak, Tas Rajut, Dimsum) dan 3 diskusi awal agar etalase langsung siap dipresentasikan ke anggota grup WA.
                  </p>
                  <button
                    type="button"
                    disabled={seeding}
                    onClick={handleSeedDemoData}
                    className="mt-3 inline-flex items-center gap-2 min-h-[42px] px-4 rounded-xl border border-[#CBD5CF] bg-[#F5F7F5] text-xs font-medium text-[#0F3D2B] hover:bg-[#EEF5F1] disabled:opacity-50"
                  >
                    <Database className="w-4 h-4 text-[#8C6B14]" />
                    {seeding ? 'Memuat Contoh Data...' : 'Muat Contoh Data Alumni'}
                  </button>
                </div>
              </div>
            </div>
          )}

          {tab === 'pengurus' && isSuperAdmin && (
            <AdminOperatorsTab
              superAdminUid={adminUid}
              members={members}
              onNotice={(msg) => {
                setErrorMsg(null);
                setNotice(msg);
              }}
              onError={(msg) => {
                setNotice(null);
                setErrorMsg(msg);
              }}
              onDataUpdated={onDataUpdated}
            />
          )}
        </div>
      </div>

      {showAlumniForm && (
        <AdminAlumniFormModal
          editing={editingAlumni}
          onClose={() => {
            setShowAlumniForm(false);
            setEditingAlumni(null);
          }}
          onSaved={(msg) => {
            setNotice(msg);
            loadMembers();
            onDataUpdated();
          }}
        />
      )}
    </div>
  );
};
