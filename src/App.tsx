import { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  where,
} from 'firebase/firestore';
import {
  BadgeCheck,
  LogOut,
  MessageCircle,
  MessageSquare,
  Package,
  Plus,
  Search,
  ShieldCheck,
  Store,
  UserCircle2,
  Users,
} from 'lucide-react';
import { AdminPanel } from './components/AdminPanel';
import { AlumniDirectory } from './components/AlumniDirectory';
import { CommunityHub } from './components/CommunityHub';
import { CreateListingModal } from './components/CreateListingModal';
import { FloatingAdminWA } from './components/FloatingAdminWA';
import { ListingCard } from './components/ListingCard';
import { ListingDetailModal } from './components/ListingDetailModal';
import { MyOrdersDrawer } from './components/MyOrdersDrawer';
import { OfflineIndicator, PWAInstallButton } from './components/PWAControls';
import { RegistrationModal } from './components/RegistrationModal';
import {
  auth,
  db,
  getFriendlyErrorMessage,
  signInWithGoogle,
  signOutUser,
  testConnection,
} from './lib/firebase';
import { buildWaLink, getInitials } from './lib/format';
import {
  BOOTSTRAP_ADMIN_EMAIL,
  CATEGORY_OPTIONS,
  DEFAULT_SETTINGS,
  GENERATED_IMAGES,
  type AppSettings,
  type CommunityPost,
  type Listing,
  type ListingCategory,
  type MemberPrivate,
  type PublicProfile,
} from './types/lapus';

type MainTab = 'lapak' | 'interaksi' | 'alumni' | 'akun';

export default function App() {
  const [activeTab, setActiveTab] = useState<MainTab>('lapak');
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<PublicProfile | null>(null);
  const [privateProfile, setPrivateProfile] = useState<MemberPrivate | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);

  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [listings, setListings] = useState<Listing[]>([]);
  const [loadingListings, setLoadingListings] = useState(true);
  const [posts, setPosts] = useState<CommunityPost[]>([]);
  const [loadingPosts, setLoadingPosts] = useState(true);
  const [directory, setDirectory] = useState<PublicProfile[]>([]);
  const [loadingDirectory, setLoadingDirectory] = useState(true);

  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<'Semua' | ListingCategory>('Semua');
  const [showSold, setShowSold] = useState(false);
  const [heroImgError, setHeroImgError] = useState(false);

  const [selectedListing, setSelectedListing] = useState<Listing | null>(null);
  const [editingListing, setEditingListing] = useState<Listing | null>(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showRegisterModal, setShowRegisterModal] = useState(false);
  const [showAdminPanel, setShowAdminPanel] = useState(false);
  const [showOrdersDrawer, setShowOrdersDrawer] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const notify = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 3800);
  }, []);

  // 1. Test connection once at boot
  useEffect(() => {
    testConnection();
  }, []);

  // 2. Load settings
  const loadSettings = useCallback(async () => {
    try {
      const snap = await getDoc(doc(db, 'settings', 'app'));
      if (snap.exists()) {
        setSettings({ ...DEFAULT_SETTINGS, ...(snap.data() as Partial<AppSettings>) });
      }
    } catch {
      // Fallback to defaults silently if settings doc not initialized yet
    }
  }, []);

  // 3. Load public listings
  const loadListings = useCallback(async (adminFlag = false) => {
    setLoadingListings(true);
    try {
      const q = adminFlag
        ? query(collection(db, 'listings'), orderBy('createdAt', 'desc'), limit(60))
        : query(
            collection(db, 'listings'),
            where('status', 'in', ['active', 'sold']),
            orderBy('createdAt', 'desc'),
            limit(60),
          );
      const snap = await getDocs(q);
      setListings(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Listing, 'id'>) })));
    } catch (err) {
      console.error('Error loading listings:', err);
    } finally {
      setLoadingListings(false);
    }
  }, []);

  // 4. Load community posts
  const loadPosts = useCallback(async () => {
    setLoadingPosts(true);
    try {
      const q = query(
        collection(db, 'community_posts'),
        where('status', '==', 'active'),
        orderBy('createdAt', 'desc'),
        limit(40),
      );
      const snap = await getDocs(q);
      setPosts(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CommunityPost, 'id'>) })));
    } catch (err) {
      console.error('Error loading posts:', err);
    } finally {
      setLoadingPosts(false);
    }
  }, []);

  // 5. Load verified alumni directory
  const loadDirectory = useCallback(async () => {
    setLoadingDirectory(true);
    try {
      const q = query(
        collection(db, 'public_profiles'),
        where('verificationStatus', '==', 'verified'),
        limit(60),
      );
      const snap = await getDocs(q);
      setDirectory(snap.docs.map((d) => d.data() as PublicProfile));
    } catch (err) {
      console.error('Error loading directory:', err);
    } finally {
      setLoadingDirectory(false);
    }
  }, []);

  // 6. Load authenticated user profile & admin status
  const loadUserProfile = useCallback(async (currentUser: User | null) => {
    if (!currentUser) {
      setProfile(null);
      setPrivateProfile(null);
      setIsAdmin(false);
      return false;
    }

    let adminFlag =
      Boolean(currentUser.emailVerified) && currentUser.email === BOOTSTRAP_ADMIN_EMAIL;

    if (!adminFlag) {
      try {
        const adminDoc = await getDoc(doc(db, 'admins', currentUser.uid));
        adminFlag = adminDoc.exists();
      } catch {
        // Not admin
      }
    }
    setIsAdmin(adminFlag);

    try {
      const pubSnap = await getDoc(doc(db, 'public_profiles', currentUser.uid));
      setProfile(pubSnap.exists() ? (pubSnap.data() as PublicProfile) : null);
    } catch {
      setProfile(null);
    }

    try {
      const privSnap = await getDoc(doc(db, 'members_private', currentUser.uid));
      setPrivateProfile(privSnap.exists() ? (privSnap.data() as MemberPrivate) : null);
    } catch {
      setPrivateProfile(null);
    }

    return adminFlag;
  }, []);

  useEffect(() => {
    loadSettings();
    loadPosts();
    loadDirectory();
  }, [loadSettings, loadPosts, loadDirectory]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      const adminFlag = await loadUserProfile(currentUser);
      await loadListings(adminFlag);
      setAuthReady(true);
    });
    return unsub;
  }, [loadUserProfile, loadListings]);

  const handleSignIn = async () => {
    try {
      await signInWithGoogle();
      notify('Berhasil masuk dengan akun Google.');
    } catch (err) {
      notify(getFriendlyErrorMessage(err));
    }
  };

  const handleSignOut = async () => {
    await signOutUser();
    setShowAdminPanel(false);
    setShowOrdersDrawer(false);
    notify('Anda telah keluar dari akun.');
  };

  const isVerifiedAlumni = profile?.verificationStatus === 'verified' || isAdmin;

  const handlePrimaryCta = () => {
    if (!user) {
      handleSignIn();
      return;
    }
    if (!profile) {
      setShowRegisterModal(true);
      return;
    }
    if (!isVerifiedAlumni) {
      setActiveTab('akun');
      notify('Akun Anda menunggu verifikasi Admin LAPUS.');
      return;
    }
    setEditingListing(null);
    setShowCreateModal(true);
  };

  const refreshAll = useCallback(async () => {
    await Promise.all([
      loadSettings(),
      loadListings(isAdmin),
      loadPosts(),
      loadDirectory(),
      loadUserProfile(user),
    ]);
  }, [loadSettings, loadListings, loadPosts, loadDirectory, loadUserProfile, isAdmin, user]);

  const visibleListings = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return listings.filter((item) => {
      if (item.status === 'removed') return false;
      if (!showSold && item.status === 'sold') return false;
      if (selectedCategory !== 'Semua' && item.category !== selectedCategory) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.sellerName.toLowerCase().includes(q) ||
        item.codArea.toLowerCase().includes(q) ||
        String(item.sellerAngkatan).includes(q)
      );
    });
  }, [listings, searchTerm, selectedCategory, showSold]);

  const primaryCtaLabel = !user
    ? 'Masuk / Daftar'
    : !profile
      ? 'Daftar Alumni'
      : isVerifiedAlumni
        ? 'Pasang Iklan'
        : 'Status Verifikasi';

  return (
    <div className="min-h-screen bg-[#F7F8F7] text-[#111816] flex flex-col">
      {/* Top Bar Contract: 3 zones separated by gap-8 */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-[#E2E7E4]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line brand wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('lapak')}
            className="font-display text-lg font-bold tracking-tight text-[#0F5A41] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F5A41] rounded-md"
          >
            LAPUS Bogor
          </button>

          {/* Zone 2: Clean single-line navigation links */}
          <nav className="hidden lg:flex items-center gap-7 text-sm font-medium text-[#56635E]" aria-label="Navigasi utama">
            {(
              [
                ['lapak', 'Lapak'],
                ['interaksi', 'Interaksi'],
                ['alumni', 'Alumni'],
                ['akun', 'Akun'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setActiveTab(key)}
                className={`relative py-2 whitespace-nowrap shrink-0 transition-colors ${
                  activeTab === key ? 'text-[#111816] font-semibold' : 'hover:text-[#111816]'
                }`}
              >
                {label}
                {activeTab === key && (
                  <span className="absolute left-0 right-0 -bottom-[1px] h-[2px] bg-[#0F5A41] rounded-full" />
                )}
              </button>
            ))}
          </nav>

          {/* Zone 3: Single primary action */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={handlePrimaryCta}
              className="min-h-[40px] px-4 py-2 rounded-xl bg-[#0F5A41] text-white text-xs sm:text-sm font-medium hover:bg-[#0A4330] transition-colors whitespace-nowrap shrink-0"
            >
              {primaryCtaLabel}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 pb-24 lg:pb-12">
        {activeTab === 'lapak' && (
          <>
            {/* Balanced 2-column Hero Split */}
            <section className="max-w-6xl mx-auto px-4 sm:px-6 pt-6 sm:pt-10 pb-8">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
                <div className="lg:col-span-6 flex flex-col justify-center">
                  <p className="text-xs font-semibold text-[#0F5A41] tracking-wide">
                    SMEA – SMKN 1 Bogor
                  </p>
                  <h1 className="mt-2.5 font-display text-[clamp(2rem,4vw,3.15rem)] font-bold text-[#111816] leading-[1.12] tracking-tight [text-wrap:balance]">
                    Lapak Alumni yang Rapi, Aman, dan Mengutamakan COD.
                  </h1>
                  <p className="mt-4 text-[15px] sm:text-base text-[#56635E] leading-relaxed max-w-xl">
                    {settings.groupTagline} Tidak lagi tertumpuk di chat grup WhatsApp — cari produk rekan seangkatan, ngobrol langsung, dan transaksi setelah barang sampai.
                  </p>

                  <div className="mt-6 flex flex-wrap items-center gap-3">
                    <a
                      href="#katalog-lapak"
                      className="inline-flex items-center justify-center min-h-[46px] px-6 py-2.5 rounded-xl bg-[#0F5A41] text-white text-sm font-medium hover:bg-[#0A4330] transition-colors whitespace-nowrap"
                    >
                      Jelajahi Lapak
                    </a>
                    <PWAInstallButton variant="banner" />
                  </div>
                </div>

                <div className="lg:col-span-6">
                  <div className="relative w-full aspect-[16/10] lg:aspect-auto lg:h-full min-h-[240px] rounded-2xl overflow-hidden bg-[#EFF2F0] border border-[#E2E7E4]">
                    {!heroImgError ? (
                      <img
                        src={GENERATED_IMAGES.hero}
                        alt="Lapak karya dan kuliner alumni SMEA-SMKN 1 Bogor"
                        referrerPolicy="no-referrer"
                        onError={() => setHeroImgError(true)}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center p-6 text-center bg-gradient-to-br from-[#EAF3EF] to-[#DCE8E2]">
                        <p className="font-display text-lg font-semibold text-[#0F5A41]">
                          LAPUS SMEA / SMKN 1 Bogor
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* 4-Column Rules Strip */}
              <div className="mt-8 grid grid-cols-2 lg:grid-cols-4 border-y border-[#E2E7E4] divide-y lg:divide-y-0 lg:divide-x divide-[#E2E7E4] bg-white rounded-2xl lg:rounded-none overflow-hidden">
                <div className="p-4 sm:p-5">
                  <p className="font-display text-sm font-semibold text-[#111816]">Maks. 3 Foto</p>
                  <p className="mt-1 text-xs text-[#56635E] leading-relaxed">
                    Satu iklan cukup 3 foto, atau pakai pembuat kolase otomatis.
                  </p>
                </div>
                <div className="p-4 sm:p-5 border-l border-[#E2E7E4] lg:border-l-0">
                  <p className="font-display text-sm font-semibold text-[#111816]">Utamakan COD</p>
                  <p className="mt-1 text-xs text-[#56635E] leading-relaxed">
                    Bayar setelah barang sampai di titik temu area Bogor.
                  </p>
                </div>
                <div className="p-4 sm:p-5">
                  <p className="font-display text-sm font-semibold text-[#111816]">Khusus Alumni</p>
                  <p className="mt-1 text-xs text-[#56635E] leading-relaxed">
                    Pendaftar diverifikasi manual oleh Admin sebelum bisa berjualan.
                  </p>
                </div>
                <div className="p-4 sm:p-5 border-l border-[#E2E7E4] lg:border-l-0">
                  <p className="font-display text-sm font-semibold text-[#111816]">Tanpa Fiktif</p>
                  <p className="mt-1 text-xs text-[#56635E] leading-relaxed">
                    Postingan fiktif atau menyesatkan langsung diturunkan admin.
                  </p>
                </div>
              </div>
            </section>

            {/* Catalog Section */}
            <section id="katalog-lapak" className="max-w-6xl mx-auto px-4 sm:px-6 pt-2 pb-8">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <h2 className="font-display text-2xl font-bold text-[#111816] tracking-tight">
                    Katalog Lapak Alumni
                  </h2>
                  <p className="mt-0.5 text-sm text-[#56635E] tabular-nums">
                    {visibleListings.length} produk siap ditanyakan dan COD
                  </p>
                </div>
                <div className="relative w-full md:w-80">
                  <Search className="w-4 h-4 text-[#56635E] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="Cari produk, penjual, area COD..."
                    className="w-full min-h-[44px] pl-10 pr-4 rounded-xl bg-white border border-[#E2E7E4] text-sm focus:outline-none focus:border-[#0F5A41]"
                  />
                </div>
              </div>

              {/* Category Filter Controls */}
              <div className="mt-5 flex items-center justify-between gap-3 flex-wrap">
                <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1 max-w-full">
                  {(['Semua', ...CATEGORY_OPTIONS] as const).map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setSelectedCategory(cat)}
                      className={`min-h-[38px] px-3.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                        selectedCategory === cat
                          ? 'bg-[#111816] text-white'
                          : 'bg-white border border-[#E2E7E4] text-[#56635E] hover:text-[#111816]'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
                <label className="inline-flex items-center gap-2 text-xs text-[#56635E] cursor-pointer shrink-0 min-h-[38px]">
                  <input
                    type="checkbox"
                    checked={showSold}
                    onChange={(e) => setShowSold(e.target.checked)}
                    className="rounded border-[#C7D1CC] accent-[#0F5A41]"
                  />
                  Tampilkan terjual
                </label>
              </div>

              {/* Grid */}
              {loadingListings ? (
                <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  {[1, 2, 3].map((i) => (
                    <div key={i} className="aspect-[4/4.3] rounded-2xl bg-white border border-[#E2E7E4] animate-pulse" />
                  ))}
                </div>
              ) : visibleListings.length === 0 ? (
                <div className="mt-6 rounded-2xl bg-white border border-[#E2E7E4] p-10 text-center">
                  <p className="font-display text-base font-semibold text-[#111816]">
                    {listings.length === 0
                      ? 'Belum ada postingan lapak yang tayang'
                      : 'Tidak ada produk yang sesuai pencarian'}
                  </p>
                  <p className="mt-1.5 text-sm text-[#56635E] max-w-md mx-auto">
                    {listings.length === 0
                      ? isAdmin
                        ? 'Sebagai Admin, Anda dapat memuat contoh katalog produk Bogor lewat Panel Admin untuk langsung meninjau tampilannya.'
                        : 'Silakan daftar sebagai anggota alumni atau pasang produk pertama Anda setelah akun terverifikasi.'
                      : 'Coba ubah kata kunci pencarian atau pilih kategori Semua.'}
                  </p>
                  <div className="mt-5 flex flex-wrap justify-center gap-3">
                    {isAdmin && listings.length === 0 && (
                      <button
                        type="button"
                        onClick={() => setShowAdminPanel(true)}
                        className="min-h-[44px] px-5 rounded-xl bg-[#0F5A41] text-white text-sm font-medium"
                      >
                        Buka Panel Admin & Muat Contoh Data
                      </button>
                    )}
                    {!user && (
                      <button
                        type="button"
                        onClick={handleSignIn}
                        className="min-h-[44px] px-5 rounded-xl bg-[#0F5A41] text-white text-sm font-medium"
                      >
                        Masuk & Daftar Alumni
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  {visibleListings.map((item) => (
                    <ListingCard
                      key={item.id}
                      listing={item}
                      onSelect={(l) => setSelectedListing(l)}
                    />
                  ))}
                </div>
              )}
            </section>
          </>
        )}

        {activeTab === 'interaksi' && (
          <CommunityHub
            posts={posts}
            loading={loadingPosts}
            userUid={user?.uid || null}
            profile={profile}
            isAdmin={isAdmin}
            onRefresh={loadPosts}
            onRequestLogin={handleSignIn}
            onRequestRegister={() => setShowRegisterModal(true)}
          />
        )}

        {activeTab === 'alumni' && (
          <AlumniDirectory
            profiles={directory}
            loading={loadingDirectory}
            hasOwnProfile={Boolean(profile)}
            onOpenRegister={() => {
              if (!user) handleSignIn();
              else setShowRegisterModal(true);
            }}
          />
        )}

        {activeTab === 'akun' && (
          <section className="max-w-3xl mx-auto px-4 sm:px-6 py-8 space-y-5">
            <div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#111816] tracking-tight">
                Akun & Keanggotaan Alumni
              </h2>
              <p className="mt-1 text-sm text-[#56635E]">
                Kelola profil alumni, status verifikasi, postingan lapak, serta pengajuan COD Anda.
              </p>
            </div>

            {!authReady ? (
              <div className="h-36 rounded-2xl bg-white border border-[#E2E7E4] animate-pulse" />
            ) : !user ? (
              <div className="rounded-2xl bg-white border border-[#E2E7E4] p-7 text-center">
                <UserCircle2 className="w-10 h-10 text-[#0F5A41] mx-auto" />
                <h3 className="mt-3 font-display text-lg font-bold text-[#111816]">
                  Masuk sebagai Alumni SMEA–SMKN 1 Bogor
                </h3>
                <p className="mt-1.5 text-sm text-[#56635E] max-w-md mx-auto">
                  Masuk dengan akun Google untuk mengisi formulir pendaftaran alumni, memasang iklan lapak, dan berinteraksi di forum komunitas.
                </p>
                <button
                  type="button"
                  onClick={handleSignIn}
                  className="mt-5 min-h-[46px] px-6 rounded-xl bg-[#0F5A41] text-white text-sm font-medium hover:bg-[#0A4330] transition-colors"
                >
                  Masuk dengan Google
                </button>
              </div>
            ) : (
              <>
                <div className="rounded-2xl bg-white border border-[#E2E7E4] p-6">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-center gap-4">
                      <div className="w-14 h-14 rounded-2xl bg-[#EAF3EF] text-[#0F5A41] font-display font-bold text-lg flex items-center justify-center shrink-0 overflow-hidden">
                        {profile?.photoURL || user.photoURL ? (
                          <img
                            src={profile?.photoURL || user.photoURL || ''}
                            alt={profile?.displayName || user.displayName || 'Profil'}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          getInitials(profile?.displayName || user.displayName || 'AL')
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <h3 className="font-display text-lg font-bold text-[#111816] truncate">
                            {profile?.displayName || user.displayName}
                          </h3>
                          {profile?.verificationStatus === 'verified' && (
                            <BadgeCheck className="w-4.5 h-4.5 text-[#0F5A41] shrink-0" />
                          )}
                        </div>
                        <p className="text-xs text-[#56635E] truncate">{user.email}</p>
                        {profile && (
                          <p className="text-xs text-[#56635E] mt-0.5 tabular-nums">
                            Angkatan {profile.angkatan} · {profile.jurusan}
                          </p>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={handleSignOut}
                      className="inline-flex items-center justify-center gap-2 min-h-[40px] px-4 rounded-xl border border-[#E2E7E4] text-xs font-medium text-[#56635E] hover:text-[#111816] shrink-0"
                    >
                      <LogOut className="w-4 h-4" />
                      Keluar
                    </button>
                  </div>

                  {/* Verification State Notice */}
                  <div className="mt-5 pt-5 border-t border-[#EFF2F0]">
                    {!profile ? (
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-[#FEF3DC] rounded-xl p-4">
                        <div>
                          <p className="text-sm font-semibold text-[#8A4B00]">
                            Belum Terdaftar Sebagai Anggota Alumni
                          </p>
                          <p className="text-xs text-[#8A4B00]/90 mt-0.5">
                            Lengkapi formulir pendaftaran alumni (angkatan, jurusan, bukti keaslian) agar bisa diverifikasi Admin.
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setShowRegisterModal(true)}
                          className="min-h-[42px] px-4 rounded-xl bg-[#0F5A41] text-white text-xs font-medium whitespace-nowrap shrink-0"
                        >
                          Isi Formulir Alumni
                        </button>
                      </div>
                    ) : profile.verificationStatus === 'pending' ? (
                      <div className="bg-[#FEF3DC] rounded-xl p-4 space-y-3">
                        <div>
                          <p className="text-sm font-semibold text-[#8A4B00]">
                            Menunggu Verifikasi Admin LAPUS
                          </p>
                          <p className="text-xs text-[#8A4B00]/90 mt-0.5">
                            Pendaftaran Anda sudah masuk. Klik tombol WA Admin di bawah untuk mempercepat konfirmasi keanggotaan alumni.
                          </p>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <a
                            href={buildWaLink(
                              settings.adminWhatsapp,
                              `Halo ${settings.adminName}, saya ${profile.displayName} (Angkatan ${profile.angkatan}, ${profile.jurusan}) sudah mendaftar di web LAPUS SMKN 1 Bogor. Mohon bantu verifikasi akun saya.`,
                            )}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 min-h-[40px] px-4 rounded-xl bg-[#0F5A41] text-white text-xs font-medium"
                          >
                            <MessageCircle className="w-4 h-4" />
                            Konfirmasi ke WA Admin
                          </a>
                          <button
                            type="button"
                            onClick={() => setShowRegisterModal(true)}
                            className="min-h-[40px] px-4 rounded-xl border border-[#D8BE87] bg-white text-xs font-medium text-[#111816]"
                          >
                            Perbaiki Data
                          </button>
                        </div>
                      </div>
                    ) : profile.verificationStatus === 'rejected' ? (
                      <div className="bg-[#FDECEC] rounded-xl p-4 space-y-2">
                        <p className="text-sm font-semibold text-[#8F1D1D]">
                          Pendaftaran Perlu Diperbaiki
                        </p>
                        {privateProfile?.adminNote && (
                          <p className="text-xs text-[#8F1D1D]">Catatan Admin: {privateProfile.adminNote}</p>
                        )}
                        <button
                          type="button"
                          onClick={() => setShowRegisterModal(true)}
                          className="min-h-[40px] px-4 rounded-xl bg-[#0F5A41] text-white text-xs font-medium"
                        >
                          Perbarui Data Verifikasi
                        </button>
                      </div>
                    ) : (
                      <p className="text-xs font-medium text-[#0F5A41]">
                        Status: Alumni Terverifikasi — Anda dapat memasang iklan lapak (maks. 3 foto/kolase) dan menulis diskusi.
                      </p>
                    )}
                  </div>
                </div>

                {/* Quick Actions */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {isVerifiedAlumni && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingListing(null);
                        setShowCreateModal(true);
                      }}
                      className="flex items-center gap-3 p-4 rounded-2xl bg-white border border-[#E2E7E4] text-left hover:border-[#0F5A41] transition-colors"
                    >
                      <div className="w-10 h-10 rounded-xl bg-[#EAF3EF] text-[#0F5A41] flex items-center justify-center shrink-0">
                        <Plus className="w-5 h-5" />
                      </div>
                      <div>
                        <p className="font-display text-sm font-semibold text-[#111816]">Pasang Iklan Lapak</p>
                        <p className="text-xs text-[#56635E]">Maks. 3 foto + pembuat kolase</p>
                      </div>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setShowOrdersDrawer(true)}
                    className="flex items-center gap-3 p-4 rounded-2xl bg-white border border-[#E2E7E4] text-left hover:border-[#0F5A41] transition-colors"
                  >
                    <div className="w-10 h-10 rounded-xl bg-[#EFF2F0] text-[#111816] flex items-center justify-center shrink-0">
                      <Package className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="font-display text-sm font-semibold text-[#111816]">Pengajuan COD</p>
                      <p className="text-xs text-[#56635E]">Pesanan saya & pesanan masuk</p>
                    </div>
                  </button>

                  {profile && (
                    <button
                      type="button"
                      onClick={() => setShowRegisterModal(true)}
                      className="flex items-center gap-3 p-4 rounded-2xl bg-white border border-[#E2E7E4] text-left hover:border-[#0F5A41] transition-colors"
                    >
                      <div className="w-10 h-10 rounded-xl bg-[#EFF2F0] text-[#111816] flex items-center justify-center shrink-0">
                        <UserCircle2 className="w-5 h-5" />
                      </div>
                      <div>
                        <p className="font-display text-sm font-semibold text-[#111816]">Edit Profil Alumni</p>
                        <p className="text-xs text-[#56635E]">Nama usaha, domisili, dan bio</p>
                      </div>
                    </button>
                  )}

                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => setShowAdminPanel(true)}
                      className="flex items-center gap-3 p-4 rounded-2xl bg-[#0F5A41] text-white text-left hover:bg-[#0A4330] transition-colors"
                    >
                      <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                        <ShieldCheck className="w-5 h-5" />
                      </div>
                      <div>
                        <p className="font-display text-sm font-semibold">Panel Admin LAPUS</p>
                        <p className="text-xs text-white/80">Verifikasi alumni & pengaturan WA</p>
                      </div>
                    </button>
                  )}
                </div>

                {/* Android PWA Install Card */}
                <div className="rounded-2xl bg-white border border-[#E2E7E4] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <h3 className="font-display text-sm font-semibold text-[#111816]">
                      Pasang sebagai Aplikasi Android / HP
                    </h3>
                    <p className="mt-0.5 text-xs text-[#56635E]">
                      Tambahkan LAPUS Bogor ke layar utama HP agar mudah dibuka kapan saja tanpa memenuhi chat WhatsApp.
                    </p>
                  </div>
                  <PWAInstallButton variant="banner" />
                </div>
              </>
            )}
          </section>
        )}
      </main>

      {/* Footer */}
      <footer className="hidden lg:block border-t border-[#E2E7E4] bg-white">
        <div className="max-w-6xl mx-auto px-6 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#56635E]">
          <p>{settings.groupName} — Komunitas Alumni SMEA–SMKN 1 Bogor.</p>
          <p>{settings.codGuidance}</p>
        </div>
      </footer>

      {/* Mobile Bottom Tab Bar (Thumb Zone) */}
      <nav
        aria-label="Navigasi bawah"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur-md border-t border-[#E2E7E4] pb-safe"
      >
        <div className="grid grid-cols-4 h-16">
          {(
            [
              ['lapak', 'Lapak', Store],
              ['interaksi', 'Interaksi', MessageSquare],
              ['alumni', 'Alumni', Users],
              ['akun', 'Akun', UserCircle2],
            ] as const
          ).map(([key, label, Icon]) => {
            const active = activeTab === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setActiveTab(key)}
                className={`flex flex-col items-center justify-center gap-1 min-h-[44px] transition-colors ${
                  active ? 'text-[#0F5A41] font-semibold' : 'text-[#56635E]'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[11px] leading-none">{label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Floating Admin WhatsApp Button */}
      <FloatingAdminWA settings={settings} profile={profile} />

      {/* Offline Connectivity Indicator */}
      <OfflineIndicator />

      {/* Toast Feedback */}
      {toast && (
        <div
          role="status"
          className="fixed top-20 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-xl bg-[#111816] text-white text-xs font-medium shadow-lg max-w-[90vw] text-center"
        >
          {toast}
        </div>
      )}

      {/* Modals & Drawers */}
      {selectedListing && (
        <ListingDetailModal
          listing={selectedListing}
          settings={settings}
          userUid={user?.uid || null}
          profile={profile}
          privateProfile={privateProfile}
          isAdmin={isAdmin}
          onClose={() => setSelectedListing(null)}
          onEdit={(item) => {
            setSelectedListing(null);
            setEditingListing(item);
            setShowCreateModal(true);
          }}
          onRequestLogin={handleSignIn}
          onRequestRegister={() => {
            setSelectedListing(null);
            setShowRegisterModal(true);
          }}
          onListingChanged={() => loadListings(isAdmin)}
        />
      )}

      {showCreateModal && (profile || isAdmin) && (
        <CreateListingModal
          profile={
            profile || {
              uid: user!.uid,
              displayName: user?.displayName || settings.adminName,
              angkatan: 2001,
              jurusan: 'Akuntansi',
              businessName: '',
              bio: '',
              cityArea: 'Bogor',
              photoURL: user?.photoURL || '',
              verificationStatus: 'verified',
              role: 'admin',
            }
          }
          editing={editingListing}
          onClose={() => {
            setShowCreateModal(false);
            setEditingListing(null);
          }}
          onSaved={() => {
            notify(editingListing ? 'Perubahan lapak disimpan.' : 'Iklan lapak berhasil ditayangkan!');
            loadListings(isAdmin);
          }}
        />
      )}

      {showRegisterModal && user && (
        <RegistrationModal
          user={user}
          existingProfile={profile}
          existingPrivate={privateProfile}
          onClose={() => setShowRegisterModal(false)}
          onSaved={() => {
            notify(
              profile
                ? 'Profil alumni diperbarui.'
                : 'Pendaftaran terkirim! Hubungi WA Admin untuk verifikasi lebih cepat.',
            );
            refreshAll();
          }}
        />
      )}

      {showOrdersDrawer && user && (
        <MyOrdersDrawer userUid={user.uid} onClose={() => setShowOrdersDrawer(false)} />
      )}

      {showAdminPanel && isAdmin && user && (
        <AdminPanel
          adminUid={user.uid}
          settings={settings}
          listings={listings}
          onClose={() => setShowAdminPanel(false)}
          onDataUpdated={refreshAll}
        />
      )}
    </div>
  );
}
