import React, { useRef, useState } from 'react';
import { addDoc, collection, doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { Grid2X2, ImagePlus, Plus, Trash2, X } from 'lucide-react';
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
  UNIT_OPTIONS,
  type Listing,
  type ListingCategory,
  type ListingCondition,
  type ListingVariant,
  type PaymentMethod,
  type PublicProfile,
  type ShippingMethod,
} from '../types/lapus';
import { RichTextEditor } from './RichTextEditor';

type VariantDraft = { name: string; unit: string; price: string };

interface CreateListingModalProps {
  profile: PublicProfile;
  editing?: Listing | null;
  onClose: () => void;
  onSaved: (updatedListing?: Listing) => void | Promise<void>;
  onOpenDisclaimer?: () => void;
}

export const CreateListingModal: React.FC<CreateListingModalProps> = ({
  profile,
  editing,
  onClose,
  onSaved,
  onOpenDisclaimer,
}) => {
  const [title, setTitle] = useState(editing?.title || '');
  const [price, setPrice] = useState(editing ? String(editing.price) : '');
  const initialUnit = editing?.unit || 'pcs';
  const isPresetUnit = UNIT_OPTIONS.includes(initialUnit as (typeof UNIT_OPTIONS)[number]) && initialUnit !== 'lainnya';
  const [unit, setUnit] = useState<string>(isPresetUnit ? initialUnit : 'lainnya');
  const [customUnit, setCustomUnit] = useState<string>(
    isPresetUnit ? '' : initialUnit === 'lainnya' ? '' : initialUnit,
  );
  const [variants, setVariants] = useState<VariantDraft[]>(
    editing?.variants?.map((v) => ({
      name: v.name,
      unit: v.unit,
      price: String(v.price),
    })) || [],
  );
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
  const formScrollRef = useRef<HTMLFormElement>(null);

  const reportError = (msg: string) => {
    setErrorMsg(msg);
    window.requestAnimationFrame(() => {
      formScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
    });
  };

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

  const resolvedUnit = (unit === 'lainnya' ? customUnit.trim() : unit).slice(0, 24) || 'pcs';

  const addVariantRow = () => {
    if (variants.length >= 8) return;
    setVariants((prev) => [
      ...prev,
      { name: '', unit: resolvedUnit, price: price || '' },
    ]);
  };

  const updateVariantRow = (index: number, patch: Partial<VariantDraft>) => {
    setVariants((prev) =>
      prev.map((row, idx) => (idx === index ? { ...row, ...patch } : row)),
    );
  };

  const removeVariantRow = (index: number) => {
    setVariants((prev) => prev.filter((_, idx) => idx !== index));
  };

  const isOnlyEmailShipping =
    shippingMethods.length === 1 && shippingMethods[0] === 'Via Email';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const trimmedTitle = title.trim();
    const trimmedDesc = description.trim();
    const trimmedArea = codArea.trim();
    const cleanWa = contactWa.trim() ? normalizeWhatsapp(contactWa) : '';

    if (trimmedTitle.length < 4 || trimmedTitle.length > 90) {
      reportError('Judul produk wajib 4–90 karakter.');
      return;
    }

    const baseUnit = unit === 'lainnya' ? customUnit.trim() : unit;
    if (baseUnit.length < 1 || baseUnit.length > 24) {
      reportError('Isi nama satuan produk (contoh: pcs, kg, box, liter).');
      return;
    }

    // Parse & validate optional variant rows
    const cleanedVariants: ListingVariant[] = [];
    for (const row of variants) {
      const vName = row.name.trim();
      const vUnit = row.unit.trim() || baseUnit;
      const vPrice = Number(row.price.replace(/\D/g, ''));
      if (!vName && !row.price.trim()) continue;
      if (vName.length < 1 || vName.length > 50) {
        reportError('Nama varian/jenis wajib diisi (1–50 karakter).');
        return;
      }
      if (vUnit.length < 1 || vUnit.length > 24) {
        reportError('Satuan varian tidak valid.');
        return;
      }
      if (row.price.trim() === '' || Number.isNaN(vPrice) || vPrice < 0 || vPrice > 500000000) {
        reportError(`Harga untuk varian "${vName}" tidak valid.`);
        return;
      }
      cleanedVariants.push({ name: vName, unit: vUnit, price: vPrice });
    }

    let numericPrice = Number(price.replace(/\D/g, ''));
    let primaryUnit = baseUnit.slice(0, 24);
    if (cleanedVariants.length > 0) {
      const cheapest = cleanedVariants.reduce((min, v) => (v.price < min.price ? v : min), cleanedVariants[0]);
      numericPrice = cheapest.price;
      primaryUnit = cheapest.unit;
    }

    if (Number.isNaN(numericPrice) || numericPrice < 0 || numericPrice > 500000000) {
      reportError('Harga tidak valid.');
      return;
    }
    if (trimmedDesc.length < 10 || trimmedDesc.length > 1200) {
      reportError('Deskripsi produk minimal 10 karakter (maksimal 1200 karakter).');
      return;
    }
    if (shippingMethods.length === 0) {
      reportError('Pilih minimal 1 metode pengiriman.');
      return;
    }
    if (trimmedArea.length < 3) {
      reportError(
        isOnlyEmailShipping
          ? 'Isi keterangan pengiriman produk digital (mis. Kirim instan via Email).'
          : 'Sebutkan titik temu COD atau cakupan pengiriman.',
      );
      return;
    }
    if (cleanWa && (cleanWa.length < 8 || cleanWa.length > 20)) {
      reportError('Nomor WA usaha tidak valid (minimal 8 digit).');
      return;
    }
    let normalizedLink = affiliateLink.trim();
    if (normalizedLink && !/^https?:\/\//i.test(normalizedLink)) {
      if (/^[a-zA-Z0-9-]+(\.[a-zA-Z0-9-]+)+(\/.*)?$/.test(normalizedLink)) {
        normalizedLink = `https://${normalizedLink}`;
      } else {
        reportError('Link affiliate harus diawali http:// atau https:// (contoh: https://shopee.co.id/...).');
        return;
      }
    }
    if (normalizedLink.length > 500) {
      reportError('Link affiliate maksimal 500 karakter.');
      return;
    }
    const trimmedLink = normalizedLink;
    if (photos.length < 1 || photos.length > 3) {
      reportError('Unggah minimal 1 foto dan maksimal 3 foto per iklan.');
      return;
    }

    setSaving(true);
    try {
      let updatedPayload: Listing | undefined;
      if (editing) {
        const patch = {
          title: trimmedTitle,
          description: trimmedDesc,
          price: numericPrice,
          unit: primaryUnit,
          variants: cleanedVariants,
          category,
          condition,
          paymentMethod,
          shippingMethods,
          codArea: trimmedArea.slice(0, 100),
          contactWa: cleanWa,
          affiliateLink: trimmedLink,
          photos: photos.slice(0, 3),
          isCollage,
        };
        await updateDoc(doc(db, 'listings', editing.id), {
          ...patch,
          updatedAt: serverTimestamp(),
        });
        updatedPayload = { ...editing, ...patch };
      } else {
        await addDoc(collection(db, 'listings'), {
          sellerUid: profile.uid,
          sellerName: profile.displayName.slice(0, 80),
          sellerAngkatan: profile.angkatan,
          sellerJurusan: profile.jurusan,
          title: trimmedTitle,
          description: trimmedDesc,
          price: numericPrice,
          unit: primaryUnit,
          variants: cleanedVariants,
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
      await onSaved(updatedPayload);
      onClose();
    } catch (err) {
      reportError(getFriendlyErrorMessage(err));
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

        <form
          ref={formScrollRef}
          onSubmit={handleSubmit}
          className="overflow-y-auto flex-1 p-5 sm:p-6 space-y-4 bg-white"
        >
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

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div>
              <label className="block text-sm font-medium text-[#10291F] mb-1">
                Harga (Rp / {resolvedUnit})
              </label>
              <input
                type="number"
                required={variants.length === 0}
                min={0}
                max={500000000}
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                placeholder="45000"
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-white border border-[#CBD5CF] text-[#10291F] placeholder:text-[#72847B] text-sm tabular-nums focus:outline-none focus:border-[#0F3D2B]"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-[#10291F] mb-1">Satuan</label>
              <select
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-white border border-[#CBD5CF] text-[#10291F] text-sm focus:outline-none focus:border-[#0F3D2B]"
              >
                {UNIT_OPTIONS.map((u) => (
                  <option key={u} value={u}>
                    {u === 'lainnya' ? 'Lainnya (Ketik Manual)' : u}
                  </option>
                ))}
              </select>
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

          {unit === 'lainnya' && (
            <div>
              <label className="block text-sm font-medium text-[#10291F] mb-1">
                Ketik Satuan Produk <span className="text-[#8C6B14]">*</span>
              </label>
              <input
                type="text"
                required
                minLength={1}
                maxLength={24}
                value={customUnit}
                onChange={(e) => setCustomUnit(e.target.value)}
                placeholder="Contoh: botol 250ml, ikat, karung, lembar"
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-white border border-[#CBD5CF] text-[#10291F] placeholder:text-[#72847B] text-sm focus:outline-none focus:border-[#0F3D2B]"
              />
            </div>
          )}

          {/* Optional Variant / Jenis with per-variant unit & price */}
          <div className="rounded-2xl bg-[#F5F7F5] border border-[#DCE3DE] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-sm font-medium text-[#10291F]">
                  Variant / Jenis <span className="text-xs font-normal text-[#53685E]">(opsional, maks. 8)</span>
                </p>
                <p className="text-[11px] text-[#53685E]">
                  Atur jenis/ukuran berbeda beserta satuan &amp; harganya masing-masing. Harga utama otomatis mengikuti varian termurah.
                </p>
              </div>
              {variants.length < 8 && (
                <button
                  type="button"
                  onClick={addVariantRow}
                  className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-lg bg-white border border-[#0F3D2B]/30 text-xs font-semibold text-[#0F3D2B] hover:bg-[#EEF5F1] whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Tambah Varian
                </button>
              )}
            </div>

            {variants.length > 0 && (
              <div className="space-y-2">
                {variants.map((row, idx) => (
                  <div
                    key={idx}
                    className="grid grid-cols-12 gap-2 items-center bg-white border border-[#DCE3DE] rounded-xl p-2.5"
                  >
                    <input
                      type="text"
                      maxLength={50}
                      value={row.name}
                      onChange={(e) => updateVariantRow(idx, { name: e.target.value })}
                      placeholder="Contoh: Keju / 1 Kg / XL"
                      aria-label={`Nama varian ${idx + 1}`}
                      className="col-span-12 sm:col-span-5 min-h-[38px] px-3 rounded-lg bg-white border border-[#CBD5CF] text-xs text-[#10291F] placeholder:text-[#72847B] focus:outline-none focus:border-[#0F3D2B]"
                    />
                    <select
                      value={
                        UNIT_OPTIONS.includes(row.unit as (typeof UNIT_OPTIONS)[number])
                          ? row.unit
                          : 'lainnya'
                      }
                      onChange={(e) =>
                        updateVariantRow(idx, {
                          unit: e.target.value === 'lainnya' ? resolvedUnit : e.target.value,
                        })
                      }
                      aria-label={`Satuan varian ${idx + 1}`}
                      className="col-span-5 sm:col-span-3 min-h-[38px] px-2 rounded-lg bg-white border border-[#CBD5CF] text-xs text-[#10291F] focus:outline-none focus:border-[#0F3D2B]"
                    >
                      {UNIT_OPTIONS.filter((u) => u !== 'lainnya').map((u) => (
                        <option key={u} value={u}>
                          {u}
                        </option>
                      ))}
                      {!UNIT_OPTIONS.includes(row.unit as (typeof UNIT_OPTIONS)[number]) && row.unit && (
                        <option value="lainnya">{row.unit}</option>
                      )}
                    </select>
                    <input
                      type="number"
                      min={0}
                      max={500000000}
                      value={row.price}
                      onChange={(e) => updateVariantRow(idx, { price: e.target.value })}
                      placeholder="Harga Rp"
                      aria-label={`Harga varian ${idx + 1}`}
                      className="col-span-5 sm:col-span-3 min-h-[38px] px-2.5 rounded-lg bg-white border border-[#CBD5CF] text-xs text-[#10291F] tabular-nums placeholder:text-[#72847B] focus:outline-none focus:border-[#0F3D2B]"
                    />
                    <button
                      type="button"
                      onClick={() => removeVariantRow(idx)}
                      aria-label={`Hapus varian ${idx + 1}`}
                      className="col-span-2 sm:col-span-1 min-h-[38px] flex items-center justify-center rounded-lg text-[#991B1B] hover:bg-[#FEF2F2]"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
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
                    : 'Contoh: Indonesia / Seluruh Indonesia / Stasiun Bogor'
                }
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-white border border-[#CBD5CF] text-[#10291F] placeholder:text-[#72847B] text-sm focus:outline-none focus:border-[#0F3D2B]"
              />
              {!isOnlyEmailShipping && (
                <p className="mt-1 text-[11px] text-[#53685E]">
                  Contoh:{' '}
                  {(['Indonesia', 'Seluruh Indonesia', 'Kota Bogor'] as const).map((preset, idx) => (
                    <React.Fragment key={preset}>
                      <button
                        type="button"
                        onClick={() => setCodArea(preset)}
                        className="font-medium text-[#0F3D2B] underline underline-offset-2 hover:text-[#8C6B14]"
                      >
                        {preset}
                      </button>
                      {idx < 2 ? ', ' : '.'}
                    </React.Fragment>
                  ))}
                </p>
              )}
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
              type="text"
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

          <RichTextEditor
            id="listing-description"
            label="Deskripsi Produk"
            required
            rows={5}
            minLength={10}
            maxLength={1200}
            value={description}
            onChange={setDescription}
            placeholder="Jelaskan detail produk, varian, ukuran, dan jadwal siap COD atau pengiriman."
          />

          {onOpenDisclaimer && (
            <p className="text-[11px] text-[#53685E] leading-relaxed bg-[#F8FAF8] border border-[#DCE3DE] rounded-xl px-3.5 py-2.5">
              Dengan menayangkan produk/jasa, Anda menyetujui{' '}
              <button
                type="button"
                onClick={onOpenDisclaimer}
                className="font-semibold text-[#0F3D2B] underline underline-offset-2 hover:text-[#8C6B14]"
              >
                Disclaimer &amp; Ketentuan LAPUS
              </button>{' '}
              (bebas SARA, pornografi, kekerasan, dan pelanggaran norma; transaksi menjadi tanggung jawab Penjual &amp; Pembeli).
            </p>
          )}

          {errorMsg && (
            <div className="p-3 rounded-xl bg-[#FEF2F2] text-[#991B1B] border border-[#FECACA] text-xs">
              {errorMsg}
            </div>
          )}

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
