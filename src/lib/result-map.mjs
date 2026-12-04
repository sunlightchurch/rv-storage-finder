import leafletCss from 'leaflet/dist/leaflet.css?url';
import L from 'leaflet';

function ensureLeafletCss() {
  if (document.querySelector('link[data-leaflet]')) return Promise.resolve();
  return new Promise((resolve) => {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = leafletCss;
    link.dataset.leaflet = 'true';
    link.onload = () => resolve();
    link.onerror = () => resolve();
    document.head.append(link);
  });
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]
  ));
}

function money(amount) {
  const rounded = Math.round(Number(amount) * 100) / 100;
  if (!Number.isFinite(rounded)) return null;
  return Number.isInteger(rounded) ? `$${rounded}` : `$${rounded.toFixed(2)}`;
}

function ratingText(value) {
  const rating = Number(value);
  if (!Number.isFinite(rating) || rating < 1 || rating > 5) return null;
  return rating.toFixed(1);
}

function groupPoints(points) {
  const groups = new Map();
  for (const point of points) {
    const key = `${Number(point.lat).toFixed(5)},${Number(point.lng).toFixed(5)}`;
    const list = groups.get(key) || [];
    list.push(point);
    groups.set(key, list);
  }
  return [...groups.values()];
}

export async function mountResultMap(frame, points, onSelect, area = []) {
  await ensureLeafletCss();
  const map = L.map(frame, {
    scrollWheelZoom: false,
    zoomControl: true,
  });
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
  }).addTo(map);

  if (!points.length && area.length) {
    if (area.length === 1) map.setView([area[0].lat, area[0].lng], 12);
    else map.fitBounds(area.map((place) => [place.lat, place.lng]), { padding: [36, 36], maxZoom: 11 });
    return map;
  }

  const bounds = [];
  for (const group of groupPoints(points)) {
    const first = group[0];
    const prices = group.map((point) => point.price).filter((price) => price != null);
    const label = prices.length ? money(Math.min(...prices)) : null;
    const rating = group.length === 1 ? ratingText(group[0].rating) : null;
    const priceHtml = label
      ? `<span class="pin-price">${escapeHtml(label)}</span>`
      : '<span class="pin-dot"></span>';
    const rateHtml = rating ? `<span class="pin-rate">★ ${escapeHtml(rating)}</span>` : '';
    const icon = L.divIcon({
      className: label ? 'price-pin' : 'dot-pin',
      html: `<span class="pin-stack">${priceHtml}${rateHtml}</span>`,
      iconSize: label ? [96, rating ? 52 : 36] : [18, 18],
      iconAnchor: label ? [48, rating ? 26 : 18] : [9, 9],
    });
    const marker = L.marker([first.lat, first.lng], { icon, keyboard: true, title: first.name });
    const rows = group.map((point) => {
      const price = point.price != null ? `${money(point.price)}/mo` : 'Price not posted';
      const stars = ratingText(point.rating);
      const rated = stars ? ` · ★ ${stars}${point.reviewCount ? ` (${point.reviewCount})` : ''}` : '';
      const where = point.approx === 'zip' ? ' ZIP center.' : point.approx === 'street' ? ' Street location.' : '';
      return `<button type="button" class="pin-jump" data-pin-jump="${escapeHtml(point.id)}">${escapeHtml(point.name)} — ${escapeHtml(price)}${escapeHtml(rated)}${escapeHtml(where)}</button>`;
    });
    marker.bindPopup(`<div class="pin-popup">${rows.join('')}</div>`);
    if (group.length === 1) marker.on('click', () => onSelect(first.id));
    marker.setZIndexOffset(label ? 200 : 0);
    marker.addTo(map);
    const pin = marker.getElement();
    if (pin) pin.dataset.pins = group.map((point) => point.id).join(' ');
    bounds.push([first.lat, first.lng]);
  }

  if (bounds.length === 1) map.setView(bounds[0], 13);
  else if (bounds.length) map.fitBounds(bounds, { padding: [36, 36], maxZoom: 14 });
  return map;
}
