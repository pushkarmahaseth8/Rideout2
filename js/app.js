/* RIDEOUT — page controller. Holds state, draws the map and lists, and wires up controls. */
(function () {
  'use strict';

  // ---------- state ----------
  const state = {
    offered: [],        // drivers added through Offer a Seat
    requests: [],       // simulated accepted seat requests
    result: null,       // latest matching run
    runId: 0,
    status: 'idle',     // idle | running | done | error
    error: null,
    selectedStudentId: null,
    selectedGroupId: null,
    showAll: false,
    driverRoutes: {},
    routesLoading: false,
    preview: null,      // candidate shown from Find a Ride
    filter: 'all',
    notice: null,
  };

  // ---------- helpers ----------
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const allStudents = () => DEMO_STUDENTS.concat(state.offered);
  const byId = (id) => allStudents().find((s) => s.id === id);
  const nameOf = (id) => (byId(id) ? byId(id).name : id);

  function seatsLeft(driverId) {
    const d = byId(driverId);
    if (!d) return 0;
    const taken = state.requests.filter((r) => r.driverId === driverId).reduce((n, r) => n + r.seats, 0);
    return d.seats - taken;
  }

  function matchedIds() {
    const ids = new Set();
    for (const g of state.result ? state.result.groups : []) {
      ids.add(g.driverId);
      g.passengerIds.forEach((p) => ids.add(p));
    }
    return ids;
  }

  // ---------- map ----------
  const map = L.map('map').setView(DSCE_CAMPUS.coords, 13);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
  }).addTo(map);

  const routeLayer = L.layerGroup().addTo(map);
  const markerLayer = L.layerGroup().addTo(map);
  L.marker(DSCE_CAMPUS.coords, {
    icon: L.divIcon({ className: '', html: '<div class="campus-tag">DSCE</div>', iconSize: [40, 18], iconAnchor: [20, 9] }),
  }).bindTooltip(DSCE_CAMPUS.name).addTo(map);

  function focusBounds(points) {
    if (points.length) map.fitBounds(L.latLngBounds(points), { padding: [48, 48], maxZoom: 15 });
  }

  function renderMap() {
    routeLayer.clearLayers();
    markerLayer.clearLayers();
    const matched = matchedIds();

    if (state.showAll) {
      Object.entries(state.driverRoutes).forEach(([id, r]) => {
        L.polyline(r.geometry, { color: '#737873', weight: 3, dashArray: '6 6' })
          .bindTooltip(`${esc(nameOf(id))} original: ${r.distanceKm.toFixed(1)} km${r.source === 'fallback' ? ' (fallback)' : ''}`, { sticky: true })
          .addTo(routeLayer);
      });
    }

    const groups = state.result ? state.result.groups : [];
    groups.forEach((g) => {
      const sel = g.driverId === state.selectedGroupId;
      const dim = state.selectedGroupId !== null && !sel ? 0.25 : 1;
      g.pairs.forEach((p) => {
        L.polyline(p.geometryOriginal, { color: '#737873', weight: sel ? 3 : 2, dashArray: '6 6', opacity: dim * 0.8 })
          .on('click', () => selectGroup(g.driverId)).addTo(routeLayer);
        L.polyline(p.geometryModified, { color: sel ? '#C8F169' : '#242C28', weight: sel ? 7 : 4, opacity: dim })
          .bindTooltip(`${esc(nameOf(g.driverId))}: +${p.detourKm.toFixed(1)} km detour, score ${p.score}`, { sticky: true })
          .on('click', () => selectGroup(g.driverId)).addTo(routeLayer);
      });
      if (sel) {
        g.pairs.forEach((p) => {
          const rider = byId(p.passengerId);
          if (rider) L.marker(rider.destination.coords, { icon: L.divIcon({ className: '', html: '<div class="drop-pin"></div>', iconSize: [12, 12], iconAnchor: [6, 6] }) })
            .bindTooltip(`${esc(rider.name)} drop-off: ${esc(rider.destination.name)}`).addTo(routeLayer);
        });
      }
    });

    if (state.preview) {
      L.polyline(state.preview.geometryModified, { color: '#C8F169', weight: 6 }).addTo(routeLayer);
    }

    allStudents().forEach((s) => {
      const cls = s.id === state.selectedStudentId ? 'selected' : matched.has(s.id) ? 'matched' : '';
      const icon = L.divIcon({
        className: '',
        html: `<div class="pin ${s.role} ${cls}">${esc(s.initials)}</div>`,
        iconSize: [30, 30],
        iconAnchor: [15, 15],
      });
      const status = matched.has(s.id) ? 'Matched' : s.role === 'driver' ? 'Offering a ride' : 'Looking for a ride';
      const popup = `<div class="popup">
          <div><b>${esc(s.name)}</b> <span class="muted">(${esc(s.id)})</span></div>
          <div class="muted">Simulated demo student · ${esc(s.role)}</div>
          <dl>
            <dt>Pickup</dt><dd>${esc(s.pickup.name)}</dd>
            <dt>Going to</dt><dd>${esc(s.destination.name)}</dd>
            <dt>Departs</dt><dd>${esc(s.departure)}</dd>
            ${s.role === 'driver' ? `<dt>Seats</dt><dd>${seatsLeft(s.id)} of ${s.seats} free</dd>` : ''}
            <dt>Status</dt><dd>${status}</dd>
          </dl></div>`;
      L.marker(s.pickup.coords, { icon, zIndexOffset: cls === 'selected' ? 1000 : 0 })
        .bindPopup(popup)
        .on('click', () => selectStudent(s.id))
        .addTo(markerLayer);
    });
  }

  // ---------- student list ----------
  function renderList() {
    const matched = matchedIds();
    const list = allStudents().filter((s) => {
      if (state.filter === 'all') return true;
      if (state.filter === 'passenger') return s.role === 'passenger';
      if (state.filter === 'driver') return s.role === 'driver';
      return matched.has(s.id);
    });
    $('activity-count').textContent = `${allStudents().length} students`;
    const ul = $('student-list');
    if (!list.length) {
      ul.innerHTML = '<li class="student-row muted">No students match this filter.</li>';
      return;
    }
    ul.innerHTML = list.map((s) => {
      const isMatched = matched.has(s.id);
      const seatText = s.role === 'driver' ? `${seatsLeft(s.id)}/${s.seats} seats` : 'passenger';
      return `<li><button class="student-row ${s.id === state.selectedStudentId ? 'active' : ''}" data-id="${esc(s.id)}">
        <span class="avatar ${s.role}">${esc(s.initials)}</span>
        <span class="row-main">
          <span class="row-name">${esc(s.name)}<small>${esc(s.id)}</small></span>
          <span class="row-dest">→ ${esc(s.destination.name)}</span>
        </span>
        <span class="row-side"><span>${esc(s.departure)}</span><span class="muted">${seatText}</span></span>
        <span class="row-status ${isMatched ? 'matched' : ''}">${isMatched ? 'Matched' : s.role === 'driver' ? 'Offering' : 'Unmatched'}</span>
      </button></li>`;
    }).join('');
  }

  // ---------- results ----------
  function renderResults() {
    const box = $('results');
    if (state.status === 'running') {
      box.innerHTML = '<div class="panel"><h3>Matching</h3><p class="muted">Fetching road routes and scoring candidates. Public routing requests are queued, so this can take a few seconds.</p></div>';
      return;
    }
    if (state.status === 'error') {
      box.innerHTML = `<div class="panel"><h3>Matching failed</h3><p class="error">${esc(state.error)}</p></div>`;
      return;
    }
    if (!state.result) {
      box.innerHTML = '<div class="panel"><h3>Match results</h3><p class="muted">Run the matching demo to see compatible driver–passenger groups with real detour distances.</p></div>';
      return;
    }
    const r = state.result;
    const banner = r.usedFallback
      ? '<div class="banner"><b>Fallback data in use.</b> Some routes came from an estimated model (straight segment × 1.35), not live OSRM road geometry. Those figures are estimates.</div>'
      : '';
    let body;
    if (!r.groups.length) {
      body = `<p class="muted">No compatible groups were found under the current thresholds. ${r.rejected.length} combinations were rejected.</p>`;
    } else {
      body = '<ul class="groups">' + r.groups.map((g) => {
        const drv = byId(g.driverId);
        const sel = g.driverId === state.selectedGroupId ? 'sel' : '';
        const pairs = g.pairs.map((p) => `
          <dl class="metrics">
            <dt>${esc(nameOf(p.passengerId))} · score</dt><dd>${p.score.toFixed(1)} / 100</dd>
            <dt>Original route</dt><dd>${p.originalKm.toFixed(1)} km</dd>
            <dt>Modified route</dt><dd>${p.modifiedKm.toFixed(1)} km</dd>
            <dt>Additional distance</dt><dd>+${p.detourKm.toFixed(1)} km</dd>
            <dt>Route overlap</dt><dd>${Math.round(p.overlapRatio * 100)}%</dd>
          </dl>`).join('');
        const est = g.pairs.some((p) => p.usingFallback) ? '<div class="estimate">Estimated (fallback) route</div>' : '';
        return `<li><button class="group ${sel}" data-group="${esc(g.driverId)}">
          <div class="group-head">${esc(drv.name)} <span>driving · ${drv.seats} seat(s)</span></div>
          <div>With ${g.passengerIds.map((p) => esc(nameOf(p))).join(', ')}</div>
          ${pairs}${est}</button></li>`;
      }).join('') + '</ul>';
    }
    const rej = r.rejected.map((x) => `<li>${esc(nameOf(x.driverId))} ↔ ${esc(nameOf(x.passengerId))}: ${esc(x.reason)}</li>`).join('');
    box.innerHTML = `<div class="panel"><h3>Match results · run ${r.runId}</h3>${banner}${body}
      <details><summary>${r.candidates.length} compatible pairs · ${r.rejected.length} rejected</summary><ul>${rej}</ul></details></div>`;
  }

  function renderStats() {
    const matched = matchedIds();
    const students = allStudents();
    const passengers = students.filter((s) => s.role === 'passenger');
    const activeRequests = passengers.filter((s) => !matched.has(s.id)).length;
    const seats = students.filter((s) => s.role === 'driver').reduce((n, d) => n + Math.max(0, seatsLeft(d.id)), 0);
    const matchedPassengers = state.result ? state.result.groups.reduce((n, g) => n + g.passengerIds.length, 0) : 0;
    $('stat-students').textContent = students.length;
    $('stat-requests').textContent = activeRequests;
    $('stat-seats').textContent = seats;
    $('stat-matches').textContent = matchedPassengers + state.requests.length;
    $('btn-rerun').disabled = !state.result || state.status === 'running';
    $('btn-run').disabled = state.status === 'running';
    $('btn-all').textContent = state.showAll ? 'Hide All Routes' : 'View All Routes';
    $('status-line').textContent = state.routesLoading ? 'Loading driver routes…' : state.notice || 'All students are simulated demo profiles.';
  }

  function renderAll() {
    renderStats();
    renderList();
    renderMap();
    renderResults();
    $('preview-note').classList.toggle('hidden', !state.preview);
    if (state.preview) $('preview-note').innerHTML = 'Previewing a candidate route from Find a Ride (lime line on the map). <button class="link-btn" id="clear-preview">Clear</button>';
  }

  // ---------- actions ----------
  async function runMatch(students) {
    const id = ++state.runId;
    state.status = 'running';
    state.error = null;
    renderAll();
    try {
      // Offer seats only what is still free after accepted simulated requests.
      const roster = students.map((s) => (s.role === 'driver' ? Object.assign({}, s, { seats: seatsLeft(s.id) }) : s));
      const result = await runMatching(roster, id);
      if (id !== state.runId) return; // a newer run started; drop this one
      state.result = result;
      state.status = 'done';
      state.selectedGroupId = null;
    } catch (e) {
      if (id !== state.runId) return;
      state.status = 'error';
      state.error = e && e.message ? e.message : 'Matching failed.';
    }
    renderAll();
  }

  function selectStudent(id) {
    state.selectedStudentId = id;
    const s = byId(id);
    if (s) focusBounds([s.pickup.coords, s.destination.coords]);
    renderAll();
  }

  function selectGroup(driverId) {
    state.selectedGroupId = state.selectedGroupId === driverId ? null : driverId;
    const g = state.result && state.result.groups.find((x) => x.driverId === driverId);
    if (g && state.selectedGroupId) focusBounds(g.pairs.flatMap((p) => p.geometryModified));
    renderAll();
  }

  async function toggleAllRoutes() {
    state.showAll = !state.showAll;
    state.selectedGroupId = null;
    if (state.showAll) {
      focusBounds(allStudents().flatMap((s) => [s.pickup.coords, s.destination.coords]));
      state.routesLoading = true;
      renderAll();
      const drivers = allStudents().filter((s) => s.role === 'driver');
      const pairs = await Promise.all(drivers.map(async (d) => [d.id, await routingService.getRoute([d.pickup.coords, d.destination.coords])]));
      state.driverRoutes = Object.fromEntries(pairs);
      state.routesLoading = false;
    } else {
      map.setView(DSCE_CAMPUS.coords, 13);
    }
    renderAll();
  }

  function resetDemo() {
    state.offered = [];
    state.requests = [];
    state.result = null;
    state.status = 'idle';
    state.error = null;
    state.selectedStudentId = null;
    state.selectedGroupId = null;
    state.showAll = false;
    state.driverRoutes = {};
    state.preview = null;
    state.notice = 'Demo reset to the original ten students.';
    map.setView(DSCE_CAMPUS.coords, 13);
    closePanels();
    renderAll();
  }

  // ---------- side panels ----------
  function fillSelect(sel, names, selected) {
    sel.innerHTML = names.map((n) => `<option ${n === selected ? 'selected' : ''}>${esc(n)}</option>`).join('');
  }
  const STARTS = ['DSCE campus centre'].concat(Object.keys(CAMPUS_PICKUPS));
  const startCoords = (label) => (label === 'DSCE campus centre' ? DSCE_CAMPUS.coords : CAMPUS_PICKUPS[label].coords);

  function openPanel(which) {
    closePanels();
    $(which === 'find' ? 'find-panel' : 'offer-panel').classList.remove('hidden');
  }
  function closePanels() {
    $('find-panel').classList.add('hidden');
    $('offer-panel').classList.add('hidden');
    state.preview = null;
  }

  function setupFindPanel() {
    fillSelect($('find-start'), STARTS, 'DSCE campus centre');
    fillSelect($('find-dest'), Object.keys(DESTINATIONS), 'Jayanagar 3rd Block');
    $('find-results').innerHTML = '';
    $('find-feedback').classList.add('hidden');
  }

  async function runFind(e) {
    e.preventDefault();
    const err = $('find-error');
    err.classList.add('hidden');
    const time = $('find-time').value;
    const count = Number($('find-count').value);
    if (!time) return showError(err, 'Choose a preferred departure time.');
    if (!Number.isInteger(count) || count < 1 || count > 4) return showError(err, 'Passengers must be 1 to 4.');
    const start = $('find-start').value;
    const dest = DESTINATIONS[$('find-dest').value];
    const rider = { id: 'FIND-REQUEST', pickup: { coords: startCoords(start) }, destination: { coords: dest.coords }, departure: time };
    const box = $('find-results');
    box.innerHTML = '<p class="muted">Checking road routes…</p>';
    const drivers = allStudents().filter((s) => s.role === 'driver');
    const out = [];
    for (const d of drivers) {
      const r = await evaluatePair(Object.assign({}, d, { seats: seatsLeft(d.id) }), rider, d.id);
      out.push({ driver: d, candidate: r.candidate, reason: r.reason });
    }
    out.sort((a, b) => (b.candidate ? b.candidate.score : -1) - (a.candidate ? a.candidate.score : -1));
    if (out.every((x) => !x.candidate)) box.innerHTML = '<p class="muted">No compatible drivers for this trip. Try another destination or time.</p>';
    else box.innerHTML = '';
    out.forEach((x, idx) => {
      const d = x.driver;
      const card = document.createElement('div');
      card.className = 'result-card';
      if (x.candidate) {
        const c = x.candidate;
        card.innerHTML = `
          <div class="group-head">${esc(d.name)} <span>${seatsLeft(d.id)} seat(s) free</span></div>
          <div class="muted">→ ${esc(d.destination.name)} · departs ${esc(d.departure)}</div>
          <div class="stat-grid">
            <div><small>Score</small><b>${c.score.toFixed(1)}</b></div>
            <div><small>Detour</small><b>+${c.detourKm.toFixed(1)} km</b></div>
            <div><small>Overlap</small><b>${Math.round(c.overlapRatio * 100)}%</b></div>
          </div>
          <div class="actions">
            <button class="btn" data-preview="${idx}">Route preview</button>
            <button class="btn primary" data-request="${idx}" ${seatsLeft(d.id) < count ? 'disabled' : ''}>Request ${count > 1 ? count + ' seats' : 'seat'}</button>
          </div>`;
      } else {
        card.innerHTML = `<div class="group-head">${esc(d.name)}</div><div class="muted">Not compatible: ${esc(x.reason)}</div>`;
      }
      box.appendChild(card);
    });
    box.dataset.count = count;
    box._items = out;
  }

  function showError(el, msg) {
    el.textContent = msg;
    el.classList.remove('hidden');
  }

  function onFindResultsClick(e) {
    const btn = e.target.closest('button');
    if (!btn || !$('find-results')._items) return;
    const items = $('find-results')._items;
    const count = Number($('find-results').dataset.count || 1);
    if (btn.dataset.preview !== undefined) {
      const x = items[Number(btn.dataset.preview)];
      state.preview = x.candidate;
      renderAll();
      if (x.candidate) focusBounds(x.candidate.geometryModified);
    }
    if (btn.dataset.request !== undefined) {
      const x = items[Number(btn.dataset.request)];
      const fb = $('find-feedback');
      const left = seatsLeft(x.driver.id);
      if (left < count) {
        fb.textContent = left === 0 ? 'This vehicle is full.' : `Only ${left} seat(s) left.`;
      } else {
        state.requests.push({ id: 'REQ-' + (state.requests.length + 1), driverId: x.driver.id, passengerName: 'You (simulated)', seats: count });
        fb.textContent = `Seat requested with ${x.driver.name}. ${seatsLeft(x.driver.id)} seat(s) remain.`;
        state.notice = `Simulated request accepted by ${x.driver.name}.`;
        renderAll();
        runFindRefresh();
      }
      fb.classList.remove('hidden');
    }
  }

  // Seat counts changed: refresh the stats and the list, then re-run the results form.
  function runFindRefresh() {
    renderAll();
    $('find-form').dispatchEvent(new Event('submit', { cancelable: true }));
  }

  function setupOfferPanel() {
    fillSelect($('offer-start'), STARTS, 'Pickup 1');
    fillSelect($('offer-dest'), Object.keys(DESTINATIONS), 'Koramangala');
    $('offer-error').classList.add('hidden');
    $('offer-success').classList.add('hidden');
  }

  function submitOffer(e) {
    e.preventDefault();
    const err = $('offer-error');
    const ok = $('offer-success');
    err.classList.add('hidden');
    ok.classList.add('hidden');
    const name = $('offer-name').value.trim();
    const time = $('offer-time').value;
    const vehicle = $('offer-vehicle').value;
    let seats = Number($('offer-seats').value);
    if (!name) return showError(err, 'Enter a student name.');
    if (allStudents().some((s) => s.name.toLowerCase() === name.toLowerCase())) return showError(err, `${name} is already in the demo roster.`);
    if (!time) return showError(err, 'Choose a departure time.');
    if (vehicle === 'Two-wheeler') seats = 1;
    if (!Number.isInteger(seats) || seats < 1 || seats > 4) return showError(err, 'Seats must be a whole number from 1 to 4.');
    const startLabel = $('offer-start').value;
    const destLabel = $('offer-dest').value;
    if (startLabel === destLabel) return showError(err, 'Starting location and destination must differ.');
    const student = {
      id: `RO-${111 + state.offered.length}`,
      name,
      initials: name.slice(0, 2).toUpperCase(),
      role: 'driver',
      pickup: { name: startLabel, coords: startCoords(startLabel) },
      destination: DESTINATIONS[destLabel],
      departure: time,
      seats,
      vehicle,
      isSimulated: true,
    };
    state.offered.push(student);
    state.preview = null;
    state.notice = `${name} added as a driver. Recalculating matches.`;
    ok.textContent = `${name} added as a driver. Matching has been recalculated.`;
    ok.classList.remove('hidden');
    $('offer-name').value = '';
    runMatch(allStudents());
  }

  // ---------- wiring ----------
  $('btn-run').addEventListener('click', () => { state.notice = null; state.preview = null; runMatch(allStudents()); });
  $('btn-rerun').addEventListener('click', () => { state.notice = null; runMatch(allStudents()); });
  $('btn-all').addEventListener('click', toggleAllRoutes);
  $('btn-return').addEventListener('click', () => { map.setView(DSCE_CAMPUS.coords, 14); });
  $('btn-reset').addEventListener('click', resetDemo);
  $('nav-find').addEventListener('click', () => { setupFindPanel(); openPanel('find'); });
  $('hero-find').addEventListener('click', () => { setupFindPanel(); openPanel('find'); });
  $('nav-offer').addEventListener('click', () => { setupOfferPanel(); openPanel('offer'); });
  $('hero-offer').addEventListener('click', () => { setupOfferPanel(); openPanel('offer'); });
  document.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', closePanels));
  document.querySelectorAll('.chip').forEach((chip) => chip.addEventListener('click', () => {
    state.filter = chip.dataset.filter;
    document.querySelectorAll('.chip').forEach((c) => c.classList.toggle('active', c === chip));
    renderList();
  }));
  $('student-list').addEventListener('click', (e) => {
    const row = e.target.closest('.student-row[data-id]');
    if (row) selectStudent(row.dataset.id);
  });
  $('results').addEventListener('click', (e) => {
    const g = e.target.closest('.group[data-group]');
    if (g) selectGroup(g.dataset.group);
  });
  $('preview-note').addEventListener('click', (e) => {
    if (e.target.id === 'clear-preview') { state.preview = null; renderAll(); }
  });
  $('find-form').addEventListener('submit', runFind);
  $('find-results').addEventListener('click', onFindResultsClick);
  $('offer-form').addEventListener('submit', submitOffer);

  renderAll();
})();
