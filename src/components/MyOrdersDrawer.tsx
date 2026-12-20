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
      className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Daftar pengajuan COD"
    >
      <div className="w-full max-w-lg bg-white h-full flex flex-col border-l border-[#E2E7E4]">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#E2E7E4]">
          <h2 className="font-display text-lg font-bold text-[#111816]">Pengajuan COD</h2>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#56635E] hover:bg-[#EFF2F0]"
            aria-label="Tutup daftar COD"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-5 pt-4">
          <div className="flex items-center gap-1 p-1 bg-[#EFF2F0] rounded-xl">
            <button
              type="button"
              onClick={() => setTab('pembelian')}
              className={`flex-1 min-h-[40px] rounded-lg text-xs font-medium transition-colors ${
                tab === 'pembelian' ? 'bg-white text-[#111816] shadow-sm' : 'text-[#56635E]'
              }`}
            >
              Pesanan Saya
            </button>
            <button
              type="button"
              onClick={() => setTab('penjualan')}
              className={`flex-1 min-h-[40px] rounded-lg text-xs font-medium transition-colors ${
                tab === 'penjualan' ? 'bg-white text-[#111816] shadow-sm' : 'text-[#56635E]'
              }`}
            >
              Pesanan Masuk
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-3">
          {errorMsg && (
            <div className="p-3 rounded-xl bg-[#FDECEC] text-[#8F1D1D] text-xs">{errorMsg}</div>
          )}
          {loading ? (
            <p className="text-sm text-[#56635E]">Memuat transaksi...</p>
          ) : orders.length === 0 ? (
            <div className="p-8 rounded-2xl bg-[#F7F8F7] border border-[#E2E7E4] text-center">
              <p className="text-sm font-medium text-[#111816]">Belum ada pengajuan COD</p>
              <p className="mt-1 text-xs text-[#56635E]">
                Semua permintaan bayar di tempat akan tercatat rapi di sini.
              </p>
            </div>
          ) : (
            orders.map((order) => (
              <div
                key={order.id}
                className="rounded-2xl border border-[#E2E7E4] p-4 bg-white space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="font-display text-sm font-semibold text-[#111816] truncate">
                      {order.listingTitle}
                    </h3>
                    <p className="text-xs text-[#56635E] tabular-nums">
                      {order.quantity}x · {formatRupiah(order.listingPrice * order.quantity)} ·{' '}
                      {formatRelativeTime(order.createdAt)}
                    </p>
                  </div>
                  <span
                    className={`text-xs font-medium shrink-0 ${
                      order.status === 'selesai'
                        ? 'text-[#0F5A41]'
                        : order.status === 'batal'
                          ? 'text-[#8F1D1D]'
                          : 'text-[#8A4B00]'
                    }`}
                  >
                    {STATUS_LABEL[order.status]}
                  </span>
                </div>

                <p className="text-xs text-[#56635E]">
                  {tab === 'pembelian' ? `Penjual: ${order.sellerName}` : `Pembeli: ${order.buyerName}`} ·{' '}
                  Titik COD: {order.meetingPoint}
                </p>
                {order.note && <p className="text-xs text-[#111816]">Catatan: {order.note}</p>}

                <div className="pt-2 flex flex-wrap gap-2">
                  {tab === 'penjualan' && (
                    <a
                      href={buildWaLink(
                        order.buyerWa,
                        `Halo ${order.buyerName}, terkait pesanan COD "${order.listingTitle}" (${order.quantity}x) di LAPUS SMKN 1 Bogor, titik temu ${order.meetingPoint}.`,
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-lg border border-[#E2E7E4] text-xs font-medium text-[#0F5A41] hover:bg-[#EAF3EF]"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      WA Pembeli
                    </a>
                  )}
                  {tab === 'penjualan' && order.status === 'diajukan' && (
                    <button
                      type="button"
                      onClick={() => updateStatus(order, 'diproses')}
                      className="min-h-[36px] px-3 rounded-lg bg-[#0F5A41] text-white text-xs font-medium"
                    >
                      Proses COD
                    </button>
                  )}
                  {tab === 'penjualan' && (order.status === 'diajukan' || order.status === 'diproses') && (
                    <button
                      type="button"
                      onClick={() => updateStatus(order, 'selesai')}
                      className="min-h-[36px] px-3 rounded-lg border border-[#0F5A41] text-[#0F5A41] text-xs font-medium"
                    >
                      Tandai Selesai
                    </button>
                  )}
                  {tab === 'pembelian' && order.status === 'diajukan' && (
                    <button
                      type="button"
                      onClick={() => updateStatus(order, 'batal')}
                      className="min-h-[36px] px-3 rounded-lg border border-[#E2E7E4] text-[#8F1D1D] text-xs font-medium"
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
