import React, { useState } from 'react';
import { doc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { ShieldCheck, X } from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  db,
  getFriendlyErrorMessage,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';
import { normalizeWhatsapp } from '../lib/format';
import {
  JURUSAN_OPTIONS,
  type JurusanOption,
  type MemberPrivate,
  type PublicProfile,
} from '../types/lapus';

interface RegistrationModalProps {
  user: User;
  existingProfile: PublicProfile | null;
  existingPrivate: MemberPrivate | null;
  onClose: () => void;
  onSaved: () => void;
}

export const RegistrationModal: React.FC<RegistrationModalProps> = ({
  user,
  existingProfile,
  existingPrivate,
  onClose,
  onSaved,
}) => {
  const isEditing = Boolean(existingProfile);
  const [fullName, setFullName] = useState(
    existingPrivate?.fullName || existingProfile?.displayName || user.displayName || '',
  );
  const [angkatan, setAngkatan] = useState(
    String(existingProfile?.angkatan || existingPrivate?.angkatan || 2010),
  );
  const [jurusan, setJurusan] = useState<JurusanOption>(
    existingProfile?.jurusan || existingPrivate?.jurusan || 'Akuntansi',
  );
  const [whatsapp, setWhatsapp] = useState(existingPrivate?.whatsapp || '');
  const [businessName, setBusinessName] = useState(existingProfile?.businessName || '');
  const [cityArea, setCityArea] = useState(existingProfile?.cityArea || 'Kota Bogor');
  const [bio, setBio] = useState(existingProfile?.bio || '');
  const [proofNote, setProofNote] = useState(existingPrivate?.proofNote || '');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const name = fullName.trim();
    const year = Number(angkatan);
    const waClean = normalizeWhatsapp(whatsapp);
    const proof = proofNote.trim();

    if (name.length < 2) {
      setErrorMsg('Nama lengkap wajib diisi (minimal 2 karakter).');
      return;
    }
    if (Number.isNaN(year) || year < 1960 || year > 2030) {
      setErrorMsg('Tahun angkatan harus antara 1960 dan 2030.');
      return;
    }
    if (!isEditing && (waClean.length < 8 || waClean.length > 20)) {
      setErrorMsg('Masukkan nomor WhatsApp aktif Anda.');
      return;
    }
    if (!isEditing && proof.length < 5) {
      setErrorMsg('Isi keterangan verifikasi alumni (contoh: nama wali kelas atau teman seangkatan).');
      return;
    }

    setSaving(true);
    try {
      const batch = writeBatch(db);
      const pubRef = doc(db, 'public_profiles', user.uid);
      const privRef = doc(db, 'members_private', user.uid);

      if (!isEditing) {
        batch.set(pubRef, {
          uid: user.uid,
          displayName: name.slice(0, 80),
          angkatan: year,
          jurusan,
          businessName: businessName.trim().slice(0, 80),
          bio: bio.trim().slice(0, 240),
          cityArea: cityArea.trim().slice(0, 80) || 'Bogor',
          photoURL: (user.photoURL || '').slice(0, 500),
          verificationStatus: 'pending',
          role: 'member',
          joinedAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        batch.set(privRef, {
          uid: user.uid,
          fullName: name.slice(0, 100),
          email: (user.email || '').slice(0, 120),
          whatsapp: waClean,
          angkatan: year,
          jurusan,
          proofNote: proof.slice(0, 300),
          verificationStatus: 'pending',
          adminNote: '',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        batch.update(pubRef, {
          displayName: name.slice(0, 80),
          angkatan: year,
          jurusan,
          businessName: businessName.trim().slice(0, 80),
          bio: bio.trim().slice(0, 240),
          cityArea: cityArea.trim().slice(0, 80) || 'Bogor',
          photoURL: (existingProfile?.photoURL || user.photoURL || '').slice(0, 500),
          updatedAt: serverTimestamp(),
        });

        if (existingPrivate && existingPrivate.verificationStatus !== 'verified' && waClean.length >= 8 && proof.length >= 5) {
          batch.update(privRef, {
            fullName: name.slice(0, 100),
            whatsapp: waClean,
            angkatan: year,
            jurusan,
            proofNote: proof.slice(0, 300),
            updatedAt: serverTimestamp(),
          });
        }
      }

      await batch.commit();
      onSaved();
      onClose();
    } catch (err) {
      setErrorMsg(getFriendlyErrorMessage(err));
      try {
        handleFirestoreError(err, OperationType.WRITE, `public_profiles/${user.uid}`);
      } catch {
        // Logged
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Formulir pendaftaran anggota alumni"
    >
      <div className="w-full sm:max-w-xl max-h-[92vh] bg-white rounded-t-3xl sm:rounded-2xl overflow-hidden flex flex-col border border-[#E2E7E4]">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#E2E7E4] shrink-0">
          <div>
            <h2 className="font-display text-lg font-bold text-[#111816]">
              {isEditing ? 'Perbarui Profil Alumni' : 'Formulir Pendaftaran Alumni'}
            </h2>
            <p className="text-xs text-[#56635E]">
              Khusus alumnus SMEA–SMKN 1 Bogor · Verifikasi manual oleh Admin.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#56635E] hover:bg-[#EFF2F0]"
            aria-label="Tutup formulir"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto flex-1 p-5 sm:p-6 space-y-4">
          {errorMsg && (
            <div className="p-3 rounded-xl bg-[#FDECEC] text-[#8F1D1D] text-xs">{errorMsg}</div>
          )}

          {!isEditing && (
            <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-[#EAF3EF] text-[#0F5A41] text-xs leading-relaxed">
              <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                Email dan nomor WhatsApp pendaftaran Anda disimpan terpisah dan hanya bisa dilihat oleh Admin LAPUS untuk keperluan verifikasi keaslian alumni.
              </span>
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-[#111816] mb-1">Nama Lengkap</label>
            <input
              type="text"
              required
              maxLength={100}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Sesuai nama dikenal saat sekolah"
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#E2E7E4] text-sm focus:outline-none focus:border-[#0F5A41]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-sm font-medium text-[#111816] mb-1">Tahun Lulus / Angkatan</label>
              <input
                type="number"
                required
                min={1960}
                max={2030}
                value={angkatan}
                onChange={(e) => setAngkatan(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#E2E7E4] text-sm tabular-nums focus:outline-none focus:border-[#0F5A41]"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-[#111816] mb-1">Jurusan</label>
              <select
                value={jurusan}
                onChange={(e) => setJurusan(e.target.value as JurusanOption)}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#E2E7E4] text-sm bg-white focus:outline-none focus:border-[#0F5A41]"
              >
                {JURUSAN_OPTIONS.map((j) => (
                  <option key={j} value={j}>
                    {j}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {(!isEditing || existingPrivate?.verificationStatus !== 'verified') && (
            <>
              <div>
                <label className="block text-sm font-medium text-[#111816] mb-1">
                  Nomor WhatsApp Aktif (Privat)
                </label>
                <input
                  type="tel"
                  required
                  value={whatsapp}
                  onChange={(e) => setWhatsapp(e.target.value)}
                  placeholder="0812xxxxxxxx"
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#E2E7E4] text-sm tabular-nums focus:outline-none focus:border-[#0F5A41]"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-[#111816] mb-1">
                  Bukti / Catatan Verifikasi Alumni
                </label>
                <textarea
                  required
                  rows={2}
                  minLength={5}
                  maxLength={300}
                  value={proofNote}
                  onChange={(e) => setProofNote(e.target.value)}
                  placeholder="Contoh: Wali kelas Bu Sri, teman seangkatan Agus, atau sudah gabung grup WA LAPUS."
                  className="w-full p-3.5 rounded-xl border border-[#E2E7E4] text-sm focus:outline-none focus:border-[#0F5A41]"
                />
              </div>
            </>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-sm font-medium text-[#111816] mb-1">
                Nama Usaha / Profesi (opsional)
              </label>
              <input
                type="text"
                maxLength={80}
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
                placeholder="Contoh: Dapur Lapis Bogor"
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#E2E7E4] text-sm focus:outline-none focus:border-[#0F5A41]"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-[#111816] mb-1">Wilayah / Domisili</label>
              <input
                type="text"
                maxLength={80}
                value={cityArea}
                onChange={(e) => setCityArea(e.target.value)}
                placeholder="Bogor Utara / Cibinong"
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#E2E7E4] text-sm focus:outline-none focus:border-[#0F5A41]"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-[#111816] mb-1">
              Tentang Singkat (opsional)
            </label>
            <textarea
              rows={2}
              maxLength={240}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Ceritakan singkat usaha atau sapa rekan alumni lainnya."
              className="w-full p-3.5 rounded-xl border border-[#E2E7E4] text-sm focus:outline-none focus:border-[#0F5A41]"
            />
          </div>

          <div className="pt-2 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-5 rounded-xl border border-[#E2E7E4] text-sm font-medium text-[#56635E] hover:bg-[#EFF2F0]"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[44px] px-6 rounded-xl bg-[#0F5A41] text-white text-sm font-medium hover:bg-[#0A4330] disabled:opacity-50"
            >
              {saving ? 'Mengirim...' : isEditing ? 'Simpan Profil' : 'Kirim Pendaftaran'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
