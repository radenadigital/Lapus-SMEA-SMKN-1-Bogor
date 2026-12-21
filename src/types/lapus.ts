import type { Timestamp } from 'firebase/firestore';

export type JurusanOption =
  | 'Akuntansi'
  | 'Administrasi Perkantoran / OTKP'
  | 'Pemasaran / BDP'
  | 'RPL / PPLG'
  | 'TKJ / TJKT'
  | 'Multimedia / DKV'
  | 'Lainnya';

export const JURUSAN_OPTIONS: JurusanOption[] = [
  'Akuntansi',
  'Administrasi Perkantoran / OTKP',
  'Pemasaran / BDP',
  'RPL / PPLG',
  'TKJ / TJKT',
  'Multimedia / DKV',
  'Lainnya',
];

export type ListingCategory =
  | 'Kuliner & Jajanan'
  | 'Fashion & Batik'
  | 'Jasa & Servis'
  | 'Elektronik & Gadget'
  | 'Produk Digital'
  | 'Rumah Tangga'
  | 'Preloved';

export const CATEGORY_OPTIONS: ListingCategory[] = [
  'Kuliner & Jajanan',
  'Fashion & Batik',
  'Jasa & Servis',
  'Elektronik & Gadget',
  'Produk Digital',
  'Rumah Tangga',
  'Preloved',
];

export type ListingCondition = 'Baru' | 'Pre-Order' | 'Bekas Layak' | 'Jasa';
export const CONDITION_OPTIONS: ListingCondition[] = ['Baru', 'Pre-Order', 'Bekas Layak', 'Jasa'];

export type PaymentMethod =
  | 'COD / Bayar di Tempat'
  | 'Bayar Setelah Sampai'
  | 'COD + Transfer'
  | 'Transfer';
export const PAYMENT_OPTIONS: PaymentMethod[] = [
  'COD / Bayar di Tempat',
  'Bayar Setelah Sampai',
  'COD + Transfer',
  'Transfer',
];

export type ShippingMethod = 'Jasa Pengiriman' | 'Via Email' | 'COD';
export const SHIPPING_OPTIONS: ShippingMethod[] = ['Jasa Pengiriman', 'Via Email', 'COD'];

export const UNIT_OPTIONS = [
  'pcs',
  'kg',
  'gram',
  'box',
  'pack',
  'porsi',
  'loyang',
  'botol',
  'liter',
  'lusin',
  'set',
  'meter',
  'jam',
  'paket',
  'lainnya',
] as const;

export interface ListingVariant {
  name: string;
  unit: string;
  price: number;
}

export type CommunityTopic =
  | 'Dicari / WTB'
  | 'Info Reuni & Kabar'
  | 'Lowongan Kerja'
  | 'Tips Usaha'
  | 'Sapa Alumni';

export const TOPIC_OPTIONS: CommunityTopic[] = [
  'Dicari / WTB',
  'Info Reuni & Kabar',
  'Lowongan Kerja',
  'Tips Usaha',
  'Sapa Alumni',
];

export type VerificationStatus = 'pending' | 'verified' | 'rejected';
export type UserRole = 'member' | 'admin';
export type OperatorRoleLabel = 'Admin' | 'Pengurus' | 'Operator';
export const OPERATOR_ROLE_OPTIONS: OperatorRoleLabel[] = ['Pengurus', 'Operator', 'Admin'];
export type ListingStatus = 'active' | 'sold' | 'removed';
export type InquiryStatus = 'diajukan' | 'diproses' | 'selesai' | 'batal';

export interface AdminOperator {
  uid: string;
  fullName: string;
  email: string;
  roleLabel: OperatorRoleLabel;
  note: string;
  addedBy: string;
  createdAt?: Timestamp;
}

export interface AppSettings {
  groupName: string;
  groupTagline: string;
  adminWhatsapp: string;
  adminName: string;
  codGuidance: string;
  updatedAt?: Timestamp;
}

export const DEFAULT_SETTINGS: AppSettings = {
  groupName: 'LAPUS SMEA/SMKN 1 Bogor',
  groupTagline: 'Lapak Usaha Alumni SMEA/SMKN 1 Bogor — rapi, terverifikasi, dan utamakan COD.',
  adminWhatsapp: '6285811391953',
  adminName: 'Admin LAPUS SMKN 1 Bogor',
  codGuidance: 'Dilarang berjualan fiktif. Utamakan COD atau bayar setelah barang sampai di titik temu area Bogor.',
};

export interface SocialLinks {
  instagram?: string;
  facebook?: string;
  youtube?: string;
  x?: string;
}

export interface PrivacySettings {
  phone: boolean;
  instagram: boolean;
  facebook: boolean;
  youtube: boolean;
  x: boolean;
}

export const DEFAULT_PRIVACY_SETTINGS: PrivacySettings = {
  phone: false,
  instagram: false,
  facebook: false,
  youtube: false,
  x: false,
};

export interface PublicProfile {
  uid: string;
  displayName: string;
  nickname?: string;
  angkatan: number;
  jurusan: string;
  businessName: string;
  website?: string;
  websites?: string[];
  publicPhone?: string;
  socialLinks?: SocialLinks;
  bio: string;
  cityArea: string;
  photoURL: string;
  verificationStatus: VerificationStatus;
  role: UserRole;
  joinedAt?: Timestamp;
  verifiedAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface MemberPrivate {
  uid: string;
  fullName: string;
  nickname?: string;
  email: string;
  contactEmail?: string;
  whatsapp: string;
  phone?: string;
  socialLinks?: SocialLinks;
  privacySettings?: PrivacySettings;
  angkatan: number;
  jurusan: string;
  proofNote: string;
  verificationStatus: VerificationStatus;
  adminNote: string;
  createdAt?: Timestamp;
  verifiedAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Listing {
  id: string;
  sellerUid: string;
  sellerName: string;
  sellerAngkatan: number;
  sellerJurusan: string;
  title: string;
  description: string;
  price: number;
  unit?: string;
  variants?: ListingVariant[];
  category: ListingCategory;
  condition: ListingCondition;
  paymentMethod: PaymentMethod;
  shippingMethods?: ShippingMethod[];
  codArea: string;
  contactWa: string;
  affiliateLink?: string;
  photos: string[];
  isCollage: boolean;
  status: ListingStatus;
  ordersCount: number;
  likesCount: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface ListingComment {
  id: string;
  listingId: string;
  authorUid: string;
  authorName: string;
  authorAngkatan: number;
  body: string;
  createdAt?: Timestamp;
}

export interface CodInquiry {
  id: string;
  listingId: string;
  listingTitle: string;
  listingPrice: number;
  sellerUid: string;
  sellerName: string;
  buyerUid: string;
  buyerName: string;
  buyerWa: string;
  quantity: number;
  selectedVariant?: string;
  selectedUnit?: string;
  shippingMethod?: ShippingMethod;
  meetingPoint: string;
  note: string;
  status: InquiryStatus;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface CommunityPost {
  id: string;
  authorUid: string;
  authorName: string;
  authorAngkatan: number;
  authorJurusan: string;
  topic: CommunityTopic;
  title: string;
  content: string;
  status: 'active' | 'archived';
  likesCount: number;
  commentsCount: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface PostComment {
  id: string;
  postId: string;
  authorUid: string;
  authorName: string;
  authorAngkatan: number;
  body: string;
  createdAt?: Timestamp;
}

export type StatusType = 'text' | 'image';
export type StatusBgTheme = 'forest' | 'gold' | 'blue' | 'berry' | 'teal' | 'slate';

export const STATUS_THEME_OPTIONS: Array<{
  id: StatusBgTheme;
  label: string;
  className: string;
  swatch: string;
}> = [
  {
    id: 'forest',
    label: 'Hijau LAPUS',
    className: 'bg-gradient-to-br from-[#0B1F17] via-[#0F3D2B] to-[#1A5A40] text-[#F6F2E7]',
    swatch: '#0F3D2B',
  },
  {
    id: 'blue',
    label: 'Biru Laut',
    className: 'bg-gradient-to-br from-[#0F2A56] via-[#1D4ED8] to-[#2563EB] text-white',
    swatch: '#1D4ED8',
  },
  {
    id: 'gold',
    label: 'Emas Hangat',
    className: 'bg-gradient-to-br from-[#5C4309] via-[#8C6B14] to-[#B58E22] text-white',
    swatch: '#8C6B14',
  },
  {
    id: 'teal',
    label: 'Tosca',
    className: 'bg-gradient-to-br from-[#083344] via-[#0F766E] to-[#14B8A6] text-white',
    swatch: '#0F766E',
  },
  {
    id: 'berry',
    label: 'Maroon',
    className: 'bg-gradient-to-br from-[#450A0A] via-[#991B1B] to-[#B91C1C] text-white',
    swatch: '#991B1B',
  },
  {
    id: 'slate',
    label: 'Abu Elegan',
    className: 'bg-gradient-to-br from-[#0F172A] via-[#334155] to-[#475569] text-white',
    swatch: '#334155',
  },
];

export interface AlumniStatus {
  id: string;
  authorUid: string;
  authorName: string;
  authorAngkatan: number;
  authorJurusan: string;
  type: StatusType;
  caption: string;
  imageUrl: string;
  bgTheme: StatusBgTheme;
  status: 'active' | 'removed';
  likesCount: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
  expiresAt?: Timestamp;
}

export const GENERATED_IMAGES = {
  hero: '/src/assets/images/hero_lapus_bogor_1797744541293.jpg',
  lapis: '/src/assets/images/product_lapis_bogor_1797744540167.jpg',
  batik: '/src/assets/images/product_batik_bogor_1797744541500.jpg',
  kopi: '/src/assets/images/product_kopi_bogor_1797744542652.jpg',
  tas: '/src/assets/images/product_tas_rajut_1797744541276.jpg',
  dimsum: '/src/assets/images/product_dimsum_frozen_1797744541225.jpg',
} as const;

export const BOOTSTRAP_ADMIN_EMAIL = 'rocky.sastradjumena@gmail.com';

export const SEED_LISTINGS_TEMPLATE: Array<{
  sellerName: string;
  sellerAngkatan: number;
  sellerJurusan: JurusanOption;
  title: string;
  description: string;
  price: number;
  category: ListingCategory;
  condition: ListingCondition;
  paymentMethod: PaymentMethod;
  codArea: string;
  contactWa: string;
  photos: string[];
  isCollage: boolean;
}> = [
  {
    sellerName: 'Rina Sari Dewi',
    sellerAngkatan: 2004,
    sellerJurusan: 'Akuntansi',
    title: 'Lapis Talas Keju Bogor Fresh Harian',
    description:
      'Dibuat pagi hari tanpa bahan pengawet, tekstur lembut dengan taburan keju parut melimpah. Cocok untuk oleh-oleh keluarga atau sajian arisan alumni. Minimal pesan 1 loyang, siap antar titik temu Bogor Kota.',
    price: 45000,
    category: 'Kuliner & Jajanan',
    condition: 'Pre-Order',
    paymentMethod: 'COD / Bayar di Tempat',
    codArea: 'Stasiun Bogor & Taman Kencana',
    contactWa: '',
    photos: [GENERATED_IMAGES.lapis],
    isCollage: false,
  },
  {
    sellerName: 'Hendra Kurniawan',
    sellerAngkatan: 1998,
    sellerJurusan: 'Pemasaran / BDP',
    title: 'Kemeja Batik Bogor Motif Daun Hijau Katun Prima',
    description:
      'Kemeja batik modern bahan katun prima adem, jahitan butik rapi, tersedia ukuran M, L, XL, dan XXL. Nyaman untuk kerja kantor, kondangan, maupun reuni akbar SMEA-SMKN 1 Bogor.',
    price: 165000,
    category: 'Fashion & Batik',
    condition: 'Baru',
    paymentMethod: 'COD / Bayar di Tempat',
    codArea: 'Botani Square & Pajajaran',
    contactWa: '',
    photos: [GENERATED_IMAGES.batik],
    isCollage: false,
  },
  {
    sellerName: 'Dwi Prasetyo',
    sellerAngkatan: 2011,
    sellerJurusan: 'Multimedia / DKV',
    title: 'Kopi Arabika Gunung Salak Sangrai Medium 250g',
    description:
      'Biji kopi arabika pilihan dari petani kaki Gunung Salak, disangrai batch kecil setiap Jumat. Tersedia bentuk biji utuh atau giling V60 / tubruk. Aroma cokelat dan karamel halus.',
    price: 78000,
    category: 'Kuliner & Jajanan',
    condition: 'Baru',
    paymentMethod: 'Bayar Setelah Sampai',
    codArea: 'Suryakencana & BTM Bogor',
    contactWa: '',
    photos: [GENERATED_IMAGES.kopi],
    isCollage: false,
  },
  {
    sellerName: 'Nadia Puspita',
    sellerAngkatan: 2009,
    sellerJurusan: 'Administrasi Perkantoran / OTKP',
    title: 'Tas Tote Makrame Rajut Tangan Sage & Linen',
    description:
      'Anyaman tangan rapi menggunakan tali katun tebal, furing kain kanvas kuat di bagian dalam dengan saku HP. Bisa request warna untuk kado atau suvenir komunitas alumni.',
    price: 135000,
    category: 'Fashion & Batik',
    condition: 'Baru',
    paymentMethod: 'COD + Transfer',
    codArea: 'Cibinong & Jalan Raya Bogor',
    contactWa: '',
    photos: [GENERATED_IMAGES.tas],
    isCollage: false,
  },
  {
    sellerName: 'Fajar Ramadhan',
    sellerAngkatan: 2014,
    sellerJurusan: 'TKJ / TJKT',
    title: 'Dimsum Ayam Udang Rumahan Isi 10 + Chili Oil',
    description:
      'Dimsum padat daging ayam dan udang segar tanpa campuran berlebih. Dikemas frozen higienis lengkap dengan chili oil gurih pedas. Siap kukus 10 menit, bayar setelah barang sampai.',
    price: 38000,
    category: 'Kuliner & Jajanan',
    condition: 'Baru',
    paymentMethod: 'Bayar Setelah Sampai',
    codArea: 'Dramaga & Yasmin Bogor',
    contactWa: '',
    photos: [GENERATED_IMAGES.dimsum],
    isCollage: false,
  },
];

export const SEED_POSTS_TEMPLATE: Array<{
  authorName: string;
  authorAngkatan: number;
  authorJurusan: JurusanOption;
  topic: CommunityTopic;
  title: string;
  content: string;
}> = [
  {
    authorName: 'Admin LAPUS SMKN 1 Bogor',
    authorAngkatan: 2001,
    authorJurusan: 'Akuntansi',
    topic: 'Info Reuni & Kabar',
    title: 'Aturan Baru Posting Lapak: Maksimal 3 Foto & Prioritas COD',
    content:
      'Assalamualaikum rekan alumni SMEA-SMKN 1 Bogor. Agar obrolan grup WA tetap nyaman dan tidak tertumpuk iklan, semua katalog produk kini bisa diunggah di aplikasi LAPUS ini. Cukup maksimal 3 foto per iklan (gunakan fitur kolase otomatis jika varian banyak), dilarang jualan fiktif, dan selalu utamakan COD atau bayar setelah barang sampai.',
  },
  {
    authorName: 'Dwi Prasetyo',
    authorAngkatan: 2011,
    authorJurusan: 'Multimedia / DKV',
    topic: 'Dicari / WTB',
    title: 'Dicari Alumni Jasa Cetak Stiker Label Tahan Air Area Bogor',
    content:
      'Halo akang/teteh, lagi cari rekan alumni yang punya usaha percetakan stiker vinyl anti air untuk kemasan pouch kopi 250g sekitar 500 pcs. Kalau bisa COD area Bogor Kota atau Pajajaran langsung komentar ya.',
  },
  {
    authorName: 'Rina Sari Dewi',
    authorAngkatan: 2004,
    authorJurusan: 'Akuntansi',
    topic: 'Tips Usaha',
    title: 'Tips Foto Produk Makanan Agar Menarik dalam Kolase 1 Slot',
    content:
      'Untuk teman-teman kuliner, cukup foto dekat jendela di pagi hari supaya warnanya natural. Kalau punya banyak varian kue, susun 4 foto jadi 1 kolase agar katalog tetap rapi dan calon pembeli langsung lihat pilihan rasa sekaligus.',
  },
];
