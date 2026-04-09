const screens = [...document.querySelectorAll('.screen')];
const toast = document.getElementById('toast');
const countdownText = document.getElementById('countdownText');

const trailTitle = document.getElementById('trailTitle');
const trailDescription = document.getElementById('trailDescription');
const editorStatusTitle = document.getElementById('editorStatusTitle');
const editorStatusText = document.getElementById('editorStatusText');
const pointForm = document.getElementById('pointForm');
const pointTitle = document.getElementById('pointTitle');
const pointType = document.getElementById('pointType');
const pointHint = document.getElementById('pointHint');
const pointRadius = document.getElementById('pointRadius');
const pointOrder = document.getElementById('pointOrder');
const pointRequirePhoto = document.getElementById('pointRequirePhoto');
const pointsList = document.getElementById('pointsList');
const pointsCount = document.getElementById('pointsCount');
const savedTrails = document.getElementById('savedTrails');
const savedCount = document.getElementById('savedCount');
const importField = document.getElementById('importField');

const playerTrailTitle = document.getElementById('playerTrailTitle');
const playerTrailDescription = document.getElementById('playerTrailDescription');
const playerPointTitle = document.getElementById('playerPointTitle');
const playerPointHint = document.getElementById('playerPointHint');
const distanceChip = document.getElementById('distanceChip');
const playerProgress = document.getElementById('playerProgress');
const playerProgressList = document.getElementById('playerProgressList');
const photoProofInput = document.getElementById('photoProofInput');
const photoProofStatus = document.getElementById('photoProofStatus');

const STORAGE_KEY = 'memorytrail_v13_trails';
let draftPoints = [];
let pendingPoint = null;
let draftMarkers = [];
let draftCircles = [];
let playerMarkers = [];
let playerCircles = [];
let playerMarker = null;
let activeTrail = null;
let playerIndex = 0;
let photoProofSelected = false;
let editorMap, playerMap;

function showScreen(name) {
  screens.forEach(screen => screen.classList.toggle('active', screen.id === `screen-${name}`));
  if (name === 'library') renderSavedTrails();
  if (name === 'player') setTimeout(() => playerMap?.invalidateSize(), 100);
  if (name === 'editor') setTimeout(() => editorMap?.invalidateSize(), 100);
}

document.addEventListener('click', (event) => {
  const trigger = event.target.closest('[data-go]');
  if (trigger) showScreen(trigger.dataset.go);
});

function showToast(message) {
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => toast.classList.remove('show'), 1900);
}

function updateCountdown() {
  const now = new Date();
  const year = now.getMonth() > 4 || (now.getMonth() === 4 && now.getDate() > 1) ? now.getFullYear() + 1 : now.getFullYear();
  const birthday = new Date(year, 4, 1);
  const days = Math.ceil((birthday - now) / (1000 * 60 * 60 * 24));
  countdownText.textContent = `${days} dager igjen`;
}
updateCountdown();

function createEditorMap() {
  editorMap = L.map('editorMap').setView([60.39299, 5.32415], 13);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; OpenStreetMap'
  }).addTo(editorMap);
  editorMap.on('click', onEditorMapClick);
}

function createPlayerMap() {
  playerMap = L.map('playerMap').setView([60.39299, 5.32415], 13);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; OpenStreetMap'
  }).addTo(playerMap);
}

function numberIcon(number) {
  return L.divIcon({
    className: 'custom-number-icon',
    html: `<div class="marker-bubble"><span>${number}</span></div>`,
    iconSize: [30, 30],
    iconAnchor: [15, 30]
  });
}

function onEditorMapClick(event) {
  pendingPoint = { lat: event.latlng.lat, lng: event.latlng.lng };
  editorStatusTitle.textContent = `Nytt punkt på kartet`;
  editorStatusText.textContent = `Fyll inn hva som skal skje på dette stedet.`;
  pointOrder.value = draftPoints.length + 1;
  pointTitle.value = '';
  pointHint.value = '';
  pointType.value = 'text';
  pointRadius.value = 40;
  pointRequirePhoto.checked = true;
  pointForm.classList.remove('disabled');
  pointTitle.focus();
}

function renderDraftPoints() {
  draftMarkers.forEach(marker => marker.remove());
  draftCircles.forEach(circle => circle.remove());
  draftMarkers = [];
  draftCircles = [];

  const ordered = [...draftPoints].sort((a,b) => a.order - b.order);
  ordered.forEach((point, index) => {
    const marker = L.marker([point.lat, point.lng], { icon: numberIcon(index + 1) }).addTo(editorMap);
    marker.bindPopup(`<strong>${escapeHtml(point.title)}</strong><br>${escapeHtml(point.hint || '')}`);
    const circle = L.circle([point.lat, point.lng], {
      radius: point.radius,
      color: '#ef7d24',
      weight: 2,
      fillColor: '#ffcc8f',
      fillOpacity: 0.18
    }).addTo(editorMap);
    draftMarkers.push(marker);
    draftCircles.push(circle);
  });

  pointsCount.textContent = `${draftPoints.length} punkt`;
  if (!draftPoints.length) {
    pointsList.className = 'points-list empty-state';
    pointsList.textContent = 'Ingen punkt lagret ennå.';
    return;
  }

  pointsList.className = 'points-list';
  pointsList.innerHTML = ordered.map((point, index) => `
    <article class="point-item">
      <div class="point-badge">${index + 1}</div>
      <div>
        <strong>${escapeHtml(point.title || `Punkt ${index + 1}`)}</strong>
        <p>${escapeHtml(labelForType(point.type))} · ${escapeHtml(point.hint || 'Ingen ekstra tekst')}</p>
        <small>${point.requirePhoto ? 'Må ta bilde' : 'Ingen bildekrav'} · ${point.radius} m geo fence</small>
      </div>
      <div class="point-actions">
        <button onclick="editPoint('${point.id}')">Rediger</button>
        <button onclick="deletePoint('${point.id}')">Slett</button>
      </div>
    </article>
  `).join('');
}

window.editPoint = function(id) {
  const point = draftPoints.find(item => item.id === id);
  if (!point) return;
  pendingPoint = { lat: point.lat, lng: point.lng, editId: point.id };
  pointTitle.value = point.title;
  pointType.value = point.type;
  pointHint.value = point.hint;
  pointRadius.value = point.radius;
  pointOrder.value = point.order;
  pointRequirePhoto.checked = point.requirePhoto;
  pointForm.classList.remove('disabled');
  editorStatusTitle.textContent = `Rediger punkt`;
  editorStatusText.textContent = 'Oppdater info og lagre på nytt.';
  editorMap.setView([point.lat, point.lng], Math.max(editorMap.getZoom(), 15));
};

window.deletePoint = function(id) {
  draftPoints = draftPoints.filter(item => item.id !== id);
  renderDraftPoints();
  showToast('Punkt slettet');
};

function labelForType(type) {
  if (type === 'video') return 'Video-hint';
  if (type === 'photo') return 'Bildebevis';
  return 'Tekst-hint';
}

function escapeHtml(text) {
  return String(text)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

document.getElementById('savePointBtn').addEventListener('click', () => {
  if (!pendingPoint) {
    showToast('Trykk på kartet først');
    return;
  }
  const title = pointTitle.value.trim() || `Punkt ${draftPoints.length + 1}`;
  const point = {
    id: pendingPoint.editId || crypto.randomUUID(),
    lat: pendingPoint.lat,
    lng: pendingPoint.lng,
    title,
    type: pointType.value,
    hint: pointHint.value.trim(),
    radius: Number(pointRadius.value) || 40,
    order: Number(pointOrder.value) || draftPoints.length + 1,
    requirePhoto: pointRequirePhoto.checked
  };

  if (pendingPoint.editId) {
    draftPoints = draftPoints.map(item => item.id === pendingPoint.editId ? point : item);
    showToast('Punkt oppdatert');
  } else {
    draftPoints.push(point);
    showToast('Punkt lagret');
  }

  pendingPoint = null;
  pointForm.classList.add('disabled');
  editorStatusTitle.textContent = 'Punkt lagret';
  editorStatusText.textContent = 'Trykk i kartet for å legge til flere stopp.';
  renderDraftPoints();
});

document.getElementById('cancelPointBtn').addEventListener('click', () => {
  pendingPoint = null;
  pointForm.classList.add('disabled');
  editorStatusTitle.textContent = 'Ingen punkt valgt';
  editorStatusText.textContent = 'Trykk på kartet for å sette første pin.';
});

document.getElementById('clearDraftBtn').addEventListener('click', () => {
  draftPoints = [];
  pendingPoint = null;
  trailTitle.value = '';
  trailDescription.value = '';
  pointForm.classList.add('disabled');
  renderDraftPoints();
  showToast('Utkast nullstilt');
});

document.getElementById('locateBtn').addEventListener('click', () => {
  useBrowserLocation((lat, lng) => {
    editorMap.setView([lat, lng], 15);
    showToast('Flyttet til din posisjon');
  });
});

function getSavedTrails() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
  } catch {
    return [];
  }
}

function setSavedTrails(trails) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(trails));
}

function buildTrailFromDraft() {
  return {
    id: crypto.randomUUID(),
    title: trailTitle.value.trim() || 'Uten tittel',
    description: trailDescription.value.trim() || '',
    createdAt: new Date().toISOString(),
    points: [...draftPoints].sort((a,b) => a.order - b.order)
  };
}

document.getElementById('saveTrailBtn').addEventListener('click', () => {
  if (!draftPoints.length) {
    showToast('Legg til minst ett punkt først');
    return;
  }
  const trails = getSavedTrails();
  const trail = buildTrailFromDraft();
  trails.unshift(trail);
  setSavedTrails(trails);
  showToast('Tur lagret');
  renderSavedTrails();
});

document.getElementById('shareTrailBtn').addEventListener('click', async () => {
  if (!draftPoints.length) {
    showToast('Lagre eller lag tur først');
    return;
  }
  const trail = buildTrailFromDraft();
  const encoded = encodeURIComponent(btoa(unescape(encodeURIComponent(JSON.stringify(trail)))));
  const url = `${location.origin}${location.pathname}#shared=${encoded}`;
  try {
    if (navigator.share) {
      await navigator.share({ title: `MemoryTrail: ${trail.title}`, text: 'Her er en MemoryTrail til deg', url });
    } else if (navigator.clipboard) {
      await navigator.clipboard.writeText(url);
      showToast('Delingslenke kopiert');
    } else {
      importField.value = url;
      showScreen('library');
      showToast('Kopier lenken manuelt');
    }
  } catch {
    showToast('Deling avbrutt');
  }
});

document.getElementById('playDraftBtn').addEventListener('click', () => {
  if (!draftPoints.length) {
    showToast('Lag minst ett punkt først');
    return;
  }
  loadTrailIntoPlayer(buildTrailFromDraft());
  showScreen('player');
});

function renderSavedTrails() {
  const trails = getSavedTrails();
  savedCount.textContent = `${trails.length} lagret`;
  if (!trails.length) {
    savedTrails.className = 'saved-list empty-state';
    savedTrails.textContent = 'Ingen turer lagret ennå.';
    return;
  }
  savedTrails.className = 'saved-list';
  savedTrails.innerHTML = trails.map(trail => `
    <article class="saved-item">
      <div class="point-badge">🗺</div>
      <div>
        <strong>${escapeHtml(trail.title)}</strong>
        <p>${escapeHtml(trail.description || 'Ingen beskrivelse')}</p>
        <small>${trail.points.length} punkt</small>
      </div>
      <div class="saved-actions">
        <button onclick="openTrail('${trail.id}')">Åpne</button>
        <button onclick="playTrail('${trail.id}')">Bruk</button>
        <button onclick="shareSavedTrail('${trail.id}')">Del</button>
        <button onclick="deleteTrail('${trail.id}')">Slett</button>
      </div>
    </article>
  `).join('');
}

window.openTrail = function(id) {
  const trail = getSavedTrails().find(item => item.id === id);
  if (!trail) return;
  trailTitle.value = trail.title;
  trailDescription.value = trail.description;
  draftPoints = JSON.parse(JSON.stringify(trail.points));
  renderDraftPoints();
  showScreen('editor');
  if (trail.points[0]) editorMap.setView([trail.points[0].lat, trail.points[0].lng], 14);
  showToast('Tur åpnet i editor');
};

window.playTrail = function(id) {
  const trail = getSavedTrails().find(item => item.id === id);
  if (!trail) return;
  loadTrailIntoPlayer(trail);
  showScreen('player');
};

window.deleteTrail = function(id) {
  setSavedTrails(getSavedTrails().filter(item => item.id !== id));
  renderSavedTrails();
  showToast('Tur slettet');
};

window.shareSavedTrail = async function(id) {
  const trail = getSavedTrails().find(item => item.id === id);
  if (!trail) return;
  const encoded = encodeURIComponent(btoa(unescape(encodeURIComponent(JSON.stringify(trail)))));
  const url = `${location.origin}${location.pathname}#shared=${encoded}`;
  try {
    if (navigator.clipboard) {
      await navigator.clipboard.writeText(url);
      showToast('Delingslenke kopiert');
    } else {
      importField.value = url;
      showToast('Kopier lenken manuelt');
    }
  } catch {
    showToast('Klarte ikke kopiere');
  }
};

function decodeSharedInput(value) {
  if (!value) return null;
  let encoded = value.trim();
  const hashIndex = encoded.indexOf('#shared=');
  if (hashIndex !== -1) encoded = encoded.slice(hashIndex + 8);
  if (encoded.startsWith('shared=')) encoded = encoded.slice(7);
  try {
    return JSON.parse(decodeURIComponent(escape(atob(decodeURIComponent(encoded)))));
  } catch {
    return null;
  }
}

document.getElementById('importTrailBtn').addEventListener('click', () => {
  const trail = decodeSharedInput(importField.value);
  if (!trail || !Array.isArray(trail.points)) {
    showToast('Fant ingen gyldig delt tur');
    return;
  }
  const trails = getSavedTrails();
  trails.unshift({ ...trail, id: crypto.randomUUID(), importedAt: new Date().toISOString() });
  setSavedTrails(trails);
  renderSavedTrails();
  showToast('Tur importert');
  importField.value = '';
});

function loadTrailIntoPlayer(trail) {
  activeTrail = JSON.parse(JSON.stringify(trail));
  playerIndex = 0;
  photoProofSelected = false;
  photoProofInput.value = '';
  photoProofStatus.textContent = 'Ingen bildebevis valgt.';
  playerTrailTitle.textContent = activeTrail.title;
  playerTrailDescription.textContent = activeTrail.description || 'Ingen beskrivelse';
  renderPlayerMap();
  renderPlayerState();
}

function renderPlayerMap() {
  playerMarkers.forEach(marker => marker.remove());
  playerCircles.forEach(circle => circle.remove());
  playerMarkers = [];
  playerCircles = [];
  playerMarker?.remove();
  playerMarker = null;

  if (!activeTrail || !activeTrail.points.length) return;
  activeTrail.points.forEach((point, index) => {
    const marker = L.marker([point.lat, point.lng], { icon: numberIcon(index + 1) }).addTo(playerMap);
    const circle = L.circle([point.lat, point.lng], {
      radius: point.radius,
      color: index === playerIndex ? '#ef7d24' : '#d0a486',
      weight: 2,
      fillColor: index === playerIndex ? '#ffcc8f' : '#f7e2cc',
      fillOpacity: 0.18
    }).addTo(playerMap);
    marker.bindPopup(`<strong>${escapeHtml(point.title)}</strong><br>${escapeHtml(point.hint || '')}`);
    playerMarkers.push(marker);
    playerCircles.push(circle);
  });
  playerMap.setView([activeTrail.points[0].lat, activeTrail.points[0].lng], 14);
}

function renderPlayerState() {
  if (!activeTrail || !activeTrail.points.length) {
    playerPointTitle.textContent = 'Klar til å starte';
    playerPointHint.textContent = 'Velg en tur først.';
    distanceChip.textContent = 'Ingen aktiv tur';
    playerProgress.textContent = '0 / 0';
    playerProgressList.className = 'points-list empty-state';
    playerProgressList.textContent = 'Ingen aktiv tur.';
    return;
  }

  if (playerIndex >= activeTrail.points.length) {
    playerPointTitle.textContent = 'Turen er ferdig 🎉';
    playerPointHint.textContent = 'Alle punkt er fullført. Nå kan du justere videre i editoren hvis du vil.';
    distanceChip.textContent = 'Fullført';
    playerProgress.textContent = `${activeTrail.points.length} / ${activeTrail.points.length}`;
  } else {
    const point = activeTrail.points[playerIndex];
    playerPointTitle.textContent = point.title;
    playerPointHint.textContent = point.hint || 'Ingen ekstra instruksjon.';
    distanceChip.textContent = `${point.radius} m geo fence`;
    playerProgress.textContent = `${playerIndex} / ${activeTrail.points.length}`;
  }

  playerProgressList.className = 'points-list';
  playerProgressList.innerHTML = activeTrail.points.map((point, index) => `
    <article class="point-item">
      <div class="point-badge">${index + 1}</div>
      <div>
        <strong>${escapeHtml(point.title)}</strong>
        <p>${escapeHtml(point.hint || 'Ingen ekstra tekst')}</p>
        <small>${index < playerIndex ? 'Ferdig' : index === playerIndex ? 'Aktivt punkt' : 'Kommer senere'}</small>
      </div>
    </article>
  `).join('');
}

function useBrowserLocation(callback) {
  if (!navigator.geolocation) {
    showToast('Nettleseren støtter ikke geolocation');
    return;
  }
  navigator.geolocation.getCurrentPosition(
    position => callback(position.coords.latitude, position.coords.longitude),
    () => showToast('Klarte ikke hente posisjon'),
    { enableHighAccuracy: true, timeout: 8000 }
  );
}

function setPlayerPosition(lat, lng) {
  playerMarker?.remove();
  playerMarker = L.circleMarker([lat, lng], {
    radius: 9,
    color: '#6e2f11',
    fillColor: '#ffffff',
    fillOpacity: 1,
    weight: 3
  }).addTo(playerMap);
  playerMap.setView([lat, lng], Math.max(playerMap.getZoom(), 15));
  if (activeTrail && activeTrail.points[playerIndex]) {
    const point = activeTrail.points[playerIndex];
    const meters = Math.round(playerMap.distance([lat, lng], [point.lat, point.lng]));
    distanceChip.textContent = meters <= point.radius ? `Innenfor sonen (${meters} m)` : `${meters} m unna`;
  }
}

document.getElementById('useMyPositionBtn').addEventListener('click', () => {
  useBrowserLocation((lat, lng) => {
    setPlayerPosition(lat, lng);
    showToast('Posisjon oppdatert');
  });
});

document.getElementById('simulateNearBtn').addEventListener('click', () => {
  if (!activeTrail || !activeTrail.points[playerIndex]) {
    showToast('Velg en tur først');
    return;
  }
  const point = activeTrail.points[playerIndex];
  setPlayerPosition(point.lat, point.lng);
  showToast('Simulerte at du er ved punktet');
});

document.getElementById('unlockBtn').addEventListener('click', () => {
  if (!activeTrail || !activeTrail.points[playerIndex]) {
    showToast('Ingen aktiv tur');
    return;
  }
  if (!playerMarker) {
    showToast('Sett eller hent posisjon først');
    return;
  }
  const point = activeTrail.points[playerIndex];
  const currentLatLng = playerMarker.getLatLng();
  const meters = playerMap.distance(currentLatLng, [point.lat, point.lng]);
  if (meters <= point.radius) {
    showToast('Du er fremme. Fullfør punktet.');
    distanceChip.textContent = `Innenfor sonen (${Math.round(meters)} m)`;
  } else {
    showToast(`Ikke nærme nok ennå (${Math.round(meters)} m)`);
  }
});

photoProofInput.addEventListener('change', () => {
  photoProofSelected = photoProofInput.files.length > 0;
  photoProofStatus.textContent = photoProofSelected ? `Bildebevis valgt: ${photoProofInput.files[0].name}` : 'Ingen bildebevis valgt.';
});

document.getElementById('completePointBtn').addEventListener('click', () => {
  if (!activeTrail || !activeTrail.points[playerIndex]) {
    showToast('Ingen aktiv tur');
    return;
  }
  const point = activeTrail.points[playerIndex];
  if (point.requirePhoto && !photoProofSelected) {
    showToast('Velg bildebevis først');
    return;
  }
  playerIndex += 1;
  photoProofSelected = false;
  photoProofInput.value = '';
  photoProofStatus.textContent = 'Ingen bildebevis valgt.';
  renderPlayerMap();
  renderPlayerState();
  showToast(playerIndex >= activeTrail.points.length ? 'Turen er fullført' : 'Punkt fullført');
});

function loadSharedTrailFromHash() {
  if (!location.hash.startsWith('#shared=')) return;
  const trail = decodeSharedInput(location.hash);
  if (!trail) return;
  importField.value = location.href;
  const trails = getSavedTrails();
  trails.unshift({ ...trail, id: crypto.randomUUID(), importedAt: new Date().toISOString() });
  setSavedTrails(trails);
  location.hash = '';
  renderSavedTrails();
  showScreen('library');
  showToast('Delt tur importert fra lenke');
}

createEditorMap();
createPlayerMap();
renderDraftPoints();
renderSavedTrails();
renderPlayerState();
loadSharedTrailFromHash();
