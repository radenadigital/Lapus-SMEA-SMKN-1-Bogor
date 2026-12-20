import React from 'react';
import { RefreshCw } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    let readable = 'Terjadi gangguan sementara saat memuat halaman.';
    try {
      const parsed = JSON.parse(error.message);
      if (parsed?.error) {
        readable = String(parsed.error).includes('Quota')
          ? 'Kuota harian database tercapai. Coba kembali besok.'
          : 'Akses data terhalang atau koneksi terputus.';
      }
    } catch {
      if (error.message) readable = error.message;
    }
    return { hasError: true, message: readable };
  }

  componentDidCatch(error: Error) {
    console.error('ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#0B1F17] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-[#122D22] border border-[#244F3C] rounded-2xl p-8 text-center">
            <h1 className="font-display text-xl font-bold text-[#F6F2E7]">
              Halaman mengalami gangguan
            </h1>
            <p className="mt-2 text-sm text-[#B7C8BF] leading-relaxed">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-6 inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-[#D4AF37] text-[#0B1F17] text-sm font-semibold hover:bg-[#E2C158] transition-colors whitespace-nowrap"
            >
              <RefreshCw className="w-4 h-4" />
              Muat Ulang
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
