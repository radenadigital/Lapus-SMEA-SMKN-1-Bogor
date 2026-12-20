import React, { useEffect, useState } from 'react';
import {
  collection,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  writeBatch,
} from 'firebase/firestore';
import { Check, Database, MessageCircle, ShieldCheck, Trash2, X } from 'lucide-react';
import {
  db,
  getFriendlyErrorMessage,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';
import { buildWaLink, normalizeWhatsapp } from '../lib/format';
import {
  SEED_LISTINGS_TEMPLATE,
  SEED_POSTS_TEMPLATE,
  type AppSettings,
  type Listing,
  type MemberPrivate,
  type VerificationStatus,
} from '../types/lapus';

interface AdminPanelProps {
  adminUid: string;
  settings: AppSettings;
  listings: Listing[];
  onClose: () => void;
  onDataUpdated: () => void;
}

export const AdminPanel: React.FC<AdminPanelProps> = ({
  adminUid,
  settings,
  listings,
  onClose,
  onDataUpdated,
}) => {
  const [tab, setTab] = useState<'verifikasi' | 'lapak' | 'pengaturan'>('verifikasi');
  const [members, setMembers] = useState<MemberPrivate[]>([]);
  const [loadingMembers, setLoadingMembers] = useState(true);
  const [noteDraft, setNoteDraft] = useState<Record<string, string>>({});
  const [busyUid, setBusyUid] = useState<string | null>(null);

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
        limit(50),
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
      batch.update(doc(db, 'members_private', member.uid), {
        verificationStatus: status,
        adminNote,
        updatedAt: serverTimestamp(),
      });
      batch.update(doc(db, 'public_profiles', member.uid), {
        verificationStatus: status,
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      setMembers((prev) =>
        prev.map((m) => (m.uid === member.uid ? { ...m, verificationStatus: status, adminNote } : m)),
      );
      setNotice(
        `Status ${member.fullName} diubah menjadi ${
          status === 'verified' ? 'Terverifikasi' : status === 'rejected' ? 'Perlu Revisi / Ditolak' : 'Menunggu'
        }.`,
      );
      onDataUpdated();
    } catch (err) {
      setErrorMsg(getFriendlyErrorMessage(err));
    } finally {
      setBusyUid(null);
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

  const handleModerateListing = async (listingId: string, nextStatus: 'active' | 'removed') => {
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'listings', listingId), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      onDataUpdated();
      setNotice(nextStatus === 'removed' ? 'Iklan disembunyikan dari lapak.' : 'Iklan diaktifkan kembali.');
    } catch (err) {
      setErrorMsg(getFriendlyErrorMessage(err));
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
      <div className="w-full sm:max-w-3xl max-h-[92vh] bg-white rounded-t-3xl sm:rounded-2xl overflow-hidden flex flex-col border border-[#DCE3DE] shadow-2xl">
        <div className="flex items-center justify-between px-5 py-4 bg-[#0B1F17] border-b border-[#D4AF37]/25">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="w-5 h-5 text-[#E2C158]" />
            <div>
              <h2 className="font-display text-lg font-bold text-[#F6F2E7]">Panel Admin LAPUS</h2>
              <p className="text-xs text-[#B7C8BF]">Verifikasi alumni, moderasi lapak, & kontak WA Admin.</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#B7C8BF] hover:bg-[#18392B]"
            aria-label="Tutup panel admin"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-5 pt-4 flex items-center gap-1 bg-white">
          <div className="flex items-center gap-1 p-1 bg-[#F0F4F1] rounded-xl w-full sm:w-auto">
            <button
              type="button"
              onClick={() => setTab('verifikasi')}
              className={`flex-1 sm:flex-initial min-h-[38px] px-4 rounded-lg text-xs font-medium whitespace-nowrap ${
                tab === 'verifikasi' ? 'bg-white text-[#0F3D2B] font-semibold shadow-sm' : 'text-[#53685E]'
              }`}
            >
              Verifikasi ({pendingCount})
            </button>
            <button
              type="button"
              onClick={() => setTab('lapak')}
              className={`flex-1 sm:flex-initial min-h-[38px] px-4 rounded-lg text-xs font-medium whitespace-nowrap ${
                tab === 'lapak' ? 'bg-white text-[#0F3D2B] font-semibold shadow-sm' : 'text-[#53685E]'
              }`}
            >
              Moderasi Lapak
            </button>
            <button
              type="button"
              onClick={() => setTab('pengaturan')}
              className={`flex-1 sm:flex-initial min-h-[38px] px-4 rounded-lg text-xs font-medium whitespace-nowrap ${
                tab === 'pengaturan' ? 'bg-white text-[#0F3D2B] font-semibold shadow-sm' : 'text-[#53685E]'
              }`}
            >
              WA Admin & Data
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4 bg-[#F7F9F7]">
          {notice && (
            <div className="p-3 rounded-xl bg-[#EEF5F1] text-[#0F3D2B] border border-[#C6DDD0] text-xs">{notice}</div>
          )}
          {errorMsg && (
            <div className="p-3 rounded-xl bg-[#FEF2F2] text-[#991B1B] border border-[#FECACA] text-xs">{errorMsg}</div>
          )}

          {tab === 'verifikasi' && (
            loadingMembers ? (
              <p className="text-sm text-[#53685E]">Memuat antrean pendaftaran alumni...</p>
            ) : members.length === 0 ? (
              <div className="p-8 rounded-2xl bg-white border border-[#DCE3DE] text-center text-sm text-[#53685E]">
                Belum ada pendaftaran alumni masuk.
              </div>
            ) : (
              <div className="space-y-3">
                {members.map((m) => (
                  <div
                    key={m.uid}
                    className="rounded-2xl border border-[#DCE3DE] p-4 bg-white space-y-2.5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="font-display text-sm font-semibold text-[#10291F]">
                          {m.fullName}
                          {m.nickname ? (
                            <span className="text-[#8C6B14] font-normal"> ({m.nickname})</span>
                          ) : null}
                        </p>
                        <p className="text-xs text-[#53685E] tabular-nums">
                          Angkatan {m.angkatan} · {m.jurusan} · {m.contactEmail || m.email}
                          {m.contactEmail && m.contactEmail !== m.email ? ` (Akun: ${m.email})` : ''}
                        </p>
                      </div>
                      <span
                        className={`text-xs font-semibold ${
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
                      onChange={(e) => setNoteDraft((prev) => ({ ...prev, [m.uid]: e.target.value }))}
                      placeholder="Catatan admin (opsional, terlihat oleh pendaftar)"
                      className="w-full min-h-[38px] px-3 rounded-lg bg-white border border-[#CBD5CF] text-[#10291F] placeholder:text-[#72847B] text-xs"
                    />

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
                          Setujui Alumni
                        </button>
                      )}
                      {m.verificationStatus !== 'rejected' && (
                        <button
                          type="button"
                          disabled={busyUid === m.uid}
                          onClick={() => handleSetVerification(m, 'rejected')}
                          className="min-h-[36px] px-3 rounded-lg border border-[#FECACA] bg-[#FEF2F2] text-[#991B1B] text-xs font-medium disabled:opacity-50"
                        >
                          Minta Revisi / Tolak
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )
          )}

          {tab === 'lapak' && (
            <div className="space-y-2.5">
              {listings.length === 0 ? (
                <p className="text-sm text-[#53685E]">Belum ada postingan lapak aktif.</p>
              ) : (
                listings.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-3 p-3.5 rounded-xl border border-[#DCE3DE] bg-white"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[#10291F] truncate">{item.title}</p>
                      <p className="text-xs text-[#53685E] truncate">
                        {item.sellerName} (Angk. {item.sellerAngkatan}) · {item.status}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        handleModerateListing(item.id, item.status === 'removed' ? 'active' : 'removed')
                      }
                      className="inline-flex items-center gap-1 min-h-[36px] px-3 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-xs font-medium text-[#991B1B] shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      {item.status === 'removed' ? 'Pulihkan' : 'Takedown'}
                    </button>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'pengaturan' && (
            <div className="space-y-6 bg-white rounded-2xl border border-[#DCE3DE] p-5">
              <form onSubmit={handleSaveSettings} className="space-y-3.5">
                <div>
                  <label className="block text-xs font-medium text-[#10291F] mb-1">Nama Grup</label>
                  <input
                    type="text"
                    required
                    value={groupName}
                    onChange={(e) => setGroupName(e.target.value)}
                    className="w-full min-h-[42px] px-3.5 rounded-xl bg-white border border-[#CBD5CF] text-[#10291F] placeholder:text-[#72847B] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#10291F] mb-1">Deskripsi Singkat</label>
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
                    <label className="block text-xs font-medium text-[#10291F] mb-1">Nama Admin</label>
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
                  <label className="block text-xs font-medium text-[#10291F] mb-1">Aturan COD Grup</label>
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
          )}
        </div>
      </div>
    </div>
  );
};
