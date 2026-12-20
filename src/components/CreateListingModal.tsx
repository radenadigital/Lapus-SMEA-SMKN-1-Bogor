import React, { useRef, useState } from 'react';
import { addDoc, collection, doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { Grid2X2, ImagePlus, Trash2, X } from 'lucide-react';
import {
  db,
  getFriendlyErrorMessage,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';
import { normalizeWhatsapp } from '../lib/format';
import { buildCollageImage, compressSingleImage } from '../lib/imageTools';
import {
  CATEGORY_OPTIONS,
  CONDITION_OPTIONS,
  PAYMENT_OPTIONS,
  type Listing,
  type ListingCategory,
  type ListingCondition,
  type PaymentMethod,
  type PublicProfile,
} from '../types/lapus';

interface CreateListingModalProps {
  profile: PublicProfile;
  editing?: Listing | null;
  onClose: () => void;
  onSaved: () => void;
}

export const CreateListingModal: React.FC<CreateListingModalProps> = ({
  profile,
  editing,
  onClose,
  onSaved,
}) => {
  const [title, setTitle] = useState(editing?.title || '');
  const [price, setPrice] = useState(editing ? String(editing.price) : '');
  const [category, setCategory] = useState<ListingCategory>(editing?.category || 'Kuliner & Jajanan');
  const [condition, setCondition] = useState<ListingCondition>(editing?.condition || 'Baru');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(
    editing?.paymentMethod || 'COD / Bayar di Tempat',
  );
  const [codArea, setCodArea] = useState(editing?.codArea || profile.cityArea || 'Kota Bogor');
  const [contactWa, setContactWa] = useState(editing?.contactWa || '');
  const [description, setDescription] = useState(editing?.description || '');
  const [photos, setPhotos] = useState<string[]>(editing?.photos || []);
  const [isCollage, setIsCollage] = useState(editing?.isCollage || false);
  const [processingImg, setProcessingImg] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const singleInputRef = useRef<HTMLInputElement>(null);
  const collageInputRef = useRef<HTMLInputElement>(null);

  const handleUploadSingle = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    e.target.value = '';
    setErrorMsg(null);

    const remaining = 3 - photos.length;
    if (remaining <= 0) {
      setErrorMsg('Maksimal 3 foto per iklan. Hapus salah satu foto atau gunakan fitur Kolase.');
      return;
    }

    setProcessingImg(true);
    try {
      const selected = files.slice(0, remaining);
      const compressed: string[] = [];
      for (const file of selected) {
        compressed.push(await compressSingleImage(file));
      }
      setPhotos((prev) => [...prev, ...compressed].slice(0, 3));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memproses foto.');
    } finally {
      setProcessingImg(false);
    }
  };

  const handleCreateCollage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    e.target.value = '';
    setErrorMsg(null);

    if (photos.length >= 3) {
      setErrorMsg('Slot 3 foto sudah penuh. Hapus 1 foto dulu untuk menambah kolase.');
      return;
    }
    if (files.length < 2 || files.length > 4) {
      setErrorMsg('Pilih 2 sampai 4 foto sekaligus untuk digabung menjadi 1 kolase.');
      return;
    }

    setProcessingImg(true);
    try {
      const collageUrl = await buildCollageImage(files);
      setPhotos((prev) => [...prev, collageUrl].slice(0, 3));
      setIsCollage(true);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal membuat kolase.');
    } finally {
      setProcessingImg(false);
    }
  };

  const removePhoto = (index: number) => {
    setPhotos((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const trimmedTitle = title.trim();
    const trimmedDesc = description.trim();
    const trimmedArea = codArea.trim();
    const numericPrice = Number(price.replace(/\D/g, ''));
    const cleanWa = contactWa.trim() ? normalizeWhatsapp(contactWa) : '';

    if (trimmedTitle.length < 4 || trimmedTitle.length > 90) {
      setErrorMsg('Judul produk wajib 4–90 karakter.');
      return;
    }
    if (Number.isNaN(numericPrice) || numericPrice < 0 || numericPrice > 500000000) {
      setErrorMsg('Harga tidak valid.');
      return;
    }
    if (trimmedDesc.length < 10 || trimmedDesc.length > 1200) {
      setErrorMsg('Deskripsi produk minimal 10 karakter.');
      return;
    }
    if (trimmedArea.length < 3) {
      setErrorMsg('Sebutkan titik temu / area COD di Bogor.');
      return;
    }
    if (cleanWa && (cleanWa.length < 8 || cleanWa.length > 20)) {
      setErrorMsg('Nomor WA usaha tidak valid (minimal 8 digit).');
      return;
    }
    if (photos.length < 1 || photos.length > 3) {
      setErrorMsg('Unggah minimal 1 foto dan maksimal 3 foto per iklan.');
      return;
    }

    setSaving(true);
    try {
      if (editing) {
        await updateDoc(doc(db, 'listings', editing.id), {
          title: trimmedTitle,
          description: trimmedDesc,
          price: numericPrice,
          category,
          condition,
          paymentMethod,
          codArea: trimmedArea.slice(0, 100),
          contactWa: cleanWa,
          photos: photos.slice(0, 3),
          isCollage,
          updatedAt: serverTimestamp(),
        });
      } else {
        await addDoc(collection(db, 'listings'), {
          sellerUid: profile.uid,
          sellerName: profile.displayName.slice(0, 80),
          sellerAngkatan: profile.angkatan,
          sellerJurusan: profile.jurusan,
          title: trimmedTitle,
          description: trimmedDesc,
          price: numericPrice,
          category,
          condition,
          paymentMethod,
          codArea: trimmedArea.slice(0, 100),
          contactWa: cleanWa,
          photos: photos.slice(0, 3),
          isCollage,
          status: 'active',
          ordersCount: 0,
          likesCount: 0,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      onSaved();
      onClose();
    } catch (err) {
      setErrorMsg(getFriendlyErrorMessage(err));
      try {
        handleFirestoreError(
          err,
          editing ? OperationType.UPDATE : OperationType.CREATE,
          editing ? `listings/${editing.id}` : 'listings',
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
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={editing ? 'Edit postingan lapak' : 'Pasang iklan lapak baru'}
    >
      <div className="w-full sm:max-w-2xl max-h-[92vh] bg-white rounded-t-3xl sm:rounded-2xl overflow-hidden flex flex-col border border-[#E2E7E4]">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#E2E7E4] shrink-0">
          <div>
            <h2 className="font-display text-lg font-bold text-[#111816]">
              {editing ? 'Edit Postingan Lapak' : 'Pasang Iklan Lapak Baru'}
            </h2>
            <p className="text-xs text-[#56635E]">
              Maksimal 3 foto per iklan · Gunakan kolase jika varian produk banyak.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#56635E] hover:bg-[#EFF2F0]"
            aria-label="Tutup form"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto flex-1 p-5 sm:p-6 space-y-4">
          {errorMsg && (
            <div className="p-3 rounded-xl bg-[#FDECEC] text-[#8F1D1D] text-xs">{errorMsg}</div>
          )}

          {/* Photo uploader + Auto Collage Builder */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-sm font-semibold text-[#111816]">
                Foto Produk ({photos.length}/3)
              </label>
              <span className="text-xs text-[#56635E]">Dilarang foto fiktif</span>
            </div>

            <div className="grid grid-cols-3 gap-3">
              {photos.map((src, i) => (
                <div
                  key={i}
                  className="relative aspect-[4/3] rounded-xl overflow-hidden border border-[#E2E7E4] bg-[#EFF2F0]"
                >
                  <img src={src} alt={`Preview ${i + 1}`} className="w-full h-full object-cover" />
                  <button
                    type="button"
                    onClick={() => removePhoto(i)}
                    className="absolute top-1.5 right-1.5 min-h-[30px] min-w-[30px] rounded-full bg-black/70 text-white flex items-center justify-center"
                    aria-label={`Hapus foto ${i + 1}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
              {photos.length < 3 && (
                <button
                  type="button"
                  disabled={processingImg}
                  onClick={() => singleInputRef.current?.click()}
                  className="aspect-[4/3] rounded-xl border border-dashed border-[#B8C4BE] bg-[#F7F8F7] hover:bg-[#EFF2F0] flex flex-col items-center justify-center text-[#56635E] transition-colors"
                >
                  <ImagePlus className="w-5 h-5 mb-1" />
                  <span className="text-[11px] font-medium">
                    {processingImg ? 'Memproses...' : 'Tambah Foto'}
                  </span>
                </button>
              )}
            </div>

            <input
              ref={singleInputRef}
              type="file"
              accept="image/*"
              multiple
              onChange={handleUploadSingle}
              className="hidden"
            />
            <input
              ref={collageInputRef}
              type="file"
              accept="image/*"
              multiple
              onChange={handleCreateCollage}
              className="hidden"
            />

            {photos.length < 3 && (
              <button
                type="button"
                disabled={processingImg}
                onClick={() => collageInputRef.current?.click()}
                className="mt-2.5 inline-flex items-center gap-2 min-h-[40px] px-3.5 py-2 rounded-lg border border-[#E2E7E4] bg-white text-xs font-medium text-[#0F5A41] hover:bg-[#EAF3EF] transition-colors"
              >
                <Grid2X2 className="w-4 h-4" />
                Buat 1 Foto Kolase Otomatis (pilih 2–4 foto)
              </button>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-[#111816] mb-1">Judul Produk / Jasa</label>
            <input
              type="text"
              required
              minLength={4}
              maxLength={90}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Contoh: Lapis Talas Keju Fresh Bogor"
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#E2E7E4] text-sm focus:outline-none focus:border-[#0F5A41]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-sm font-medium text-[#111816] mb-1">Harga (Rp)</label>
              <input
                type="number"
                required
                min={0}
                max={500000000}
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                placeholder="45000"
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#E2E7E4] text-sm tabular-nums focus:outline-none focus:border-[#0F5A41]"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-[#111816] mb-1">Kategori</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as ListingCategory)}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#E2E7E4] text-sm bg-white focus:outline-none focus:border-[#0F5A41]"
              >
                {CATEGORY_OPTIONS.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-sm font-medium text-[#111816] mb-1">Kondisi</label>
              <select
                value={condition}
                onChange={(e) => setCondition(e.target.value as ListingCondition)}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#E2E7E4] text-sm bg-white focus:outline-none focus:border-[#0F5A41]"
              >
                {CONDITION_OPTIONS.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-[#111816] mb-1">Metode Pembayaran</label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#E2E7E4] text-sm bg-white focus:outline-none focus:border-[#0F5A41]"
              >
                {PAYMENT_OPTIONS.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-sm font-medium text-[#111816] mb-1">Area / Titik Temu COD</label>
              <input
                type="text"
                required
                maxLength={100}
                value={codArea}
                onChange={(e) => setCodArea(e.target.value)}
                placeholder="Stasiun Bogor / Botani Square"
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#E2E7E4] text-sm focus:outline-none focus:border-[#0F5A41]"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-[#111816] mb-1">
                No. WA Usaha (opsional)
              </label>
              <input
                type="tel"
                maxLength={20}
                value={contactWa}
                onChange={(e) => setContactWa(e.target.value)}
                placeholder="Kosongkan jika lewat WA Admin"
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#E2E7E4] text-sm tabular-nums focus:outline-none focus:border-[#0F5A41]"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-[#111816] mb-1">Deskripsi Produk</label>
            <textarea
              required
              rows={4}
              minLength={10}
              maxLength={1200}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Jelaskan detail produk, varian, ukuran, dan jadwal siap COD."
              className="w-full p-3.5 rounded-xl border border-[#E2E7E4] text-sm leading-relaxed focus:outline-none focus:border-[#0F5A41]"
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
              disabled={saving || processingImg}
              className="min-h-[44px] px-6 rounded-xl bg-[#0F5A41] text-white text-sm font-medium hover:bg-[#0A4330] disabled:opacity-50"
            >
              {saving ? 'Menyimpan...' : editing ? 'Simpan Perubahan' : 'Tayangkan Lapak'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
