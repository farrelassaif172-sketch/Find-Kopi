import { useMemo } from 'react';
import { CircleMarker, GeoJSON, MapContainer, Popup, TileLayer, useMapEvents } from 'react-leaflet';

const DEFAULT_CENTER = [-2.129, 106.109];

function MapPicker({ onPick }) {
  useMapEvents({
    click(event) {
      onPick?.({ latitude: event.latlng.lat, longitude: event.latlng.lng });
    }
  });
  return null;
}

export default function MapView({ items = [], districts = [], height = '390px', onPick, pickPoint }) {
  const markers = useMemo(() => items.filter((item) => Number.isFinite(Number(item.latitude))
    && Number.isFinite(Number(item.longitude))), [items]);
  const center = markers.length
    ? [Number(markers[0].latitude), Number(markers[0].longitude)]
    : DEFAULT_CENTER;

  return (
    <div className="map-frame" style={{ height }}>
      <MapContainer center={center} zoom={markers.length ? 13 : 12} scrollWheelZoom className="h-full w-full">
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        {districts.map((district) => (
          <GeoJSON
            key={district.district_id}
            data={typeof district.boundary_geojson === 'string' ? JSON.parse(district.boundary_geojson) : district.boundary_geojson}
            style={{ color: '#526f58', weight: 1.5, dashArray: '5 5', fillColor: '#76936b', fillOpacity: 0.035 }}
          >
            <Popup>{district.district_name}</Popup>
          </GeoJSON>
        ))}
        {markers.map((item, index) => {
          const color = item.mapType === 'competitor' ? '#d97745'
            : item.mapType === 'poi' ? '#7d8fdb'
              : item.mapType === 'candidate' ? '#c29c39'
                : '#315a45';
          return (
            <CircleMarker
              key={`${item.mapType || 'shop'}-${item.shop_id || item.site_id || item.competitor_id || item.poi_id || index}`}
              center={[Number(item.latitude), Number(item.longitude)]}
              radius={item.mapType === 'shop' || !item.mapType ? 9 : 7}
              pathOptions={{ color, fillColor: color, fillOpacity: 0.9, weight: 2 }}
            >
              <Popup>
                <strong>{item.name || item.site_name || item.shop_name || item.poi_name}</strong>
                <br />
                {item.address || item.district_name || item.poi_type || ''}
              </Popup>
            </CircleMarker>
          );
        })}
        {pickPoint && (
          <CircleMarker
            center={[pickPoint.latitude, pickPoint.longitude]}
            radius={8}
            pathOptions={{ color: '#183c32', fillColor: '#d9ed9b', fillOpacity: 1 }}
          />
        )}
        {onPick && <MapPicker onPick={onPick} />}
      </MapContainer>
    </div>
  );
}

