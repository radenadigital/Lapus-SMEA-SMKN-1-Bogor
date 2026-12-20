import React, { useState } from 'react';
import { Download, Smartphone, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC<{ variant?: 'compact' | 'banner' }> = ({
  variant = 'compact',
}) => {
  const { isInstallable, isInstalled, isIOS, isAndroid, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
    } else {
      setShowGuide(true);
    }
  };

  return (
    <>
      {variant === 'banner' ? (
        <button
          type="button"
          onClick={handleClick}
          className="inline-flex items-center justify-center gap-2 min-h-[46px] px-5 py-2.5 rounded-xl border border-[#D4AF37]/45 bg-[#122D22] text-sm font-medium text-[#F6F2E7] hover:bg-[#18392B] hover:border-[#D4AF37] transition-colors whitespace-nowrap shrink-0"
        >
          <Smartphone className="w-4 h-4 text-[#D4AF37]" />
          {isInstallable ? 'Pasang Aplikasi Android' : 'Panduan Aplikasi HP'}
        </button>
      ) : (
        <button
          type="button"
          onClick={handleClick}
          className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-lg border border-[#D4AF37]/45 bg-[#122D22] text-xs font-medium text-[#F6F2E7] hover:bg-[#18392B] transition-colors whitespace-nowrap shrink-0"
        >
          <Download className="w-3.5 h-3.5 text-[#D4AF37]" />
          {isInstallable ? 'Pasang App' : 'Versi HP'}
        </button>
      )}

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Panduan pasang aplikasi LAPUS"
        >
          <div className="w-full sm:max-w-md bg-[#122D22] rounded-t-3xl sm:rounded-2xl p-6 border border-[#244F3C]">
            <div className="w-10 h-1 bg-[#2C5E48] rounded-full mx-auto mb-4 sm:hidden" />
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="font-display text-lg font-bold text-[#F6F2E7]">
                  Pasang LAPUS di Layar Utama HP
                </h3>
                <p className="mt-1 text-sm text-[#B7C8BF]">
                  Akses cepat seperti aplikasi Android tanpa perlu unduh file APK.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#B7C8BF] hover:bg-[#18392B]"
                aria-label="Tutup panduan"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="mt-5 space-y-4 text-sm text-[#F6F2E7]">
              <div className={`p-4 rounded-xl border ${!isIOS ? 'border-[#D4AF37] bg-[#18392B]' : 'border-[#244F3C] bg-[#0B1F17]'}`}>
                <p className="font-semibold text-[#F2D88A]">
                  Android (Google Chrome){isAndroid ? ' — Perangkat Anda' : ''}
                </p>
                <ol className="mt-2 list-decimal list-inside space-y-1 text-[#B7C8BF]">
                  <li>Tekan tombol menu titik tiga (⋮) di kanan atas Chrome.</li>
                  <li>Pilih <strong className="text-[#F6F2E7]">Tambahkan ke layar utama</strong> atau <strong className="text-[#F6F2E7]">Instal aplikasi</strong>.</li>
                  <li>Ikon LAPUS SMKN 1 Bogor langsung muncul di menu aplikasi HP Anda.</li>
                </ol>
              </div>

              <div className={`p-4 rounded-xl border ${isIOS ? 'border-[#D4AF37] bg-[#18392B]' : 'border-[#244F3C] bg-[#0B1F17]'}`}>
                <p className="font-semibold text-[#F2D88A]">
                  iPhone / iPad (Safari){isIOS ? ' — Perangkat Anda' : ''}
                </p>
                <ol className="mt-2 list-decimal list-inside space-y-1 text-[#B7C8BF]">
                  <li>Ketuk tombol <strong className="text-[#F6F2E7]">Bagikan (Share)</strong> di bar bawah Safari.</li>
                  <li>Pilih <strong className="text-[#F6F2E7]">Tambahkan ke Layar Utama</strong>.</li>
                  <li>Ketuk <strong className="text-[#F6F2E7]">Tambah</strong> untuk menyelesaikan.</li>
                </ol>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-6 w-full min-h-[44px] rounded-xl bg-[#D4AF37] text-[#0B1F17] text-sm font-semibold hover:bg-[#E2C158] transition-colors"
            >
              Mengerti
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-20 left-4 lg:bottom-6 lg:left-6 z-40 flex items-center gap-2 rounded-xl bg-[#18392B] border border-[#D4AF37]/60 px-4 py-2.5 text-xs font-medium text-[#F6F2E7] shadow-lg"
    >
      <WifiOff className="w-4 h-4 shrink-0 text-[#D4AF37]" />
      <span>Mode offline — menampilkan data tersimpan.</span>
    </div>
  );
};
