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
  SHIPPING_OPTIONS,
  type Listing,
  type ListingCategory,
  type ListingCondition,
  type PaymentMethod,
  type PublicProfile,
  type ShippingMethod,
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
  const [shippingMethods, setShippingMethods] = useState<ShippingMethod[]>(
    editing?.shippingMethods?.length ? editing.shippingMethods : ['COD'],
  );
  const [codArea, setCodArea] = useState(editing?.codArea || profile.cityArea || 'Kota Bogor');
  const [contactWa, setContactWa] = useState(editing?.contactWa || '');
  const [affiliateLink, setAffiliateLink] = useState(editing?.affiliateLink || '');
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

  const toggleShippingMethod = (method: ShippingMethod) => {
    setShippingMethods((prev) => {
      if (prev.includes(method)) {
        return prev.length > 1 ? prev.filter((m) => m !== method) : prev;
      }
      return [...prev, method];
    });
  };

  const isOnlyEmailShipping =
    shippingMethods.length === 1 && shippingMethods[0] === 'Via Email';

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
    if (shippingMethods.length === 0) {
      setErrorMsg('Pilih minimal 1 metode pengiriman.');
      return;
    }
    if (trimmedArea.length < 3) {
      setErrorMsg(
        isOnlyEmailShipping
          ? 'Isi keterangan pengiriman produk digital (mis. Kirim instan via Email).'
          : 'Sebutkan titik temu COD atau cakupan pengiriman.',
      );
      return;
    }
    if (cleanWa && (cleanWa.length < 8 || cleanWa.length > 20)) {
      setErrorMsg('Nomor WA usaha tidak valid (minimal 8 digit).');
      return;
    }
    const trimmedLink = affiliateLink.trim();
    if (trimmedLink && !/^https?:\/\/\S+$/i.test(trimmedLink)) {
      setErrorMsg('Link affiliate harus diawali http:// atau https:// (contoh: https://shopee.co.id/...).');
      return;
    }
    if (trimmedLink.length > 500) {
      setErrorMsg('Link affiliate maksimal 500 karakter.');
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
          shippingMethods,
          codArea: trimmedArea.slice(0, 100),
          contactWa: cleanWa,
          affiliateLink: trimmedLink,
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
          shippingMethods,
          codArea: trimmedArea.slice(0, 100),
          contactWa: cleanWa,
          affiliateLink: trimmedLink,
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
      className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-black/65 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={editing ? 'Edit postingan lapak' : 'Pasang produk/jasa baru'}
    >
      <div className="w-full sm:max-w-2xl max-h-[92vh] bg-white rounded-t-3xl sm:rounded-2xl overflow-hidden flex flex-col border border-[#DCE3DE] shadow-2xl">
        <div className="flex items-center justify-between px-5 py-4 bg-[#0B1F17] border-b border-[#D4AF37]/25 shrink-0">
          <div>
            <h2 className="font-display text-lg font-bold text-[#F6F2E7]">
              {editing ? 'Edit Postingan Lapak' : 'Pasang Produk/Jasa Baru'}
            </h2>
            <p className="text-xs text-[#B7C8BF]">
              Maksimal 3 foto per iklan · Gunakan kolase jika varian produk banyak.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#B7C8BF] hover:bg-[#18392B]"
            aria-label="Tutup form"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto flex-1 p-5 sm:p-6 space-y-4 bg-white">
          {errorMsg && (
            <div className="p-3 rounded-xl bg-[#FEF2F2] text-[#991B1B] border border-[#FECACA] text-xs">{errorMsg}</div>
          )}

          {/* Photo uploader + Auto Collage Builder */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-sm font-semibold text-[#10291F]">
                Foto Produk ({photos.length}/3)
              </label>
              <span className="text-xs text-[#53685E]">Dilarang foto fiktif</span>
            </div>

            <div className="grid grid-cols-3 gap-3">
              {photos.map((src, i) => (
                <div
                  key={i}
                  className="relative aspect-[4/3] rounded-xl overflow-hidden border border-[#DCE3DE] bg-[#F3F6F4]"
                >
                  <img src={src} alt={`Preview ${i + 1}`} className="w-full h-full object-cover" />
                  <button
                    type="button"
                    onClick={() => removePhoto(i)}
                    className="absolute top-1.5 right-1.5 min-h-[30px] min-w-[30px] rounded-full bg-black/75 text-white flex items-center justify-center"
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
                  className="aspect-[4/3] rounded-xl border border-dashed border-[#8CA396] bg-[#F5F7F5] hover:bg-[#EAF0EC] flex flex-col items-center justify-center text-[#354B41] transition-colors"
                >
                  <ImagePlus className="w-5 h-5 mb-1 text-[#0F3D2B]" />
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
                className="mt-2.5 inline-flex items-center gap-2 min-h-[40px] px-3.5 py-2 rounded-lg border border-[#CBD5CF] bg-[#F5F7F5] text-xs font-medium text-[#0F3D2B] hover:bg-[#EEF5F1] transition-colors"
              >
                <Grid2X2 className="w-4 h-4 text-[#8C6B14]" />
                Buat 1 Foto Kolase Otomatis (pilih 2–4 foto)
              </button>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-[#10291F] mb-1">Judul Produk / Jasa</label>
            <input
              type="text"
              required
              minLength={4}
              maxLength={90}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Contoh: Lapis Talas Keju Fresh Bogor"
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-white border border-[#CBD5CF] text-[#10291F] placeholder:text-[#72847B] text-sm focus:outline-none focus:border-[#0F3D2B]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-sm font-medium text-[#10291F] mb-1">Harga (Rp)</label>
              <input
                type="number"
                required
                min={0}
                max={500000000}
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                placeholder="45000"
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-white border border-[#CBD5CF] text-[#10291F] placeholder:text-[#72847B] text-sm tabular-nums focus:outline-none focus:border-[#0F3D2B]"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-[#10291F] mb-1">Kategori</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as ListingCategory)}
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-white border border-[#CBD5CF] text-[#10291F] text-sm focus:outline-none focus:border-[#0F3D2B]"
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
              <label className="block text-sm font-medium text-[#10291F] mb-1">Kondisi</label>
              <select
                value={condition}
                onChange={(e) => setCondition(e.target.value as ListingCondition)}
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-white border border-[#CBD5CF] text-[#10291F] text-sm focus:outline-none focus:border-[#0F3D2B]"
              >
                {CONDITION_OPTIONS.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-[#10291F] mb-1">Metode Pembayaran</label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-white border border-[#CBD5CF] text-[#10291F] text-sm focus:outline-none focus:border-[#0F3D2B]"
              >
                {PAYMENT_OPTIONS.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-[#10291F] mb-1.5">
              Metode Pengiriman <span className="text-xs font-normal text-[#53685E]">(bisa pilih lebih dari 1)</span>
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {SHIPPING_OPTIONS.map((method) => {
                const active = shippingMethods.includes(method);
                return (
                  <button
                    key={method}
                    type="button"
                    onClick={() => toggleShippingMethod(method)}
                    aria-pressed={active}
                    className={`min-h-[42px] px-3 rounded-xl border text-xs font-medium transition-colors flex items-center justify-center gap-2 ${
                      active
                        ? 'bg-[#EEF5F1] border-[#0F3D2B] text-[#0F3D2B] font-semibold'
                        : 'bg-white border-[#CBD5CF] text-[#4F6359] hover:border-[#0F3D2B]/50'
                    }`}
                  >
                    <span
                      className={`w-3.5 h-3.5 rounded-[4px] border flex items-center justify-center text-[10px] leading-none ${
                        active
                          ? 'bg-[#0F3D2B] border-[#0F3D2B] text-white font-bold'
                          : 'border-[#8CA396]'
                      }`}
                    >
                      {active ? '✓' : ''}
                    </span>
                    <span>{method}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-sm font-medium text-[#10291F] mb-1">
                {isOnlyEmailShipping ? 'Info Pengiriman Digital' : 'Area COD / Cakupan Kirim'}
              </label>
              <input
                type="text"
                required
                maxLength={100}
                value={codArea}
                onChange={(e) => setCodArea(e.target.value)}
                placeholder={
                  isOnlyEmailShipping
                    ? 'Contoh: Kirim link/file via Email maks. 1x24 jam'
                    : 'Stasiun Bogor / Seluruh Indonesia'
                }
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-white border border-[#CBD5CF] text-[#10291F] placeholder:text-[#72847B] text-sm focus:outline-none focus:border-[#0F3D2B]"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-[#10291F] mb-1">
                No. WA Usaha (opsional)
              </label>
              <input
                type="tel"
                maxLength={20}
                value={contactWa}
                onChange={(e) => setContactWa(e.target.value)}
                placeholder="Kosongkan jika lewat WA Admin"
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-white border border-[#CBD5CF] text-[#10291F] placeholder:text-[#72847B] text-sm tabular-nums focus:outline-none focus:border-[#0F3D2B]"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-[#10291F] mb-1">
              Link Produk / Affiliate <span className="text-xs font-normal text-[#53685E]">(opsional)</span>
            </label>
            <input
              type="url"
              maxLength={500}
              value={affiliateLink}
              onChange={(e) => setAffiliateLink(e.target.value)}
              placeholder="https://shopee.co.id/... atau link produk affiliate"
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-white border border-[#CBD5CF] text-[#10291F] placeholder:text-[#72847B] text-sm focus:outline-none focus:border-[#0F3D2B]"
            />
            <p className="mt-1 text-[11px] text-[#53685E]">
              Isi jika menjual produk affiliate agar pembeli bisa langsung membuka tautan produk.
            </p>
          </div>

          <div>
            <label className="block text-sm font-medium text-[#10291F] mb-1">Deskripsi Produk</label>
            <textarea
              required
              rows={4}
              minLength={10}
              maxLength={1200}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Jelaskan detail produk, varian, ukuran, dan jadwal siap COD atau pengiriman."
              className="w-full p-3.5 rounded-xl bg-white border border-[#CBD5CF] text-[#10291F] placeholder:text-[#72847B] text-sm leading-relaxed focus:outline-none focus:border-[#0F3D2B]"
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
              disabled={saving || processingImg}
              className="min-h-[44px] px-6 rounded-xl bg-[#D4AF37] text-[#0B1F17] font-semibold text-sm hover:bg-[#E2C158] disabled:opacity-50"
            >
              {saving ? 'Menyimpan...' : editing ? 'Simpan Perubahan' : 'Tayangkan Lapak'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
