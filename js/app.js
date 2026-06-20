/* ============================================================
   PINPOINT — App logic (mockup, client-side only, no backend)
   ============================================================ */

const CITY_COORDS = {
  "Vancouver": [49.2827, -123.1207],
  "Burnaby": [49.2488, -122.9805],
  "Surrey": [49.1913, -122.8490],
  "Richmond": [49.1666, -123.1336],
  "Coquitlam": [49.2838, -122.7932],
  "Port Coquitlam": [49.2625, -122.7811],
  "Port Moody": [49.2838, -122.8324],
  "New Westminster": [49.2057, -122.9110],
  "Delta": [49.0847, -123.0586],
  "Langley": [49.1042, -122.6604],
  "North Vancouver": [49.3163, -123.0738],
  "West Vancouver": [49.3284, -123.1597],
  "Abbotsford": [49.0504, -122.3045],
  "Maple Ridge": [49.2193, -122.6014],
  "White Rock": [49.0253, -122.8029]
};

const SCHOOLS = [
  "Burnaby South Secondary", "Killarney Secondary", "David Thompson Secondary",
  "Semiahmoo Secondary", "Richmond Secondary", "Pinetree Secondary",
  "Lord Byng Secondary", "New Westminster Secondary", "Earl Marriott Secondary",
  "Seaquam Secondary", "R.E. Mountain Secondary", "Handsworth Secondary"
];

let state = {
  categories: new Set(["Volunteer", "Internship", "Competition"]),
  city: "",
  subtypes: new Set(),
  search: "",
  sort: "relevance",
  highlightedId: null,
  savedIds: new Set()
};

let map, detailMiniMap;
const markerById = {};

/* ---------------------------- INIT ---------------------------- */

document.addEventListener("DOMContentLoaded", () => {
  initMap();
  populateCityFilter();
  populateSubtypeFilter();
  populateFormCity();
  renderAll();
  renderOrgDashboard();
  bindEvents();
});

function initMap(){
  map = L.map("map", { zoomControl: true }).setView([49.22, -122.98], 10.4);
  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    attribution: '&copy; OpenStreetMap contributors',
    maxZoom: 18
  }).addTo(map);
}

function makeIcon(category){
  const meta = CATEGORY_META[category];
  return L.divIcon({
    className: "",
    html: `<div class="pin-marker" style="background:${meta.color}"><span>${meta.icon}</span></div>`,
    iconSize: [30, 30],
    iconAnchor: [15, 28],
    popupAnchor: [0, -26]
  });
}

/* ---------------------------- FILTER POPULATION ---------------------------- */

function populateCityFilter(){
  const cities = [...new Set(OPPORTUNITIES.map(o => o.city))].sort();
  const sel = document.getElementById("cityFilter");
  cities.forEach(c => {
    const opt = document.createElement("option");
    opt.value = c; opt.textContent = c;
    sel.appendChild(opt);
  });
}

function populateSubtypeFilter(){
  const subtypes = [...new Set(OPPORTUNITIES.map(o => o.subtype))].sort();
  const wrap = document.getElementById("subtypeFilterWrap");
  subtypes.forEach(s => {
    const tag = document.createElement("div");
    tag.className = "subtype-tag";
    tag.textContent = s;
    tag.dataset.subtype = s;
    tag.addEventListener("click", () => {
      if(state.subtypes.has(s)){ state.subtypes.delete(s); tag.classList.remove("active"); }
      else { state.subtypes.add(s); tag.classList.add("active"); }
      renderAll();
    });
    wrap.appendChild(tag);
  });
}

function populateFormCity(){
  const sel = document.getElementById("formCity");
  Object.keys(CITY_COORDS).sort().forEach(c => {
    const opt = document.createElement("option");
    opt.value = c; opt.textContent = c;
    sel.appendChild(opt);
  });
}

/* ---------------------------- FILTERING ---------------------------- */

function getFiltered(){
  let list = OPPORTUNITIES.filter(o => state.categories.has(o.category));
  if(state.city) list = list.filter(o => o.city === state.city);
  if(state.subtypes.size) list = list.filter(o => state.subtypes.has(o.subtype));
  if(state.search.trim()){
    const q = state.search.trim().toLowerCase();
    list = list.filter(o =>
      o.name.toLowerCase().includes(q) ||
      o.organization.toLowerCase().includes(q) ||
      o.subtype.toLowerCase().includes(q) ||
      o.description.toLowerCase().includes(q) ||
      o.city.toLowerCase().includes(q)
    );
  }
  if(state.sort === "newest") list = [...list].sort((a,b) => new Date(b.posted) - new Date(a.posted));
  if(state.sort === "az") list = [...list].sort((a,b) => a.name.localeCompare(b.name));
  return list;
}

/* ---------------------------- RENDER: MAP + LIST ---------------------------- */

function renderAll(){
  const filtered = getFiltered();
  renderMarkers(filtered);
  renderList(filtered);
  document.getElementById("resultsCount").textContent =
    `${filtered.length} opportunit${filtered.length === 1 ? "y" : "ies"} found`;
}

function renderMarkers(list){
  Object.values(markerById).forEach(m => map.removeLayer(m));
  for (const k in markerById) delete markerById[k];

  list.forEach(o => {
    const marker = L.marker([o.lat, o.lng], { icon: makeIcon(o.category) }).addTo(map);
    marker.bindPopup(`
      <div class="popup-title">${o.name}</div>
      <div class="popup-org">${o.organization} · ${o.city}</div>
      <div class="popup-link" data-id="${o.id}">View details →</div>
    `);
    marker.on("popupopen", () => {
      const el = document.querySelector(`.popup-link[data-id="${o.id}"]`);
      if(el) el.addEventListener("click", () => openDetail(o.id));
    });
    marker.on("click", () => highlightCard(o.id));
    markerById[o.id] = marker;
  });
}

function renderList(list){
  const wrap = document.getElementById("listingsList");
  wrap.innerHTML = "";
  if(list.length === 0){
    wrap.innerHTML = `<div style="padding:24px; text-align:center; color:var(--ink-faint); font-size:13px;">No opportunities match your filters.</div>`;
    return;
  }
  list.forEach(o => {
    const card = document.createElement("div");
    card.className = "listing-card";
    card.id = `card-${o.id}`;
    card.innerHTML = `
      <div class="listing-top">
        <div>
          <div class="listing-title">${o.name}</div>
          <div class="listing-org">${o.organization}</div>
        </div>
        <span class="badge badge-${o.category.toLowerCase()}">${o.category}</span>
      </div>
      <div class="listing-desc">${o.description}</div>
      <div class="listing-meta">
        <span>📍 ${o.city}</span>
        <span>🏷️ ${o.subtype}</span>
        <span>🗓️ ${o.deadline}</span>
      </div>
    `;
    card.addEventListener("click", () => {
      openDetail(o.id);
      map.setView([o.lat, o.lng], 13, { animate: true });
      markerById[o.id]?.openPopup();
    });
    card.addEventListener("mouseenter", () => highlightCard(o.id, false));
    wrap.appendChild(card);
  });
}

function highlightCard(id, scroll = true){
  document.querySelectorAll(".listing-card").forEach(c => c.classList.remove("highlighted"));
  const card = document.getElementById(`card-${id}`);
  if(card){
    card.classList.add("highlighted");
    if(scroll) card.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }
}

/* ---------------------------- DETAIL MODAL ---------------------------- */

function openDetail(id){
  const o = OPPORTUNITIES.find(x => x.id === id);
  if(!o) return;
  const meta = CATEGORY_META[o.category];
  const saved = state.savedIds.has(id);

  document.getElementById("detailModalContent").innerHTML = `
    <div class="detail-badge-row">
      <span class="badge badge-${o.category.toLowerCase()}">${o.category}</span>
      <span style="font-size:12.5px; color:var(--ink-faint); font-weight:600;">${o.subtype}</span>
    </div>
    <h2 class="detail-title">${o.name}</h2>
    <div class="detail-org">${o.organization}</div>

    <div class="detail-section">
      <div class="detail-section-label">About</div>
      <div class="detail-section-body">${o.description}</div>
    </div>

    <div class="detail-grid">
      <div class="detail-section">
        <div class="detail-section-label">Location</div>
        <div class="detail-section-body">${o.address}</div>
      </div>
      <div class="detail-section">
        <div class="detail-section-label">Deadline</div>
        <div class="detail-section-body">${o.deadline}</div>
      </div>
      <div class="detail-section">
        <div class="detail-section-label">Eligibility</div>
        <div class="detail-section-body">${o.eligibility}</div>
      </div>
      <div class="detail-section">
        <div class="detail-section-label">Posted</div>
        <div class="detail-section-body">${formatDate(o.posted)}</div>
      </div>
    </div>

    <div id="detailMiniMap" class="detail-mini-map"></div>

    <div class="detail-actions">
      <a class="btn-apply" href="${o.url}" target="_blank" rel="noopener noreferrer">Apply Now ↗</a>
      <button class="btn-save" id="saveBtn">${saved ? "★ Saved" : "☆ Save"}</button>
    </div>
  `;

  document.getElementById("saveBtn").addEventListener("click", (e) => {
    if(state.savedIds.has(id)){ state.savedIds.delete(id); e.target.textContent = "☆ Save"; }
    else { state.savedIds.add(id); e.target.textContent = "★ Saved"; }
  });

  document.getElementById("detailModal").classList.add("open");

  setTimeout(() => {
    if(detailMiniMap){ detailMiniMap.remove(); detailMiniMap = null; }
    detailMiniMap = L.map("detailMiniMap", { zoomControl: false, attributionControl: false, dragging: false, scrollWheelZoom: false })
      .setView([o.lat, o.lng], 14);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png").addTo(detailMiniMap);
    L.marker([o.lat, o.lng], { icon: makeIcon(o.category) }).addTo(detailMiniMap);
  }, 50);
}

function formatDate(iso){
  return new Date(iso + "T00:00:00").toLocaleDateString("en-CA", { year: "numeric", month: "short", day: "numeric" });
}

/* ---------------------------- ORG DASHBOARD ---------------------------- */

function getOrgListings(){
  return OPPORTUNITIES.filter(o => DEMO_ORG.listingIds.includes(o.id));
}

function renderOrgDashboard(){
  const listings = getOrgListings();
  document.getElementById("orgLogo").textContent = DEMO_ORG.logoInitial;
  document.getElementById("orgName").textContent = DEMO_ORG.name;
  document.getElementById("orgTagline").textContent = DEMO_ORG.tagline;

  const totalViews = listings.reduce((s, o) => s + o.views, 0);
  const totalApplicants = listings.reduce((s, o) => s + o.applicants, 0);
  document.getElementById("statListings").textContent = listings.length;
  document.getElementById("statViews").textContent = totalViews.toLocaleString();
  document.getElementById("statApplicants").textContent = totalApplicants.toLocaleString();
  document.getElementById("statRate").textContent = totalViews ? `${((totalApplicants/totalViews)*100).toFixed(1)}%` : "—";

  const tbody = document.getElementById("orgTableBody");
  tbody.innerHTML = "";
  listings.forEach(o => {
    const row = document.createElement("tr");
    const isNew = (Date.now() - new Date(o.posted)) < 1000*60*60*24*21;
    row.innerHTML = `
      <td><span class="table-link" data-id="${o.id}">${o.name}</span></td>
      <td><span class="badge badge-${o.category.toLowerCase()}">${o.category}</span></td>
      <td>${o.city}</td>
      <td><span class="status-pill ${isNew ? "status-new" : "status-active"}">${isNew ? "New" : "Active"}</span></td>
      <td>${o.views}</td>
      <td>${o.applicants}</td>
      <td>${formatDate(o.posted)}</td>
      <td><span class="table-link" data-id="${o.id}" data-action="view">View</span></td>
    `;
    tbody.appendChild(row);
  });
  tbody.querySelectorAll(".table-link").forEach(el => {
    el.addEventListener("click", () => openDetail(Number(el.dataset.id)));
  });

  populateApplicantsSelect(listings);
}

function populateApplicantsSelect(listings){
  const sel = document.getElementById("applicantsListingSelect");
  sel.innerHTML = "";
  listings.forEach(o => {
    const opt = document.createElement("option");
    opt.value = o.id; opt.textContent = `${o.name} (${o.applicants} applicants)`;
    sel.appendChild(opt);
  });
  if(listings.length) renderApplicants(listings[0].id);
  sel.onchange = () => renderApplicants(Number(sel.value));
}

function mockApplicants(listingId, count){
  const statuses = ["pending", "reviewed", "accepted"];
  const out = [];
  for(let i=0; i<count; i++){
    const seed = listingId * 31 + i * 17;
    out.push({
      name: MOCK_NAMES[(seed) % MOCK_NAMES.length],
      school: SCHOOLS[(seed * 3) % SCHOOLS.length],
      grade: 9 + (seed % 4),
      applied: new Date(Date.now() - (seed % 25) * 86400000).toISOString().slice(0,10),
      status: statuses[seed % statuses.length]
    });
  }
  return out;
}

const MOCK_NAMES = [
  "Aiden Wong", "Priya Sharma", "Ethan Lee", "Sofia Martinez", "Liam Chen",
  "Maya Patel", "Noah Kim", "Olivia Singh", "Jacob Tran", "Ava Nguyen",
  "Lucas Park", "Emma Gill", "Ryan Cho", "Zara Ahmed", "Mason Liu",
  "Chloe Dhillon", "Caleb Wu", "Isla Brar", "Owen Yang", "Grace Toor"
];

function renderApplicants(listingId){
  const listing = OPPORTUNITIES.find(o => o.id === listingId);
  const applicants = mockApplicants(listingId, listing ? listing.applicants : 0);
  const tbody = document.getElementById("applicantsTableBody");
  tbody.innerHTML = "";
  if(applicants.length === 0){
    tbody.innerHTML = `<tr><td colspan="6" style="text-align:center; color:var(--ink-faint); padding:24px;">No applicants yet for this listing.</td></tr>`;
    return;
  }
  applicants.forEach(a => {
    const row = document.createElement("tr");
    row.innerHTML = `
      <td>${a.name}</td>
      <td>${a.school}</td>
      <td>${a.grade}</td>
      <td>${formatDate(a.applied)}</td>
      <td><span class="applicant-status applicant-${a.status}">${a.status[0].toUpperCase() + a.status.slice(1)}</span></td>
      <td><span class="table-link">Review</span></td>
    `;
    tbody.appendChild(row);
  });
}

/* ---------------------------- POST NEW OPPORTUNITY ---------------------------- */

function handlePostSubmit(e){
  e.preventDefault();
  const city = document.getElementById("formCity").value;
  const [lat, lng] = CITY_COORDS[city] || [49.22, -122.98];
  const jitter = () => (Math.random() - 0.5) * 0.01;

  const newOpp = {
    id: Math.max(...OPPORTUNITIES.map(o => o.id)) + 1,
    name: document.getElementById("formName").value,
    organization: DEMO_ORG.name,
    category: document.getElementById("formCategory").value,
    subtype: document.getElementById("formSubtype").value,
    city,
    address: document.getElementById("formAddress").value,
    lat: lat + jitter(), lng: lng + jitter(),
    description: document.getElementById("formDescription").value,
    eligibility: document.getElementById("formEligibility").value,
    deadline: document.getElementById("formDeadline").value,
    url: document.getElementById("formUrl").value,
    posted: new Date().toISOString().slice(0,10),
    status: "Active", views: 0, applicants: 0
  };

  OPPORTUNITIES.push(newOpp);
  DEMO_ORG.listingIds.push(newOpp.id);

  e.target.reset();
  document.getElementById("postModal").classList.remove("open");
  renderAll();
  renderOrgDashboard();
  switchRole("org");
  document.querySelectorAll('.org-tab').forEach(t => t.classList.remove('active'));
  document.querySelector('.org-tab[data-tab="listings"]').classList.add('active');
  document.getElementById('orgListingsTab').classList.remove('hidden');
  document.getElementById('orgApplicantsTab').classList.add('hidden');
}

/* ---------------------------- ROLE SWITCH ---------------------------- */

function switchRole(role){
  document.querySelectorAll(".navtab").forEach(t => t.classList.toggle("active", t.dataset.role === role));
  document.getElementById("studentView").classList.toggle("active", role === "student");
  document.getElementById("orgView").classList.toggle("active", role === "org");

  const avatar = document.getElementById("profileAvatar");
  const name = document.getElementById("profileName");
  const sub = document.getElementById("profileSub");
  if(role === "org"){
    avatar.textContent = DEMO_ORG.logoInitial;
    avatar.className = "avatar avatar-org";
    avatar.style.background = "linear-gradient(135deg,#0ea5e9,#22c55e)";
    name.textContent = DEMO_ORG.name;
    sub.textContent = "Organization Account";
  } else {
    avatar.textContent = "JC";
    avatar.className = "avatar avatar-student";
    avatar.style.background = "";
    name.textContent = "Jamie Chen";
    sub.textContent = "Grade 11 · Burnaby, BC";
  }

  if(role === "student"){
    setTimeout(() => map.invalidateSize(), 0);
    setTimeout(() => map.invalidateSize(), 250);
  }
}

/* ---------------------------- EVENT BINDING ---------------------------- */

function bindEvents(){
  document.querySelectorAll(".navtab").forEach(tab => {
    tab.addEventListener("click", () => switchRole(tab.dataset.role));
  });

  document.querySelectorAll(".cat-filter").forEach(cb => {
    cb.addEventListener("change", () => {
      if(cb.checked) state.categories.add(cb.value); else state.categories.delete(cb.value);
      renderAll();
    });
  });

  document.getElementById("cityFilter").addEventListener("change", (e) => {
    state.city = e.target.value;
    renderAll();
  });

  document.getElementById("sortFilter").addEventListener("change", (e) => {
    state.sort = e.target.value;
    renderAll();
  });

  document.getElementById("searchInput").addEventListener("input", (e) => {
    state.search = e.target.value;
    renderAll();
  });
  document.getElementById("searchBtn").addEventListener("click", renderAll);

  document.getElementById("resetFiltersBtn").addEventListener("click", () => {
    state.categories = new Set(["Volunteer", "Internship", "Competition"]);
    state.city = ""; state.subtypes = new Set(); state.search = ""; state.sort = "relevance";
    document.querySelectorAll(".cat-filter").forEach(cb => cb.checked = true);
    document.getElementById("cityFilter").value = "";
    document.getElementById("sortFilter").value = "relevance";
    document.getElementById("searchInput").value = "";
    document.querySelectorAll(".subtype-tag").forEach(t => t.classList.remove("active"));
    renderAll();
  });

  document.getElementById("closeDetailModal").addEventListener("click", () => {
    document.getElementById("detailModal").classList.remove("open");
  });
  document.getElementById("detailModal").addEventListener("click", (e) => {
    if(e.target.id === "detailModal") e.target.classList.remove("open");
  });

  document.getElementById("navPostBtn").addEventListener("click", () => {
    document.getElementById("postModal").classList.add("open");
  });
  document.getElementById("orgPostBtn").addEventListener("click", () => {
    document.getElementById("postModal").classList.add("open");
  });
  document.getElementById("closePostModal").addEventListener("click", () => {
    document.getElementById("postModal").classList.remove("open");
  });
  document.getElementById("postModal").addEventListener("click", (e) => {
    if(e.target.id === "postModal") e.target.classList.remove("open");
  });
  document.getElementById("postForm").addEventListener("submit", handlePostSubmit);

  document.querySelectorAll(".org-tab").forEach(tab => {
    tab.addEventListener("click", () => {
      document.querySelectorAll(".org-tab").forEach(t => t.classList.remove("active"));
      tab.classList.add("active");
      document.getElementById("orgListingsTab").classList.toggle("hidden", tab.dataset.tab !== "listings");
      document.getElementById("orgApplicantsTab").classList.toggle("hidden", tab.dataset.tab !== "applicants");
    });
  });
}
