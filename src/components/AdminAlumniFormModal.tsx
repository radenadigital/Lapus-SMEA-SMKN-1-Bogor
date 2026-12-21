import React, { useEffect, useRef, useState } from 'react';
import {
  collection,
  doc,
  getDoc,
  serverTimestamp,
  writeBatch,
} from 'firebase/firestore';
import { Camera, Trash2, X } from 'lucide-react';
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
  type VerificationStatus,
} from '../types/lapus';
import { SocialAndPhoneFields } from './SocialAndPhoneFields';
import { WebsiteListField } from './WebsiteListField';

interface AdminAlumniFormModalProps {
  editing: MemberPrivate | null;
  onClose: () => void;
  onSaved: (message: string) => void;
}

export const AdminAlumniFormModal: React.FC<AdminAlumniFormModalProps> = ({
  editing,
  onClose,
  onSaved,
}) => {
  const isEditing = Boolean(editing);
  const photoInputRef = useRef<HTMLInputElement | null>(null);

  const [loadingPublic, setLoadingPublic] = useState(isEditing);
  const [fullName, setFullName] = useState(editing?.fullName || '');
  const [nickname, setNickname] = useState(editing?.nickname || '');
  const [contactEmail, setContactEmail] = useState(
    editing?.contactEmail || editing?.email || '',
  );
  const [whatsapp, setWhatsapp] = useState(editing?.whatsapp || '');
  const [angkatan, setAngkatan] = useState(String(editing?.angkatan || 2010));
  const initialJurusan = editing?.jurusan || 'Akuntansi';
  const isPreset =
    JURUSAN_OPTIONS.includes(initialJurusan as JurusanOption) &&
    initialJurusan !== 'Lainnya';
  const [jurusan, setJurusan] = useState<string>(isPreset ? initialJurusan : 'Lainnya');
  const [customJurusan, setCustomJurusan] = useState<string>(
    isPreset ? '' : initialJurusan === 'Lainnya' ? '' : initialJurusan,
  );
  const [businessName, setBusinessName] = useState('');
  const [websites, setWebsites] = useState<string[]>(['']);
  const [phone, setPhone] = useState(editing?.phone || '');
  const [socialLinks, setSocialLinks] = useState(() =>
    cleanSocialLinks(editing?.socialLinks),
  );
  const [privacySettings, setPrivacySettings] = useState<PrivacySettings>(() =>
    resolvePrivacySettings(editing?.privacySettings),
  );
  const [cityArea, setCityArea] = useState('Kota Bogor');
  const [bio, setBio] = useState('');
  const [photoURL, setPhotoURL] = useState('');
  const [proofNote, setProofNote] = useState(
    editing?.proofNote || 'Ditambahkan langsung oleh Admin LAPUS.',
  );
  const [verificationStatus, setVerificationStatus] = useState<VerificationStatus>(
    editing?.verificationStatus || 'verified',
  );
  const [adminNote, setAdminNote] = useState(editing?.adminNote || '');
  const [hasPublicProfile, setHasPublicProfile] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSocialChange = (platform: SocialPlatform, val: string) => {
    setSocialLinks((prev) => ({ ...prev, [platform]: val }));
  };

  const handleTogglePrivacy = (field: keyof PrivacySettings) => {
    setPrivacySettings((prev) => ({ ...prev, [field]: !prev[field] }));
  };

  useEffect(() => {
    if (!editing) return;
    let active = true;
    (async () => {
      try {
        const snap = await getDoc(doc(db, 'public_profiles', editing.uid));
        if (active && snap.exists()) {
          const pub = snap.data() as PublicProfile;
          setHasPublicProfile(true);
          setBusinessName(pub.businessName || '');
          const loadedSites = resolveWebsites(pub);
          setWebsites(loadedSites.length > 0 ? loadedSites : ['']);
          setCityArea(pub.cityArea || 'Kota Bogor');
          setBio(pub.bio || '');
          setPhotoURL(pub.photoURL || '');
        }
      } catch {
        // Leave defaults if public profile doesn't exist
      } finally {
        if (active) setLoadingPublic(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [editing]);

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
    const waClean = normalizeWhatsapp(whatsapp);
    const year = Number(angkatan);
    const resolvedJurusan = jurusan === 'Lainnya' ? customJurusan.trim() : jurusan;
    const proof = proofNote.trim();

    if (name.length < 2) {
      setErrorMsg('Nama lengkap wajib diisi (minimal 2 karakter).');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailClean) || emailClean.length < 5) {
      setErrorMsg('Masukkan alamat email yang valid.');
      return;
    }
    if (waClean.length < 8 || waClean.length > 20) {
      setErrorMsg('Nomor WhatsApp aktif wajib diisi (minimal 8 digit).');
      return;
    }
    if (Number.isNaN(year) || year < 1960 || year > 2030) {
      setErrorMsg('Tahun angkatan harus antara 1960 dan 2030.');
      return;
    }
    if (resolvedJurusan.length < 2 || resolvedJurusan.length > 60) {
      setErrorMsg('Tuliskan nama jurusan (2–60 karakter).');
      return;
    }
    if (proof.length < 5) {
      setErrorMsg('Catatan/bukti verifikasi minimal 5 karakter.');
      return;
    }

    const phoneClean = normalizeOptionalPhone(phone);
    if (phone.trim().length > 0 && (phoneClean.length < 8 || phoneClean.length > 20)) {
      setErrorMsg('No. HP opsional harus berisi 8–20 digit angka, atau kosongkan.');
      return;
    }

    setSaving(true);
    try {
      const batch = writeBatch(db);
      const targetUid = editing
        ? editing.uid
        : doc(collection(db, 'members_private')).id;
      const privRef = doc(db, 'members_private', targetUid);
      const pubRef = doc(db, 'public_profiles', targetUid);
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

      const shouldStampVerified =
        verificationStatus === 'verified' &&
        (!editing || editing.verificationStatus !== 'verified');

      if (!editing) {
        batch.set(privRef, {
          uid: targetUid,
          fullName: name.slice(0, 100),
          nickname: trimmedNickname,
          email: emailClean,
          contactEmail: emailClean,
          whatsapp: waClean,
          phone: phoneClean,
          socialLinks: cleanedSocial,
          privacySettings,
          angkatan: year,
          jurusan: resolvedJurusan.slice(0, 60),
          proofNote: proof.slice(0, 300),
          verificationStatus,
          adminNote: adminNote.trim().slice(0, 240),
          createdAt: serverTimestamp(),
          ...(shouldStampVerified ? { verifiedAt: serverTimestamp() } : {}),
          updatedAt: serverTimestamp(),
        });
        batch.set(pubRef, {
          uid: targetUid,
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
          verificationStatus,
          role: 'member',
          joinedAt: serverTimestamp(),
          ...(shouldStampVerified ? { verifiedAt: serverTimestamp() } : {}),
          updatedAt: serverTimestamp(),
        });
      } else {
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
          verificationStatus,
          adminNote: adminNote.trim().slice(0, 240),
          ...(shouldStampVerified ? { verifiedAt: serverTimestamp() } : {}),
          updatedAt: serverTimestamp(),
        });

        if (hasPublicProfile) {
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
            verificationStatus,
            ...(shouldStampVerified ? { verifiedAt: serverTimestamp() } : {}),
            updatedAt: serverTimestamp(),
          });
        } else {
          batch.set(pubRef, {
            uid: targetUid,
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
            verificationStatus,
            role: 'member',
            joinedAt: serverTimestamp(),
            ...(verificationStatus === 'verified' ? { verifiedAt: serverTimestamp() } : {}),
            updatedAt: serverTimestamp(),
          });
        }
      }

      await batch.commit();
      onSaved(
        editing
          ? `Data alumni ${name} berhasil diperbarui.`
          : `Data alumni ${name} berhasil ditambahkan.`,
      );
      onClose();
    } catch (err) {
      setErrorMsg(getFriendlyErrorMessage(err));
      try {
        handleFirestoreError(
          err,
          editing ? OperationType.UPDATE : OperationType.CREATE,
          'members_private',
        );
      } catch {
        // Logged
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={isEditing ? 'Edit data alumni' : 'Tambah data alumni'}
    >
      <div className="w-full sm:max-w-xl max-h-[92vh] bg-white rounded-t-3xl sm:rounded-2xl overflow-hidden flex flex-col border border-[#DCE3DE] shadow-2xl">
        <div className="flex items-center justify-between px-5 py-4 bg-[#0B1F17] border-b border-[#D4AF37]/25 shrink-0">
          <div>
            <h2 className="font-display text-lg font-bold text-[#F6F2E7]">
              {isEditing ? 'Edit Data Alumni' : 'Tambah Alumni Baru'}
            </h2>
            <p className="text-xs text-[#B7C8BF]">
              Kelola data direktori &amp; verifikasi alumni langsung dari Admin.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#B7C8BF] hover:bg-[#18392B]"
            aria-label="Tutup form alumni"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto flex-1 p-5 space-y-4 bg-white">
          {errorMsg && (
            <div className="p-3 rounded-xl bg-[#FEF2F2] text-[#991B1B] border border-[#FECACA] text-xs">
              {errorMsg}
            </div>
          )}

          {loadingPublic ? (
            <p className="text-sm text-[#53685E]">Memuat detail profil alumni...</p>
          ) : (
            <>
              <div className="flex items-center gap-4 p-3.5 rounded-2xl bg-[#F5F7F5] border border-[#DCE3DE]">
                <div className="w-14 h-14 rounded-2xl bg-[#EEF5F1] border border-[#C6DDD0] text-[#0F3D2B] font-display font-bold text-base flex items-center justify-center shrink-0 overflow-hidden">
                  {photoURL ? (
                    <img
                      src={photoURL}
                      alt={fullName || 'Foto profil'}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    getInitials(fullName || 'AL')
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-[#10291F]">
                    Foto Profil <span className="text-xs text-[#53685E] font-normal">(opsional)</span>
                  </p>
                  <div className="mt-1.5 flex flex-wrap gap-2">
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
                      className="inline-flex items-center gap-1.5 min-h-[34px] px-3 rounded-lg bg-white border border-[#CBD5CF] text-xs font-medium text-[#0F3D2B] hover:bg-[#EEF5F1] disabled:opacity-50"
                    >
                      <Camera className="w-3.5 h-3.5" />
                      {uploadingPhoto ? 'Memproses...' : photoURL ? 'Ganti Foto' : 'Unggah Foto'}
                    </button>
                    {photoURL && (
                      <button
                        type="button"
                        onClick={() => setPhotoURL('')}
                        className="inline-flex items-center gap-1 min-h-[34px] px-2.5 rounded-lg bg-white border border-[#FECACA] text-xs font-medium text-[#991B1B] hover:bg-[#FEF2F2]"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Hapus
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#10291F] mb-1">Nama Lengkap *</label>
                  <input
                    type="text"
                    required
                    maxLength={100}
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full min-h-[42px] px-3.5 rounded-xl bg-white border border-[#CBD5CF] text-[#10291F] text-sm focus:outline-none focus:border-[#0F3D2B]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#10291F] mb-1">Nama Panggilan</label>
                  <input
                    type="text"
                    maxLength={40}
                    value={nickname}
                    onChange={(e) => setNickname(e.target.value)}
                    className="w-full min-h-[42px] px-3.5 rounded-xl bg-white border border-[#CBD5CF] text-[#10291F] text-sm focus:outline-none focus:border-[#0F3D2B]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#10291F] mb-1">Email Aktif *</label>
                  <input
                    type="email"
                    required
                    maxLength={120}
                    value={contactEmail}
                    onChange={(e) => setContactEmail(e.target.value)}
                    placeholder="nama@email.com"
                    className="w-full min-h-[42px] px-3.5 rounded-xl bg-white border border-[#CBD5CF] text-[#10291F] text-sm focus:outline-none focus:border-[#0F3D2B]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#10291F] mb-1">Nomor WhatsApp *</label>
                  <input
                    type="tel"
                    required
                    value={whatsapp}
                    onChange={(e) => setWhatsapp(e.target.value)}
                    placeholder="0812xxxxxxxx"
                    className="w-full min-h-[42px] px-3.5 rounded-xl bg-white border border-[#CBD5CF] text-[#10291F] text-sm tabular-nums focus:outline-none focus:border-[#0F3D2B]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#10291F] mb-1">Angkatan *</label>
                  <input
                    type="number"
                    required
                    min={1960}
                    max={2030}
                    value={angkatan}
                    onChange={(e) => setAngkatan(e.target.value)}
                    className="w-full min-h-[42px] px-3.5 rounded-xl bg-white border border-[#CBD5CF] text-[#10291F] text-sm tabular-nums focus:outline-none focus:border-[#0F3D2B]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#10291F] mb-1">Jurusan *</label>
                  <select
                    value={jurusan}
                    onChange={(e) => setJurusan(e.target.value)}
                    className="w-full min-h-[42px] px-3 rounded-xl bg-white border border-[#CBD5CF] text-[#10291F] text-sm focus:outline-none focus:border-[#0F3D2B]"
                  >
                    {JURUSAN_OPTIONS.map((j) => (
                      <option key={j} value={j}>
                        {j === 'Lainnya' ? 'Lainnya (Manual)' : j}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#10291F] mb-1">Status *</label>
                  <select
                    value={verificationStatus}
                    onChange={(e) => setVerificationStatus(e.target.value as VerificationStatus)}
                    className="w-full min-h-[42px] px-3 rounded-xl bg-white border border-[#CBD5CF] text-[#10291F] text-sm focus:outline-none focus:border-[#0F3D2B]"
                  >
                    <option value="verified">Terverifikasi</option>
                    <option value="pending">Menunggu</option>
                    <option value="rejected">Ditolak / Revisi</option>
                  </select>
                </div>
              </div>

              {jurusan === 'Lainnya' && (
                <div>
                  <label className="block text-xs font-medium text-[#10291F] mb-1">
                    Ketik Nama Jurusan *
                  </label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={60}
                    value={customJurusan}
                    onChange={(e) => setCustomJurusan(e.target.value)}
                    className="w-full min-h-[42px] px-3.5 rounded-xl bg-white border border-[#CBD5CF] text-[#10291F] text-sm focus:outline-none focus:border-[#0F3D2B]"
                  />
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#10291F] mb-1">Nama Usaha / Profesi</label>
                  <input
                    type="text"
                    maxLength={80}
                    value={businessName}
                    onChange={(e) => setBusinessName(e.target.value)}
                    className="w-full min-h-[42px] px-3.5 rounded-xl bg-white border border-[#CBD5CF] text-[#10291F] text-sm focus:outline-none focus:border-[#0F3D2B]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#10291F] mb-1">Wilayah / Domisili</label>
                  <input
                    type="text"
                    maxLength={80}
                    value={cityArea}
                    onChange={(e) => setCityArea(e.target.value)}
                    className="w-full min-h-[42px] px-3.5 rounded-xl bg-white border border-[#CBD5CF] text-[#10291F] text-sm focus:outline-none focus:border-[#0F3D2B]"
                  />
                </div>
              </div>

              <WebsiteListField compact websites={websites} onChange={setWebsites} />

              <SocialAndPhoneFields
                compact
                phone={phone}
                onPhoneChange={setPhone}
                socialLinks={socialLinks}
                onSocialChange={handleSocialChange}
                privacySettings={privacySettings}
                onTogglePrivacy={handleTogglePrivacy}
              />

              <div>
                <label className="block text-xs font-medium text-[#10291F] mb-1">Bio Singkat</label>
                <textarea
                  rows={2}
                  maxLength={240}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  className="w-full p-3 rounded-xl bg-white border border-[#CBD5CF] text-[#10291F] text-sm focus:outline-none focus:border-[#0F3D2B]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#10291F] mb-1">Bukti / Keterangan Alumni *</label>
                <textarea
                  rows={2}
                  required
                  minLength={5}
                  maxLength={300}
                  value={proofNote}
                  onChange={(e) => setProofNote(e.target.value)}
                  className="w-full p-3 rounded-xl bg-white border border-[#CBD5CF] text-[#10291F] text-sm focus:outline-none focus:border-[#0F3D2B]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#10291F] mb-1">Catatan Admin</label>
                <input
                  type="text"
                  maxLength={240}
                  value={adminNote}
                  onChange={(e) => setAdminNote(e.target.value)}
                  className="w-full min-h-[42px] px-3.5 rounded-xl bg-white border border-[#CBD5CF] text-[#10291F] text-sm focus:outline-none focus:border-[#0F3D2B]"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-[42px] px-5 rounded-xl bg-white border border-[#CBD5CF] text-sm font-medium text-[#354B41] hover:bg-[#F3F6F4]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving || uploadingPhoto}
                  className="min-h-[42px] px-6 rounded-xl bg-[#D4AF37] text-[#0B1F17] font-semibold text-sm hover:bg-[#E2C158] disabled:opacity-50"
                >
                  {saving ? 'Menyimpan...' : isEditing ? 'Simpan Perubahan' : 'Tambah Alumni'}
                </button>
              </div>
            </>
          )}
        </form>
      </div>
    </div>
  );
};
