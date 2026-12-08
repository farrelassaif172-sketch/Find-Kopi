import { useState } from 'react';
import { ArrowUpRight, Coffee, Heart, MapPin, Star, X } from 'lucide-react';

export function ShopCard({ shop, isFavorite, onFavorite, onOpen }) {
  return (
    <article className="shop-card group">
      <button className="shop-card-image" onClick={onOpen} aria-label={`Lihat ${shop.name}`}>
        <img src={shop.image_url || 'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=1200&q=85'} alt="" />
        <span className="price-chip">{({ LOW: 'Rp', MID: 'Rp Rp', HIGH: 'Rp Rp Rp' })[shop.price_range] || 'Rp Rp'}</span>
      </button>
      <button
        className={`favorite-button ${isFavorite ? 'is-favorite' : ''}`}
        onClick={(event) => { event.stopPropagation(); onFavorite(shop); }}
        aria-label={isFavorite ? 'Hapus dari favorit' : 'Simpan ke favorit'}
      >
        <Heart size={17} fill={isFavorite ? 'currentColor' : 'none'} />
      </button>
      <button className="shop-card-body" onClick={onOpen}>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 text-left">
            <span className="eyebrow">{shop.category_name || 'Kedai kopi'}</span>
            <h3 className="shop-title">{shop.name}</h3>
          </div>
          <span className="rating"><Star size={14} fill="currentColor" /> {Number(shop.average_rating || 0).toFixed(1)}</span>
        </div>
        <div className="shop-meta"><MapPin size={14} /> <span>{shop.district_name || shop.address}</span></div>
        <div className="card-bottom"><span>{shop.opening_hours || 'Jam operasional tersedia'}</span><ArrowUpRight size={17} /></div>
      </button>
    </article>
  );
}

export function AuthDialog({ onClose, onSuccess }) {
  const [mode, setMode] = useState('login');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    const form = new FormData(event.currentTarget);
    try {
      await onSuccess(mode, Object.fromEntries(form.entries()));
    } catch (issue) {
      setError(issue.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="dialog-card auth-card">
        <button className="dialog-close" onClick={onClose} aria-label="Tutup"><X size={20} /></button>
        <div className="brand-mark large-mark"><Coffee size={24} /></div>
        <span className="eyebrow">{mode === 'login' ? 'Selamat datang kembali' : 'Mulai perjalanan kopimu'}</span>
        <h2>{mode === 'login' ? 'Masuk ke Find Kopi' : 'Buat akun baru'}</h2>
        <p className="dialog-copy">Simpan tempat favorit dan bagikan pengalaman ngopimu.</p>
        <form className="form-stack" onSubmit={submit}>
          {mode === 'register' && <label>Nama lengkap<input name="full_name" autoComplete="name" required minLength={2} maxLength={100} /></label>}
          <label>Email<input name="email" type="email" autoComplete="email" required /></label>
          <label>Kata sandi<input name="password" type="password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} required minLength={8} /></label>
          {error && <p className="form-error">{error}</p>}
          <button className="button-primary w-full" disabled={busy}>{busy ? 'Memproses…' : mode === 'login' ? 'Masuk' : 'Daftar'}</button>
        </form>
        <p className="switch-auth">
          {mode === 'login' ? 'Belum punya akun?' : 'Sudah punya akun?'}{' '}
          <button onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setError(''); }}>
            {mode === 'login' ? 'Daftar sekarang' : 'Masuk'}
          </button>
        </p>
      </section>
    </div>
  );
}

export function AdminLogin({ onHome, onLogin }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    const form = Object.fromEntries(new FormData(event.currentTarget).entries());
    try {
      await onLogin(form);
    } catch (issue) {
      setError(issue.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="admin-access">
      <div className="brand-mark large-mark"><Coffee size={23} /></div>
      <span className="eyebrow">RUANG ADMIN FIND KOPI</span>
      <h1>Masuk sebagai administrator</h1>
      <p>Gunakan email dan kata sandi akun yang memiliki role admin.</p>
      <form className="admin-login-form" onSubmit={submit}>
        <label>Email administrator<input name="email" type="email" autoComplete="username" required /></label>
        <label>Kata sandi<input name="password" type="password" autoComplete="current-password" required /></label>
        {error && <p className="form-error" role="alert">{error}</p>}
        <button className="button-primary" disabled={busy}>{busy ? 'Memeriksa akun…' : 'Masuk ke panel admin'}</button>
      </form>
      <p className="admin-setup-note">Belum punya akun admin? Atur <code>ADMIN_EMAIL</code> dan <code>ADMIN_PASSWORD</code> di <code>backend/.env</code>, lalu mulai ulang API.</p>
      <button className="text-button mt-3" onClick={onHome}>Kembali ke beranda</button>
    </main>
  );
}

export function ShopDialog({ shop, onClose, onReview }) {
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [reviewError, setReviewError] = useState('');
  const [sending, setSending] = useState(false);
  if (!shop) return null;

  async function submitReview(event) {
    event.preventDefault();
    setSending(true);
    setReviewError('');
    try {
      await onReview({ rating, comment });
      setComment('');
    } catch (error) {
      setReviewError(error.message);
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="dialog-card shop-dialog">
        <button className="dialog-close" onClick={onClose} aria-label="Tutup"><X size={20} /></button>
        <img className="detail-cover" src={shop.image_url} alt="" />
        <div className="detail-content">
          <span className="eyebrow">{shop.category_name} · {shop.district_name}</span>
          <div className="flex items-start justify-between gap-3">
            <h2>{shop.name}</h2>
            <span className="rating detail-rating"><Star size={15} fill="currentColor" /> {Number(shop.average_rating || 0).toFixed(1)} <small>({shop.review_count})</small></span>
          </div>
          <p className="detail-description">{shop.description}</p>
          <div className="detail-facts"><span><MapPin size={15} />{shop.address}</span><span><Coffee size={15} />{shop.opening_hours || 'Jam buka belum tersedia'}</span></div>
          <a className="route-link" href={`https://www.openstreetmap.org/directions?to=${shop.latitude}%2C${shop.longitude}`} target="_blank" rel="noreferrer">Lihat rute di peta <ArrowUpRight size={15} /></a>
          <div className="detail-section">
            <div className="section-heading"><h3>Menu favorit</h3><span>{shop.menus?.length || 0} menu</span></div>
            {shop.menus?.length ? shop.menus.map((menu) => (
              <div className="menu-row" key={menu.menu_id}><span>{menu.name}</span><strong>{new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(menu.price)}</strong></div>
            )) : <p className="empty-note">Belum ada menu yang ditambahkan.</p>}
          </div>
          <div className="detail-section">
            <div className="section-heading"><h3>Ulasan pengunjung</h3><span>{shop.reviews?.length || 0}</span></div>
            {shop.reviews?.length ? shop.reviews.map((review) => (
              <div className="review-row" key={review.review_id}>
                <div className="review-author">{review.full_name}<span><Star size={12} fill="currentColor" /> {review.rating}</span></div>
                <p>{review.comment || 'Pengunjung memberi rating tanpa komentar.'}</p>
              </div>
            )) : <p className="empty-note">Jadi yang pertama membagikan pengalaman.</p>}
            <form className="review-form" onSubmit={submitReview}>
              <label>Bagikan pengalamanmu
                <select value={rating} onChange={(event) => setRating(Number(event.target.value))}>
                  {[5, 4, 3, 2, 1].map((value) => <option value={value} key={value}>{value} bintang</option>)}
                </select>
              </label>
              <textarea value={comment} onChange={(event) => setComment(event.target.value)} placeholder="Apa yang paling kamu suka?" maxLength={2000} />
              {reviewError && <p className="form-error">{reviewError}</p>}
              <button className="button-outline" disabled={sending}>{sending ? 'Mengirim…' : 'Kirim ulasan'}</button>
            </form>
          </div>
        </div>
      </section>
    </div>
  );
}

export function ProfileDialog({ user, onClose, onSave, onLogout }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    const data = Object.fromEntries(new FormData(event.currentTarget).entries());
    try {
      await onSave(data);
    } catch (issue) {
      setError(issue.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="dialog-card profile-card">
        <button className="dialog-close" onClick={onClose} aria-label="Tutup"><X size={20} /></button>
        <span className="eyebrow">Akun kamu</span><h2>Profil pengguna</h2>
        <form className="form-stack" onSubmit={submit}>
          <label>Nama lengkap<input name="full_name" defaultValue={user.full_name} required minLength={2} maxLength={100} /></label>
          <label>Email<input value={user.email} disabled /></label>
          <label>Nomor telepon<input name="phone" defaultValue={user.phone || ''} maxLength={30} /></label>
          {error && <p className="form-error">{error}</p>}
          <button className="button-primary" disabled={busy}>{busy ? 'Menyimpan…' : 'Simpan perubahan'}</button>
        </form>
        <button className="logout-button" onClick={onLogout}>Keluar dari akun</button>
      </section>
    </div>
  );
}

