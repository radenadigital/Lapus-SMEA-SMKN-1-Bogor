import React, { useRef, useState } from 'react';
import { doc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { Camera, ShieldCheck, Trash2, X } from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  db,
  getFriendlyErrorMessage,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';
import { getInitials, normalizeWhatsapp } from '../lib/format';
import { compressProfilePhoto } from '../lib/imageTools';
import {
  buildPublicContactPayload,
  cleanSocialLinks,
  cleanWebsitesList,
  normalizeOptionalPhone,
  resolvePrivacySettings,
  resolveWebsites,
  type SocialPlatform,
} from '../lib/social';
import {
  JURUSAN_OPTIONS,
  type JurusanOption,
  type MemberPrivate,
  type PrivacySettings,
  type PublicProfile,
} from '../types/lapus';
import { SocialAndPhoneFields } from './SocialAndPhoneFields';
import { WebsiteListField } from './WebsiteListField';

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
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const [fullName, setFullName] = useState(
    existingPrivate?.fullName || existingProfile?.displayName || user.displayName || '',
  );
  const [nickname, setNickname] = useState(
    existingPrivate?.nickname || existingProfile?.nickname || '',
  );
  const [contactEmail, setContactEmail] = useState(
    existingPrivate?.contactEmail || existingPrivate?.email || user.email || '',
  );
  const [photoURL, setPhotoURL] = useState(
    existingProfile ? existingProfile.photoURL : user.photoURL || '',
  );
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [angkatan, setAngkatan] = useState(
    String(existingProfile?.angkatan || existingPrivate?.angkatan || 2010),
  );
  const initialJurusan = existingProfile?.jurusan || existingPrivate?.jurusan || 'Akuntansi';
  const isInitialPreset = JURUSAN_OPTIONS.includes(initialJurusan as JurusanOption) && initialJurusan !== 'Lainnya';
  const [jurusan, setJurusan] = useState<string>(isInitialPreset ? initialJurusan : 'Lainnya');
  const [customJurusan, setCustomJurusan] = useState<string>(
    isInitialPreset ? '' : initialJurusan === 'Lainnya' ? '' : initialJurusan,
  );
  const [whatsapp, setWhatsapp] = useState(existingPrivate?.whatsapp || '');
  const [businessName, setBusinessName] = useState(existingProfile?.businessName || '');
  const [websites, setWebsites] = useState<string[]>(() => {
    const initial = resolveWebsites(existingProfile);
    return initial.length > 0 ? initial : [''];
  });
  const [phone, setPhone] = useState(existingPrivate?.phone || '');
  const [socialLinks, setSocialLinks] = useState(() =>
    cleanSocialLinks(existingPrivate?.socialLinks),
  );
  const [privacySettings, setPrivacySettings] = useState<PrivacySettings>(() =>
    resolvePrivacySettings(existingPrivate?.privacySettings),
  );
  const [cityArea, setCityArea] = useState(existingProfile?.cityArea || 'Kota Bogor');
  const [bio, setBio] = useState(existingProfile?.bio || '');
  const [proofNote, setProofNote] = useState(existingPrivate?.proofNote || '');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSocialChange = (platform: SocialPlatform, val: string) => {
    setSocialLinks((prev) => ({ ...prev, [platform]: val }));
  };

  const handleTogglePrivacy = (field: keyof PrivacySettings) => {
    setPrivacySettings((prev) => ({ ...prev, [field]: !prev[field] }));
  };

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setErrorMsg(null);
    setUploadingPhoto(true);
    try {
      const compressed = await compressProfilePhoto(file);
      setPhotoURL(compressed);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memproses foto profil.');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const name = fullName.trim();
    const emailClean = contactEmail.trim().slice(0, 120);
    const year = Number(angkatan);
    const waClean = normalizeWhatsapp(whatsapp);
    const proof = proofNote.trim();

    if (name.length < 2) {
      setErrorMsg('Nama lengkap wajib diisi (minimal 2 karakter).');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailClean) || emailClean.length < 5) {
      setErrorMsg('Masukkan alamat email yang valid (contoh: nama@email.com).');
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

    const resolvedJurusan = jurusan === 'Lainnya' ? customJurusan.trim() : jurusan;
    if (resolvedJurusan.length < 2 || resolvedJurusan.length > 60) {
      setErrorMsg('Tuliskan nama jurusan Anda (2–60 karakter).');
      return;
    }

    const phoneClean = normalizeOptionalPhone(phone);
    if (phone.trim().length > 0 && (phoneClean.length < 8 || phoneClean.length > 20)) {
      setErrorMsg('No. HP opsional harus berisi 8–20 digit angka, atau kosongkan jika tidak diisi.');
      return;
    }

    setSaving(true);
    try {
      const batch = writeBatch(db);
      const pubRef = doc(db, 'public_profiles', user.uid);
      const privRef = doc(db, 'members_private', user.uid);

      const trimmedNickname = nickname.trim().slice(0, 40);
      const safePhotoURL = photoURL.trim().slice(0, 26000);
      const websitesClean = cleanWebsitesList(websites);
      const primaryWebsite = websitesClean[0] || '';
      const cleanedSocial = cleanSocialLinks(socialLinks);
      const { publicPhone, publicSocialLinks } = buildPublicContactPayload(
        phoneClean,
        cleanedSocial,
        privacySettings,
      );

      if (!isEditing) {
        batch.set(pubRef, {
          uid: user.uid,
          displayName: name.slice(0, 80),
          nickname: trimmedNickname,
          angkatan: year,
          jurusan: resolvedJurusan.slice(0, 60),
          businessName: businessName.trim().slice(0, 80),
          website: primaryWebsite,
          websites: websitesClean,
          publicPhone,
          socialLinks: publicSocialLinks,
          bio: bio.trim().slice(0, 240),
          cityArea: cityArea.trim().slice(0, 80) || 'Bogor',
          photoURL: safePhotoURL,
          verificationStatus: 'pending',
          role: 'member',
          joinedAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        batch.set(privRef, {
          uid: user.uid,
          fullName: name.slice(0, 100),
          nickname: trimmedNickname,
          email: (user.email || '').slice(0, 120),
          contactEmail: emailClean,
          whatsapp: waClean,
          phone: phoneClean,
          socialLinks: cleanedSocial,
          privacySettings,
          angkatan: year,
          jurusan: resolvedJurusan.slice(0, 60),
          proofNote: proof.slice(0, 300),
          verificationStatus: 'pending',
          adminNote: '',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        batch.update(pubRef, {
          displayName: name.slice(0, 80),
          nickname: trimmedNickname,
          angkatan: year,
          jurusan: resolvedJurusan.slice(0, 60),
          businessName: businessName.trim().slice(0, 80),
          website: primaryWebsite,
          websites: websitesClean,
          publicPhone,
          socialLinks: publicSocialLinks,
          bio: bio.trim().slice(0, 240),
          cityArea: cityArea.trim().slice(0, 80) || 'Bogor',
          photoURL: safePhotoURL,
          updatedAt: serverTimestamp(),
        });

        if (existingPrivate && existingPrivate.verificationStatus !== 'verified' && waClean.length >= 8 && proof.length >= 5) {
          batch.update(privRef, {
            fullName: name.slice(0, 100),
            nickname: trimmedNickname,
            contactEmail: emailClean,
            whatsapp: waClean,
            phone: phoneClean,
            socialLinks: cleanedSocial,
            privacySettings,
            angkatan: year,
            jurusan: resolvedJurusan.slice(0, 60),
            proofNote: proof.slice(0, 300),
            updatedAt: serverTimestamp(),
          });
        } else if (existingPrivate && existingPrivate.verificationStatus === 'verified') {
          batch.update(privRef, {
            contactEmail: emailClean,
            phone: phoneClean,
            socialLinks: cleanedSocial,
            privacySettings,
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
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/65 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Formulir pendaftaran anggota alumni"
    >
      <div className="w-full sm:max-w-xl max-h-[92vh] bg-white rounded-t-3xl sm:rounded-2xl overflow-hidden flex flex-col border border-[#DCE3DE] shadow-2xl">
        <div className="flex items-center justify-between px-5 py-4 bg-[#0B1F17] border-b border-[#D4AF37]/25 shrink-0">
          <div>
            <h2 className="font-display text-lg font-bold text-[#F6F2E7]">
              {isEditing ? 'Perbarui Profil Alumni' : 'Formulir Pendaftaran Alumni'}
            </h2>
            <p className="text-xs text-[#B7C8BF]">
              Khusus alumnus SMEA–SMKN 1 Bogor · Verifikasi manual oleh Admin.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#B7C8BF] hover:bg-[#18392B]"
            aria-label="Tutup formulir"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto flex-1 p-5 sm:p-6 space-y-4 bg-white">
          {errorMsg && (
            <div className="p-3 rounded-xl bg-[#FEF2F2] text-[#991B1B] border border-[#FECACA] text-xs">{errorMsg}</div>
          )}

          {!isEditing && (
            <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-[#EEF5F1] text-[#0F3D2B] border border-[#C6DDD0] text-xs leading-relaxed">
              <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5 text-[#0F3D2B]" />
              <span>
                Email dan nomor WhatsApp pendaftaran Anda disimpan terpisah dan hanya bisa dilihat oleh Admin LAPUS untuk keperluan verifikasi keaslian alumni.
              </span>
            </div>
          )}

          <div className="flex items-center gap-4 p-3.5 rounded-2xl bg-[#F5F7F5] border border-[#DCE3DE]">
            <div className="w-16 h-16 rounded-2xl bg-[#EEF5F1] border border-[#C6DDD0] text-[#0F3D2B] font-display font-bold text-lg flex items-center justify-center shrink-0 overflow-hidden">
              {photoURL ? (
                <img
                  src={photoURL}
                  alt={fullName || 'Foto profil'}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                getInitials(fullName || user.displayName || 'AL')
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-[#10291F]">
                Foto Profil <span className="text-xs text-[#53685E] font-normal">(opsional)</span>
              </p>
              <p className="text-[11px] text-[#53685E] mt-0.5">
                JPG, PNG, atau WebP. Otomatis dipotong persegi &amp; dikompres ringan.
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <input
                  ref={photoInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handlePhotoChange}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={uploadingPhoto}
                  onClick={() => photoInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-lg bg-white border border-[#CBD5CF] text-xs font-medium text-[#0F3D2B] hover:bg-[#EEF5F1] disabled:opacity-50"
                >
                  <Camera className="w-3.5 h-3.5" />
                  {uploadingPhoto ? 'Memproses...' : photoURL ? 'Ganti Foto' : 'Unggah Foto'}
                </button>
                {photoURL && (
                  <button
                    type="button"
                    onClick={() => setPhotoURL('')}
                    className="inline-flex items-center gap-1 min-h-[36px] px-2.5 rounded-lg bg-white border border-[#FECACA] text-xs font-medium text-[#991B1B] hover:bg-[#FEF2F2]"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Hapus
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-sm font-medium text-[#10291F] mb-1">Nama Lengkap</label>
              <input
                type="text"
                required
                maxLength={100}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Sesuai nama dikenal saat sekolah"
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-white border border-[#CBD5CF] text-[#10291F] placeholder:text-[#72847B] text-sm focus:outline-none focus:border-[#0F3D2B]"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-[#10291F] mb-1">
                Nama Panggilan <span className="text-xs text-[#53685E] font-normal">(opsional)</span>
              </label>
              <input
                type="text"
                maxLength={40}
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                placeholder="Contoh: Budi / Teh Rina / Kang Hendra"
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-white border border-[#CBD5CF] text-[#10291F] placeholder:text-[#72847B] text-sm focus:outline-none focus:border-[#0F3D2B]"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-[#10291F] mb-1">
              Email Aktif <span className="text-xs text-[#53685E] font-normal">(privat)</span>
            </label>
            <input
              type="email"
              required
              maxLength={120}
              value={contactEmail}
              onChange={(e) => setContactEmail(e.target.value)}
              placeholder="nama@email.com"
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-white border border-[#CBD5CF] text-[#10291F] placeholder:text-[#72847B] text-sm focus:outline-none focus:border-[#0F3D2B]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-sm font-medium text-[#10291F] mb-1">Tahun Lulus / Angkatan</label>
              <input
                type="number"
                required
                min={1960}
                max={2030}
                value={angkatan}
                onChange={(e) => setAngkatan(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-white border border-[#CBD5CF] text-[#10291F] placeholder:text-[#72847B] text-sm tabular-nums focus:outline-none focus:border-[#0F3D2B]"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-[#10291F] mb-1">Jurusan</label>
              <select
                value={jurusan}
                onChange={(e) => setJurusan(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-white border border-[#CBD5CF] text-[#10291F] text-sm focus:outline-none focus:border-[#0F3D2B]"
              >
                {JURUSAN_OPTIONS.map((j) => (
                  <option key={j} value={j}>
                    {j === 'Lainnya' ? 'Lainnya (Ketik Manual)' : j}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {jurusan === 'Lainnya' && (
            <div>
              <label className="block text-sm font-medium text-[#10291F] mb-1">
                Ketik Nama Jurusan <span className="text-[#8C6B14]">*</span>
              </label>
              <input
                type="text"
                required
                minLength={2}
                maxLength={60}
                value={customJurusan}
                onChange={(e) => setCustomJurusan(e.target.value)}
                placeholder="Contoh: Sekretaris / Tata Usaha / Perdagangan / Bisnis Daring"
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-white border border-[#CBD5CF] text-[#10291F] placeholder:text-[#72847B] text-sm focus:outline-none focus:border-[#0F3D2B]"
              />
            </div>
          )}

          {(!isEditing || existingPrivate?.verificationStatus !== 'verified') && (
            <>
              <div>
                <label className="block text-sm font-medium text-[#10291F] mb-1">
                  Nomor WhatsApp Aktif (Privat)
                </label>
                <input
                  type="tel"
                  required
                  value={whatsapp}
                  onChange={(e) => setWhatsapp(e.target.value)}
                  placeholder="0812xxxxxxxx"
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-white border border-[#CBD5CF] text-[#10291F] placeholder:text-[#72847B] text-sm tabular-nums focus:outline-none focus:border-[#0F3D2B]"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-[#10291F] mb-1">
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
                  className="w-full p-3.5 rounded-xl bg-white border border-[#CBD5CF] text-[#10291F] placeholder:text-[#72847B] text-sm focus:outline-none focus:border-[#0F3D2B]"
                />
              </div>
            </>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-sm font-medium text-[#10291F] mb-1">
                Nama Usaha / Profesi (opsional)
              </label>
              <input
                type="text"
                maxLength={80}
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
                placeholder="Contoh: Dapur Lapis Bogor"
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-white border border-[#CBD5CF] text-[#10291F] placeholder:text-[#72847B] text-sm focus:outline-none focus:border-[#0F3D2B]"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-[#10291F] mb-1">Wilayah / Domisili</label>
              <input
                type="text"
                maxLength={80}
                value={cityArea}
                onChange={(e) => setCityArea(e.target.value)}
                placeholder="Bogor Utara / Cibinong"
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-white border border-[#CBD5CF] text-[#10291F] placeholder:text-[#72847B] text-sm focus:outline-none focus:border-[#0F3D2B]"
              />
            </div>
          </div>

          <WebsiteListField websites={websites} onChange={setWebsites} />

          <SocialAndPhoneFields
            phone={phone}
            onPhoneChange={setPhone}
            socialLinks={socialLinks}
            onSocialChange={handleSocialChange}
            privacySettings={privacySettings}
            onTogglePrivacy={handleTogglePrivacy}
          />

          <div>
            <label className="block text-sm font-medium text-[#10291F] mb-1">
              Tentang Singkat (opsional)
            </label>
            <textarea
              rows={2}
              maxLength={240}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Ceritakan singkat usaha atau sapa rekan alumni lainnya."
              className="w-full p-3.5 rounded-xl bg-white border border-[#CBD5CF] text-[#10291F] placeholder:text-[#72847B] text-sm focus:outline-none focus:border-[#0F3D2B]"
            />
          </div>

          <div className="pt-2 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-5 rounded-xl bg-white border border-[#CBD5CF] text-sm font-medium text-[#354B41] hover:bg-[#F3F6F4]"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving || uploadingPhoto}
              className="min-h-[44px] px-6 rounded-xl bg-[#D4AF37] text-[#0B1F17] font-semibold text-sm hover:bg-[#E2C158] disabled:opacity-50"
            >
              {saving ? 'Mengirim...' : isEditing ? 'Simpan Profil' : 'Kirim Pendaftaran'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
