import React, { useEffect, useState } from 'react';
import {
  collection,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { MessageCircle, X } from 'lucide-react';
import { db, getFriendlyErrorMessage } from '../lib/firebase';
import { buildWaLink, formatRelativeTime, formatRupiah } from '../lib/format';
import type { CodInquiry, InquiryStatus } from '../types/lapus';

interface MyOrdersDrawerProps {
  userUid: string;
  onClose: () => void;
}

const STATUS_LABEL: Record<InquiryStatus, string> = {
  diajukan: 'Menunggu konfirmasi',
  diproses: 'COD diproses',
  selesai: 'Selesai',
  batal: 'Dibatalkan',
};

export const MyOrdersDrawer: React.FC<MyOrdersDrawerProps> = ({ userUid, onClose }) => {
  const [tab, setTab] = useState<'pembelian' | 'penjualan'>('pembelian');
  const [orders, setOrders] = useState<CodInquiry[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadOrders = async (mode: 'pembelian' | 'penjualan') => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const field = mode === 'pembelian' ? 'buyerUid' : 'sellerUid';
      const q = query(
        collection(db, 'cod_inquiries'),
        where(field, '==', userUid),
        orderBy('createdAt', 'desc'),
        limit(30),
      );
      const snap = await getDocs(q);
      setOrders(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CodInquiry, 'id'>) })));
    } catch (err) {
      setErrorMsg(getFriendlyErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOrders(tab);
  }, [tab, userUid]);

  const updateStatus = async (order: CodInquiry, status: InquiryStatus) => {
    try {
      await updateDoc(doc(db, 'cod_inquiries', order.id), {
        status,
        updatedAt: serverTimestamp(),
      });
      setOrders((prev) => prev.map((o) => (o.id === order.id ? { ...o, status } : o)));
    } catch (err) {
      setErrorMsg(getFriendlyErrorMessage(err));
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/68 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Daftar pengajuan COD"
    >
      <div className="w-full max-w-lg bg-[#122D22] h-full flex flex-col border-l border-[#244F3C]">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#244F3C]">
          <h2 className="font-display text-lg font-bold text-[#F6F2E7]">Pengajuan COD</h2>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#B7C8BF] hover:bg-[#18392B]"
            aria-label="Tutup daftar COD"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-5 pt-4">
          <div className="flex items-center gap-1 p-1 bg-[#18392B] rounded-xl">
            <button
              type="button"
              onClick={() => setTab('pembelian')}
              className={`flex-1 min-h-[40px] rounded-lg text-xs font-medium transition-colors ${
                tab === 'pembelian' ? 'bg-[#D4AF37] text-[#0B1F17] font-semibold shadow-sm' : 'text-[#B7C8BF]'
              }`}
            >
              Pesanan Saya
            </button>
            <button
              type="button"
              onClick={() => setTab('penjualan')}
              className={`flex-1 min-h-[40px] rounded-lg text-xs font-medium transition-colors ${
                tab === 'penjualan' ? 'bg-[#D4AF37] text-[#0B1F17] font-semibold shadow-sm' : 'text-[#B7C8BF]'
              }`}
            >
              Pesanan Masuk
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-3">
          {errorMsg && (
            <div className="p-3 rounded-xl bg-[#351919] text-[#F9B4B4] border border-[#8F3A3A]/50 text-xs">{errorMsg}</div>
          )}
          {loading ? (
            <p className="text-sm text-[#B7C8BF]">Memuat transaksi...</p>
          ) : orders.length === 0 ? (
            <div className="p-8 rounded-2xl bg-[#0B1F17] border border-[#244F3C] text-center">
              <p className="text-sm font-medium text-[#F6F2E7]">Belum ada pengajuan COD</p>
              <p className="mt-1 text-xs text-[#B7C8BF]">
                Semua permintaan bayar di tempat akan tercatat rapi di sini.
              </p>
            </div>
          ) : (
            orders.map((order) => (
              <div
                key={order.id}
                className="rounded-2xl border border-[#244F3C] p-4 bg-[#122D22] space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="font-display text-sm font-semibold text-[#F6F2E7] truncate">
                      {order.listingTitle}
                    </h3>
                    <p className="text-xs text-[#B7C8BF] tabular-nums">
                      {order.quantity}x · {formatRupiah(order.listingPrice * order.quantity)} ·{' '}
                      {formatRelativeTime(order.createdAt)}
                    </p>
                  </div>
                  <span
                    className={`text-xs font-medium shrink-0 ${
                      order.status === 'selesai'
                        ? 'text-[#E2C158]'
                        : order.status === 'batal'
                          ? 'text-[#F9A8A8]'
                          : 'text-[#F2D88A]'
                    }`}
                  >
                    {STATUS_LABEL[order.status]}
                  </span>
                </div>

                <p className="text-xs text-[#B7C8BF]">
                  {tab === 'pembelian' ? `Penjual: ${order.sellerName}` : `Pembeli: ${order.buyerName}`} ·{' '}
                  {order.shippingMethod ? `${order.shippingMethod} · ` : ''}
                  {order.shippingMethod === 'Via Email'
                    ? 'Email'
                    : order.shippingMethod === 'Jasa Pengiriman'
                      ? 'Tujuan'
                      : 'Titik COD'}
                  : {order.meetingPoint}
                </p>
                {order.note && <p className="text-xs text-[#F6F2E7]">Catatan: {order.note}</p>}

                <div className="pt-2 flex flex-wrap gap-2">
                  {tab === 'penjualan' && (
                    <a
                      href={buildWaLink(
                        order.buyerWa,
                        `Halo ${order.buyerName}, terkait pesanan "${order.listingTitle}" (${order.quantity}x) di LAPUS SMKN 1 Bogor${order.shippingMethod ? ` via ${order.shippingMethod}` : ''} (${order.meetingPoint}).`,
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-lg bg-transparent border border-[#244F3C] text-xs font-medium text-[#E2C158] hover:bg-[#18392B]"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      WA Pembeli
                    </a>
                  )}
                  {tab === 'penjualan' && order.status === 'diajukan' && (
                    <button
                      type="button"
                      onClick={() => updateStatus(order, 'diproses')}
                      className="min-h-[36px] px-3 rounded-lg bg-[#D4AF37] text-[#0B1F17] font-semibold text-xs font-medium"
                    >
                      Proses COD
                    </button>
                  )}
                  {tab === 'penjualan' && (order.status === 'diajukan' || order.status === 'diproses') && (
                    <button
                      type="button"
                      onClick={() => updateStatus(order, 'selesai')}
                      className="min-h-[36px] px-3 rounded-lg border border-[#D4AF37] text-[#E2C158] text-xs font-medium"
                    >
                      Tandai Selesai
                    </button>
                  )}
                  {tab === 'pembelian' && order.status === 'diajukan' && (
                    <button
                      type="button"
                      onClick={() => updateStatus(order, 'batal')}
                      className="min-h-[36px] px-3 rounded-lg border border-[#244F3C] text-[#F9A8A8] text-xs font-medium"
                    >
                      Batalkan
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
