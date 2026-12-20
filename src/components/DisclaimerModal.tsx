import React from 'react';
import {
  AlertTriangle,
  ExternalLink,
  Handshake,
  Lock,
  Scale,
  ShieldAlert,
  ShieldCheck,
  X,
} from 'lucide-react';

interface DisclaimerModalProps {
  onClose: () => void;
  onContactAdmin?: () => void;
}

const SECTIONS = [
  {
    icon: Handshake,
    title: '1. Tanggung Jawab Transaksi (Penjual & Pembeli)',
    points: [
      'Pengelola Web LAPUS SMKN 1 Bogor maupun Pengurus/Admin hanya bertindak sebagai penyedia media informasi, katalog, dan ruang silaturahmi usaha antar alumni.',
      'Segala transaksi yang terjadi antara Penjual dan Pembeli — termasuk kesepakatan harga, kualitas & keaslian barang/jasa, pembayaran, pengiriman, garansi, hingga potensi sengketa atau kerugian — sepenuhnya merupakan tanggung jawab pribadi masing-masing pihak.',
      'Kami mengimbau seluruh pengguna untuk selalu berhati-hati, memverifikasi identitas lawan transaksi, mengecek barang terlebih dahulu, serta mengutamakan metode COD (Bayar di Tempat) di area aman.',
    ],
  },
  {
    icon: ShieldAlert,
    title: '2. Etika Konten & Larangan Postingan',
    points: [
      'Setiap postingan produk/jasa, diskusi, komentar, foto, maupun update status dilarang keras mengandung unsur SARA (Suku, Agama, Ras, dan Antargolongan) atau ujaran kebencian.',
      'Dilarang mengunggah konten yang mengandung pornografi, asusila, kekerasan, kekerasan seksual, pelecehan, perundungan, maupun ancaman dalam bentuk apa pun.',
      'Dilarang memuat konten yang melanggar norma agama, kesusilaan, adat maupun budaya setempat.',
      'Dilarang menyebarkan hoaks, fitnah, pencemaran nama baik, spam berlebihan, atau informasi menyesatkan.',
    ],
  },
  {
    icon: AlertTriangle,
    title: '3. Produk, Jasa & Aktivitas Terlarang',
    points: [
      'Dilarang menjual atau mempromosikan barang/jasa ilegal, fiktif, tiruan yang menipu, obat/zat terlarang, senjata tajam/berbahaya, konten bajakan, maupun perjudian.',
      'Dilarang mempromosikan skema penipuan, investasi bodong, atau menyertakan tautan berbahaya/phishing (termasuk pada kolom Link Produk / Affiliate).',
    ],
  },
  {
    icon: Scale,
    title: '4. Hak Moderasi Pengelola & Pengurus',
    points: [
      'Pengelola maupun Pengurus/Admin berhak menurunkan, menyembunyikan, mengedit status, atau menghapus iklan, diskusi, komentar, dan update status tanpa pemberitahuan sebelumnya jika dinilai melanggar ketentuan atau merugikan komunitas.',
      'Pengguna yang melakukan pelanggaran berat atau berulang dapat dicabut status verifikasinya atau diblokir dari platform.',
      'Pelaporan terkait pelanggaran konten atau indikasi penipuan dapat disampaikan langsung kepada Admin melalui tombol WhatsApp Admin.',
    ],
  },
  {
    icon: Lock,
    title: '5. Privasi, Keamanan Akun & Tautan Eksternal',
    points: [
      'Jaga kerahasiaan data pribadi dan keuangan Anda. Jangan pernah membagikan kode OTP, PIN, kata sandi, atau data sensitif lainnya di forum publik maupun kolom komentar.',
      'Tautan eksternal (seperti link affiliate, toko online luar, atau website pribadi alumni) berada di luar kendali dan tanggung jawab Pengelola Web LAPUS SMKN 1 Bogor.',
    ],
  },
  {
    icon: ExternalLink,
    title: '6. Persetujuan & Pembaruan Ketentuan',
    points: [
      'Dengan mendaftar, mengakses, bertransaksi, atau memposting konten di LAPUS SMKN 1 Bogor, pengguna dianggap telah membaca, memahami, dan menyetujui seluruh isi Disclaimer ini.',
      'Pengelola berhak menyesuaikan atau memperbarui isi Disclaimer dan Ketentuan Penggunaan sewaktu-waktu demi menjaga kenyamanan dan keamanan keluarga besar alumni SMEA/SMKN 1 Bogor.',
    ],
  },
] as const;

export const DisclaimerModal: React.FC<DisclaimerModalProps> = ({
  onClose,
  onContactAdmin,
}) => {
  return (
    <div
      className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Disclaimer dan Ketentuan Penggunaan LAPUS SMKN 1 Bogor"
    >
      <div className="w-full sm:max-w-2xl max-h-[92vh] flex flex-col bg-white rounded-t-3xl sm:rounded-2xl overflow-hidden shadow-2xl border border-[#DCE3DE]">
        {/* Header */}
        <div className="bg-[#0B1F17] text-[#F6F2E7] px-5 py-4 flex items-center justify-between gap-3 border-b border-[#D4AF37]/25 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#D4AF37]/20 text-[#E2C158] flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-base sm:text-lg font-bold text-[#D4AF37] leading-tight">
                Disclaimer &amp; Ketentuan Penggunaan
              </h2>
              <p className="text-[11px] text-[#B7C8BF] truncate">
                LAPUS SMKN 1 Bogor — Pedoman Aman &amp; Nyaman Bersama
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-[#B7C8BF] hover:text-white hover:bg-[#18392B] transition-colors shrink-0"
            aria-label="Tutup Disclaimer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="overflow-y-auto px-5 py-5 space-y-4">
          <div className="rounded-xl bg-[#FEF9EC] border border-[#EED79A] p-3.5 text-xs text-[#7A5708] leading-relaxed">
            Mohon luangkan waktu sejenak untuk membaca ketentuan ini sebelum bertransaksi atau membuat postingan di <strong>LAPUS SMKN 1 Bogor</strong> agar seluruh alumni tetap aman, nyaman, dan saling menjaga nama baik almamater.
          </div>

          <div className="space-y-3.5">
            {SECTIONS.map(({ icon: Icon, title, points }) => (
              <section
                key={title}
                className="rounded-2xl bg-[#F8FAF8] border border-[#DCE3DE] p-4 space-y-2"
              >
                <div className="flex items-center gap-2">
                  <Icon className="w-4 h-4 text-[#0F3D2B] shrink-0" />
                  <h3 className="font-display text-sm font-bold text-[#10291F]">
                    {title}
                  </h3>
                </div>
                <ul className="space-y-1.5 pl-6 list-disc text-xs text-[#2A3F35] leading-relaxed">
                  {points.map((pt) => (
                    <li key={pt}>{pt}</li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 bg-[#F3F6F4] border-t border-[#DCE3DE] flex flex-wrap items-center justify-between gap-2.5 shrink-0">
          {onContactAdmin ? (
            <button
              type="button"
              onClick={() => {
                onClose();
                onContactAdmin();
              }}
              className="min-h-[40px] px-4 rounded-xl bg-white border border-[#CBD5CF] text-xs font-semibold text-[#0F3D2B] hover:border-[#0F3D2B] hover:bg-[#EEF5F1] transition-colors"
            >
              Laporkan ke Admin
            </button>
          ) : (
            <span />
          )}
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] px-5 rounded-xl bg-[#D4AF37] text-[#0B1F17] text-xs font-semibold hover:bg-[#E2C158] transition-colors"
          >
            Saya Mengerti
          </button>
        </div>
      </div>
    </div>
  );
};
