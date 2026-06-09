/* ══════════════════════════════════════════════════
   B.L VERDANTIX — script.js
   Merged: Navigation · GPS · Agri Calcs · Scanner · Chatbot
   ══════════════════════════════════════════════════ */

'use strict';

// ─────────────────────────────────────────────
// 1. PAGE NAVIGATION
// ─────────────────────────────────────────────
const pages = { home:'page-home', about:'page-about', services:'page-services', scanner:'page-scanner', contact:'page-contact' };

function showSection(key) {
  Object.values(pages).forEach(id => {
    const el = document.getElementById(id);
    if (el) el.classList.remove('active');
  });
  const target = document.getElementById(pages[key]);
  if (target) {
    target.classList.add('active');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  // Init map if services tab opened for first time
  if (key === 'services' && !mapReady) initMap();
  // Close mobile nav
  closeNav();
}

// Header scroll
window.addEventListener('scroll', () => {
  document.getElementById('header').classList.toggle('scrolled', window.scrollY > 60);
});

// Hamburger
const hamburger = document.getElementById('hamburger');
const navMenu   = document.getElementById('navMenu');
const overlay   = document.getElementById('overlay');

hamburger.addEventListener('click', () => {
  hamburger.classList.toggle('active');
  navMenu.classList.toggle('active');
  overlay.classList.toggle('active');
});

function closeNav() {
  hamburger.classList.remove('active');
  navMenu.classList.remove('active');
  overlay.classList.remove('active');
}
overlay.addEventListener('click', closeNav);
navMenu.querySelectorAll('a').forEach(a => a.addEventListener('click', closeNav));


// ─────────────────────────────────────────────
// 2. GPS / LEAFLET MAP
// ─────────────────────────────────────────────
let map, drawnItems, drawCtrl, mapReady = false;

function initMap() {
  if (mapReady) return;
  map = L.map('map').setView([20.5937, 78.9629], 5);
  L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
    attribution: 'Tiles © Esri', maxZoom: 19
  }).addTo(map);
  L.tileLayer('https://{s}.basemaps.cartocdn.com/light_only_labels/{z}/{x}/{y}{r}.png', {
    attribution: '', maxZoom: 19, subdomains: 'abcd'
  }).addTo(map);

  drawnItems = new L.FeatureGroup();
  map.addLayer(drawnItems);

  map.on(L.Draw.Event.CREATED, e => {
    drawnItems.addLayer(e.layer);
    calcGPSArea(e.layer);
  });
  map.on(L.Draw.Event.EDITED, e => {
    e.layers.eachLayer(l => calcGPSArea(l));
  });
  mapReady = true;
}

function getCurrentLoc() {
  const loading = document.getElementById('gpsLoading');
  loading.classList.add('show');
  if (!navigator.geolocation) { alert('GPS not supported by your browser'); loading.classList.remove('show'); return; }
  navigator.geolocation.getCurrentPosition(
    pos => {
      map.setView([pos.coords.latitude, pos.coords.longitude], 16);
      L.marker([pos.coords.latitude, pos.coords.longitude], {
        icon: L.divIcon({ className: '', html: '📍', iconSize: [30, 30] })
      }).addTo(map).bindPopup('Your Location').openPopup();
      loading.classList.remove('show');
    },
    () => { alert('Location not found'); loading.classList.remove('show'); },
    { enableHighAccuracy: true, timeout: 10000 }
  );
}

async function searchLoc() {
  const q = document.getElementById('searchLocation').value.trim();
  if (!q) { alert('Please enter a location'); return; }
  const loading = document.getElementById('gpsLoading');
  loading.classList.add('show');
  try {
    const res  = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(q + ', India')}&limit=1`);
    const data = await res.json();
    if (data && data.length) {
      const lat = parseFloat(data[0].lat), lon = parseFloat(data[0].lon);
      map.setView([lat, lon], 15);
      L.marker([lat, lon], { icon: L.divIcon({ className: '', html: '📍', iconSize: [30, 30] }) })
        .addTo(map).bindPopup(data[0].display_name).openPopup();
    } else alert('Location not found. Try a different name.');
  } catch { alert('Search error. Check your connection.'); }
  loading.classList.remove('show');
}

function startDraw() {
  if (!mapReady) return;
  if (drawCtrl) map.removeControl(drawCtrl);
  drawCtrl = new L.Control.Draw({
    draw: {
      polygon: {
        allowIntersection: false, showArea: true, metric: true,
        shapeOptions: { color: '#c8942a', fillColor: '#2da05f', fillOpacity: 0.35, weight: 3 }
      },
      polyline: false, rectangle: false, circle: false, marker: false, circlemarker: false
    },
    edit: { featureGroup: drawnItems, remove: true }
  });
  map.addControl(drawCtrl);
  new L.Draw.Polygon(map, drawCtrl.options.draw.polygon).enable();
}

function calcGPSArea(layer) {
  const latlngs = layer.getLatLngs()[0];
  const coords  = latlngs.map(ll => [ll.lng, ll.lat]);
  coords.push(coords[0]);
  const poly      = turf.polygon([coords]);
  const area      = turf.area(poly);
  const perimeter = turf.length(poly, { units: 'meters' }) * 1000;

  document.getElementById('resSqM').textContent  = area.toFixed(2);
  document.getElementById('resAcre').textContent  = (area / 4046.86).toFixed(4);
  document.getElementById('resHect').textContent  = (area / 10000).toFixed(4);
  document.getElementById('resBigha').textContent = (area / 2529.29).toFixed(4);
  document.getElementById('resPerim').textContent = perimeter.toFixed(2);
  document.getElementById('gpsResult').classList.add('show');

  layer.bindPopup(`<b>Area:</b><br>${area.toFixed(2)} m²<br>${(area/4046.86).toFixed(4)} Acre<br>${(area/10000).toFixed(4)} Ha<br>${(area/2529.29).toFixed(4)} Bigha`).openPopup();
}

function clearMap() {
  drawnItems.clearLayers();
  document.getElementById('gpsResult').classList.remove('show');
  if (drawCtrl) map.removeControl(drawCtrl);
}

// Service panel switch
function switchSvc(id, btn) {
  document.querySelectorAll('.svc-panel').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.svc-tab').forEach(t => t.classList.remove('active'));
  document.getElementById('svc-' + id).classList.add('active');
  btn.classList.add('active');
  if (id === 'gps' && !mapReady) {
    setTimeout(initMap, 100);
  }
}

// Agri inner tab switch
function openAgri(name, btn) {
  document.querySelectorAll('.agri-content').forEach(c => c.classList.remove('active'));
  document.querySelectorAll('.agri-tab').forEach(b => b.classList.remove('active'));
  document.getElementById('agri-' + name).classList.add('active');
  btn.classList.add('active');
}


// ─────────────────────────────────────────────
// 3. AGRICULTURE DATA & CALCULATORS
// ─────────────────────────────────────────────
const agriData = {
  states: {
    "Uttar Pradesh": ["Meerut","Lucknow","Kanpur","Ghaziabad","Agra","Varanasi","Prayagraj","Bareilly","Moradabad","Aligarh","Gorakhpur","Saharanpur","Noida","Mathura","Bijnor","Etawah","Jhansi","Muzaffarnagar","Sitapur","Bulandshahr","Hapur","Bahraich","Kushinagar","Deoria","Gonda","Lakhimpur Kheri","Hardoi","Sultanpur","Fatehpur","Shahjahanpur","Ayodhya","Jaunpur","Ghazipur","Mirzapur","Sonbhadra","Rampur","Amroha","Sambhal"],
    "Punjab": ["Ludhiana","Amritsar","Jalandhar","Patiala","Bathinda","Mohali","Hoshiarpur","Gurdaspur","Ferozepur","Sangrur","Moga","Barnala","Pathankot","Kapurthala","Tarn Taran","Rupnagar","Fazilka","Mansa"],
    "Haryana": ["Faridabad","Gurgaon","Hisar","Rohtak","Panipat","Karnal","Sonipat","Yamunanagar","Ambala","Kurukshetra","Jind","Bhiwani","Rewari","Jhajjar","Panchkula","Kaithal","Fatehabad","Sirsa"],
    "Uttarakhand": ["Dehradun","Haridwar","Roorkee","Nainital","Haldwani","Rishikesh","Pauri","Almora","Rudrapur","Kashipur","Bageshwar","Chamoli","Champawat","Pithoragarh","Tehri","Udham Singh Nagar","Uttarkashi"],
    "Bihar": ["Patna","Gaya","Bhagalpur","Muzaffarpur","Purnia","Darbhanga","Arrah","Begusarai","Katihar","Munger","Saharsa","Sitamarhi","Siwan","Nalanda","Samastipur","Buxar","Chhapra","Vaishali"],
    "Maharashtra": ["Mumbai","Pune","Nagpur","Nashik","Aurangabad","Solapur","Kolhapur","Ahmednagar","Jalgaon","Satara","Amravati","Latur","Dhule","Akola","Chandrapur"],
    "Madhya Pradesh": ["Indore","Bhopal","Jabalpur","Gwalior","Ujjain","Sagar","Ratlam","Satna","Dewas","Rewa","Chhindwara","Bhind","Vidisha"],
    "Gujarat": ["Ahmedabad","Surat","Vadodara","Rajkot","Bhavnagar","Jamnagar","Junagadh","Gandhinagar","Anand","Mehsana"],
    "Rajasthan": ["Jaipur","Jodhpur","Kota","Udaipur","Ajmer","Bikaner","Alwar","Bharatpur","Sikar","Pali"],
    "Karnataka": ["Bengaluru","Mysuru","Hubli-Dharwad","Mangalore","Belagavi","Davangere","Ballari","Vijayapura","Tumakuru","Kalaburagi"],
    "Tamil Nadu": ["Chennai","Coimbatore","Madurai","Tiruchirappalli","Salem","Erode","Tiruppur","Vellore"],
    "Andhra Pradesh": ["Visakhapatnam","Vijayawada","Guntur","Nellore","Kurnool","Tirupati","Rajahmundry","Anantapur"],
    "Telangana": ["Hyderabad","Warangal","Nizamabad","Karimnagar","Khammam"],
    "West Bengal": ["Kolkata","Howrah","Durgapur","Siliguri","Asansol","Bardhaman"],
    "Odisha": ["Bhubaneswar","Cuttack","Rourkela","Berhampur","Sambalpur"],
    "Kerala": ["Thiruvananthapuram","Kochi","Kozhikode","Thrissur","Alappuzha","Palakkad"],
    "Jharkhand": ["Ranchi","Jamshedpur","Dhanbad","Bokaro","Deoghar","Hazaribagh"],
    "Chhattisgarh": ["Raipur","Bhilai","Bilaspur","Durg","Korba","Rajnandgaon"],
    "Assam": ["Guwahati","Silchar","Dibrugarh","Jorhat","Tezpur","Nagaon"],
    "Himachal Pradesh": ["Shimla","Dharamshala","Mandi","Solan","Kullu","Chamba"],
    "Goa": ["Panaji","Margao","Vasco da Gama","Mapusa","Ponda"],
    "Jammu & Kashmir": ["Srinagar","Jammu","Anantnag","Baramulla","Udhampur"],
    "Meghalaya": ["Shillong","Tura","Nongpoh","Williamnagar"]
  },
  crops: {
    "Wheat":     { urea:260,  dap:130, npk:50  },
    "Rice":      { urea:220,  dap:110, npk:60  },
    "Cotton":    { urea:325,  dap:130, npk:75  },
    "Sugarcane": { urea:435,  dap:175, npk:100 },
    "Maize":     { urea:260,  dap:130, npk:50  },
    "Soybean":   { urea:65,   dap:175, npk:50  },
    "Potato":    { urea:325,  dap:175, npk:125 },
    "Tomato":    { urea:260,  dap:130, npk:100 }
  },
  soilTypes: { "Loamy":1.0, "Clay":1.15, "Sandy":1.25, "Silt":1.1, "Red Soil":1.2, "Black Soil":0.95, "Alluvial":1.0 },
  prices:    { urea:6.5, dap:27, npk:18, pesticide:350 },
  trees: [
    {name:"Mango",icon:"🥭",sn:"Mangifera indica"},{name:"Apple",icon:"🍎",sn:"Malus domestica"},{name:"Orange",icon:"🍊",sn:"Citrus sinensis"},
    {name:"Banana",icon:"🍌",sn:"Musa"},{name:"Guava",icon:"🍐",sn:"Psidium guajava"},{name:"Papaya",icon:"🍈",sn:"Carica papaya"},
    {name:"Coconut",icon:"🥥",sn:"Cocos nucifera"},{name:"Lemon",icon:"🍋",sn:"Citrus limon"},{name:"Pomegranate",icon:"🍒",sn:"Punica granatum"},
    {name:"Grapes",icon:"🍇",sn:"Vitis vinifera"},{name:"Litchi",icon:"🍑",sn:"Litchi chinensis"},{name:"Jackfruit",icon:"🥝",sn:"Artocarpus heterophyllus"},
    {name:"Neem",icon:"🌿",sn:"Azadirachta indica"},{name:"Teak",icon:"🌳",sn:"Tectona grandis"},{name:"Bamboo",icon:"🎋",sn:"Bambusoideae"},
    {name:"Cashew",icon:"🌰",sn:"Anacardium occidentale"},{name:"Almond",icon:"🥜",sn:"Prunus dulcis"},{name:"Walnut",icon:"🌰",sn:"Juglans regia"},
    {name:"Date Palm",icon:"🌴",sn:"Phoenix dactylifera"},{name:"Olive",icon:"🫒",sn:"Olea europaea"},{name:"Peach",icon:"🍑",sn:"Prunus persica"},
    {name:"Pear",icon:"🍐",sn:"Pyrus"},{name:"Avocado",icon:"🥑",sn:"Persea americana"},{name:"Fig",icon:"🍈",sn:"Ficus carica"},
    {name:"Mulberry",icon:"🍇",sn:"Morus"},{name:"Amla",icon:"🍈",sn:"Phyllanthus emblica"},{name:"Jamun",icon:"🍇",sn:"Syzygium cumini"},
    {name:"Moringa",icon:"🌿",sn:"Moringa oleifera"},{name:"Sapota",icon:"🥝",sn:"Manilkara zapota"},{name:"Dragon Fruit",icon:"🐉",sn:"Hylocereus undatus"},
    {name:"Sandalwood",icon:"🌲",sn:"Santalum album"},{name:"Eucalyptus",icon:"🌲",sn:"Eucalyptus"},{name:"Areca Nut",icon:"🥥",sn:"Areca catechu"}
  ]
};

// Load states, crops, soils on init
function loadStates() {
  const sel = document.getElementById('stateSelect');
  if (!sel) return;
  for (const s in agriData.states) sel.innerHTML += `<option value="${s}">${s}</option>`;
}
function loadDist() {
  const s = document.getElementById('stateSelect').value;
  const sel = document.getElementById('distSelect');
  sel.innerHTML = '<option value="">-- Choose District --</option>';
  if (s && agriData.states[s]) agriData.states[s].forEach(d => sel.innerHTML += `<option>${d}</option>`);
}
function loadCropsSelect() {
  const sel = document.getElementById('cropSelect');
  if (!sel) return;
  for (const c in agriData.crops) sel.innerHTML += `<option>${c}</option>`;
}
function loadSoilsSelect() {
  const sel = document.getElementById('soilSelect');
  if (!sel) return;
  for (const s in agriData.soilTypes) sel.innerHTML += `<option>${s}</option>`;
}

let selectedTree = null;
function loadTrees() {
  const grid = document.getElementById('treeGrid');
  if (!grid) return;
  agriData.trees.forEach((t, i) => {
    grid.innerHTML += `<div class="tree-card" onclick="pickTree(${i},this)"><div class="t-icon">${t.icon}</div><div class="t-name">${t.name}</div></div>`;
  });
}
function pickTree(i, el) {
  document.querySelectorAll('.tree-card').forEach(c => c.classList.remove('selected'));
  el.classList.add('selected');
  selectedTree = agriData.trees[i];
}

// Area sync
function convArea(from) {
  const a = parseFloat(document.getElementById('fAcres').value) || 0;
  const h = parseFloat(document.getElementById('fHect').value)  || 0;
  const b = parseFloat(document.getElementById('fBigha').value) || 0;
  if (from === 'acres')   { document.getElementById('fHect').value = (a * .404686).toFixed(4); document.getElementById('fBigha').value = (a * 1.613).toFixed(4); }
  if (from === 'hectares'){ document.getElementById('fAcres').value = (h * 2.47105).toFixed(4); document.getElementById('fBigha').value = (h * 3.986).toFixed(4); }
  if (from === 'bigha')   { document.getElementById('fAcres').value = (b * .62).toFixed(4); document.getElementById('fHect').value = (b * .2508).toFixed(4); }
}

function resBox(id, html) {
  const b = document.getElementById(id);
  b.innerHTML = html;
  b.classList.add('show');
}

// ── Fertilizer
function calcFert() {
  const state = document.getElementById('stateSelect').value;
  const dist  = document.getElementById('distSelect').value;
  const crop  = document.getElementById('cropSelect').value;
  const soil  = document.getElementById('soilSelect').value;
  const acres = parseFloat(document.getElementById('fAcres').value) || 0;
  if (!state || !dist || !crop || !soil || acres <= 0) { alert('Please fill all required fields!'); return; }

  const cd = agriData.crops[crop], sa = agriData.soilTypes[soil], p = agriData.prices;
  const uK = (cd.urea * acres * sa).toFixed(2), dK = (cd.dap * acres * sa).toFixed(2), nK = (cd.npk * acres * sa).toFixed(2);
  const pC = (p.pesticide * acres).toFixed(2);
  const uC = (uK * p.urea).toFixed(2), dC = (dK * p.dap).toFixed(2), nC = (nK * p.npk).toFixed(2);
  const total = (+uC + +dC + +nC + +pC).toFixed(2);

  resBox('fertResult', `
    <h3>📋 Fertilizer Requirement — ${crop}</h3>
    ${ri('Location', `${dist}, ${state}`)}${ri('Soil', soil)}${ri('Area', `${acres} Acres`)}
    ${ri('Urea Required', `${uK} kg — ₹${uC}`)}${ri('DAP Required', `${dK} kg — ₹${dC}`)}
    ${ri('NPK Required', `${nK} kg — ₹${nC}`)}${ri('Pesticide Cost', `₹${pC}`)}
    <div class="res-total">💰 Total Estimated Cost: ₹${total}</div>
    <p class="info-note">Approximate values. Actual requirements may vary based on soil tests.</p>`);
}

// ── Irrigation
function calcIrrig() {
  const crop   = document.getElementById('irrigCrop').value;
  const method = document.getElementById('irrigMethod').value;
  const area   = parseFloat(document.getElementById('irrigArea').value) || 0;
  const soil   = document.getElementById('irrigSoil').value;
  if (!crop || !method || area <= 0) { alert('Please fill all required fields!'); return; }

  const iD = { wheat:{drip:400,sprinkler:500,flood:800,furrow:750}, rice:{drip:1200,sprinkler:1400,flood:1800,furrow:1600}, cotton:{drip:600,sprinkler:750,flood:1000,furrow:900}, sugarcane:{drip:1500,sprinkler:1800,flood:2500,furrow:2200}, maize:{drip:500,sprinkler:600,flood:900,furrow:800}, vegetables:{drip:400,sprinkler:500,flood:700,furrow:650} };
  const sF = { sandy:1.2, loamy:1.0, clay:0.9 };
  const total = (iD[crop][method] * area * sF[soil]).toFixed(2);
  const freq  = method==='drip'?'Daily':method==='sprinkler'?'Every 2–3 days':'Every 7–10 days';
  const eff   = method==='drip'?'90–95%':method==='sprinkler'?'75–85%':'40–60%';
  const rec   = method==='drip'?'Drip irrigation is highly efficient. Recommended for water conservation.':method==='sprinkler'?'Good coverage with moderate efficiency.':'Consider modern irrigation methods to save water.';

  resBox('irrigResult', `
    <h3>💧 Irrigation Requirement</h3>
    ${ri('Crop', cap(crop))}${ri('Method', cap(method))}${ri('Area', `${area} Acres`)}${ri('Soil', cap(soil))}
    ${ri('Water per Season', `${total} mm`)}${ri('Frequency', freq)}${ri('Efficiency', eff)}
    <p class="info-note"><strong>Recommendation:</strong> ${rec}</p>`);
}

// ── Bulk Density
function calcBulk() {
  const w = parseFloat(document.getElementById('soilW').value) || 0;
  const v = parseFloat(document.getElementById('soilV').value) || 0;
  if (w <= 0 || v <= 0) { alert('Please enter valid weight and volume!'); return; }
  const bd = (w / v).toFixed(3);
  let q='', r='';
  if (bd < 1.0)      { q='Very Loose — Excellent'; r='Ideal for most crops. Great porosity and aeration.'; }
  else if (bd < 1.4) { q='Loose to Medium — Good'; r='Suitable for most crops with good drainage.'; }
  else if (bd < 1.6) { q='Compact — Moderate'; r='Add organic matter to improve structure.'; }
  else               { q='Compacted — Poor'; r='Requires deep tillage and organic amendments.'; }

  resBox('bulkResult', `
    <h3>📊 Bulk Density Analysis</h3>
    ${ri('Soil Weight', `${w} g`)}${ri('Soil Volume', `${v} cm³`)}
    <div class="res-total">Bulk Density: ${bd} g/cm³</div>
    ${ri('Quality', q)}
    <p class="info-note"><strong>Recommendation:</strong> ${r}</p>`);
}

// ── Tree Dose
function calcTree() {
  if (!selectedTree) { alert('Please select a tree type!'); return; }
  const age = parseInt(document.getElementById('treeAge').value) || 0;
  const cnt = parseInt(document.getElementById('treeCnt').value) || 1;
  if (age <= 0) { alert('Please enter valid tree age!'); return; }
  let stage='', N=0, P=0, K=0, M=0, wR='', cI='';
  if (age<30)         { stage='Seedling (0–30 days)';           N=10;  P=15;  K=10;  M=2;  wR='Light — 200–300 ml daily';  cI='Keep in shade, use vermicompost.'; }
  else if (age<180)   { stage='Early Growth (1–6 months)';      N=50;  P=40;  K=30;  M=5;  wR='2–3 L every 2 days';       cI='Apply NPK 10:26:26. Mulching recommended.'; }
  else if (age<365)   { stage='Vegetative (6–12 months)';       N=100; P=75;  K=75;  M=10; wR='5–7 L twice weekly';        cI='Apply NPK 19:19:19. Prune if needed.'; }
  else if (age<730)   { stage='Juvenile (1–2 years)';           N=200; P=150; K=150; M=20; wR='10–15 L weekly';             cI='Apply NPK 17:17:17. Staking.'; }
  else if (age<1825)  { stage='Young Tree (2–5 years)';         N=400; P=300; K=300; M=40; wR='20–30 L weekly';             cI='Full dose NPK + zinc, boron.'; }
  else                { stage='Mature / Fruit Bearing (5+ yrs)';N=600; P=450; K=450; M=60; wR='40–60 L weekly';             cI='Split application. Monitor pests.'; }

  resBox('treeResult', `
    <h3>🌳 ${selectedTree.name} — Fertilizer Dose</h3>
    ${ri('Tree', `${selectedTree.icon} ${selectedTree.name}`)}${ri('Scientific Name', selectedTree.sn)}
    ${ri('Age', `${age} days (${(age/30).toFixed(1)} months)`)}${ri('Trees', cnt)}${ri('Stage', stage)}
    ${ri('Nitrogen (N)', `${N*cnt} g`)}${ri('Phosphorus (P₂O₅)', `${P*cnt} g`)}
    ${ri('Potassium (K₂O)', `${K*cnt} g`)}${ri('Organic Manure', `${M*cnt} kg`)}${ri('Water Req.', wR)}
    <p class="info-note"><strong>Care:</strong> ${cI}</p>`);
}

// ── Area Converter
function convAllAreas() {
  const val  = parseFloat(document.getElementById('areaVal').value) || 0;
  const from = document.getElementById('areaFromUnit').value;
  if (val <= 0) { document.getElementById('areaResult').classList.remove('show'); return; }
  const toM2 = { acre:4046.86, hectare:10000, bigha:1008.38, sqmeter:1, sqfoot:0.092903, katha:126.45, guntha:101.17, biswa:50.42 };
  const sqM  = val * toM2[from];
  const res  = {
    'Acre': (sqM/4046.86).toFixed(4), 'Hectare': (sqM/10000).toFixed(4),
    'Bigha': (sqM/1008.38).toFixed(4), 'Square Meter': sqM.toFixed(2),
    'Square Feet': (sqM/0.092903).toFixed(2), 'Katha': (sqM/126.45).toFixed(4),
    'Guntha': (sqM/101.17).toFixed(4), 'Biswa': (sqM/50.42).toFixed(4)
  };
  resBox('areaResult', `<h3>📏 Area Conversion</h3>${Object.entries(res).map(([u,v])=>ri(u,v)).join('')}`);
}

// helpers
function ri(l, v) { return `<div class="res-item"><span class="res-lbl">${l}</span><span class="res-val">${v}</span></div>`; }
function cap(s)   { return s.charAt(0).toUpperCase() + s.slice(1); }


// ─────────────────────────────────────────────
// 4. PLANT SCANNER
// ─────────────────────────────────────────────
let scanBase64 = null;

const fileInput   = document.getElementById('fileInput');
const uploadZone  = document.getElementById('uploadZone');
const previewWrap = document.getElementById('previewWrap');
const previewImg  = document.getElementById('previewImg');
const scanBtn     = document.getElementById('scanBtn');
const scanLoading = document.getElementById('scanLoading');
const scanResults = document.getElementById('scanResults');

// Drag & Drop
uploadZone.addEventListener('dragover', e => { e.preventDefault(); uploadZone.style.borderColor = 'var(--g2)'; });
uploadZone.addEventListener('dragleave', () => { uploadZone.style.borderColor = ''; });
uploadZone.addEventListener('drop', e => { e.preventDefault(); uploadZone.style.borderColor = ''; const f = e.dataTransfer.files[0]; if (f) handleFile(f); });
fileInput.addEventListener('change', e => { if (e.target.files[0]) handleFile(e.target.files[0]); });

function handleFile(file) {
  if (!file.type.startsWith('image/')) { alert('Please upload an image file (JPG, PNG)'); return; }
  const reader = new FileReader();
  reader.onload = e => {
    scanBase64 = e.target.result.split(',')[1];
    previewImg.src = e.target.result;
    uploadZone.classList.add('hidden');
    previewWrap.classList.remove('hidden');
    scanBtn.disabled = false;
    scanResults.classList.add('hidden');
  };
  reader.readAsDataURL(file);
}

function resetScan() {
  fileInput.value = '';
  scanBase64 = null;
  uploadZone.classList.remove('hidden');
  previewWrap.classList.add('hidden');
  scanBtn.disabled = true;
}
function fullReset() {
  resetScan();
  scanResults.classList.add('hidden');
  scanLoading.classList.add('hidden');
}

async function doScan() {
  scanBtn.disabled = true;
  previewWrap.classList.add('hidden');
  scanLoading.classList.remove('hidden');
  scanResults.classList.add('hidden');

  await new Promise(r => setTimeout(r, 2800));

  // Simulated AI result (replace with real Plant.id API if needed)
  const mock = {
    plant_name: 'Tomato (Lycopersicon esculentum)',
    plant_type: 'Vegetable / Kitchen Garden',
    health_status: 'Critical',
    current_problems: ['Dark spots on leaves — Late Blight detected', 'Yellowing at leaf margins — Nitrogen deficiency'],
    watering_schedule: 'Every 7–10 days when soil dries',
    light_requirement: '6–8 hours of direct sunlight',
    soil_type: 'Fertile, well-drained loamy soil'
  };

  renderScanResult(mock);
  scanLoading.classList.add('hidden');
  scanResults.classList.remove('hidden');
}

function renderScanResult(d) {
  const statusMap = {
    Healthy:  { bg:'#dcfce7', icon:'🌱', badge:'✅ Healthy',   badgeBg:'#86efac', txt:'#166534' },
    Warning:  { bg:'#fef3c7', icon:'🌿', badge:'⚠️ Warning',   badgeBg:'#fcd34d', txt:'#92400e' },
    Critical: { bg:'#fee2e2', icon:'🥀', badge:'🚨 Critical',  badgeBg:'#fca5a5', txt:'#991b1b' }
  };
  const s = statusMap[d.health_status] || statusMap.Warning;
  const banner = document.getElementById('healthBanner');
  banner.style.background = s.bg;
  document.getElementById('healthIcon').textContent = s.icon;
  document.getElementById('plantName').textContent  = d.plant_name;
  document.getElementById('plantType').textContent  = d.plant_type;
  const badge = document.getElementById('healthBadge');
  badge.textContent = s.badge;
  badge.style.background = s.badgeBg;
  badge.style.color = s.txt;

  document.getElementById('resWater').textContent = d.watering_schedule;
  document.getElementById('resLight').textContent = d.light_requirement;
  document.getElementById('resSoil').textContent  = d.soil_type;

  document.getElementById('problemsList').innerHTML =
    (d.current_problems || []).map(p => `<div class="problem-item">⚠️ ${p}</div>`).join('');
}


// ─────────────────────────────────────────────
// 5. CONTACT FORM
// ─────────────────────────────────────────────
const ACCESS_KEY = '73c88023-d817-45a3-89fe-5ddc155e42ac';

document.getElementById('contactForm')?.addEventListener('submit', async e => {
  e.preventDefault();
  const btn  = document.getElementById('submitBtn');
  const sMsg = document.getElementById('msgSuccess');
  const eMsg = document.getElementById('msgError');
  btn.disabled = true; btn.textContent = 'Sending...';
  sMsg.classList.remove('show'); eMsg.classList.remove('show');

  const fd = new FormData();
  fd.append('access_key', ACCESS_KEY);
  fd.append('subject', 'New Contact — B.L Verdantix');
  fd.append('name',    document.getElementById('cName').value);
  fd.append('email',   document.getElementById('cEmail').value);
  fd.append('message', document.getElementById('cMsg').value);

  try {
    const res  = await fetch('https://api.web3forms.com/submit', { method:'POST', body:fd });
    const data = await res.json();
    if (data.success) {
      sMsg.classList.add('show');
      document.getElementById('contactForm').reset();
      setTimeout(() => sMsg.classList.remove('show'), 5000);
    } else eMsg.classList.add('show');
  } catch { eMsg.classList.add('show'); }

  btn.disabled = false; btn.innerHTML = 'Send Message <i class="fas fa-paper-plane"></i>';
});


// ─────────────────────────────────────────────
// 6. AI CHATBOT
// ─────────────────────────────────────────────
const chatFab   = document.getElementById('chatFab');
const chatWin   = document.getElementById('chatWindow');
const chatClose = document.getElementById('chatClose');
const chatInput = document.getElementById('chatInput');
const chatSend  = document.getElementById('chatSend');
const chatMsgs  = document.getElementById('chatMessages');

chatFab.addEventListener('click',   () => { chatWin.classList.toggle('open'); if (chatWin.classList.contains('open')) chatInput.focus(); });
chatClose.addEventListener('click', () => chatWin.classList.remove('open'));

function addMsg(text, role) {
  const div = document.createElement('div');
  div.className = `chat-msg ${role}`;
  div.innerHTML = `<div class="bubble">${text}</div>`;
  chatMsgs.appendChild(div);
  chatMsgs.scrollTop = chatMsgs.scrollHeight;
}

const BOT_REPLY = `
  <strong>📞 Contact Us:</strong><br>
  Phone: <a href="tel:+919058545076" style="color:var(--g4)">+91 90585 45076</a><br>
  Email: <a href="mailto:b.l.verdantix2026@gmail.com" style="color:var(--g4)">b.l.verdantix2026@gmail.com</a><br><br>
  Our team will assist you shortly! 🌱
`;

function sendChat() {
  const msg = chatInput.value.trim();
  if (!msg) return;
  addMsg(msg, 'user');
  chatInput.value = '';
  setTimeout(() => addMsg(BOT_REPLY, 'bot'), 1000);
}

chatSend.addEventListener('click', sendChat);
chatInput.addEventListener('keypress', e => { if (e.key === 'Enter') sendChat(); });


// ─────────────────────────────────────────────
// 7. INIT
// ─────────────────────────────────────────────
window.addEventListener('DOMContentLoaded', () => {
  loadStates();
  loadCropsSelect();
  loadSoilsSelect();
  loadTrees();
  // Start on Home
  showSection('home');
  // Init GPS map since Services panel is default GPS tab
  // (deferred until services page opened)
});