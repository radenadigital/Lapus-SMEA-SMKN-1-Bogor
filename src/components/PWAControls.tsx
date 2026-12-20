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
          className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 rounded-xl border border-[#E2E7E4] bg-white text-sm font-medium text-[#111816] hover:bg-[#EFF2F0] transition-colors whitespace-nowrap shrink-0"
        >
          <Smartphone className="w-4 h-4 text-[#0F5A41]" />
          {isInstallable ? 'Pasang Aplikasi Android' : 'Panduan Aplikasi HP'}
        </button>
      ) : (
        <button
          type="button"
          onClick={handleClick}
          className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-lg border border-[#E2E7E4] bg-white text-xs font-medium text-[#111816] hover:bg-[#EFF2F0] transition-colors whitespace-nowrap shrink-0"
        >
          <Download className="w-3.5 h-3.5 text-[#0F5A41]" />
          {isInstallable ? 'Pasang App' : 'Versi HP'}
        </button>
      )}

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-sm p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Panduan pasang aplikasi LAPUS"
        >
          <div className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-2xl p-6 border border-[#E2E7E4]">
            <div className="w-10 h-1 bg-[#D4DCD7] rounded-full mx-auto mb-4 sm:hidden" />
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="font-display text-lg font-bold text-[#111816]">
                  Pasang LAPUS di Layar Utama HP
                </h3>
                <p className="mt-1 text-sm text-[#56635E]">
                  Akses cepat seperti aplikasi Android tanpa perlu unduh file APK.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#56635E] hover:bg-[#EFF2F0]"
                aria-label="Tutup panduan"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="mt-5 space-y-4 text-sm text-[#111816]">
              <div className={`p-4 rounded-xl border ${!isIOS ? 'border-[#0F5A41] bg-[#EAF3EF]' : 'border-[#E2E7E4] bg-[#F7F8F7]'}`}>
                <p className="font-semibold">
                  Android (Google Chrome){isAndroid ? ' — Perangkat Anda' : ''}
                </p>
                <ol className="mt-2 list-decimal list-inside space-y-1 text-[#56635E]">
                  <li>Tekan tombol menu titik tiga (⋮) di kanan atas Chrome.</li>
                  <li>Pilih <strong className="text-[#111816]">Tambahkan ke layar utama</strong> atau <strong className="text-[#111816]">Instal aplikasi</strong>.</li>
                  <li>Ikon LAPUS Bogor langsung muncul di menu aplikasi HP Anda.</li>
                </ol>
              </div>

              <div className={`p-4 rounded-xl border ${isIOS ? 'border-[#0F5A41] bg-[#EAF3EF]' : 'border-[#E2E7E4] bg-[#F7F8F7]'}`}>
                <p className="font-semibold">
                  iPhone / iPad (Safari){isIOS ? ' — Perangkat Anda' : ''}
                </p>
                <ol className="mt-2 list-decimal list-inside space-y-1 text-[#56635E]">
                  <li>Ketuk tombol <strong className="text-[#111816]">Bagikan (Share)</strong> di bar bawah Safari.</li>
                  <li>Pilih <strong className="text-[#111816]">Tambahkan ke Layar Utama</strong>.</li>
                  <li>Ketuk <strong className="text-[#111816]">Tambah</strong> untuk menyelesaikan.</li>
                </ol>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-6 w-full min-h-[44px] rounded-xl bg-[#0F5A41] text-white text-sm font-medium hover:bg-[#0A4330] transition-colors"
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
      className="fixed bottom-20 left-4 lg:bottom-6 lg:left-6 z-40 flex items-center gap-2 rounded-xl bg-[#111816] px-4 py-2.5 text-xs font-medium text-white shadow-lg"
    >
      <WifiOff className="w-4 h-4 shrink-0 text-[#F5B742]" />
      <span>Mode offline — menampilkan data tersimpan.</span>
    </div>
  );
};
