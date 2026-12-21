import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { formatDateTimeId, formatRupiah } from './format';
import type { AppSettings, Listing, MemberPrivate } from '../types/lapus';

const FOREST_RGB: [number, number, number] = [11, 31, 23];
const GOLD_RGB: [number, number, number] = [212, 175, 55];
const DEEP_GREEN_RGB: [number, number, number] = [15, 61, 43];
const MUTED_RGB: [number, number, number] = [83, 104, 94];

function formatDateId(date: Date): string {
  return date.toLocaleString('id-ID', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function getFileStamp(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}${m}${d}`;
}

function statusLabel(status: MemberPrivate['verificationStatus']): string {
  if (status === 'verified') return 'Terverifikasi';
  if (status === 'rejected') return 'Ditolak / Revisi';
  return 'Menunggu';
}

function listingStatusLabel(status: Listing['status']): string {
  if (status === 'sold') return 'Terjual';
  if (status === 'removed') return 'Disembunyikan';
  return 'Aktif';
}

function drawBrandedHeader(doc: jsPDF, title: string, subtitle: string, settings: AppSettings): number {
  const pageWidth = doc.internal.pageSize.getWidth();
  doc.setFillColor(...FOREST_RGB);
  doc.rect(0, 0, pageWidth, 26, 'F');
  doc.setFillColor(...GOLD_RGB);
  doc.rect(0, 26, pageWidth, 1.5, 'F');

  doc.setTextColor(...GOLD_RGB);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text('LAPUS SMKN 1 Bogor', 14, 11);

  doc.setTextColor(246, 242, 231);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text('Lapak Usaha Alumni SMEA/SMKN 1 Bogor', 14, 17);

  doc.setTextColor(183, 200, 191);
  doc.setFontSize(8);
  doc.text(`Dicetak: ${formatDateId(new Date())}`, pageWidth - 14, 11, { align: 'right' });
  doc.text(settings.adminName || 'Admin LAPUS SMKN 1 Bogor', pageWidth - 14, 17, { align: 'right' });

  doc.setTextColor(...DEEP_GREEN_RGB);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text(title, 14, 36);

  doc.setTextColor(...MUTED_RGB);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text(subtitle, 14, 41.5);

  return 46;
}

function drawFooters(doc: jsPDF) {
  const pageCount = doc.getNumberOfPages();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  for (let i = 1; i <= pageCount; i += 1) {
    doc.setPage(i);
    doc.setDrawColor(220, 227, 222);
    doc.setLineWidth(0.3);
    doc.line(14, pageHeight - 12, pageWidth - 14, pageHeight - 12);

    doc.setTextColor(...MUTED_RGB);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.text('Powered By Radena Digital (mesindigital.web.id)', 14, pageHeight - 7);
    doc.text(`Halaman ${i} dari ${pageCount}`, pageWidth - 14, pageHeight - 7, { align: 'right' });
  }
}

function addAlumniTable(doc: jsPDF, members: MemberPrivate[], startY: number): number {
  autoTable(doc, {
    startY,
    head: [['No', 'Nama Lengkap / Panggilan', 'Angk.', 'Jurusan', 'Email', 'No. WA', 'Status', 'Waktu Daftar / Verifikasi', 'Catatan / Bukti']],
    body: members.map((m, idx) => [
      idx + 1,
      m.nickname ? `${m.fullName} (${m.nickname})` : m.fullName,
      m.angkatan,
      m.jurusan,
      m.contactEmail || m.email,
      m.whatsapp,
      statusLabel(m.verificationStatus),
      [
        m.createdAt ? `Daftar: ${formatDateTimeId(m.createdAt)}` : '',
        m.verificationStatus === 'verified' && (m.verifiedAt || m.updatedAt)
          ? `Verif: ${formatDateTimeId(m.verifiedAt || m.updatedAt)}`
          : '',
      ]
        .filter(Boolean)
        .join('\n') || '-',
      m.adminNote ? `${m.proofNote}\n[Admin: ${m.adminNote}]` : m.proofNote,
    ]),
    styles: {
      fontSize: 7,
      cellPadding: 2.2,
      textColor: [16, 41, 31],
      lineColor: [220, 227, 222],
      lineWidth: 0.2,
      valign: 'top',
    },
    headStyles: {
      fillColor: DEEP_GREEN_RGB,
      textColor: [246, 242, 231],
      fontStyle: 'bold',
      fontSize: 7,
    },
    alternateRowStyles: {
      fillColor: [245, 247, 245],
    },
    columnStyles: {
      0: { cellWidth: 8, halign: 'center' },
      1: { cellWidth: 36 },
      2: { cellWidth: 12, halign: 'center' },
      3: { cellWidth: 28 },
      4: { cellWidth: 36 },
      5: { cellWidth: 24 },
      6: { cellWidth: 21 },
      7: { cellWidth: 42 },
      8: { cellWidth: 'auto' },
    },
    margin: { left: 14, right: 14, bottom: 16 },
  });
  const docWithTable = doc as jsPDF & { lastAutoTable?: { finalY: number } };
  return docWithTable.lastAutoTable?.finalY ?? startY;
}

function addListingsTable(doc: jsPDF, listings: Listing[], startY: number): number {
  autoTable(doc, {
    startY,
    head: [['No', 'Produk / Jasa', 'Kategori', 'Harga', 'Pembayaran', 'Pengiriman', 'Penjual (Angk.)', 'Area COD / Info', 'Status']],
    body: listings.map((item, idx) => [
      idx + 1,
      item.title,
      item.category,
      `${formatRupiah(item.price)}${item.unit ? ` / ${item.unit}` : ''}${
        item.variants && item.variants.length > 0 ? `\n(${item.variants.length} varian)` : ''
      }`,
      item.paymentMethod,
      (item.shippingMethods && item.shippingMethods.length > 0 ? item.shippingMethods : ['COD']).join(', '),
      `${item.sellerName} (${item.sellerAngkatan})`,
      item.codArea,
      listingStatusLabel(item.status),
    ]),
    styles: {
      fontSize: 7.5,
      cellPadding: 2.5,
      textColor: [16, 41, 31],
      lineColor: [220, 227, 222],
      lineWidth: 0.2,
      valign: 'top',
    },
    headStyles: {
      fillColor: DEEP_GREEN_RGB,
      textColor: [246, 242, 231],
      fontStyle: 'bold',
      fontSize: 7.5,
    },
    alternateRowStyles: {
      fillColor: [245, 247, 245],
    },
    columnStyles: {
      0: { cellWidth: 9, halign: 'center' },
      1: { cellWidth: 44 },
      2: { cellWidth: 28 },
      3: { cellWidth: 24, halign: 'right' },
      4: { cellWidth: 30 },
      5: { cellWidth: 28 },
      6: { cellWidth: 36 },
      7: { cellWidth: 'auto' },
      8: { cellWidth: 20 },
    },
    margin: { left: 14, right: 14, bottom: 16 },
  });
  const docWithTable = doc as jsPDF & { lastAutoTable?: { finalY: number } };
  return docWithTable.lastAutoTable?.finalY ?? startY;
}

export function exportAlumniPdf(members: MemberPrivate[], settings: AppSettings) {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const verified = members.filter((m) => m.verificationStatus === 'verified').length;
  const pending = members.filter((m) => m.verificationStatus === 'pending').length;
  const rejected = members.filter((m) => m.verificationStatus === 'rejected').length;

  const y = drawBrandedHeader(
    doc,
    'Rekap Data Alumni',
    `Total: ${members.length} alumni · Terverifikasi: ${verified} · Menunggu: ${pending} · Ditolak/Revisi: ${rejected}`,
    settings,
  );
  addAlumniTable(doc, members, y);
  drawFooters(doc);
  doc.save(`LAPUS-Data-Alumni-${getFileStamp()}.pdf`);
}

export function exportListingsPdf(listings: Listing[], settings: AppSettings) {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const active = listings.filter((l) => l.status === 'active').length;
  const sold = listings.filter((l) => l.status === 'sold').length;
  const removed = listings.filter((l) => l.status === 'removed').length;

  const y = drawBrandedHeader(
    doc,
    'Rekap Data Lapak (Produk / Jasa)',
    `Total: ${listings.length} listing · Aktif: ${active} · Terjual: ${sold} · Disembunyikan: ${removed}`,
    settings,
  );
  addListingsTable(doc, listings, y);
  drawFooters(doc);
  doc.save(`LAPUS-Data-Lapak-${getFileStamp()}.pdf`);
}

export function exportCompleteReportPdf(
  members: MemberPrivate[],
  listings: Listing[],
  settings: AppSettings,
) {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const verified = members.filter((m) => m.verificationStatus === 'verified').length;
  const active = listings.filter((l) => l.status === 'active').length;

  const y1 = drawBrandedHeader(
    doc,
    'Laporan Lengkap Alumni & Lapak',
    `Alumni: ${members.length} (${verified} terverifikasi) · Produk/Jasa: ${listings.length} (${active} aktif)`,
    settings,
  );
  doc.setTextColor(...DEEP_GREEN_RGB);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('A. Data Alumni', 14, y1 + 1);
  addAlumniTable(doc, members, y1 + 4);

  doc.addPage('a4', 'landscape');
  const y2 = drawBrandedHeader(
    doc,
    'Laporan Lengkap Alumni & Lapak (Lanjutan)',
    `Total Produk/Jasa: ${listings.length} · Aktif: ${active}`,
    settings,
  );
  doc.setTextColor(...DEEP_GREEN_RGB);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('B. Data Lapak (Produk / Jasa)', 14, y2 + 1);
  addListingsTable(doc, listings, y2 + 4);

  drawFooters(doc);
  doc.save(`LAPUS-Laporan-Lengkap-${getFileStamp()}.pdf`);
}
