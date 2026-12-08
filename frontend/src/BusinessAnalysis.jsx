import { useEffect, useState } from 'react';
import { ArrowLeft, MapPin, Plus, Sparkles } from 'lucide-react';
import { apiRequest } from './api.js';
import MapView from './MapView.jsx';

const emptyCandidate = {
  site_name: '',
  district_id: '',
  monthly_rent: '',
  latitude: '-2.129',
  longitude: '106.109'
};

function formatCurrency(value) {
  return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(value || 0);
}

export default function BusinessAnalysis({ user, onBack, onLogin }) {
  const [districts, setDistricts] = useState([]);
  const [mapData, setMapData] = useState({ competitors: [], poi_places: [], candidate_sites: [] });
  const [candidates, setCandidates] = useState([]);
  const [form, setForm] = useState(emptyCandidate);
  const [pickPoint, setPickPoint] = useState(null);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function refresh() {
    const [mapResult, districtResult, candidateResult] = await Promise.all([
      apiRequest('/analysis/map-data'),
      apiRequest('/analysis/districts'),
      apiRequest('/analysis/candidates')
    ]);
    setMapData(mapResult);
    setDistricts(districtResult.districts);
    setCandidates(candidateResult.candidate_sites);
  }

  useEffect(() => {
    if (user) refresh().catch((issue) => setError(issue.message));
  }, [user]);

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const saved = await apiRequest('/analysis/candidates', {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          district_id: Number(form.district_id),
          monthly_rent: Number(form.monthly_rent),
          latitude: Number(pickPoint?.latitude ?? form.latitude),
          longitude: Number(pickPoint?.longitude ?? form.longitude)
        })
      });
      setResult(saved);
      setForm(emptyCandidate);
      setPickPoint(null);
      await refresh();
    } catch (issue) {
      setError(issue.message);
    } finally {
      setBusy(false);
    }
  }

  const mapItems = [
    ...mapData.competitors.map((item) => ({ ...item, mapType: 'competitor' })),
    ...mapData.poi_places.map((item) => ({ ...item, mapType: 'poi' })),
    ...mapData.candidate_sites.map((item) => ({ ...item, mapType: 'candidate' }))
  ];

  if (!user) {
    return (
      <div className="analysis-access">
        <button className="back-home" onClick={onBack}><ArrowLeft size={16} />Kembali ke Find Kopi</button>
        <div className="analysis-access-card"><span className="analysis-feature-icon"><MapPin size={22} /></span><span className="eyebrow">TOOLS PEMILIK USAHA</span><h1>Analisis sebelum<br />menentukan lokasi.</h1><p>Masuk untuk menyimpan kandidat dan membandingkannya dengan data pesaing, titik keramaian, dan biaya sewa di Pangkalpinang.</p><button className="button-primary" onClick={onLogin}>Masuk / Daftar</button></div>
      </div>
    );
  }

  return (
    <div className="business-analysis-page">
      <header className="analysis-header"><button className="brand" onClick={onBack}><span className="brand-mark"><MapPin size={18} /></span><span className="brand-name">find<span>kopi</span><small>LOCATION INTELLIGENCE</small></span></button><button className="button-outline" onClick={onBack}><ArrowLeft size={15} />Kembali ke direktori</button></header>
      <main className="analysis-main">
        <section className="analysis-intro"><span className="eyebrow"><Sparkles size={14} /> GEOSPATIAL SITE SELECTION</span><h1>Temukan lokasi<br /><em>yang punya potensi.</em></h1><p>Bandingkan lokasi berdasarkan kompetitor dalam radius 500 meter, jarak ke titik keramaian, dan estimasi sewa. Skor adalah indikator awal, bukan jaminan bisnis.</p></section>
        {error && <div className="error-banner" role="alert">{error}</div>}
        <div className="public-analysis-grid">
          <section className="public-map-card"><div className="analysis-map-heading"><div><span className="eyebrow">PETA KOTA</span><h2>Data lokasi Pangkalpinang</h2></div><div className="map-legend"><span><i className="legend-boundary" />Batas kecamatan</span><span><i className="legend-dot competitor" />Kompetitor</span><span><i className="legend-dot poi" />POI</span><span><i className="legend-dot candidate" />Kandidat</span></div></div><MapView items={mapItems} districts={mapData.districts} height="520px" onPick={setPickPoint} pickPoint={pickPoint} /><p className="map-hint">Klik peta untuk memilih titik kandidat atau isi koordinat secara manual.</p></section>
          <aside className="public-analysis-side">
            <section className="public-form-card"><span className="eyebrow">KANDIDAT LOKASI BARU</span><h2>Uji satu titik.</h2><p>Masukkan detail lokasi untuk mendapat estimasi awal dan menyimpannya ke daftar kandidatmu.</p>
              <form className="form-stack admin-form" onSubmit={submit}>
                <label>Nama lokasi<input value={form.site_name} onChange={(event) => setForm({ ...form, site_name: event.target.value })} required minLength={2} maxLength={100} /></label>
                <label>Kecamatan<select value={form.district_id} onChange={(event) => setForm({ ...form, district_id: event.target.value })} required><option value="">Pilih kecamatan</option>{districts.map((district) => <option value={district.district_id} key={district.district_id}>{district.district_name}</option>)}</select></label>
                <label>Estimasi sewa bulanan<input type="number" min="0" value={form.monthly_rent} onChange={(event) => setForm({ ...form, monthly_rent: event.target.value })} required /></label>
                <div className="form-grid"><label>Latitude<input type="number" step="any" value={pickPoint?.latitude ?? form.latitude} onChange={(event) => { setPickPoint(null); setForm({ ...form, latitude: event.target.value }); }} required /></label><label>Longitude<input type="number" step="any" value={pickPoint?.longitude ?? form.longitude} onChange={(event) => { setPickPoint(null); setForm({ ...form, longitude: event.target.value }); }} required /></label></div>
                <button className="button-primary" disabled={busy}><Plus size={16} />{busy ? 'Menghitung…' : 'Hitung & simpan lokasi'}</button>
              </form>
              {result && <div className="score-result"><span>Skor estimasi</span><strong>{result.suitability_score}<small>/100</small></strong><p>{result.factors.nearby_competitors_500m} pesaing dalam 500 m · POI terdekat {result.factors.nearest_poi_meters === null ? 'tidak tersedia' : `${result.factors.nearest_poi_meters} m`}</p></div>}
            </section>
            <section className="candidate-list-public"><div className="analysis-map-heading"><div><span className="eyebrow">LOKASI TERSIMPAN</span><h2>Kandidatmu</h2></div><span className="candidate-count">{candidates.length}</span></div>
              {candidates.length ? candidates.map((item) => <article className="candidate-public-row" key={item.site_id}><div><strong>{item.site_name}</strong><small>{item.district_name} · {formatCurrency(item.monthly_rent)}</small></div><b>{Number(item.suitability_score || 0).toFixed(0)}</b></article>) : <p className="empty-note">Lokasi yang kamu simpan akan muncul di sini.</p>}
            </section>
          </aside>
        </div>
      </main>
      <footer className="site-footer"><span>Skor menggunakan aturan transparan sebagai alat bantu eksplorasi.</span><span>DATA KOTA PANGKALPINANG</span></footer>
    </div>
  );
}

