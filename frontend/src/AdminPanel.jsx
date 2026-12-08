import { useEffect, useMemo, useState } from 'react';
import {
  BarChart3, Coffee, FolderOpen, Gift, MapPinned, MessageSquare, Plus,
  Search, ShieldCheck, Store, Users, X
} from 'lucide-react';
import { apiRequest } from './api.js';
import MapView from './MapView.jsx';

const tabs = [
  ['overview', 'Ringkasan', BarChart3],
  ['shops', 'Kedai', Store],
  ['categories', 'Kategori', FolderOpen],
  ['menus', 'Menu & harga', Coffee],
  ['users', 'Pengguna', Users],
  ['reviews', 'Ulasan', MessageSquare],
  ['promotions', 'Promo', Gift],
  ['analysis', 'Analisis lokasi', MapPinned]
];

function money(value) {
  return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(value || 0);
}

function AdminDialog({ title, children, onClose }) {
  return (
    <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="dialog-card admin-dialog">
        <button className="dialog-close" onClick={onClose} aria-label="Tutup"><X size={20} /></button>
        <span className="eyebrow">Kelola Find Kopi</span><h2>{title}</h2>
        {children}
      </section>
    </div>
  );
}

function ShopEditor({ shop, categories, districts, onClose, onSave }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    const form = Object.fromEntries(new FormData(event.currentTarget).entries());
    form.category_id = form.category_id || null;
    form.district_id = form.district_id || null;
    form.latitude = Number(form.latitude);
    form.longitude = Number(form.longitude);
    try {
      await onSave(form);
      onClose();
    } catch (issue) {
      setError(issue.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <AdminDialog title={shop ? 'Ubah data kedai' : 'Tambah kedai'} onClose={onClose}>
      <form className="form-stack admin-form" onSubmit={submit}>
        <label>Nama kedai<input name="name" defaultValue={shop?.name || ''} required minLength={2} maxLength={120} /></label>
        <div className="form-grid">
          <label>Kategori<select name="category_id" defaultValue={shop?.category_id || ''}><option value="">Pilih kategori</option>{categories.map((item) => <option value={item.category_id} key={item.category_id}>{item.name}</option>)}</select></label>
          <label>Kecamatan<select name="district_id" defaultValue={shop?.district_id || ''}><option value="">Pilih kecamatan</option>{districts.map((item) => <option value={item.district_id} key={item.district_id}>{item.district_name}</option>)}</select></label>
        </div>
        <label>Alamat<input name="address" defaultValue={shop?.address || ''} required maxLength={255} /></label>
        <label>Deskripsi<textarea name="description" defaultValue={shop?.description || ''} rows="2" /></label>
        <div className="form-grid">
          <label>Latitude<input name="latitude" type="number" step="any" defaultValue={shop?.latitude ?? '-2.129'} required /></label>
          <label>Longitude<input name="longitude" type="number" step="any" defaultValue={shop?.longitude ?? '106.109'} required /></label>
        </div>
        <div className="form-grid">
          <label>Rentang harga<select name="price_range" defaultValue={shop?.price_range || 'MID'}><option value="LOW">Terjangkau</option><option value="MID">Menengah</option><option value="HIGH">Premium</option></select></label>
          <label>Jam buka<input name="opening_hours" defaultValue={shop?.opening_hours || ''} placeholder="08.00–22.00" /></label>
        </div>
        <div className="form-grid">
          <label>Telepon<input name="phone" defaultValue={shop?.phone || ''} /></label>
          <label>URL foto<input name="image_url" defaultValue={shop?.image_url || ''} /></label>
        </div>
        {error && <p className="form-error">{error}</p>}
        <button className="button-primary" disabled={busy}>{busy ? 'Menyimpan…' : 'Simpan kedai'}</button>
      </form>
    </AdminDialog>
  );
}

export default function AdminPanel({ onExit }) {
  const [tab, setTab] = useState('overview');
  const [data, setData] = useState({});
  const [categories, setCategories] = useState([]);
  const [districts, setDistricts] = useState([]);
  const [selectedShop, setSelectedShop] = useState('');
  const [menus, setMenus] = useState([]);
  const [editingShop, setEditingShop] = useState(null);
  const [categoryDialog, setCategoryDialog] = useState(null);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState(null);
  const [candidate, setCandidate] = useState({ site_name: '', district_id: '', monthly_rent: '', latitude: '-2.129', longitude: '106.109' });
  const [pickPoint, setPickPoint] = useState(null);
  const [analysis, setAnalysis] = useState(null);

  async function loadTab(selected = tab) {
    setError('');
    try {
      if (selected === 'overview') {
        const [dashboard, candidateRows] = await Promise.all([
          apiRequest('/admin/dashboard'),
          apiRequest('/analysis/candidates')
        ]);
        setData({ ...dashboard.stats, candidates: candidateRows.candidate_sites });
      } else if (selected === 'shops') {
        const [rows, categoryRows, districtRows] = await Promise.all([
          apiRequest('/admin/shops'), apiRequest('/admin/categories'), apiRequest('/analysis/districts')
        ]);
        setData({ shops: rows.shops });
        setCategories(categoryRows.categories);
        setDistricts(districtRows.districts);
      } else if (selected === 'categories') {
        const rows = await apiRequest('/admin/categories');
        setData({ categories: rows.categories });
      } else if (selected === 'menus') {
        const [shopRows, categoryRows, districtRows] = await Promise.all([
          apiRequest('/admin/shops'), apiRequest('/admin/categories'), apiRequest('/analysis/districts')
        ]);
        setData({ shops: shopRows.shops });
        setCategories(categoryRows.categories);
        setDistricts(districtRows.districts);
      } else if (selected === 'users') {
        const rows = await apiRequest('/admin/users');
        setData({ users: rows.users });
      } else if (selected === 'reviews') {
        const rows = await apiRequest('/admin/reviews');
        setData({ reviews: rows.reviews });
      } else if (selected === 'promotions') {
        const [promoRows, shopRows] = await Promise.all([apiRequest('/admin/promotions'), apiRequest('/admin/shops')]);
        setData({ promotions: promoRows.promotions, shops: shopRows.shops });
      } else if (selected === 'analysis') {
        const [mapData, districtRows, candidateRows] = await Promise.all([
          apiRequest('/analysis/map-data'), apiRequest('/analysis/districts'), apiRequest('/analysis/candidates')
        ]);
        setData({ mapData, districts: districtRows.districts, candidates: candidateRows.candidate_sites });
        setDistricts(districtRows.districts);
      }
    } catch (issue) {
      setError(issue.message);
    }
  }

  useEffect(() => { loadTab(tab); }, [tab]);

  useEffect(() => {
    if (!selectedShop || tab !== 'menus') {
      setMenus([]);
      return;
    }
    apiRequest(`/admin/shops/${selectedShop}/menus`)
      .then((result) => setMenus(result.menus))
      .catch((issue) => setError(issue.message));
  }, [selectedShop, tab]);

  async function saveShop(form) {
    const path = editingShop ? `/admin/shops/${editingShop.shop_id}` : '/admin/shops';
    await apiRequest(path, { method: editingShop ? 'PATCH' : 'POST', body: JSON.stringify(form) });
    await loadTab('shops');
  }

  async function saveCategory(event) {
    event.preventDefault();
    const form = Object.fromEntries(new FormData(event.currentTarget).entries());
    const path = categoryDialog?.category_id ? `/admin/categories/${categoryDialog.category_id}` : '/admin/categories';
    try {
      await apiRequest(path, { method: categoryDialog?.category_id ? 'PATCH' : 'POST', body: JSON.stringify(form) });
      setCategoryDialog(null);
      await loadTab('categories');
    } catch (issue) {
      setError(issue.message);
    }
  }

  async function addMenu(event) {
    event.preventDefault();
    const form = Object.fromEntries(new FormData(event.currentTarget).entries());
    try {
      await apiRequest(`/admin/shops/${selectedShop}/menus`, { method: 'POST', body: JSON.stringify({ ...form, price: Number(form.price) }) });
      event.currentTarget.reset();
      const result = await apiRequest(`/admin/shops/${selectedShop}/menus`);
      setMenus(result.menus);
    } catch (issue) {
      setError(issue.message);
    }
  }

  async function addPromotion(event) {
    event.preventDefault();
    const form = Object.fromEntries(new FormData(event.currentTarget).entries());
    try {
      await apiRequest('/admin/promotions', { method: 'POST', body: JSON.stringify(form) });
      event.currentTarget.reset();
      await loadTab('promotions');
    } catch (issue) {
      setError(issue.message);
    }
  }

  async function saveCandidate(event) {
    event.preventDefault();
    setError('');
    try {
      const result = await apiRequest('/analysis/candidates', {
        method: 'POST',
        body: JSON.stringify({ ...candidate, ...pickPoint, district_id: Number(candidate.district_id), monthly_rent: Number(candidate.monthly_rent), latitude: Number(pickPoint?.latitude ?? candidate.latitude), longitude: Number(pickPoint?.longitude ?? candidate.longitude) })
      });
      setAnalysis(result);
      await loadTab('analysis');
    } catch (issue) {
      setError(issue.message);
    }
  }

  async function mutate(path, method, body, selected = tab) {
    setError('');
    setBusyId(path);
    try {
      await apiRequest(path, { method, body: body === undefined ? undefined : JSON.stringify(body) });
      await loadTab(selected);
      if (selected === 'menus' && selectedShop) {
        const result = await apiRequest(`/admin/shops/${selectedShop}/menus`);
        setMenus(result.menus);
      }
    } catch (issue) {
      setError(issue.message);
    } finally {
      setBusyId(null);
    }
  }

  const mapItems = useMemo(() => {
    const mapData = data.mapData;
    if (!mapData) return [];
    return [
      ...mapData.competitors.map((item) => ({ ...item, mapType: 'competitor' })),
      ...mapData.poi_places.map((item) => ({ ...item, mapType: 'poi' })),
      ...mapData.candidate_sites.map((item) => ({ ...item, mapType: 'candidate' }))
    ];
  }, [data.mapData]);

  return (
    <div className="admin-shell">
      <aside className="admin-sidebar">
        <div className="admin-brand"><span className="brand-mark"><Coffee size={19} /></span><span>Find Kopi<small>ADMIN STUDIO</small></span></div>
        <div className="admin-menu-label">WORKSPACE</div>
        <nav className="admin-nav">
          {tabs.map(([id, label, Icon]) => (
            <button key={id} className={tab === id ? 'active' : ''} onClick={() => setTab(id)}><Icon size={17} />{label}</button>
          ))}
        </nav>
        <div className="admin-sidebar-footer"><ShieldCheck size={17} /><span>Administrator<br /><small>Panel pengelolaan</small></span></div>
      </aside>
      <main className="admin-main">
        <header className="admin-topbar"><div><span className="eyebrow">ADMIN / {tabs.find(([id]) => id === tab)?.[1]}</span><h1>{tabs.find(([id]) => id === tab)?.[1]}</h1></div><button className="button-outline" onClick={onExit}>Kembali ke aplikasi</button></header>
        {error && <div className="error-banner" role="alert">{error}<button onClick={() => setError('')} aria-label="Tutup"><X size={16} /></button></div>}
        {tab === 'overview' && (
          <div className="admin-content">
            <div className="stats-grid">
              <StatCard label="Kedai aktif" value={data.shops ?? '—'} icon={Store} />
              <StatCard label="Pengguna" value={data.users ?? '—'} icon={Users} />
              <StatCard label="Ulasan tayang" value={data.reviews ?? '—'} icon={MessageSquare} />
              <StatCard label="Promo aktif" value={data.promotions ?? '—'} icon={Gift} />
            </div>
            <section className="admin-card">
              <div className="admin-card-heading"><div><span className="eyebrow">ANALISIS SPASIAL</span><h2>Kandidat lokasi usaha</h2></div><button className="text-button" onClick={() => setTab('analysis')}>Buka analisis <MapPinned size={15} /></button></div>
              <CandidateTable rows={data.candidates || []} />
            </section>
          </div>
        )}
        {tab === 'shops' && (
          <div className="admin-content">
            <div className="admin-toolbar"><p>Kelola informasi, alamat, dan lokasi kedai.</p><button className="button-primary" onClick={() => setEditingShop({})}><Plus size={16} />Tambah kedai</button></div>
            <div className="admin-card"><ShopTable shops={data.shops || []} onEdit={setEditingShop} onDeactivate={(id) => mutate(`/admin/shops/${id}`, 'DELETE')} busyId={busyId} /></div>
            {editingShop && <ShopEditor shop={editingShop.shop_id ? editingShop : null} categories={categories} districts={districts} onClose={() => setEditingShop(null)} onSave={saveShop} />}
          </div>
        )}
        {tab === 'categories' && (
          <div className="admin-content">
            <div className="admin-toolbar"><p>Atur kategori agar pengunjung mudah menemukan suasana yang dicari.</p><button className="button-primary" onClick={() => setCategoryDialog({})}><Plus size={16} />Tambah kategori</button></div>
            <div className="admin-card"><div className="data-table"><div className="table-head"><span>Kategori</span><span>Slug</span><span>Deskripsi</span><span>Aksi</span></div>
              {(data.categories || []).map((item) => <div className="table-row" key={item.category_id}><strong>{item.name}</strong><span>{item.slug}</span><span>{item.description || '—'}</span><div className="row-actions"><button onClick={() => setCategoryDialog(item)}>Ubah</button><button className="danger-text" onClick={() => mutate(`/admin/categories/${item.category_id}`, 'DELETE')}>Hapus</button></div></div>)}
              {!data.categories?.length && <EmptyTable label="Belum ada kategori." />}
            </div></div>
          </div>
        )}
        {tab === 'menus' && (
          <div className="admin-content">
            <div className="admin-toolbar"><p>Perbarui daftar menu dan harga untuk setiap kedai.</p><label className="shop-select">Pilih kedai<select value={selectedShop} onChange={(event) => setSelectedShop(event.target.value)}><option value="">Pilih kedai…</option>{(data.shops || []).map((shop) => <option key={shop.shop_id} value={shop.shop_id}>{shop.name}</option>)}</select></label></div>
            {selectedShop ? <div className="admin-card"><div className="data-table"><div className="table-head"><span>Nama menu</span><span>Deskripsi</span><span>Harga</span><span>Aksi</span></div>
              {menus.map((menu) => <div className="table-row" key={menu.menu_id}><strong>{menu.name}</strong><span>{menu.description || '—'}</span><span>{money(menu.price)}</span><div className="row-actions"><button onClick={() => {
                const name = window.prompt('Nama menu', menu.name);
                if (name === null) return;
                const price = window.prompt('Harga (angka)', String(menu.price));
                if (price === null) return;
                mutate(`/admin/menus/${menu.menu_id}`, 'PATCH', { name, price: Number(price), description: menu.description, is_available: Boolean(menu.is_available) }, 'menus');
              }}>Ubah</button><button className="danger-text" onClick={() => mutate(`/admin/menus/${menu.menu_id}`, 'DELETE', undefined, 'menus')}>Hapus</button></div></div>)}
              {!menus.length && <EmptyTable label="Belum ada menu untuk kedai ini." />}
            </div><form className="inline-add-form" onSubmit={addMenu}><input name="name" placeholder="Nama menu" required minLength={2} /><input name="price" type="number" min="0" placeholder="Harga (Rp)" required /><input name="description" placeholder="Deskripsi (opsional)" /><button className="button-primary"><Plus size={15} />Tambah menu</button></form></div> : <div className="empty-admin-state"><Coffee size={26} /><p>Pilih kedai untuk melihat dan mengelola menunya.</p></div>}
          </div>
        )}
        {tab === 'users' && (
          <div className="admin-content"><p className="admin-intro">Kelola peran dan akses akun yang terdaftar.</p><div className="admin-card"><div className="data-table"><div className="table-head user-columns"><span>Pengguna</span><span>Peran</span><span>Status</span><span>Bergabung</span></div>
            {(data.users || []).map((user) => <div className="table-row user-columns" key={user.user_id}><div><strong>{user.full_name}</strong><small>{user.email}</small></div><select value={user.role} onChange={(event) => mutate(`/admin/users/${user.user_id}`, 'PATCH', { role: event.target.value, is_active: Boolean(user.is_active) })}><option>USER</option><option>OWNER</option><option>ADMIN</option></select><button className={`status-pill ${user.is_active ? 'status-on' : 'status-off'}`} onClick={() => mutate(`/admin/users/${user.user_id}`, 'PATCH', { role: user.role, is_active: !Boolean(user.is_active) })}>{user.is_active ? 'Aktif' : 'Nonaktif'}</button><span>{user.created_at ? new Date(user.created_at).toLocaleDateString('id-ID') : '—'}</span></div>)}
            {!data.users?.length && <EmptyTable label="Belum ada pengguna." />}
          </div></div></div>
        )}
        {tab === 'reviews' && (
          <div className="admin-content"><p className="admin-intro">Moderasi ulasan untuk menjaga ruang yang nyaman bagi semua.</p><div className="admin-card"><div className="data-table"><div className="table-head review-columns"><span>Ulasan</span><span>Kedai</span><span>Rating</span><span>Status</span></div>
            {(data.reviews || []).map((review) => <div className="table-row review-columns" key={review.review_id}><div><strong>{review.full_name}</strong><small>{review.comment || 'Tanpa komentar'}</small></div><span>{review.shop_name}</span><span className="review-stars">★ {review.rating}</span><button className={`status-pill ${review.status === 'PUBLISHED' ? 'status-on' : 'status-off'}`} onClick={() => mutate(`/admin/reviews/${review.review_id}`, 'PATCH', { status: review.status === 'PUBLISHED' ? 'HIDDEN' : 'PUBLISHED' })}>{review.status === 'PUBLISHED' ? 'Tayang' : 'Disembunyikan'}</button></div>)}
            {!data.reviews?.length && <EmptyTable label="Belum ada ulasan." />}
          </div></div></div>
        )}
        {tab === 'promotions' && (
          <div className="admin-content">
            <section className="admin-card promo-editor"><div><span className="eyebrow">KAMPANYE</span><h2>Buat promo baru</h2><p>Promo aktif akan tampil di halaman depan Find Kopi.</p></div>
              <form className="form-stack admin-form" onSubmit={addPromotion}><label>Judul promo<input name="title" required minLength={2} maxLength={120} /></label><div className="form-grid"><label>Kedai<select name="shop_id"><option value="">Semua kedai</option>{(data.shops || []).map((shop) => <option key={shop.shop_id} value={shop.shop_id}>{shop.name}</option>)}</select></label><label>Label diskon<input name="discount_label" placeholder="Contoh: Diskon 20%" /></label></div><label>Deskripsi<textarea name="description" rows="2" /></label><div className="form-grid"><label>Mulai<input name="starts_at" type="datetime-local" required /></label><label>Berakhir<input name="ends_at" type="datetime-local" required /></label></div><button className="button-primary"><Plus size={15} />Terbitkan promo</button></form>
            </section>
            <div className="admin-card"><div className="data-table"><div className="table-head promo-columns"><span>Promo</span><span>Kedai</span><span>Periode</span><span>Status / aksi</span></div>
              {(data.promotions || []).map((promo) => <div className="table-row promo-columns" key={promo.promo_id}><div><strong>{promo.title}</strong><small>{promo.discount_label || promo.description || '—'}</small></div><span>{promo.shop_name || 'Semua kedai'}</span><span>{new Date(promo.starts_at).toLocaleDateString('id-ID')} – {new Date(promo.ends_at).toLocaleDateString('id-ID')}</span><div className="row-actions"><button className="status-pill" onClick={() => mutate(`/admin/promotions/${promo.promo_id}`, 'PATCH', { is_active: !Boolean(promo.is_active) })}>{promo.is_active ? 'Aktif' : 'Nonaktif'}</button><button className="danger-text" onClick={() => mutate(`/admin/promotions/${promo.promo_id}`, 'DELETE')}>Hapus</button></div></div>)}
              {!data.promotions?.length && <EmptyTable label="Belum ada promo." />}
            </div></div>
          </div>
        )}
        {tab === 'analysis' && (
          <div className="admin-content analysis-layout">
            <section className="admin-card map-admin-card"><div className="admin-card-heading"><div><span className="eyebrow">PETA PANGKALPINANG</span><h2>Kompetitor, POI & lokasi kandidat</h2></div></div><div className="map-legend"><span><i className="legend-boundary" />Batas kecamatan</span><span><i className="legend-dot competitor" />Kompetitor</span><span><i className="legend-dot poi" />Titik keramaian</span><span><i className="legend-dot candidate" />Kandidat</span></div><MapView items={mapItems} districts={data.mapData?.districts} height="440px" onPick={setPickPoint} pickPoint={pickPoint} /><p className="map-hint">Klik peta untuk memilih titik kandidat lokasi.</p></section>
            <section className="admin-card candidate-form-card"><span className="eyebrow">SITE SELECTION</span><h2>Evaluasi titik usaha</h2><p>Skor estimasi mempertimbangkan jumlah pesaing dalam radius 500 m, jarak ke POI, dan biaya sewa.</p>
              <form className="form-stack admin-form" onSubmit={saveCandidate}><label>Nama kandidat<input value={candidate.site_name} onChange={(event) => setCandidate({ ...candidate, site_name: event.target.value })} required minLength={2} maxLength={100} /></label><label>Kecamatan<select value={candidate.district_id} onChange={(event) => setCandidate({ ...candidate, district_id: event.target.value })} required><option value="">Pilih kecamatan</option>{districts.map((item) => <option key={item.district_id} value={item.district_id}>{item.district_name}</option>)}</select></label><label>Sewa per bulan<input type="number" min="0" value={candidate.monthly_rent} onChange={(event) => setCandidate({ ...candidate, monthly_rent: event.target.value })} required /></label><div className="form-grid"><label>Latitude<input type="number" step="any" value={pickPoint?.latitude ?? candidate.latitude} onChange={(event) => { setPickPoint(null); setCandidate({ ...candidate, latitude: event.target.value }); }} required /></label><label>Longitude<input type="number" step="any" value={pickPoint?.longitude ?? candidate.longitude} onChange={(event) => { setPickPoint(null); setCandidate({ ...candidate, longitude: event.target.value }); }} required /></label></div><button className="button-primary"><MapPinned size={16} />Hitung & simpan kandidat</button></form>
              {analysis && <div className="score-result"><span>Skor kesesuaian</span><strong>{analysis.suitability_score}<small>/100</small></strong><p>{analysis.factors.nearby_competitors_500m} pesaing dalam 500 m · POI terdekat {analysis.factors.nearest_poi_meters === null ? 'tidak tersedia' : `${analysis.factors.nearest_poi_meters} m`}</p></div>}
            </section>
            <section className="admin-card candidate-list-card"><div className="admin-card-heading"><div><span className="eyebrow">DAFTAR ANALISIS</span><h2>Kandidat tersimpan</h2></div></div><CandidateTable rows={data.candidates || []} /></section>
          </div>
        )}
        {categoryDialog && <AdminDialog title={categoryDialog.category_id ? 'Ubah kategori' : 'Tambah kategori'} onClose={() => setCategoryDialog(null)}><form className="form-stack admin-form" onSubmit={saveCategory}><label>Nama kategori<input name="name" defaultValue={categoryDialog.name || ''} required minLength={2} maxLength={80} /></label><label>Deskripsi<input name="description" defaultValue={categoryDialog.description || ''} /></label><button className="button-primary">Simpan kategori</button></form></AdminDialog>}
      </main>
    </div>
  );
}

function StatCard({ label, value, icon: Icon }) {
  return <div className="stat-card"><span className="stat-icon"><Icon size={19} /></span><span className="stat-label">{label}</span><strong>{value}</strong><small>Data terhubung dari MySQL</small></div>;
}

function EmptyTable({ label }) {
  return <div className="empty-table"><Search size={19} />{label}</div>;
}

function ShopTable({ shops, onEdit, onDeactivate, busyId }) {
  return <div className="data-table"><div className="table-head shop-columns"><span>Nama kedai</span><span>Kategori & lokasi</span><span>Rentang harga</span><span>Status / aksi</span></div>
    {shops.map((shop) => <div className="table-row shop-columns" key={shop.shop_id}><div><strong>{shop.name}</strong><small>{shop.address}</small></div><span>{shop.category_name || '—'} · {shop.district_name || '—'}</span><span>{shop.price_range}</span><div className="row-actions"><button onClick={() => onEdit(shop)}>Ubah</button>{shop.is_active ? <button className="danger-text" disabled={busyId === `/admin/shops/${shop.shop_id}`} onClick={() => onDeactivate(shop.shop_id)}>Nonaktifkan</button> : <span className="status-pill status-off">Nonaktif</span>}</div></div>)}
    {!shops.length && <EmptyTable label="Belum ada kedai." />}
  </div>;
}

function CandidateTable({ rows }) {
  return <div className="candidate-table"><div className="candidate-head"><span>Nama lokasi</span><span>Kecamatan</span><span>Biaya sewa</span><span>Skor</span></div>
    {rows.map((row) => <div className="candidate-row" key={row.site_id}><strong>{row.site_name}</strong><span>{row.district_name || `Kecamatan ${row.district_id}`}</span><span>{money(row.monthly_rent)}</span><b className="score-pill">{Number(row.suitability_score || 0).toFixed(0)}</b></div>)}
    {!rows.length && <div className="empty-table">Belum ada kandidat lokasi yang tersimpan.</div>}
  </div>;
}

