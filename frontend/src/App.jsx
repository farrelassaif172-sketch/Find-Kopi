import { useCallback, useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowDown, ArrowRight, ArrowUpRight, Check, ChevronDown, Coffee,
  MapPin, Menu, Search, SlidersHorizontal, Sparkles, Star, X
} from 'lucide-react';
import { apiRequest, getToken, saveToken } from './api.js';
import AdminPanel from './AdminPanel.jsx';
import BusinessAnalysis from './BusinessAnalysis.jsx';
import MapView from './MapView.jsx';
import { AdminLogin, AuthDialog, ProfileDialog, ShopCard, ShopDialog } from './components.jsx';

export default function App() {
  const navigate = useNavigate();
  const location = useLocation();
  const [user, setUser] = useState(null);
  const [shops, setShops] = useState([]);
  const [categories, setCategories] = useState([]);
  const [districts, setDistricts] = useState([]);
  const [recommendations, setRecommendations] = useState([]);
  const [promotions, setPromotions] = useState([]);
  const [favorites, setFavorites] = useState([]);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const [district, setDistrict] = useState('');
  const [priceRange, setPriceRange] = useState('');
  const [minimumRating, setMinimumRating] = useState('');
  const [sortMode, setSortMode] = useState('rating');
  const [showMap, setShowMap] = useState(false);
  const [activeView, setActiveView] = useState('home');
  const [selectedShop, setSelectedShop] = useState(null);
  const [authOpen, setAuthOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [apiError, setApiError] = useState('');
  const [dataReady, setDataReady] = useState(false);

  const loadBaseData = useCallback(async () => {
    const [categoryResult, districtResult, recommendationResult, promotionResult] = await Promise.allSettled([
      apiRequest('/categories'),
      apiRequest('/districts'),
      apiRequest('/recommendations'),
      apiRequest('/promotions')
    ]);
    const failures = [];
    if (categoryResult.status === 'fulfilled') setCategories(categoryResult.value.categories);
    else failures.push(categoryResult.reason.message);
    if (districtResult.status === 'fulfilled') setDistricts(districtResult.value.districts);
    else failures.push(districtResult.reason.message);
    if (recommendationResult.status === 'fulfilled') setRecommendations(recommendationResult.value.shops);
    else failures.push(recommendationResult.reason.message);
    if (promotionResult.status === 'fulfilled') setPromotions(promotionResult.value.promotions);
    else failures.push(promotionResult.reason.message);
    setApiError(failures[0] || '');
    setDataReady(true);
  }, []);

  const loadShops = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (query.trim()) params.set('q', query.trim());
      if (category) params.set('category', category);
      if (district) params.set('district', district);
      if (priceRange) params.set('price', priceRange);
      if (minimumRating) params.set('min_rating', minimumRating);
      const search = params.toString();
      const result = await apiRequest(`/shops${search ? `?${search}` : ''}`);
      const sorted = [...result.shops];
      if (sortMode === 'name') sorted.sort((a, b) => a.name.localeCompare(b.name, 'id'));
      else if (sortMode === 'review') sorted.sort((a, b) => Number(b.review_count) - Number(a.review_count));
      setShops(sorted);
    } catch (error) {
      setApiError(error.message);
    }
  }, [query, category, district, priceRange, minimumRating, sortMode]);

  useEffect(() => {
    loadBaseData();
    if (getToken()) {
      apiRequest('/auth/me')
        .then(({ user: currentUser }) => setUser(currentUser))
        .catch((error) => {
          saveToken(null);
          setApiError(error.message);
        });
    }
  }, [loadBaseData]);

  useEffect(() => {
    const timer = window.setTimeout(loadShops, 180);
    return () => window.clearTimeout(timer);
  }, [loadShops]);

  useEffect(() => {
    if (!user) {
      setFavorites([]);
      return;
    }
    apiRequest('/favorites')
      .then(({ shops: saved }) => setFavorites(saved))
      .catch((error) => setApiError(error.message));
  }, [user]);

  async function handleAuth(mode, values) {
    const { token, user: signedIn } = await apiRequest(
      `/auth/${mode === 'register' ? 'register' : 'login'}`,
      { method: 'POST', body: JSON.stringify(values) }
    );
    saveToken(token);
    setUser(signedIn);
    setAuthOpen(false);
    setApiError('');
    if (activeView === 'favorites') {
      const { shops: saved } = await apiRequest('/favorites');
      setFavorites(saved);
    }
  }

  async function handleAdminLogin(values) {
    const result = await apiRequest('/auth/login', {
      method: 'POST',
      body: JSON.stringify(values)
    });
    if (result.user.role !== 'ADMIN') {
      throw new Error('Akun ini bukan administrator. Gunakan akun dengan role ADMIN.');
    }
    saveToken(result.token);
    setUser(result.user);
    setApiError('');
  }

  function signOut() {
    saveToken(null);
    setUser(null);
    setFavorites([]);
    setProfileOpen(false);
    if (location.pathname === '/admin') navigate('/');
  }

  async function toggleFavorite(shop) {
    if (!user) {
      setAuthOpen(true);
      return;
    }
    const saved = favorites.some((item) => item.shop_id === shop.shop_id);
    try {
      if (saved) {
        await apiRequest(`/favorites/${shop.shop_id}`, { method: 'DELETE' });
        setFavorites((current) => current.filter((item) => item.shop_id !== shop.shop_id));
      } else {
        await apiRequest(`/favorites/${shop.shop_id}`, { method: 'POST' });
        setFavorites((current) => [shop, ...current]);
      }
    } catch (error) {
      setApiError(error.message);
    }
  }

  async function openShop(shop) {
    try {
      const result = await apiRequest(`/shops/${shop.shop_id}`);
      setSelectedShop(result.shop);
    } catch (error) {
      setApiError(error.message);
    }
  }

  async function submitReview(values) {
    if (!user) {
      setAuthOpen(true);
      throw new Error('Masuk atau daftar terlebih dahulu untuk memberi ulasan.');
    }
    await apiRequest(`/shops/${selectedShop.shop_id}/reviews`, {
      method: 'POST',
      body: JSON.stringify(values)
    });
    await openShop(selectedShop);
    await loadShops();
  }

  async function saveProfile(values) {
    const { user: updatedUser } = await apiRequest('/auth/me', {
      method: 'PATCH',
      body: JSON.stringify(values)
    });
    setUser(updatedUser);
    setProfileOpen(false);
  }

  const displayedShops = activeView === 'favorites' ? favorites : shops;
  const mapItems = useMemo(() => displayedShops.map((shop) => ({ ...shop, mapType: 'shop' })), [displayedShops]);
  const isAdminPage = location.pathname === '/admin';

  if (location.pathname === '/analysis') {
    return (
      <>
        <BusinessAnalysis user={user} onBack={() => navigate('/')} onLogin={() => setAuthOpen(true)} />
        {authOpen && <AuthDialog onClose={() => setAuthOpen(false)} onSuccess={handleAuth} />}
      </>
    );
  }

  if (isAdminPage) {
    if (user?.role !== 'ADMIN') return <AdminLogin onHome={() => navigate('/')} onLogin={handleAdminLogin} />;
    return <AdminPanel onExit={() => navigate('/')} />;
  }

  return (
    <div className="app-shell">
      <header className="site-header">
        <button className="brand" onClick={() => { setActiveView('home'); window.scrollTo({ top: 0, behavior: 'smooth' }); }} aria-label="Find Kopi beranda">
          <span className="brand-mark"><Coffee size={19} /></span><span className="brand-name">find<span>kopi</span><small>PANGKALPINANG</small></span>
        </button>
        <nav className={`main-nav ${mobileMenuOpen ? 'mobile-open' : ''}`}>
          <button className={activeView === 'home' ? 'nav-active' : ''} onClick={() => { setActiveView('home'); setMobileMenuOpen(false); }}>Jelajahi</button>
          <button onClick={() => { document.getElementById('rekomendasi')?.scrollIntoView({ behavior: 'smooth' }); setMobileMenuOpen(false); }}>Rekomendasi</button>
          {user && <button className={activeView === 'favorites' ? 'nav-active' : ''} onClick={() => { setActiveView('favorites'); setMobileMenuOpen(false); }}>Favorit</button>}
        </nav>
        <div className="header-actions">
          <button className="admin-entry" onClick={() => navigate('/admin')}>{user?.role === 'ADMIN' ? 'Admin studio' : 'Login Admin'} <ArrowUpRight size={14} /></button>
          {user ? (
            <button className="user-button" onClick={() => setProfileOpen(true)}><span className="avatar">{user.full_name?.[0]?.toUpperCase() || 'U'}</span><span className="user-button-name">{user.full_name?.split(' ')[0]}</span><ChevronDown size={15} /></button>
          ) : <button className="button-dark header-login" onClick={() => setAuthOpen(true)}>Masuk / Daftar</button>}
          <button className="mobile-menu-button" onClick={() => setMobileMenuOpen(!mobileMenuOpen)} aria-label="Buka menu">{mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}</button>
        </div>
      </header>

      <main>
        <section className="hero-section">
          <div className="hero-grain" />
          <div className="hero-copy">
            <div className="hero-label"><span /> CERITA KOPI, CERITA KOTA</div>
            <h1>Temukan tempat<br />ceritamu <em>dimulai.</em></h1>
            <p>Sudut nyaman, kopi yang pas, dan cerita yang selalu punya tempat. Temukan kedai favoritmu di Pangkalpinang.</p>
            <div className="hero-search">
              <Search size={19} />
              <input value={query} onChange={(event) => { setQuery(event.target.value); setActiveView('home'); }} placeholder="Cari nama kedai, area, atau suasana…" aria-label="Cari kedai kopi" />
              <button onClick={() => document.getElementById('jelajahi')?.scrollIntoView({ behavior: 'smooth' })}>Cari <ArrowRight size={16} /></button>
            </div>
            <div className="hero-social-proof"><div className="proof-avatars"><span>R</span><span>A</span><span>D</span><span>+</span></div><span>Jelajahi tempat baru bersama komunitas lokal</span></div>
          </div>
          <div className="hero-visual">
            <img className="hero-image" src="https://images.unsplash.com/photo-1442512595331-e89e73853f31?auto=format&fit=crop&w=1400&q=90" alt="Suasana hangat di sebuah kedai kopi" />
            <div className="hero-image-shade" />
            <div className="floating-note"><span className="note-icon"><MapPin size={16} /></span><span><b>Pangkalpinang</b><small>7 kecamatan, banyak cerita</small></span></div>
            <div className="image-caption"><span>01 — FIND YOUR SLOW MOMENT</span><span><Sparkles size={14} /> LOCAL FAVORITE</span></div>
          </div>
          <div className="hero-side-note">BANGKA BELITUNG <span>·</span> 02°07' LS</div>
        </section>

        <section className="discover-section section-wrap" id="jelajahi">
          <div className="section-topline"><span className="eyebrow"><span className="tiny-dot" /> PETA RASA LOKAL</span><span className="section-coordinate">PANGKALPINANG, BANGKA BELITUNG</span></div>
          <div className="section-title-row">
            <div><h2>{activeView === 'favorites' ? 'Sudut favoritmu.' : 'Cari yang cocok.'}</h2><p>{activeView === 'favorites' ? 'Kedai yang kamu simpan, selalu dekat.' : 'Dari kopi cepat sampai sore yang panjang.'}</p></div>
            <div className="view-switch"><button className={!showMap ? 'selected' : ''} onClick={() => setShowMap(false)}>Kartu</button><button className={showMap ? 'selected' : ''} onClick={() => setShowMap(true)}><MapPin size={14} /> Peta</button></div>
          </div>
          {categories.length > 0 && activeView === 'home' && (
            <div className="category-scroller">
              <button className={`category-pill ${!category ? 'selected' : ''}`} onClick={() => setCategory('')}><span>✦</span>Semua tempat</button>
              {categories.map((item) => <button className={`category-pill ${category === item.slug ? 'selected' : ''}`} key={item.category_id} onClick={() => setCategory(category === item.slug ? '' : item.slug)}>{item.name}</button>)}
            </div>
          )}
          <div className="filter-toolbar">
            <div className="filter-label"><SlidersHorizontal size={15} /> FILTER</div>
            <select value={district} onChange={(event) => setDistrict(event.target.value)} aria-label="Filter kecamatan"><option value="">Semua kecamatan</option>{districts.map((item) => <option value={item.district_name} key={item.district_id}>{item.district_name}</option>)}</select>
            <select value={priceRange} onChange={(event) => setPriceRange(event.target.value)} aria-label="Filter harga"><option value="">Semua harga</option><option value="LOW">Terjangkau · Rp</option><option value="MID">Menengah · Rp Rp</option><option value="HIGH">Premium · Rp Rp Rp</option></select>
            <select value={minimumRating} onChange={(event) => setMinimumRating(event.target.value)} aria-label="Filter rating"><option value="">Semua rating</option><option value="3">3+ bintang</option><option value="4">4+ bintang</option><option value="4.5">4.5+ bintang</option></select>
            <label className="sort-control">Urutkan<select value={sortMode} onChange={(event) => setSortMode(event.target.value)}><option value="rating">Paling direkomendasikan</option><option value="review">Paling banyak diulas</option><option value="name">Nama A–Z</option></select></label>
            {(district || priceRange || minimumRating || category) && <button className="clear-filter" onClick={() => { setDistrict(''); setPriceRange(''); setMinimumRating(''); setCategory(''); }}>Hapus filter <X size={13} /></button>}
          </div>
          {apiError && <div className="error-banner" role="alert"><span>{apiError}</span><button onClick={() => setApiError('')} aria-label="Tutup"><X size={16} /></button></div>}
          {showMap ? <MapView items={mapItems} height="520px" /> : (
            <div className="shop-grid">
              {displayedShops.map((shop) => <ShopCard key={shop.shop_id} shop={shop} isFavorite={favorites.some((item) => item.shop_id === shop.shop_id)} onFavorite={toggleFavorite} onOpen={() => openShop(shop)} />)}
              {dataReady && displayedShops.length === 0 && <div className="empty-results"><Coffee size={30} /><h3>{activeView === 'favorites' ? 'Belum ada tempat tersimpan' : 'Belum ada kedai yang cocok'}</h3><p>{activeView === 'favorites' ? 'Simpan kedai yang ingin kamu kunjungi nanti.' : 'Coba ubah kata pencarian atau filter yang digunakan.'}</p>{activeView === 'favorites' && <button className="button-outline" onClick={() => setActiveView('home')}>Jelajahi kedai</button>}</div>}
            </div>
          )}
          {!showMap && displayedShops.length > 0 && <div className="results-footnote">MENAMPILKAN {displayedShops.length} KEDAI PILIHAN <span>·</span> PANGKALPINANG</div>}
        </section>

        {activeView === 'home' && recommendations.length > 0 && (
          <section className="recommend-section" id="rekomendasi">
            <div className="section-wrap">
              <div className="recommend-top"><div><span className="eyebrow"><Sparkles size={14} /> PILIHAN KOMUNITAS</span><h2>Selalu ada alasan<br />untuk mampir.</h2><p>Tempat yang dicintai pengunjung, dipilih dari rating dan cerita mereka.</p></div><button className="round-arrow" onClick={() => document.getElementById('jelajahi')?.scrollIntoView({ behavior: 'smooth' })} aria-label="Lihat kedai"><ArrowDown size={20} /></button></div>
              <div className="recommend-grid">{recommendations.slice(0, 3).map((shop, index) => <button className="recommend-card" key={shop.shop_id} onClick={() => openShop(shop)}><span className="recommend-number">0{index + 1}</span><img src={shop.image_url} alt="" /><span className="recommend-caption"><b>{shop.name}</b><small><MapPin size={12} />{shop.district_name || shop.address}</small></span><span className="recommend-rating"><Star size={13} fill="currentColor" />{Number(shop.average_rating || 0).toFixed(1)}</span></button>)}</div>
            </div>
          </section>
        )}

        {activeView === 'home' && promotions.length > 0 && (
          <section className="promo-section section-wrap">
            <div className="section-topline"><span className="eyebrow"><span className="tiny-dot" /> KABAR DARI KEDAI</span><span className="section-coordinate">PENAWARAN TERBARU</span></div>
            <div className="section-title-row"><div><h2>Hal kecil yang menyenangkan.</h2><p>Promo pilihan dari kedai lokal.</p></div></div>
            <div className="promo-grid">{promotions.slice(0, 3).map((promo) => <article className="promo-card" key={promo.promo_id}><span className="promo-spark"><Sparkles size={18} /></span><span className="eyebrow">{promo.shop_name || 'Find Kopi memilih'}</span><h3>{promo.title}</h3><p>{promo.description}</p><div className="promo-bottom"><b>{promo.discount_label || 'Promo kedai'}</b><span>Berlaku hingga {new Date(promo.ends_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })}</span></div></article>)}</div>
          </section>
        )}

        <section className="business-cta">
          <div className="business-copy"><span className="eyebrow">UNTUK PEMILIK USAHA</span><h2>Lokasi yang tepat<br />mengubah segalanya.</h2><p>Bandingkan pesaing, akses titik keramaian, dan biaya sewa sebelum menentukan lokasi kedai berikutnya.</p>          <button className="button-light" onClick={() => navigate('/analysis')}>Mulai analisis lokasi <ArrowUpRight size={16} /></button></div>
          <div className="business-visual"><div className="map-orbit orbit-one" /><div className="map-orbit orbit-two" /><div className="business-pin pin-one"><MapPin size={17} /></div><div className="business-pin pin-two"><Coffee size={17} /></div><div className="business-pin pin-three"><Star size={16} /></div><div className="business-score"><span>ESTIMASI POTENSI LOKASI</span><strong>88<small>/100</small></strong><span className="score-trend"><Check size={12} /> CUKUP POTENSIAL</span></div></div>
        </section>
      </main>

      <footer className="site-footer"><button className="brand footer-brand" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}><span className="brand-mark"><Coffee size={18} /></span><span className="brand-name">find<span>kopi</span><small>PANGKALPINANG</small></span></button><span>Ruang untuk jeda, dan semua cerita di antaranya.</span><button className="footer-admin-link" onClick={() => navigate('/admin')}>Login Admin <ArrowUpRight size={13} /></button><span>© 2026 FIND KOPI · BANGKA BELITUNG</span></footer>

      {selectedShop && <ShopDialog shop={selectedShop} onClose={() => setSelectedShop(null)} onReview={submitReview} />}
      {authOpen && <AuthDialog onClose={() => setAuthOpen(false)} onSuccess={handleAuth} />}
      {profileOpen && user && <ProfileDialog user={user} onClose={() => setProfileOpen(false)} onSave={saveProfile} onLogout={signOut} />}
    </div>
  );
}

