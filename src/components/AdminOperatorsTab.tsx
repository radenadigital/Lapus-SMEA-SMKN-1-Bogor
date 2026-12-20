import React, { useEffect, useMemo, useState } from 'react';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { Crown, Pencil, ShieldCheck, Trash2, UserPlus } from 'lucide-react';
import {
  db,
  getFriendlyErrorMessage,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';
import {
  BOOTSTRAP_ADMIN_EMAIL,
  OPERATOR_ROLE_OPTIONS,
  type AdminOperator,
  type MemberPrivate,
  type OperatorRoleLabel,
} from '../types/lapus';

interface AdminOperatorsTabProps {
  superAdminUid: string;
  members: MemberPrivate[];
  onNotice: (msg: string) => void;
  onError: (msg: string) => void;
  onDataUpdated: () => void;
}

export const AdminOperatorsTab: React.FC<AdminOperatorsTabProps> = ({
  superAdminUid,
  members,
  onNotice,
  onError,
  onDataUpdated,
}) => {
  const [operators, setOperators] = useState<AdminOperator[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedUid, setSelectedUid] = useState('');
  const [roleLabel, setRoleLabel] = useState<OperatorRoleLabel>('Pengurus');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  const [editingUid, setEditingUid] = useState<string | null>(null);
  const [editRole, setEditRole] = useState<OperatorRoleLabel>('Pengurus');
  const [editNote, setEditNote] = useState('');
  const [confirmRemoveUid, setConfirmRemoveUid] = useState<string | null>(null);

  const loadOperators = async () => {
    setLoading(true);
    try {
      const snap = await getDocs(query(collection(db, 'admins'), limit(50)));
      const rows = snap.docs.map((d) => d.data() as AdminOperator);
      setOperators(rows);
    } catch (err) {
      onError(getFriendlyErrorMessage(err));
      try {
        handleFirestoreError(err, OperationType.LIST, 'admins');
      } catch {
        // Logged
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOperators();
  }, []);

  const operatorUidSet = useMemo(() => new Set(operators.map((o) => o.uid)), [operators]);

  const candidateMembers = useMemo(
    () =>
      members.filter(
        (m) =>
          m.uid !== superAdminUid &&
          m.email !== BOOTSTRAP_ADMIN_EMAIL &&
          !operatorUidSet.has(m.uid),
      ),
    [members, superAdminUid, operatorUidSet],
  );

  const handleAddOperator = async (e: React.FormEvent) => {
    e.preventDefault();
    const chosen = candidateMembers.find((m) => m.uid === selectedUid);
    if (!chosen) {
      onError('Pilih alumni terdaftar yang akan dijadikan pengurus/operator.');
      return;
    }

    setBusy(true);
    try {
      const batch = writeBatch(db);
      const adminRef = doc(db, 'admins', chosen.uid);
      const cleanEmail = (chosen.email || chosen.contactEmail || '').trim().slice(0, 120);
      batch.set(adminRef, {
        uid: chosen.uid,
        fullName: chosen.fullName.slice(0, 100),
        email: cleanEmail,
        roleLabel,
        note: note.trim().slice(0, 120),
        addedBy: superAdminUid,
        createdAt: serverTimestamp(),
      });

      const pubRef = doc(db, 'public_profiles', chosen.uid);
      const pubSnap = await getDoc(pubRef);
      if (pubSnap.exists()) {
        batch.update(pubRef, {
          role: 'admin',
          verificationStatus: 'verified',
          updatedAt: serverTimestamp(),
        });
      }

      await batch.commit();
      setSelectedUid('');
      setNote('');
      setRoleLabel('Pengurus');
      onNotice(`${chosen.fullName} berhasil ditambahkan sebagai ${roleLabel} LAPUS.`);
      await loadOperators();
      onDataUpdated();
    } catch (err) {
      onError(getFriendlyErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handleSaveEdit = async (op: AdminOperator) => {
    setBusy(true);
    try {
      await updateDoc(doc(db, 'admins', op.uid), {
        roleLabel: editRole,
        note: editNote.trim().slice(0, 120),
      });
      setOperators((prev) =>
        prev.map((item) =>
          item.uid === op.uid
            ? { ...item, roleLabel: editRole, note: editNote.trim().slice(0, 120) }
            : item,
        ),
      );
      setEditingUid(null);
      onNotice(`Jabatan ${op.fullName} diperbarui menjadi ${editRole}.`);
    } catch (err) {
      onError(getFriendlyErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handleRemoveOperator = async (op: AdminOperator) => {
    setBusy(true);
    try {
      const batch = writeBatch(db);
      batch.delete(doc(db, 'admins', op.uid));

      const pubRef = doc(db, 'public_profiles', op.uid);
      const pubSnap = await getDoc(pubRef);
      if (pubSnap.exists()) {
        batch.update(pubRef, {
          role: 'member',
          updatedAt: serverTimestamp(),
        });
      }

      await batch.commit();
      setOperators((prev) => prev.filter((item) => item.uid !== op.uid));
      setConfirmRemoveUid(null);
      onNotice(`Akses ${op.roleLabel} untuk ${op.fullName} telah dicabut.`);
      onDataUpdated();
    } catch (err) {
      onError(getFriendlyErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Add Operator Form */}
      <form
        onSubmit={handleAddOperator}
        className="bg-white rounded-2xl border border-[#DCE3DE] p-5 space-y-3.5"
      >
        <div className="flex items-start gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-[#EEF5F1] text-[#0F3D2B] flex items-center justify-center shrink-0">
            <UserPlus className="w-4 h-4" />
          </div>
          <div>
            <h3 className="font-display text-sm font-semibold text-[#10291F]">
              Tambahkan Pengurus / Operator / Admin
            </h3>
            <p className="text-xs text-[#53685E] mt-0.5 leading-relaxed">
              Khusus <strong>Admin Utama</strong>. Pilih alumni yang sudah masuk dengan akun Google &amp; mengisi formulir alumni agar akses Panel Admin langsung aktif.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-[#10291F] mb-1">
              Pilih Alumni Terdaftar *
            </label>
            <select
              required
              value={selectedUid}
              onChange={(e) => setSelectedUid(e.target.value)}
              className="w-full min-h-[42px] px-3 rounded-xl bg-white border border-[#CBD5CF] text-xs text-[#10291F] focus:outline-none focus:border-[#0F3D2B]"
            >
              <option value="">— Pilih alumni —</option>
              {candidateMembers.map((m) => (
                <option key={m.uid} value={m.uid}>
                  {m.fullName} (Angk. {m.angkatan}) · {m.email}
                </option>
              ))}
            </select>
            {candidateMembers.length === 0 && (
              <p className="mt-1 text-[11px] text-[#8C6B14]">
                Belum ada alumni lain yang dapat ditambahkan. Minta calon pengurus mendaftar dulu lewat login Google.
              </p>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-[#10291F] mb-1">Jabatan *</label>
            <select
              value={roleLabel}
              onChange={(e) => setRoleLabel(e.target.value as OperatorRoleLabel)}
              className="w-full min-h-[42px] px-3 rounded-xl bg-white border border-[#CBD5CF] text-xs text-[#10291F] focus:outline-none focus:border-[#0F3D2B]"
            >
              {OPERATOR_ROLE_OPTIONS.map((r) => (
                <option key={r} value={r}>
                  {r} LAPUS
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-[#10291F] mb-1">
            Catatan Tugas <span className="text-[#53685E] font-normal">(opsional)</span>
          </label>
          <input
            type="text"
            maxLength={120}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Contoh: Verifikasi anggota baru / Moderasi lapak kuliner"
            className="w-full min-h-[42px] px-3.5 rounded-xl bg-white border border-[#CBD5CF] text-xs text-[#10291F] placeholder:text-[#72847B] focus:outline-none focus:border-[#0F3D2B]"
          />
        </div>

        <button
          type="submit"
          disabled={busy || !selectedUid}
          className="inline-flex items-center gap-2 min-h-[42px] px-5 rounded-xl bg-[#D4AF37] text-[#0B1F17] text-xs font-semibold hover:bg-[#E2C158] disabled:opacity-50"
        >
          <UserPlus className="w-4 h-4" />
          {busy ? 'Menyimpan...' : 'Tambahkan Pengurus'}
        </button>
      </form>

      {/* Active Admin & Operators List */}
      <div className="space-y-2.5">
        {/* Locked Super Admin Card */}
        <div className="rounded-2xl border border-[#D4AF37]/50 bg-[#FEF9EC] p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#0B1F17] text-[#E2C158] flex items-center justify-center shrink-0">
              <Crown className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="font-display text-sm font-bold text-[#10291F]">Admin Utama</p>
              <p className="text-xs text-[#7A5708] truncate">{BOOTSTRAP_ADMIN_EMAIL}</p>
            </div>
          </div>
          <span className="text-xs font-semibold text-[#7A5708]">Hak Penuh · Tetap</span>
        </div>

        {loading ? (
          <p className="text-sm text-[#53685E]">Memuat daftar pengurus &amp; operator...</p>
        ) : operators.length === 0 ? (
          <div className="rounded-2xl border border-[#DCE3DE] bg-white p-6 text-center text-xs text-[#53685E]">
            Belum ada pengurus, operator, atau admin tambahan.
          </div>
        ) : (
          operators.map((op) => (
            <div
              key={op.uid}
              className="rounded-2xl border border-[#DCE3DE] bg-white p-4 space-y-2.5"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex items-start gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-[#EEF5F1] text-[#0F3D2B] flex items-center justify-center shrink-0 mt-0.5">
                    <ShieldCheck className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="font-display text-sm font-semibold text-[#10291F]">
                      {op.fullName}
                    </p>
                    <p className="text-xs text-[#53685E] break-all">{op.email}</p>
                    {op.note && editingUid !== op.uid && (
                      <p className="text-xs text-[#2A3F35] mt-1">{op.note}</p>
                    )}
                  </div>
                </div>
                <span className="text-xs font-semibold text-[#0F3D2B] bg-[#EEF5F1] border border-[#C6DDD0] px-2.5 py-1 rounded-lg shrink-0">
                  {op.roleLabel} LAPUS
                </span>
              </div>

              {editingUid === op.uid ? (
                <div className="pt-2 border-t border-[#E6ECE8] space-y-2.5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <select
                      value={editRole}
                      onChange={(e) => setEditRole(e.target.value as OperatorRoleLabel)}
                      className="min-h-[38px] px-3 rounded-lg bg-white border border-[#CBD5CF] text-xs text-[#10291F]"
                    >
                      {OPERATOR_ROLE_OPTIONS.map((r) => (
                        <option key={r} value={r}>
                          {r} LAPUS
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      maxLength={120}
                      value={editNote}
                      onChange={(e) => setEditNote(e.target.value)}
                      placeholder="Catatan tugas"
                      className="min-h-[38px] px-3 rounded-lg bg-white border border-[#CBD5CF] text-xs text-[#10291F]"
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleSaveEdit(op)}
                      className="min-h-[34px] px-3.5 rounded-lg bg-[#D4AF37] text-[#0B1F17] text-xs font-semibold disabled:opacity-50"
                    >
                      Simpan
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingUid(null)}
                      className="min-h-[34px] px-3 rounded-lg bg-white border border-[#CBD5CF] text-xs text-[#53685E]"
                    >
                      Batal
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-wrap items-center justify-end gap-1.5 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingUid(op.uid);
                      setEditRole(op.roleLabel);
                      setEditNote(op.note || '');
                    }}
                    className="inline-flex items-center gap-1 min-h-[34px] px-3 rounded-lg bg-white border border-[#CBD5CF] text-xs font-medium text-[#0F3D2B] hover:bg-[#EEF5F1]"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    Ubah Jabatan
                  </button>

                  {confirmRemoveUid === op.uid ? (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleRemoveOperator(op)}
                        className="min-h-[34px] px-3 rounded-lg bg-[#991B1B] text-white text-xs font-semibold hover:bg-[#7F1D1D] disabled:opacity-50"
                      >
                        Ya, Cabut Akses
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmRemoveUid(null)}
                        className="min-h-[34px] px-2.5 rounded-lg bg-white border border-[#CBD5CF] text-xs text-[#53685E]"
                      >
                        Batal
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmRemoveUid(op.uid)}
                      className="inline-flex items-center gap-1 min-h-[34px] px-3 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-xs font-medium text-[#991B1B] hover:bg-[#FEE2E2]"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Cabut Akses
                    </button>
                  )}
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
};
