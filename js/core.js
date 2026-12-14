/* ============================================================================
   ARNOUR — CORE (state, storage, router, helpers, actions, shared UI parts)
   ============================================================================ */

const APP = window.APP = {};

/* The version of this deploy's scripts and styles (index.html sets window.ARNOUR_V; written by tests/stamp.mjs).
   Files loaded later (admin, CV / job-ad / presentation readers, PDF reader) add it to their address, so they always match the files already on the page. */
/* the message as it is in the chat right now (same id), or the given one when it cannot be found */
APP.liveMsg = function (convId, m) { const cv = APP.conv && APP.conv(convId); return (m && m.id && cv && (cv.messages || []).find(x => x.id === m.id)) || m; };
APP.vq = function () { const v = String(window.ARNOUR_V || ''); return /^[A-Za-z0-9]{1,40}$/.test(v) ? '?v=' + v : ''; };

/* ---------------------------- constants ---------------------------- */

APP.regions = {
  'middle-east': 'Middle East',
  'north-africa': 'North Africa',
  'india': 'India & Pakistan',
  'other': 'Other'
};

/* 22 countries (client list). Regions group them for matching & coarse filters. */
APP.countries = [
  { id: 'eg', name: 'Egypt', region: 'middle-east', cities: ['Cairo', 'Alexandria', 'Giza'] },
  { id: 'jo', name: 'Jordan', region: 'middle-east', cities: ['Amman', 'Zarqa', 'Irbid'] },
  { id: 'ps', name: 'Palestine', region: 'middle-east', cities: ['Ramallah', 'Gaza', 'Jerusalem', 'Bethlehem'] },
  { id: 'lb', name: 'Lebanon', region: 'middle-east', cities: ['Beirut', 'Tripoli', 'Sidon'] },
  { id: 'iq', name: 'Iraq', region: 'middle-east', cities: ['Baghdad', 'Basra', 'Erbil'] },
  { id: 'tr', name: 'Turkey', region: 'middle-east', cities: ['Istanbul', 'Ankara', 'Izmir'] },
  { id: 'ae', name: 'United Arab Emirates', region: 'middle-east', cities: ['Dubai', 'Abu Dhabi', 'Sharjah', 'Ajman', 'Ras Al Khaimah', 'Al Ain', 'Fujairah', 'Umm Al Quwain'] },
  { id: 'sa', name: 'Saudi Arabia', region: 'middle-east', cities: ['Riyadh', 'Jeddah', 'Dammam', 'Mecca', 'Medina'] },
  { id: 'qa', name: 'Qatar', region: 'middle-east', cities: ['Doha', 'Al Wakrah'] },
  { id: 'kw', name: 'Kuwait', region: 'middle-east', cities: ['Kuwait City', 'Al Ahmadi', 'Al Jubail'] },
  { id: 'bh', name: 'Bahrain', region: 'middle-east', cities: ['Manama', 'Muharraq'] },
  { id: 'om', name: 'Oman', region: 'middle-east', cities: ['Muscat', 'Salalah', 'Sohar'] },
  { id: 'ma', name: 'Morocco', region: 'north-africa', cities: ['Casablanca', 'Rabat', 'Marrakech'] },
  { id: 'tn', name: 'Tunisia', region: 'north-africa', cities: ['Tunis', 'Sfax', 'Sousse'] },
  { id: 'dz', name: 'Algeria', region: 'north-africa', cities: ['Algiers', 'Oran', 'Constantine'] },
  { id: 'in', name: 'India', region: 'india', cities: ['Mumbai', 'Delhi', 'Bangalore', 'Hyderabad', 'Chennai', 'Pune', 'Gurgaon', 'Kolkata'] },
  { id: 'pk', name: 'Pakistan', region: 'india', cities: ['Karachi', 'Lahore', 'Islamabad'] },
  { id: 'gb', name: 'United Kingdom', region: 'other', cities: ['London', 'Manchester', 'Birmingham'] },
  { id: 'de', name: 'Germany', region: 'other', cities: ['Munich', 'Frankfurt', 'Hamburg', 'Berlin'] },
  { id: 'us', name: 'United States', region: 'other', cities: ['New York', 'Chicago', 'Austin'] },
  { id: 'fr', name: 'France', region: 'other', cities: ['Paris', 'Lyon', 'Marseille'] },
  { id: 'other', name: 'Other', region: 'other', cities: [] }
];
APP.countriesById = Object.fromEntries(APP.countries.map(c => [c.id, c]));

/* Nationalities are demonyms ("Egyptian"), 'Other' as fallback. */
APP.nationalities = ['Egyptian', 'Jordanian', 'Palestinian', 'Lebanese', 'Iraqi', 'Turkish', 'Emirati', 'Saudi', 'Qatari', 'Kuwaiti', 'Bahraini', 'Omani', 'Moroccan', 'Tunisian', 'Algerian', 'Indian', 'Pakistani', 'British', 'German', 'American', 'French', 'Other'];
APP.languages = ['English', 'Arabic', 'Hindi', 'Urdu', 'French'];
/* Saved profiles used to hold the country name; the database moves them across, this covers a cached or sample copy. */
APP.nationalityMigrate = { 'Egypt': 'Egyptian', 'Jordan': 'Jordanian', 'Palestine': 'Palestinian', 'Lebanon': 'Lebanese', 'Iraq': 'Iraqi', 'Turkey': 'Turkish', 'United Arab Emirates': 'Emirati', 'Saudi Arabia': 'Saudi', 'Qatar': 'Qatari', 'Kuwait': 'Kuwaiti', 'Bahrain': 'Bahraini', 'Oman': 'Omani', 'Morocco': 'Moroccan', 'Tunisia': 'Tunisian', 'Algeria': 'Algerian', 'India': 'Indian', 'Pakistan': 'Pakistani', 'United Kingdom': 'British', 'Germany': 'German', 'United States': 'American', 'France': 'French' };
/* Regions, countries, cities, nationalities and languages now live in the database (Admin > Lists). Called with get_lists() after load and after every
   admin save. Hidden items leave the pickers but stay known, so what someone already has keeps its name. */
APP.applyLists = function (l) {
  if (!l || !Array.isArray(l.countries) || !l.countries.length || !Array.isArray(l.regions)) return false;
  Object.keys(APP.regions).forEach(k => { delete APP.regions[k]; });
  APP.regionNamesAll = {};
  l.regions.forEach(r => { APP.regionNamesAll[r.id] = r.name; if (!r.hidden) APP.regions[r.id] = r.name; });
  APP.countries.length = 0;
  Object.keys(APP.countriesById).forEach(k => { delete APP.countriesById[k]; });
  l.countries.forEach(c => {
    const o = { id: c.id, name: c.name, region: c.region, hidden: !!c.hidden, cities: (c.cities || []).filter(x => !x.hidden).map(x => x.name), allCities: (c.cities || []).map(x => x.name) };
    APP.countriesById[c.id] = o;
    if (!o.hidden) APP.countries.push(o);
  });
  APP.nationalities = (l.nationalities || []).filter(x => !x.hidden).map(x => x.name);
  APP.nationalitiesAll = (l.nationalities || []).map(x => x.name);
  APP.languages = (l.languages || []).filter(x => !x.hidden).map(x => x.name);
  APP.languagesAll = (l.languages || []).map(x => x.name);
  APP.LISTS_V = l.v;
  return true;
};
/* visible choices plus anything already chosen that was hidden later */
APP.withSelected = function (list, sel) {
  const s = Array.isArray(sel) ? sel : (sel ? [sel] : []);
  return list.concat(s.filter(x => x && list.indexOf(x) === -1));
};
APP.regionName = (id) => APP.regions[id] || (APP.regionNamesAll || {})[id] || id;
APP.levels = ['Junior', 'Mid', 'Senior'];
/* suggested seniority from minimum years when a job ad states no level (Ahmed, 2026-12-14): under 3 Junior, 3 to 7 Mid, 8 or more Senior */
APP.jobLevelFromYears = (y) => (+y >= 8 ? 'Senior' : +y >= 3 ? 'Mid' : 'Junior');
APP.genders = [['male', 'Male'], ['female', 'Female']];
APP.genderLabel = (g) => (APP.genders.find(x => x[0] === g) || [0, ''])[1];
APP.availability = ['Immediate', 'Within 15 days', 'Within 30 days', 'Within 60 days', 'Within 90 days'];
APP.workPrefs = ['Remote', 'Part-time', 'Hybrid'];

/* Curated SAP specialty hierarchy — 5 practice areas, 40 specialties (consultant step 4, profile, job "preferred specialties", talent search). Groups with an empty name render without a heading. */
APP.specialties = [
  { id: 'strategic', name: 'Strategic Advisory & Architecture', groups: [
    { name: 'Cloud Transformation Programs', items: [
      { id: 'rise', name: 'RISE with SAP', short: 'RISE' },
      { id: 'grow', name: 'GROW with SAP', short: 'GROW' }
    ] },
    { name: 'Enterprise & Solution Architecture', items: [
      { id: 's4cloud-arch', name: 'S/4HANA Cloud Architecture (Public / Private)', short: 'S/4HANA Cloud Architecture' },
      { id: 'clean-core', name: 'Clean Core Strategy', short: 'Clean Core' },
      { id: 'integration-arch', name: 'Integration Architecture (SAP Integration Suite / CPI)', short: 'Integration Architecture' }
    ] },
    { name: 'Business Transformation & Discovery', items: [
      { id: 'value-discovery', name: 'Value Discovery & Business Case', short: 'Value Discovery' },
      { id: 'fit-standard', name: 'Fit-to-Standard Workshops', short: 'Fit-to-Standard' },
      { id: 'process-mining', name: 'Process Transformation & Mining (SAP Signavio)', short: 'Signavio / Process Mining' },
      { id: 'presales', name: 'Presales / Proof of Concept (PoC)', short: 'Presales / PoC' }
    ] }
  ] },
  { id: 'implementation', name: 'Implementation & Transition Leadership', groups: [
    { name: 'Migration & Transition Strategies', items: [
      { id: 'greenfield', name: 'Greenfield Implementation (New Implementation)', short: 'Greenfield' },
      { id: 'brownfield', name: 'Brownfield (System Conversion)', short: 'Brownfield' },
      { id: 'sdt', name: 'Selective Data Transition / SDT (Carve-outs & Mergers)', short: 'SDT (Carve-outs & Mergers)' }
    ] },
    { name: 'Localization & Statutory', items: [
      { id: 'localization', name: 'Localization & Statutory Compliance (e-Invoicing, VAT, country versions)', short: 'Localization' }
    ] },
    { name: 'Program Governance & Methodology', items: [
      { id: 'activate', name: 'SAP Activate Methodology', short: 'SAP Activate' },
      { id: 'pmo', name: 'Project Management & Governance (PMO)', short: 'Project Mgmt & Governance (PMO)' },
      { id: 'cutover', name: 'Cutover & Go-Live', short: 'Cutover' }
    ] },
    { name: 'Data Management', items: [
      { id: 'data-migration', name: 'Data Migration & ETL (Migration Cockpit, BODS, Syniti)', short: 'Data Migration & ETL' },
      { id: 'mdg', name: 'Master Data Governance (SAP MDG)', short: 'MDG' },
      { id: 'data-cleansing', name: 'Data Cleansing & Quality', short: 'Data Cleansing' }
    ] }
  ] },
  { id: 'engineering', name: 'Engineering, Quality & Platform Operations', groups: [
    { name: 'Platform & Extensibility', items: [
      { id: 'btp', name: 'SAP BTP (Business Technology Platform)', short: 'BTP' },
      { id: 'build', name: 'SAP Build & Low-Code / No-Code Automation', short: 'SAP Build' },
      { id: 'extensibility', name: 'Extensibility (RAP / CAP / Side-by-side)', short: 'Extensibility' }
    ] },
    { name: 'Quality, Testing & ALM', items: [
      { id: 'testing', name: 'Test Management & Automation (Tricentis / Tosca)', short: 'Test Automation' },
      { id: 'alm', name: 'SAP Cloud ALM / Solution Manager', short: 'Cloud ALM / SolMan' },
      { id: 'uat', name: 'UAT Coordination', short: 'UAT Coordination' },
      { id: 'release', name: 'Release Management', short: 'Release Mgmt' },
      { id: 'upgrades', name: 'Release Upgrades (Feature & Support Packs)', short: 'Release Upgrades' }
    ] },
    { name: 'Security & Compliance', items: [
      { id: 'security', name: 'SAP Security, Authorizations & GRC', short: 'Security & GRC' }
    ] },
    { name: 'Production Operations & Hypercare', items: [
      { id: 'hypercare', name: 'Hypercare & Go-Live Transition', short: 'Hypercare' },
      { id: 'ams', name: 'AMS & Production Support (L2/L3)', short: 'AMS & Support' },
      { id: 'sla', name: 'SLA & Incident Management', short: 'SLA / Incident' },
      { id: 'hadr', name: 'High Availability & Disaster Recovery', short: 'HA/DR' },
      { id: 'perf', name: 'Performance Optimization & Health Checks', short: 'Performance' }
    ] }
  ] },
  { id: 'adoption', name: 'Adoption & Change Enablement', groups: [
    { name: '', items: [
      { id: 'ocm', name: 'Organizational Change Management (OCM)', short: 'OCM' },
      { id: 'training', name: 'User Enablement & Training', short: 'Training & Enablement' },
      { id: 'process-doc', name: 'Process Documentation', short: 'Process Docs' }
    ] }
  ] },
  { id: 'ai', name: 'AI & Intelligent Technologies', groups: [
    { name: 'AI Strategy & Architecture', items: [
      { id: 'ai-strategy', name: 'Business AI Strategy & Roadmap', short: 'Business AI Strategy' },
      { id: 'joule-config', name: 'Joule Configuration & Activation', short: 'Joule Config' }
    ] },
    { name: 'AI Development', items: [
      { id: 'genai-dev', name: 'Generative AI Development (AI Core / GenAI Hub / ABAP AI SDK)', short: 'GenAI Development' },
      { id: 'agentic-ai', name: 'Agentic AI & MCP (Multi-Agent Systems / AI Agents)', short: 'Agentic AI' }
    ] }
  ] }
];
/* Ids from the previous hierarchy → the new one (applied to saved data on load so nothing is lost) */
APP.specialtyMigrate = {
  'solution-arch': 's4cloud-arch', 'poc': 'value-discovery', 'project-mgmt': 'pmo', 'eppm': 'pmo',
  'support': 'ams', 'operations': 'engineering'
};
APP.migrateSpecialties = function (db) {
  const fix = (arr) => {
    const out = [];
    (arr || []).forEach(id => { const n = APP.specialtyMigrate[id] || id; if (out.indexOf(n) < 0) out.push(n); });
    return out;
  };
  Object.values(db.consultants || {}).forEach(c => { if (c.specialties) c.specialties = fix(c.specialties); });
  Object.values(db.jobs || {}).forEach(j => { if (j.preferredSpecialties) j.preferredSpecialties = fix(j.preferredSpecialties); });
  APP.migrateCatalog(db);
};

/* v15 catalog: [oldProduct, oldModule, newProduct, newModule]. Everything not listed keeps its ids. */
APP.catalogMigrate = [
  ['s4onprem', 'bobods', 'data', 'bods'], ['s4onprem', 'po', 'ecc', 'po'],
  ['ecc', 'hanadba', 's4onprem', 'hanadba'],
  ['ecc', 'isoilgas', 'industry', 'isoilgas'], ['ecc', 'isretail', 'industry', 'isretail'], ['ecc', 'isrealestate', 'industry', 'isrealestate'],
  ['ecc', 'isautomotive-proaxia', 'industry', 'isautomotive'], ['ecc', 'isautomotive-dbm', 'industry', 'isautomotive'],
  ['sac', 'bistories', 'data', 'bistories'], ['sac', 'planning', 'data', 'planning'], ['sac', 'datasphere', 'data', 'datasphere'],
  ['sac', 'designer', 'data', 'bistories'],
  /* v21 */
  ['s4onprem', 'fiorui5', 's4onprem', 'fioriui5'], ['specialized', 'ibp', 'scmcloud', 'ibp']
];
APP.migrateCatalog = function (db) {
  const map = (p, m) => {
    for (const r of APP.catalogMigrate) if (r[0] === p && r[1] === m) return [r[2], r[3]];
    if (p === 'sac') return ['data', m];
    return [p, m];
  };
  const valid = (p, m) => m === '*' || !m || !!(CAT_INDEX.mods[p + ':' + m]);
  const fixList = (list, keyProj) => {
    const out = [];
    (list || []).forEach(k => {
      const nm = map(k.productId, k.moduleId);
      k.productId = nm[0]; k.moduleId = nm[1];
      if (!CAT_INDEX.byId[k.productId]) return;
      if (k.moduleId && !valid(k.productId, k.moduleId)) k.moduleId = '';
      const dup = k.moduleId && out.find(x => x.productId === k.productId && x.moduleId === k.moduleId);
      if (dup) { dup[keyProj] = Math.max(+dup[keyProj] || 0, +k[keyProj] || 0); dup.certified = dup.certified || k.certified; return; }
      out.push(k);
    });
    return out;
  };
  Object.values(db.consultants || {}).forEach(c => { if (c.skills) c.skills = fixList(c.skills, 'projects'); });
  Object.values(db.jobs || {}).forEach(j => { if (j.requires) j.requires = fixList(j.requires, 'minProjects'); });
  const fixTag = (x) => { if (!x || !x.productId) return; const nm = map(x.productId, x.moduleId); x.productId = nm[0]; x.moduleId = nm[1]; if (x.moduleId && !valid(x.productId, x.moduleId)) x.moduleId = ''; };
  Object.values(db.questions || {}).forEach(fixTag);
  Object.values(db.articles || {}).forEach(fixTag);
  Object.values(db.companies || {}).forEach(co => {
    if (Array.isArray(co.sapSystems)) { const o = []; co.sapSystems.forEach(id => { const n = id === 'sac' ? 'data' : id; if (CAT_INDEX.byId[n] && o.indexOf(n) < 0) o.push(n); }); co.sapSystems = o; }
  });
};
APP.specialtyItems = [];
APP.SPECIAL_IDX = {};
for (const _cat of APP.specialties) {
  for (const _g of _cat.groups) {
    for (const _it of _g.items) {
      APP.specialtyItems.push(_it);
      APP.SPECIAL_IDX[_it.id] = Object.assign({}, _it, { categoryId: _cat.id, category: _cat.name });
    }
  }
}
/* The catalog now lives in the database (Admin > Catalog). Called with get_catalog() after load and after every admin save.
   Hidden items stay in the lookups (SPECIAL_IDX, CAT_INDEX) so what someone already has keeps its name, but leave the pickers. */
APP.applyCatalog = function (c) {
  if (!c || !Array.isArray(c.products) || !c.products.length || !Array.isArray(c.areas)) return false;
  window.CAT_SET(c.products);
  const fam = {};
  c.products.forEach(p => (p.modules || []).forEach(m => { if (m.family && !fam[m.id]) fam[m.id] = m.family; }));
  /* The catalog only stores fin / log / tech. Modules it leaves blank (BTP, Data, IBP …) keep the built-in family, so same-family credit still works for them. */
  Object.keys(APP.MODULE_FAMILY).forEach(k => { delete APP.MODULE_FAMILY[k]; });
  Object.assign(APP.MODULE_FAMILY, APP.MODULE_FAMILY_DEFAULT, fam);
  const tree = [], idx = {}, items = [];
  c.areas.forEach(a => {
    const groups = [];
    (a.groups || []).forEach(g => {
      const vi = [];
      (g.items || []).forEach(it => {
        const o = { id: it.id, name: it.name, short: it.short || it.name, hidden: !!it.hidden };
        idx[it.id] = Object.assign({}, o, { categoryId: a.id, category: a.name });
        if (!o.hidden) { vi.push(o); items.push(o); }
      });
      if (vi.length) groups.push({ name: g.name || '', items: vi });
    });
    if (!a.hidden && groups.length) tree.push({ id: a.id, name: a.name, groups: groups });
  });
  APP.specialties = tree; APP.specialtyItems = items; APP.SPECIAL_IDX = idx;
  const roles = {}; Object.keys(APP.ROLE_SPECIALTIES).forEach(k => { roles[k] = []; });
  Object.keys(c.roles || {}).forEach(k => { roles[k] = c.roles[k]; });
  APP.ROLE_SPECIALTIES = roles;
  if (!APP._catMigBase) APP._catMigBase = APP.catalogMigrate.slice();
  APP.catalogMigrate = APP._catMigBase.concat((c.merged || []).filter(r => r.length === 4));
  (c.mergedSpecs || []).forEach(r => { APP.specialtyMigrate[r[0]] = r[1]; });
  APP.CATALOG_V = c.v;
  return true;
};
/** Display name for a specialty (or practice-area) id — short label when available. */
APP.specialtyName = function (id) {
  if (!id) return '';
  const it = APP.SPECIAL_IDX[id];
  if (it) return it.short || it.name;
  const cat = APP.specialties.find(x => x.id === id);
  return cat ? cat.name : String(id);
};
/** Long form for tooltips: "Item · Practice area". */
APP.specialtyLabel = function (id) {
  const it = APP.SPECIAL_IDX[id];
  if (it) return it.name + ' · ' + it.category;
  const cat = APP.specialties.find(x => x.id === id);
  return cat ? cat.name : String(id || '');
};

/* ---------------------------- role types (round 10) ----------------------------
   The professional side is not only consultants — 8 role types, user-supplied.
   Used by: onboarding wizard, profile edit, Find Talent filter, displayed profiles. */
APP.roleTypes = [
  { id: 'functional', name: 'Functional Consultant', sub: 'Configures core business modules and process flows.' },
  { id: 'technical', name: 'Developer / Technical Consultant', sub: 'Builds custom applications, APIs, and integrations.' },
  { id: 'basis', name: 'Basis, Cloud & Security', sub: 'Manages system performance, security, databases, and hosting.' },
  { id: 'architect', name: 'Solution & Enterprise Architect', sub: 'Drives high-level landscape design and governance.' },
  { id: 'delivery', name: 'Project / Delivery Manager', sub: 'Directs project timelines, resources, and cutovers.' },
  { id: 'support', name: 'Support & AMS / Application Lead', sub: 'Oversees day-to-day operations and incident tickets.' },
  { id: 'keyuser', name: 'Business Expert / Key User', sub: 'In-house business specialist validating requirements.' },
  { id: 'junior', name: 'Junior / Trainee', sub: 'Early-career professional building SAP skills.' }
];
APP.roleTypeById = Object.fromEntries(APP.roleTypes.map(t => [t.id, t]));
APP.roleTypeLabel = function (id) {
  const t = APP.roleTypeById[id];
  return t ? t.name : '';
};
APP.RT_MAX = 3;
/* Which sign-up step-1 sections are complete (drives the card ticks). */
APP.wizSecDone = function (d) {
  const t = (v) => !!String(v || '').trim();
  return {
    role: APP.rtList(d).length > 0,
    who: t(d.firstName) && t(d.lastName) && (d.gender === 'male' || d.gender === 'female') && t(d.headline),
    where: t(d.nationality) && t(d.country),
    languages: (d.languages || []).length > 0
  };
};
/* A person can hold up to 3 role types; roleTypes[0] is the primary one and roleType always mirrors it (older code and cards read roleType). */
APP.rtList = function (d) {
  if (!d) return [];
  const l = Array.isArray(d.roleTypes) && d.roleTypes.length ? d.roleTypes : (d.roleType ? [d.roleType] : []);
  return l.filter((id, i) => APP.roleTypeById[id] && l.indexOf(id) === i).slice(0, APP.RT_MAX);
};
APP.rtSet = function (d, list) { d.roleTypes = list.slice(0, APP.RT_MAX); d.roleType = d.roleTypes[0] || ''; };
APP.roleTypeLine = function (c) { return APP.rtList(c).map(APP.roleTypeLabel).join(' · '); };
/* Role picker. Multi-select (max 3, first pick = primary; Junior / Trainee stands alone) — or, with opts.single (sign-up), one role only. */
APP.roleTypePicker = function (scope, d, opts) {
  opts = opts || {};
  const sel = APP.rtList(d);
  const rows = APP.roleTypes.map(function (t) {
    const on = sel.indexOf(t.id) !== -1, primary = on && sel[0] === t.id && !opts.single;
    return '<div class="rt-item' + (on ? ' on' : '') + '">' +
      '<button type="button" class="chip rt-opt' + (on ? ' chip-on' : '') + '" aria-pressed="' + (on ? 'true' : 'false') + '" data-action="rt-toggle" data-scope="' + scope + '" data-value="' + t.id + '"' + (opts.single ? ' data-single="1"' : '') + '>' +
      '<span class="rt-check" aria-hidden="true">' + (on ? APP.icon('check', 14) : '') + '</span>' +
      '<span class="rt-txt"><span class="rt-name">' + APP.h(t.name) + (primary ? ' <span class="rt-primary">Primary</span>' : '') + (on && opts.single ? ' <span class="rt-primary">Selected</span>' : '') + '</span><span class="rt-sub">' + APP.h(t.sub) + '</span></span></button>' +
      (on && !primary && !opts.single ? '<button type="button" class="link rt-make" data-action="rt-primary" data-scope="' + scope + '" data-value="' + t.id + '">Make primary</button>' : '') +
      '</div>';
  }).join('');
  if (opts.single) {
    return '<div class="rt-callout" role="note">' + APP.icon('spark', 18) + '<div><b>Choose your main role.</b> The next steps are tailored to it.' +
      '<div class="rt-tip">' + APP.icon('plus', 14) + '<span><b>Do more than one role?</b> You can add more later in Edit profile.</span></div></div></div>' +
      '<div class="rt-list" data-rt-list>' + rows + '</div>' +
      '<p class="rt-chosen' + (sel.length ? ' on' : '') + '" role="status" aria-live="polite">' + (sel.length ? APP.icon('check', 14) + ' Your role: <b>' + APP.h(APP.roleTypeLabel(sel[0])) + '</b>' : 'No role selected yet') + '</p>';
  }
  return '<div class="rt-list">' + rows + '</div>' +
    '<p class="field-hint rt-meta"><b>' + sel.length + ' of ' + APP.RT_MAX + '</b> selected' + APP.hintHtml('Pick up to 3. Your first pick is your primary role. Each role you add brings the fields it needs. Companies can search by any of them.') + '</p>';
};

/* ---- what each role is asked for (sign-up and Edit profile) ----
   skills:  full = product → module → projects · optional = same, projects optional · modules = modules only (no counts) · products = products only
   ind:     many / optional / one / '' (hidden)       lvl: ask for experience level (otherwise it is derived)       prog: label of the single "how many" number */
APP.ROLE_PROFILE = {
  functional: { skills: 'full',     ind: 'many',     lvl: 1, prog: '' },
  technical:  { skills: 'optional', ind: 'many',     lvl: 1, prog: '' },
  basis:      { skills: 'products', ind: '',         lvl: 1, prog: '' },
  architect:  { skills: 'modules',  ind: 'many',     lvl: 1, prog: 'Programs delivered' },
  delivery:   { skills: 'modules',  ind: 'many',     lvl: 1, prog: 'Projects led' },
  support:    { skills: 'modules',  ind: 'optional', lvl: 1, prog: '' },
  keyuser:    { skills: 'modules',  ind: 'one',      lvl: 0, prog: '' },
  junior:     { skills: 'products', ind: '',         lvl: 0, prog: '' }
};
/* Leadership / design roles describe themselves by specialties first; SAP products are required, modules optional. */
APP.LEAD_RTS = ['architect', 'delivery'];
APP.isLeadRole = function (d) { const rt = d && (APP.rtList(d)[0] || d.roleType); return APP.LEAD_RTS.indexOf(rt) !== -1; };
/* products with no module ticked are kept as product-level rows (moduleId '*') */
APP.normalizeLandscape = function (skills) {
  const out = [], seen = {};
  (skills || []).forEach(k => { if (k.productId && k.moduleId && k.moduleId !== '*') { out.push(k); seen[k.productId] = 1; } });
  (skills || []).forEach(k => { if (k.productId && !seen[k.productId]) { seen[k.productId] = 1; out.push(Object.assign({}, k, { moduleId: '*', projects: +k.projects || 0 })); } });
  return out;
};
/* Roles matched on exact modules (Functional, Technical, Support, Key user): every product needs at least one module.
   A product-only row ('*') can be left over from another role (e.g. Junior) after the role was changed. */
/* Since 2026-12-03 only a profile whose FIRST (primary) role is Functional must pick a module for every product;
   every other primary role may leave a product without modules (stored as moduleId '*'). */
APP.needsModules = function (d) { if (!d) return false; const rt = APP.rtList(d)[0] || d.roleType; return !rt || rt === 'functional'; };
/* modules are optional: product-only rows are kept (leadership, Technical, Support, Key user; Basis and Junior record products only anyway) */
APP.modulesOptional = function (d) { return !!d && !APP.needsModules(d) && APP.roleProfile(d).skills !== 'products'; };
APP.isRealSkill = function (k) { return !!(k && k.productId && k.moduleId && k.moduleId !== '*'); };
/* product-only rows become empty placeholders (the product card stays on screen) or go when the product has real modules */
APP.wildToPlaceholder = function (skills) {
  const rows = skills || [];
  const has = {}; rows.forEach(k => { if (APP.isRealSkill(k)) has[k.productId] = 1; });
  const seen = {}, out = [];
  rows.forEach(function (k) {
    if (k && k.moduleId === '*') { if (has[k.productId] || seen[k.productId]) return; seen[k.productId] = 1; out.push(Object.assign({}, k, { moduleId: '', projects: 0, certified: false })); return; }
    out.push(k);
  });
  return out;
};
/* names of the chosen products that still have no module */
APP.productsMissingModule = function (skills) {
  const have = {}, all = [];
  (skills || []).forEach(function (k) { if (!k || !k.productId) return; if (all.indexOf(k.productId) === -1) all.push(k.productId); if (APP.isRealSkill(k)) have[k.productId] = 1; });
  return all.filter(pid => !have[pid]).map(pid => APP.product(pid).name);
};
APP.moduleMissingMsg = function (names) {
  return names.length ? 'Pick at least one module for ' + names.join(', ') + ' (or remove the product)' : 'Add at least one SAP product and its modules';
};
/* Modules still at 0 or 1 project: the person is asked to confirm before moving on */
APP.lowProjectRows = function (d) {
  if (!APP.countsTracked(d)) return [];
  const out = []; (d.skills || []).forEach(function (k, i) { if (APP.isRealSkill(k) && (+k.projects || 0) <= 1) out.push(i); });
  return out;
};
APP.projectCheckDialog = function (onContinue) {
  const d = APP.wizC && APP.wizC.data; if (!d) return;
  const rows = (d.skills || []).map((k, i) => ({ k: k, i: i })).filter(x => APP.isRealSkill(x.k));
  const body = '<div class="pc-list">' + rows.map(function (x) {
    const m = (APP.product(x.k.productId).modules || []).find(y => y.id === x.k.moduleId);
    const n = Math.max(0, Number(x.k.projects) || 0);
    return '<div class="pc-row' + (n <= 1 ? ' low' : '') + '" data-pc="' + x.i + '"><span class="pc-n"><b>' + APP.h(m ? APP.moduleFull(m.name) : x.k.moduleId) + '</b><small>' + APP.h(APP.product(x.k.productId).name) + '</small></span>' +
      '<div class="ml-step" role="group" aria-label="Projects delivered">' +
      '<button type="button" class="step-b" data-action="pc-step" data-d="-1" data-i="' + x.i + '" aria-label="One project less">&minus;</button>' +
      '<output class="step-n pc-val">' + n + '</output>' +
      '<button type="button" class="step-b" data-action="pc-step" data-d="1" data-i="' + x.i + '" aria-label="One project more">+</button></div></div>';
  }).join('') + '</div>';
  APP.openDialog({ title: 'Check your project numbers', sub: 'Companies search by how many projects you delivered per module. Please check each number is right.', body: body, confirmLabel: 'Looks right, continue', cancelLabel: 'Go back and edit', onConfirm: onContinue });
};
APP.ROLE_SPECIALTIES = {
  functional: ['fit-standard', 'process-mining', 'greenfield', 'brownfield', 'activate', 'data-migration', 'mdg', 'cutover', 'localization', 'testing', 'hypercare', 'training'],
  technical:  ['clean-core', 'extensibility', 'integration-arch', 'greenfield', 'brownfield', 'data-migration', 'btp', 'build', 'testing', 'hypercare', 'perf', 'joule-config', 'genai-dev', 'agentic-ai'],
  basis:      ['rise', 's4cloud-arch', 'clean-core', 'brownfield', 'sdt', 'cutover', 'hadr', 'btp', 'alm', 'security', 'hypercare', 'perf', 'joule-config'],
  architect:  ['presales', 'value-discovery', 'rise', 'grow', 's4cloud-arch', 'clean-core', 'integration-arch', 'fit-standard', 'process-mining', 'greenfield', 'brownfield', 'sdt', 'btp', 'ai-strategy', 'joule-config', 'genai-dev', 'agentic-ai'],
  delivery:   ['rise', 'grow', 'greenfield', 'brownfield', 'sdt', 'activate', 'pmo', 'release', 'cutover', 'alm', 'hypercare', 'ocm', 'ai-strategy'],
  support:    ['sla', 'upgrades', 'testing', 'alm', 'security', 'hypercare', 'ams', 'perf'],
  keyuser:    ['fit-standard', 'process-mining', 'activate', 'data-cleansing', 'mdg', 'build', 'uat', 'hypercare', 'ocm', 'training'],
  junior:     ['activate', 'data-migration', 'testing', 'process-doc', 'hypercare', 'training']
};
APP.SKILL_RANK = { products: 1, modules: 2, optional: 3, full: 4 };
APP.IND_RANK = { '': 0, one: 1, optional: 2, many: 3 };
/* Merged requirements of everyone's roles (a person with two roles sees the richer of each). No role yet → the full form. */
APP.roleProfile = function (d) {
  const rts = APP.rtList(d);
  if (!rts.length) return { skills: 'full', ind: 'many', lvl: 1, prog: '', rts: rts };
  const out = { skills: 'products', ind: '', lvl: 0, prog: '', rts: rts };
  rts.forEach(function (rt) {
    const p = APP.ROLE_PROFILE[rt] || APP.ROLE_PROFILE.functional;
    if (APP.SKILL_RANK[p.skills] > APP.SKILL_RANK[out.skills]) out.skills = p.skills;
    if (APP.IND_RANK[p.ind] > APP.IND_RANK[out.ind]) out.ind = p.ind;
    if (p.lvl) out.lvl = 1;
    if (!out.prog && p.prog) out.prog = p.prog;
  });
  return out;
};
/* Does this person record project counts per module? (only Functional / Technical do) */
APP.countsTracked = function (d) { const s = APP.roleProfile(d).skills; return s === 'full' || s === 'optional'; };
/* Role types whose job requirements carry a minimum project count */
APP.rtCounts = function (rt) { const p = APP.ROLE_PROFILE[rt]; return !!p && (p.skills === 'full' || p.skills === 'optional'); };
/* Specialties to suggest first: the primary role's, then the others'. */
APP.specialtiesForRoles = function (rts) {
  const out = [];
  (rts || []).forEach(rt => (APP.ROLE_SPECIALTIES[rt] || []).forEach(id => { if (out.indexOf(id) === -1 && APP.SPECIAL_IDX[id] && !APP.SPECIAL_IDX[id].hidden) out.push(id); }));
  return out;
};
APP.levelFromYears = function (y) { y = +y || 0; return y <= 3 ? 'Junior' : y <= 8 ? 'Mid' : 'Senior'; };
/* The skills a fresh profile starts with, per role */
/* Sign-up starts with no product or module ticked — the person chooses their own. */
APP.defaultSkillsFor = function () { return []; };
/* Free text (or an array) → clean, deduped tag list. */
APP.tagList = function (v) {
  const src = Array.isArray(v) ? v : String(v == null ? '' : v).split(/[,，]/);
  const out = [];
  for (const x of src) {
    const t = String(x).trim();
    if (!t) continue;
    if (!out.some(y => y.toLowerCase() === t.toLowerCase())) out.push(t);
  }
  return out;
};
APP.currencies = [
  { id: 'USD', name: 'USD — US Dollar' },
  { id: 'AED', name: 'AED — UAE Dirham' },
  { id: 'SAR', name: 'SAR — Saudi Riyal' },
  { id: 'EGP', name: 'EGP — Egyptian Pound' },
  { id: 'QAR', name: 'QAR — Qatari Riyal' },
  { id: 'KWD', name: 'KWD — Kuwaiti Dinar' },
  { id: 'BHD', name: 'BHD — Bahraini Dinar' },
  { id: 'OMR', name: 'OMR — Omani Rial' },
  { id: 'EUR', name: 'EUR — Euro' },
  { id: 'GBP', name: 'GBP — Pound Sterling' }
];
/* Rates and pay are switched off for now (professional rate, job pay). Set to true to bring every rate field, display and match note back — saved data is untouched. */
APP.SHOW_RATES = false;
APP.ratePeriods = [['day', 'per day'], ['month', 'per month'], ['year', 'per year']];

/* ---- Professional rate (v20): amount + currency + period. The amount stays in c.dailyRate (kept for saved data); c.ratePeriod is new (default day). ---- */
APP.CUR_BY_COUNTRY = { ae: 'AED', sa: 'SAR', eg: 'EGP', gb: 'GBP', de: 'EUR', fr: 'EUR', qa: 'QAR', kw: 'KWD', bh: 'BHD', om: 'OMR' }; /* country id → currency */
APP.defaultCurrency = function (country) { return APP.CUR_BY_COUNTRY[country] || 'USD'; };
APP.PERIOD_DAYS = { day: 1, month: 22, year: 264 }; /* working days, used only to compare rates across periods */
APP.periodSuffix = function (p) { return { day: '/day', month: '/month', year: '/year' }[p || 'day'] || '/day'; };
APP.rateInputHtml = function (d, chosen) {
  const cur = chosen && d.currency ? d.currency : APP.defaultCurrency(d.country);
  return '<div class="pay-row rate-row">' +
    '<select name="currency" class="input" aria-label="Currency">' + APP.opt(APP.currencies.map(c => [c.id, c.id]), cur) + '</select>' +
    '<input name="dailyRate" type="number" inputmode="decimal" min="0" class="input" value="' + APP.h(d.dailyRate || '') + '" placeholder="Amount" aria-label="Rate amount">' +
    '<select name="ratePeriod" class="input" aria-label="Rate period">' + APP.opt(APP.ratePeriods, d.ratePeriod || 'day') + '</select></div>';
};
/* Inline "required" error under the role-type list (no re-render, so nothing typed is lost). */
APP.flagRoleType = function () {
  const l = document.querySelector('.rt-list'); if (!l) return;
  l.classList.add('rt-error');
  if (!document.getElementById('rt-err')) { const p = document.createElement('p'); p.id = 'rt-err'; p.className = 'field-error'; p.textContent = 'Please choose your role type — it is how companies find you.'; l.insertAdjacentElement('afterend', p); }
  l.scrollIntoView({ block: 'center', behavior: 'smooth' });
};
APP.jobTypes = ['Full-time', 'Contract', 'Freelance'];

/* ---- company type: who is hiring (shown as a badge, and used by the "Direct employers only" filter) ---- */
APP.companyTypes = [
  { id: 'customer', label: 'SAP Customer', desc: 'A company using SAP (our own project)', hint: 'Hiring for its own SAP project' },
  { id: 'partner', label: 'SI/Partner', desc: 'A partner / consultancy', hint: 'An SAP partner or consultancy, hiring for client projects' },
  { id: 'recruiter', label: 'Recruiter', desc: 'A recruiter / staffing agency', hint: 'A recruiter or staffing agency, hiring for other companies' }
];
APP.coTypeById = Object.fromEntries(APP.companyTypes.map(t => [t.id, t]));
/* the type of whoever posted a role: a company's own choice, or for imported roles what the import says about the source */
APP.jobPosterType = function (job) {
  if (!job) return '';
  if (job.external) return /recruit|agency|staffing/i.test(String(job.extSource || '')) ? 'recruiter' : '';
  const co = APP.company(job.companyId);
  return co && APP.coTypeById[co.companyType] ? co.companyType : '';
};
APP.coTypeBadgeOf = function (id) {
  const t = APP.coTypeById[id]; if (!t) return '';
  return '<span class="pill co-type co-type-' + t.id + '" title="' + APP.h(t.hint) + '">' + APP.h(t.label) + '</span>';
};
APP.coTypeBadgeHtml = function (co) { return co ? APP.coTypeBadgeOf(co.companyType) : ''; };
/* the three choices as big radio buttons (used when a company signs up, edits its profile, or is asked once) */
APP.coTypeFieldHtml = function (value) {
  return '<div class="field co-type-field" role="radiogroup" aria-label="What best describes you?"><span class="label">What best describes you? *</span>' +
    APP.companyTypes.map(t =>
      '<label class="co-type-opt"><input type="radio" name="companyType" value="' + t.id + '"' + (value === t.id ? ' checked' : '') + '><span><b>' + APP.h(t.label) + '</b><small class="muted">' + APP.h(t.desc) + '</small></span></label>'
    ).join('') + '</div>';
};
/* existing companies that have not chosen yet are asked once (it never blocks anything) */
APP.coTypePromptHtml = function () {
  const s = APP.db.session; if (!s || s.role !== 'employer') return '';
  const co = APP.company(s.companyId);
  if (!co || APP.coTypeById[co.companyType]) return '';
  return '<form class="card co-type-prompt" data-form="co-type"><div class="card-h">' + APP.icon('building', 16) + ' One quick question</div>' +
    '<p class="muted small">Professionals like to know who they are dealing with. Tell us which describes you best. It shows as a small label on your company page and jobs.</p>' +
    APP.coTypeFieldHtml('') +
    '<button type="submit" class="btn btn-primary btn-sm">Save</button></form>';
};
APP.industries = ['Agriculture & Food Production', 'Automotive', 'Banking & Financial Services', 'Construction & Real Estate', 'Consulting & Professional Services', 'Defense & Military', 'Education', 'Healthcare & Pharma', 'Information Technology (IT)', 'Logistics & Supply Chain', 'Manufacturing & Industrial', 'Oil, Gas & Energy', 'Public Sector / Government', 'Retail & Consumer Goods (FMCG)', 'Telecommunications', 'Tourism & Hospitality', 'Utilities (Power & Water)'];
APP.companySizes = ['1-50', '51-200', '201-500', '501-1000', '1001-5000', '5000+'];
APP.durations = ['3 months', '6 months', '9 months', '12 months', '18 months', '24+ months', 'Permanent'];

/* ---------------------------- database ---------------------------- */

APP.DB_KEY = 'arnour-prototype-v10'; /* round 14: v10 seed adds LinkedIn profile links — one-time reset for anyone on v9 */
APP.db = null;

APP.clone = (x) => JSON.parse(JSON.stringify(x));

APP.seedDb = function () {
  const db = APP.clone(SAMPLE);
  db.v = 10;
  db.session = null;
  db.consultants = Object.fromEntries(Object.values(db.consultants).map(c => [c.id, c]));
  db.companies = Object.fromEntries(Object.values(db.companies).map(c => [c.id, c]));
  db.jobs = Object.fromEntries(Object.values(db.jobs).map(j => [j.id, j]));
  db.jobs = Object.fromEntries(Object.values(SAMPLE.jobs).map(j => {
    const copy = Object.assign({}, j);
    copy.postedTs = now0() - (j.postedDaysAgo * 864e5);
    delete copy.postedDaysAgo;
    return [j.id, copy];
  }));
  db.conversations = Object.fromEntries(Object.values(SAMPLE.conversations).map(c => [c.id, c]));
  db.questions = Object.fromEntries(Object.values(SAMPLE.questions).map(x => [x.id, x]));
  db.articles = Object.fromEntries(Object.values(SAMPLE.articles).map(x => [x.id, x]));
  return db;
};

function now0() { return Date.now(); }

/* Add newer sample content (open / general questions, article comments) to data saved by an older version. Only adds what is missing. */
APP.topUpSampleQuestions = function (db) {
  if (!window.SAMPLE || !db.questions) return;
  let changed = false;
  /* Newer sample people, companies and jobs: add only the ids that are missing; nothing existing is touched. */
  const addMissing = (list, bucket, fix) => {
    db[bucket] = db[bucket] || {};
    for (const x of list || []) { if (!db[bucket][x.id]) { db[bucket][x.id] = fix ? fix(JSON.parse(JSON.stringify(x))) : JSON.parse(JSON.stringify(x)); changed = true; } }
  };
  addMissing(window.SAMPLE.consultants, 'consultants');
  addMissing(window.SAMPLE.companies, 'companies');
  addMissing(window.SAMPLE.jobs, 'jobs', j => { j.postedTs = Date.now() - (j.postedDaysAgo || 0) * 864e5; delete j.postedDaysAgo; return j; });
  for (const q of window.SAMPLE.questions) {
    if (/^qo\d/.test(q.id) && !db.questions[q.id] && (db.consultants[q.authorId] || (db.companies || {})[q.authorId])) {
      db.questions[q.id] = JSON.parse(JSON.stringify(q)); changed = true;
    }
  }
  const a1 = (db.articles || {}).a1, s1 = window.SAMPLE.articles.find(x => x.id === 'a1');
  if (a1 && s1 && s1.comments && !a1.comments) { a1.comments = JSON.parse(JSON.stringify(s1.comments)); changed = true; }
  if (changed) { try { localStorage.setItem(APP.DB_KEY, JSON.stringify(db)); } catch (e) { /* ignore */ } }
};

APP.load = function () {
  try {
    const raw = localStorage.getItem(APP.DB_KEY);
    if (raw) {
      const db = JSON.parse(raw);
      if (db && db.v === 10 && db.consultants) { APP.db = db; APP.migrateSpecialties(APP.db); APP.topUpSampleQuestions(APP.db); return; }
    }
  } catch (e) { /* fall through to seed */ }
  APP.db = APP.seedDb();
  APP.migrateSpecialties(APP.db);
  APP.save();
};

APP.save = function () {
  try { localStorage.setItem(APP.DB_KEY, JSON.stringify(APP.db)); } catch (e) { /* storage full/unavailable */ }
};

APP.resetDb = function () {
  APP.db = APP.seedDb();
  APP.migrateSpecialties(APP.db);
  APP.save();
};

/* ---------------------------- session ---------------------------- */

APP.getSession = () => APP.db.session;
APP.userKey = function () {
  const s = APP.db.session;
  if (!s) return null;
  return s.role === 'consultant' ? s.consultantId : s.companyId;
};
APP.currentUser = function () {
  const s = APP.db.session;
  if (!s) return null;
  return s.role === 'consultant' ? APP.db.consultants[s.consultantId] : APP.db.companies[s.companyId];
};
APP.login = function (role, id) {
  APP.db.session = role === 'consultant' ? { role, consultantId: id } : { role, companyId: id };
  if (role === 'consultant' && APP.db.consultants && APP.db.consultants[id]) APP.db.consultants[id].lastActiveTs = Date.now();
  APP.save();
};
APP.logout = function () {
  APP.db.session = null;
  APP.save();
  location.hash = '#/';
  APP.render();
};

/* ---------------------------- lookups ---------------------------- */

APP.consultant = (id) => APP.db.consultants[id] || null;
APP.company = (id) => APP.db.companies[id] || null;
APP.job = (id) => APP.db.jobs[id] || null;
APP.conv = (id) => APP.db.conversations[id] || null;
/* company keys: 'co…' (own id) or 'cx:' / 'cj:' (confidential stand-ins) */
APP.isCoKey = (key) => !!key && (key.indexOf('co') === 0 || /^c[xj]:/.test(key));
APP.question = (id) => (APP.db.questions || {})[id] || null;
APP.article = (id) => (APP.db.articles || {})[id] || null;

/* Community author. Seeded keys are 'c-…' / 'co-…'; wizard-created keys are 'c'+ts / 'co'+ts (no hyphen). */
APP.communityAuthor = function (key) {
  if (!key) return null;
  if (APP.isCoKey(key)) return APP.company(key);
  if (key.indexOf('c') === 0) return APP.consultant(key);
  return null;
};

APP.communityAuthorName = function (key) {
  const au = APP.communityAuthor(key);
  if (!au) return 'Former member';
  return APP.isCoKey(key) ? au.name : APP.consultantFullName(au);
};

/* Context-aware link to an author's home page (what a viewer should see when clicking their name):
   company  -> their own #/e/company, otherwise #/company/:id (public)
   person   -> themselves #/c/profile, employer #/e/talent/:id (private detail), everyone else #/talent/:id (public)
   null when the author no longer resolves ("Former member"). */
APP.authorHref = function (key) {
  if (!key || !APP.communityAuthor(key)) return null;
  const me = APP.userKey();
  if (APP.isCoKey(key)) return key === me ? '#/e/company' : '#/company/' + key;
  if (key === me) return '#/c/profile';
  if (APP.db.session && APP.db.session.role === 'employer') return '#/e/talent/' + key;
  return '#/talent/' + key;
};

/* { questions, answers, articles, acceptedAnswers } for a user key */
/* General (non-product) topics for community questions and articles */
APP.commTopics = [
  ['new-to-sap', 'Choosing or starting with SAP'],
  ['hiring', 'Hiring SAP talent'],
  ['partners', 'Finding an implementation partner'],
  ['career', 'Careers, certification & freelancing'],
  ['licensing', 'Licensing, pricing & contracts'],
  ['industry', 'Industry news & trends'],
  ['other', 'Something else']
];
APP.topicName = (id) => { const t = APP.commTopics.find(x => x[0] === id); return t ? t[1] : ''; };
APP.topicOptions = (sel, blankLabel) => '<option value="">' + (blankLabel || 'Choose a topic…') + '</option>' + APP.opt(APP.commTopics, sel);

/* In-platform notifications for community activity (no email). */
APP.repLevelNotify = function (key, before) {
  if (!key || APP.isCoKey(key)) return;
  const r = APP.reputation(key);
  if (r.level > before) APP.addNotif(key, 'comm', 'You reached the ' + r.levelName + ' level in the community 🎉', '#/community');
};
APP.notifyNewQuestion = function (q) {
  const tag = q.productId ? APP.productShort(q.productId) + (q.moduleId ? ' · ' + APP.skillName(q.productId, q.moduleId) : '') : APP.topicName(q.topic);
  let pool = Object.values(APP.db.consultants).filter(c => c.id !== q.authorId);
  if (q.productId) {
    const mm = (c) => (c.skills || []).some(s => s.productId === q.productId && q.moduleId && s.moduleId === q.moduleId) ? 1 : 0;
    pool = pool.filter(c => (c.skills || []).some(s => s.productId === q.productId)).sort((a, b) => mm(b) - mm(a));
  } else {
    pool = pool.filter(c => APP.reputation(c.id).level >= 2); /* general questions go to trusted members */
  }
  if (APP.LIVE) pool = pool.filter(c => !c.sample).slice(0, 10);
  pool.slice(0, 25).forEach(c => APP.addNotif(c.id, 'comm', 'New question in ' + tag + ': "' + q.title + '"', '#/community/q/' + q.id));
};

/* ---- Reputation (v17) ----
   Points are computed from activity, never stored, so they stay correct when posts change.
   Only other people's upvotes count; answers on your own question and self-accepted answers earn nothing.
   question +1 · answer +2 · accepted answer +15 · article +5 · upvote received: answer +2, article +1, question +1 */
APP.REP_LEVELS = [
  { min: 0, name: 'New member' }, { min: 10, name: 'Contributor' }, { min: 40, name: 'Trusted' },
  { min: 100, name: 'Expert' }, { min: 250, name: 'Top expert' }
];
APP.reputation = function (key) {
  const r = { points: 0, accepted: 0, answers: 0, level: 0, levelName: 'New member', next: 10, toNext: 10, topProduct: null, topProductCount: 0 };
  if (!key || APP.isCoKey(key) || !APP.db) return r;
  const others = (item) => (item.upvotedBy || []).filter(u => u !== key).length;
  const perProduct = {};
  for (const q of Object.values(APP.db.questions || {})) {
    if (q.authorId === key && !q.anonymous) r.points += 1 + others(q);
    for (const a of q.answers || []) {
      if (a.authorId !== key || q.authorId === key) continue;
      r.answers++;
      r.points += 2 + 2 * others(a);
      if (a.accepted) { r.points += 15; r.accepted++; perProduct[q.productId] = (perProduct[q.productId] || 0) + 1; }
    }
  }
  for (const a of Object.values(APP.db.articles || {})) {
    if (a.authorId === key) r.points += 5 + others(a);
  }
  let li = 0;
  APP.REP_LEVELS.forEach((l, i) => { if (r.points >= l.min) li = i; });
  r.level = li; r.levelName = APP.REP_LEVELS[li].name;
  const nx = APP.REP_LEVELS[li + 1];
  r.next = nx ? nx.min : null; r.toNext = nx ? nx.min - r.points : 0; r.nextName = nx ? nx.name : '';
  for (const pid of Object.keys(perProduct)) if (perProduct[pid] > r.topProductCount) { r.topProduct = pid; r.topProductCount = perProduct[pid]; }
  return r;
};
/* Small level + product badge next to a name. Nothing is shown for brand-new members, to keep lists calm. */
APP.repBadgeHtml = function (key) {
  const r = APP.reputation(key);
  if (!r.level) return '';
  const tip = r.points + ' reputation points · ' + r.accepted + ' accepted answer' + (r.accepted === 1 ? '' : 's');
  return '<span class="rep rep-' + r.level + '" title="' + APP.h(tip) + '">' + APP.icon('spark', 11) + ' ' + APP.h(r.levelName) + '</span>' +
    (r.topProductCount >= 2 ? '<span class="rep rep-prod" title="' + r.topProductCount + ' accepted answers">' + APP.h(APP.productShort(r.topProduct)) + ' specialist</span>' : '');
};

APP.communityStats = function (key) {
  const st = { questions: 0, answers: 0, articles: 0, acceptedAnswers: 0 };
  if (!key || !APP.db) return st;
  for (const q of Object.values(APP.db.questions || {})) {
    if (q.authorId === key && !q.anonymous) st.questions++;
    for (const a of q.answers || []) {
      if (a.authorId === key) { st.answers++; if (a.accepted) st.acceptedAnswers++; }
    }
  }
  for (const a of Object.values(APP.db.articles || {})) {
    if (a.authorId === key) st.articles++;
  }
  return st;
};

/* Whole-network tallies for social-proof moments (dashboard cards, welcome modal) */
APP.communityNetworkStats = function () {
  const st = { questions: 0, answers: 0, articles: 0 };
  if (!APP.db) return st;
  for (const q of Object.values(APP.db.questions || {})) {
    st.questions++;
    st.answers += (q.answers || []).length;
  }
  st.articles = Object.keys(APP.db.articles || {}).length;
  return st;
};

/* Recent questions, newest first; items tagged with a product in matchProducts rank first.
   Lets a new user's dashboard card surface discussions from the corner of SAP they actually work in. */
APP.recentCommunityItems = function (matchProducts, n) {
  const items = Object.values(APP.db.questions || {});
  const score = q => (matchProducts && matchProducts.indexOf(q.productId) !== -1 ? 1 : 0);
  items.sort((a, b) => (score(b) - score(a)) || ((b.createdTs || 0) - (a.createdTs || 0)));
  return items.slice(0, n || 2);
};


/* ---- Community visibility (v18) ----
   Unanswered questions that fit the user, a non-blocking "Get started" checklist, a one-time nav pointer. */
APP.userProductIds = function () {
  const s = APP.db && APP.db.session; if (!s) return [];
  if (s.role === 'consultant') { const c = APP.consultant(s.consultantId); return c ? (c.skills || []).map(k => k.productId) : []; }
  const co = APP.company(s.companyId); return co ? (co.sapSystems || []) : [];
};
/* Unanswered questions in the user's products (module matches first, then oldest); never their own. */
APP.openQuestionsForUser = function () {
  const s = APP.db && APP.db.session; if (!s) return [];
  const k = APP.userKey(), prods = APP.userProductIds();
  const c = s.role === 'consultant' ? APP.consultant(s.consultantId) : null;
  const mod = q => c && (c.skills || []).some(x => x.productId === q.productId && x.moduleId === q.moduleId) ? 1 : 0;
  return Object.values(APP.db.questions || {})
    .filter(q => !(q.answers || []).length && q.authorId !== k && q.productId && prods.indexOf(q.productId) !== -1)
    .sort((a, b) => (mod(b) - mod(a)) || ((a.createdTs || 0) - (b.createdTs || 0)));
};
/* header count for Community: unanswered questions in your own SAP areas posted since your last visit
   (professionals: your modules; companies: the SAP products you use) */
APP.communityNew = function () {
  const s = APP.db && APP.db.session, u = APP.currentUser(); if (!s || !u) return 0;
  const seen = u.commSeenTs || 0;
  const mine = s.role === 'consultant' ? (u.skills || []) : null;
  return APP.openQuestionsForUser().filter(q => (q.createdTs || 0) > seen &&
    (!mine || !q.moduleId || mine.some(k => k.productId === q.productId && k.moduleId === q.moduleId))).length;
};
/* one line at the top of a page that explains its header number, with links */
APP.attnLineHtml = function (parts) {
  parts = parts.filter(Boolean); if (!parts.length) return '';
  return '<div class="attn-line" role="status">' + APP.icon('spark', 14) + '<span>' + parts.join('<span class="attn-sep">·</span>') + '</span></div>';
};
APP.communityTag = function (q) {
  return q.productId ? APP.productShort(q.productId) + (q.moduleId ? ' · ' + APP.skillName(q.productId, q.moduleId) : '') : APP.topicName(q.topic);
};
APP.communityQItem = function (q, open) {
  const ans = (q.answers || []).length;
  return '<a class="app-item" href="#/community/q/' + q.id + '"><div class="grow"><strong>' + APP.h(q.title) + '</strong>' +
    '<small class="muted">' + APP.h(APP.communityTag(q)) + ' · ' + (open ? '<span class="needs-tag">Needs an answer</span>' : ans + ' answer' + (ans === 1 ? '' : 's')) + ' · ' + APP.timeAgo(q.createdTs) + '</small></div>' +
    '<span class="btn btn-outline btn-sm">' + (open ? 'Answer' : 'Open') + '</span></a>';
};
/* Home-page Community block. Professionals: questions for you (1–2 need an answer); employers: what people discuss in their systems. */
APP.communityBlockHtml = function (role) {
  const k = APP.userKey(), prods = APP.userProductIds();
  const isC = role === 'consultant';
  const open = APP.openQuestionsForUser();
  const all = Object.values(APP.db.questions || {}).filter(q => q.authorId !== k);
  const inProd = all.filter(q => prods.indexOf(q.productId) !== -1 && (q.answers || []).length).sort((a, b) => (b.createdTs || 0) - (a.createdTs || 0));
  let rows = [];
  if (isC) {
    open.slice(0, 2).forEach(q => rows.push(APP.communityQItem(q, true)));
    inProd.concat(APP.recentCommunityItems(null, 6).filter(q => q.authorId !== k)).filter((q, i, a) => a.indexOf(q) === i && !rows.some(r => r.indexOf('/q/' + q.id + '"') !== -1)).slice(0, 3 - rows.length).forEach(q => rows.push(APP.communityQItem(q, false)));
  } else {
    const pool = all.filter(q => prods.indexOf(q.productId) !== -1).sort((a, b) => (b.createdTs || 0) - (a.createdTs || 0));
    (pool.length ? pool : APP.recentCommunityItems(null, 3)).slice(0, 3).forEach(q => rows.push(APP.communityQItem(q, false)));
  }
  if (!rows.length) return '';
  return '<div class="card comm-block">' +
    '<div class="card-h">' + APP.icon('users', 16) + ' ' + (isC ? 'Questions for you' : 'What SAP people are discussing') + ' <a class="link" href="#/community">Community →</a></div>' +
    (isC && open.length ? '<p class="muted small comm-block-note">An accepted answer earns <strong>15 points</strong> and builds your standing.</p>' : '') +
    rows.join('') +
    '<div class="btn-row mt16">' +
    (isC && open.length ? '<button class="btn btn-primary btn-sm" data-action="comm-open-tab">See all that need an answer (' + open.length + ')</button>' : '<a class="btn btn-primary btn-sm" href="#/community">Browse the community</a>') +
    '<a class="btn btn-outline btn-sm" href="#/community/ask">' + APP.icon('plus', 14) + ' Ask a question</a></div></div>';
};
/* "Get started" checklist: computed from real activity, so it ticks itself. Hidden once done or dismissed. */
APP.getStartedHtml = function (role) {
  const s = APP.db.session, u = APP.currentUser(); if (!u || u.getStartedDismissed) return '';
  const k = APP.userKey(), qs = Object.values(APP.db.questions || {});
  const asked = qs.some(q => q.authorId === k);
  const answered = qs.some(q => (q.answers || []).some(a => a.authorId === k));
  let tasks;
  if (role === 'consultant') {
    const c = u;
    const full = [!!c.firstName, !!c.headline, !!c.cv, (c.skills || []).length >= 3, !!c.summary, (c.languages || []).length > 0].concat(APP.SHOW_RATES ? [!!c.dailyRate] : []).every(Boolean);
    const touched = (c.savedJobIds || []).length > 0 || Object.values(APP.db.jobs || {}).some(j => (j.applicants || []).indexOf(k) !== -1);
    tasks = [
      { t: 'Complete your profile', d: 'Companies find you here', done: full, href: '#/c/profile' },
      { t: 'Apply to or save a job', d: 'Start with your best matches', done: touched, href: '#/c/jobs' },
      { t: 'Answer one question', d: 'An accepted answer earns 15 points', done: answered, href: '#/community', act: 'comm-open-tab' },
      { t: 'Ask one question', d: 'SAP people reply in your own language', done: asked, href: '#/community/ask' }
    ];
  } else {
    const co = u;
    const jobs = Object.values(APP.db.jobs || {}).filter(j => j.companyId === co.id).length;
    const chats = Object.values(APP.db.conversations || {}).some(cv => cv.eId === k);
    tasks = [
      { t: 'Add your SAP systems', d: 'So talent and discussions fit you', done: (co.sapSystems || []).length > 0, href: '#/e/company' },
      { t: 'Post your first job', d: 'We rank matching professionals for you', done: jobs > 0, href: '#/e/jobs/new' },
      { t: 'Message a professional', d: 'Search the talent pool', done: chats, href: '#/e/talent' },
      { t: 'Ask or answer in the community', d: 'See what SAP people are discussing', done: asked || answered, href: '#/community' }
    ];
  }
  const n = tasks.filter(x => x.done).length;
  if (n === tasks.length) return '';
  const pct = Math.round(n / tasks.length * 100);
  return '<div class="card gs-card">' +
    '<button type="button" class="modal-x" data-action="gs-dismiss" title="Hide">' + APP.icon('x', 16) + '</button>' +
    '<div class="gs-head"><strong>Get started</strong><span class="muted small">' + n + ' of ' + tasks.length + ' done</span></div>' +
    '<div class="strength-bar"><span style="width:' + pct + '%"></span></div>' +
    '<div class="gs-tasks">' + tasks.map(x =>
      (x.done ? '<div class="gs-task done">' : '<a class="gs-task" href="' + x.href + '"' + (x.act ? ' data-action="' + x.act + '"' : '') + '>') +
      '<span class="gs-tick">' + (x.done ? APP.icon('check', 13) : '') + '</span>' +
      '<span><strong>' + x.t + '</strong><small class="muted">' + x.d + '</small></span>' +
      (x.done ? '</div>' : '</a>')).join('') +
    '</div></div>';
};
/* Early community notification at sign-up: the biggest cluster of open questions in the user's own corner of SAP. */
APP.signupCommunityNotif = function (key) {
  const open = APP.openQuestionsForUser();
  if (!open.length) { APP.addNotif(key, 'comm', 'Welcome to the community — ask your first SAP question', '#/community'); return; }
  const g = {};
  open.forEach(q => { const t = q.productId ? APP.skillName(q.productId, q.moduleId) || APP.productShort(q.productId) : ''; g[t] = (g[t] || 0) + 1; });
  const best = Object.keys(g).sort((a, b) => g[b] - g[a])[0];
  APP.addNotif(key, 'comm', g[best] + ' question' + (g[best] === 1 ? '' : 's') + ' in ' + best + ' need' + (g[best] === 1 ? 's' : '') + ' an answer', '#/community/open');
};

APP.isUpvoted = function (item) {
  const k = APP.userKey();
  return !!(k && item && (item.upvotedBy || []).includes(k));
};

/* Toggle the current user's upvote on a question / article / answer. */
APP.toggleUpvote = function (kind, id, answerId) {
  let item = null;
  if (kind === 'q') item = APP.question(id);
  else if (kind === 'a') item = APP.article(id);
  else if (kind === 'answer') {
    const q = APP.question(id);
    item = q && (q.answers || []).find(x => x.id === answerId);
  }
  if (!item) return false;
  const k = APP.userKey();
  if (!k) { APP.toast('Sign in to upvote'); return false; }
  const arr = item.upvotedBy = item.upvotedBy || [];
  const i = arr.indexOf(k);
  const lvlBefore = item.authorId ? APP.reputation(item.authorId).level : 0;
  if (i >= 0) { arr.splice(i, 1); item.upvotes = Math.max(0, (item.upvotes || 0) - 1); }
  else {
    arr.push(k); item.upvotes = (item.upvotes || 0) + 1;
    /* tell the author when their post hits 5 / 10 / 25 upvotes (once per milestone) */
    if ([5, 10, 25].indexOf(item.upvotes) !== -1 && (item.milestone || 0) < item.upvotes && item.authorId && item.authorId !== k) {
      item.milestone = item.upvotes;
      const qq = kind === 'q' ? item : kind === 'answer' ? APP.question(id) : null;
      const link = kind === 'a' ? '#/community/a/' + id : '#/community/q/' + (qq ? qq.id : id);
      const what = kind === 'a' ? 'article' : kind === 'q' ? 'question' : 'answer';
      APP.addNotif(item.authorId, 'comm', 'Your ' + what + ' "' + ((qq || item).title || (qq && qq.title) || 'in the community').slice(0, 70) + '" reached ' + item.upvotes + ' upvotes', link);
    }
  }
  if (item.authorId && item.authorId !== k) APP.repLevelNotify(item.authorId, lvlBefore);
  APP.save();
  APP.render();
  return true;
};

APP.product = (pid) => CAT_INDEX.byId[pid] || { id: pid, name: pid, modules: [] };
APP.skillName = (pid, mid) => {
  if (mid === '*') return 'Product only';
  const m = CAT_INDEX.mods[pid + ':' + mid];
  return m ? m.name : mid;
};
APP.productShort = (id) => { const p = APP.product(id); return (p && (p.short || p.name)) || ''; };
APP.skillLabel = (k) => k.moduleId === '*' ? APP.productShort(k.productId) : APP.productShort(k.productId) + ' · ' + APP.skillName(k.productId, k.moduleId);

APP.companyJobs = (cid) => Object.values(APP.db.jobs).filter(j => j.companyId === cid);
APP.consultantConvs = (cid) => Object.values(APP.db.conversations).filter(c => c.cId === cid || c.c2Id === cid);
APP.companyConvs = (cid) => Object.values(APP.db.conversations).filter(c => c.eId === cid);
APP.convBetween = (cId, eId) => Object.values(APP.db.conversations).find(c => !c.c2Id && c.cId === cId && c.eId === eId) || null;
APP.peerConvBetween = (a, b) => Object.values(APP.db.conversations).find(c => c.c2Id && ((c.cId === a && c.c2Id === b) || (c.cId === b && c.c2Id === a))) || null;
/* my side in a conversation: 'c' (professional, or the first professional) or 'e' (company, or the second professional) */
APP.convSide = function (cv) {
  const s = APP.db.session; if (!s || !cv) return null;
  if (s.role === 'employer') return 'e';
  return (cv.c2Id && cv.c2Id === s.consultantId) ? 'e' : 'c';
};
/* the other person in a peer conversation */
APP.convPeerId = (cv) => cv && cv.c2Id ? (APP.convSide(cv) === 'c' ? cv.c2Id : cv.cId) : null;
/* a private professional who shared their identity with me in a peer chat */
APP.peerRevealed = function (cid) {
  const s = APP.db.session; if (!s || s.role !== 'consultant') return false;
  return Object.values(APP.db.conversations || {}).some(v => v.c2Id && ((v.cId === cid && v.c2Id === s.consultantId && v.revC) || (v.c2Id === cid && v.cId === s.consultantId && v.revE)));
};

/* ============================ Anonymous mode ============================
   A professional can keep their identity private ("anon"); a company can keep its name confidential (company.anon, or per role: job.confidential).
   Identity is shown only after an introduction is accepted (acceptance reveals both sides) or a conversation exists.
   NB: this prototype keeps all data in the browser, so the hiding is visual — real enforcement belongs on the server. */
APP.intros = function () { APP.db.intros = APP.db.intros || {}; return APP.db.intros; };
APP.anonId = function (id) { let h = 0; String(id || '').split('').forEach(ch => { h = (h * 31 + ch.charCodeAt(0)) % 9000; }); return 1000 + h; };
APP.samplePill = (x) => (APP.LIVE && x && x.sample) ? '<span class="sample-pill" title="Example content for illustration — nobody will reply">Sample</span>' : '';
APP.anonLabel = (c) => String((c && (c._anon ? c._title : c.headline)) || '').trim() || 'SAP professional';
APP.revealed = function (cid, eid) {
  if (!cid || !eid) return false;
  if (Object.values(APP.db.conversations || {}).some(v => !v.c2Id && v.cId === cid && v.eId === eid && v.revC)) return true;
  return Object.values(APP.intros()).some(i => i.cid === cid && i.eid === eid && i.status === 'accepted');
};
APP.canSeePerson = function (c) {
  if (!c || !c.anon) return true;
  const s = APP.db && APP.db.session;
  if (!s) return false;
  if (s.role === 'consultant') return s.consultantId === c.id || APP.peerRevealed(c.id);
  if (s.role === 'employer') return APP.revealed(c.id, s.companyId);
  return false;
};
APP.consultantFullName = (c) => (c._anon || !APP.canSeePerson(c)) ? APP.anonLabel(c) : c.firstName + ' ' + c.lastName;
/* what the current viewer is allowed to see of a professional: the profile itself, or an identity-free copy */
APP.cv = function (c, force) {
  if (!c || c._anon || (!force && APP.canSeePerson(c))) return c;
  /* the headline stands in for the name; the subtitle is only what the person chose: level and role type */
  const role = APP.roleTypeLabel(APP.rtList(c)[0]) || 'SAP professional';
  return Object.assign({}, c, { _anon: true, _title: c.headline, firstName: String(c.headline || '').trim() || 'SAP professional', lastName: '', headline: [c.level, role].filter(Boolean).join(' · '), city: '', nationality: '', summary: '', linkedin: '', cv: null });
};
/* confidentiality lives on the role only: a confidential role hides its company until an introduction about that role is accepted */
APP.coHidden = (co, job) => !!co && !!job && job.confidential === true;
APP.revealedJob = function (cid, eid, jobId) {
  if (!cid || !eid || !jobId) return false;
  if (Object.values(APP.db.conversations || {}).some(v => !v.c2Id && v.cId === cid && v.eId === eid && v.jobId === jobId && v.revE)) return true;
  return Object.values(APP.intros()).some(i => i.cid === cid && i.eid === eid && i.jobId === jobId && i.status === 'accepted');
};
APP.canSeeCompany = function (co, job) {
  if (!co || !APP.coHidden(co, job)) return true;
  if (APP.asPublic) return false; /* a company previewing its own role or page sees what professionals see */
  const s = APP.db && APP.db.session;
  if (!s) return false;
  if (s.role === 'employer') return s.companyId === co.id;
  if (s.role === 'consultant') return APP.revealedJob(s.consultantId, co.id, job && job.id);
  return false;
};
APP.coFor = function (co, job) {
  if (!co || co._anon || APP.canSeeCompany(co, job)) return co;
  return Object.assign({}, co, { _anon: true, name: 'Confidential company', website: '', about: '', description: '', city: '', contactName: '', email: '', phone: '', linkedin: '' });
};
/* viewer-independent labels for notifications (they are written by one side and read by the other) */
APP.personLabel = (c, eid) => (!c.anon || APP.revealed(c.id, eid)) ? c.firstName + ' ' + c.lastName : APP.anonLabel(c);
APP.coLabel = (co, job, cid) => (!APP.coHidden(co, job) || APP.revealedJob(cid, co.id, job && job.id)) ? co.name : 'A confidential company';
APP.introFor = function (cid, eid, jobId) {
  return Object.values(APP.intros()).filter(i => i.cid === cid && i.eid === eid && (!jobId || i.jobId === jobId)).sort((a, b) => b.ts - a.ts)[0] || null;
};
APP.createIntro = function (o) {
  const id = 'in' + Date.now() + Math.floor(Math.random() * 1e3);
  const job = o.jobId ? APP.job(o.jobId) : null;
  const i = { id: id, from: o.from, cid: o.cid, eid: o.eid, jobId: o.jobId || '', note: String(o.note || '').replace(/\s+\n/g, '\n').trim().slice(0, 300), status: 'pending', ts: Date.now() };
  APP.intros()[id] = i;
  const c = APP.consultant(o.cid), co = APP.company(o.eid);
  if (o.from === 'e') APP.addNotif(o.cid, 'job', APP.coLabel(co, job, o.cid) + ' would like to connect' + (job ? ' about "' + job.title + '"' : ''), '#/c/intros');
  else APP.addNotif(o.eid, 'app', APP.personLabel(c, o.eid) + ' is interested' + (job ? ' in "' + job.title + '"' : ''), '#/e/intros');
  APP.save();
  return i;
};
/* the receiving side answers: accepting reveals both identities and opens a conversation */
APP.respondIntro = function (id, accept, opts) {
  opts = opts || {};
  const i = APP.intros()[id], s = APP.db.session;
  if (!i || !s || i.status !== 'pending') return;
  const mine = i.from === 'e' ? (s.role === 'consultant' && s.consultantId === i.cid) : (s.role === 'employer' && s.companyId === i.eid);
  if (!mine) return;
  const job = i.jobId ? APP.job(i.jobId) : null, c = APP.consultant(i.cid), co = APP.company(i.eid);
  i.status = accept ? 'accepted' : 'declined'; i.respTs = Date.now();
  const reqKey = i.from === 'e' ? i.eid : i.cid;
  if (accept) {
    const side = i.from;
    const text = i.note || (side === 'e' ? 'Hi ' + c.firstName + ', your profile looks relevant for a job we are hiring for.' : 'Hi, I am interested in ' + (job ? 'the ' + job.title + ' job' : 'opportunities with you') + '.');
    const cv = APP.createConversation(i.cid, i.eid, { side: side, text: text });
    if (i.jobId && !cv.jobId) cv.jobId = i.jobId;
    if (i.from === 'e' && opts.shareCv) APP.pushMessage(cv.id, 'c', 'Sharing my CV with you.', true);
    APP.addNotif(reqKey, i.from === 'e' ? 'msg' : 'job', (i.from === 'e' ? c.firstName + ' ' + c.lastName : co.name) + ' accepted your introduction — you can now chat', (i.from === 'e' ? '#/e/messages/' : '#/c/messages/') + cv.id);
    APP.toast('Introduction accepted — identities are now shared ✓');
  } else {
    APP.addNotif(reqKey, i.from === 'e' ? 'msg' : 'job', 'Your introduction request' + (job ? ' for "' + job.title + '"' : '') + ' was not accepted this time', i.from === 'e' ? '#/e/intros' : '#/c/intros');
    APP.toast('Request declined');
  }
  APP.save();
  APP.render();
};
/* company → anonymous professional: pick one of your open roles + a short note */
APP.confirmRequestIntro = function (cid) {
  const s = APP.db.session, c = APP.consultant(cid);
  if (!s || s.role !== 'employer' || !c) return;
  const jobs = APP.companyJobs(s.companyId).filter(j => j.status === 'open');
  if (!jobs.length) { APP.toast('Post a job first — requests are tied to one of your open jobs'); APP.go('#/e/jobs/new'); return; }
  const nm = APP.consultantFullName(c);
  APP.openDialog({
    title: 'Request an introduction',
    sub: APP.h(nm) + ' keeps their identity private. If they accept, you both see each other’s details and can chat.',
    body: '<label class="field"><span class="label">Which job is this about?</span><select id="dlg-sel" class="input">' + jobs.map(j => '<option value="' + j.id + '">' + APP.h(j.title) + '</option>').join('') + '</select></label>' +
      '<label class="field"><span class="label">Message <span class="muted">(optional)</span></span><textarea id="dlg-note" class="input" rows="3" maxlength="300" placeholder="Why you would like to talk…"></textarea><span class="muted small dlg-count" id="dlg-count">0 / 300</span></label>' +
      '<p class="muted small">If the job is confidential, your company name is shared only if they accept.</p>',
    confirmLabel: 'Send request',
    onConfirm: function (v) {
      if (!v.sel) return;
      APP.createIntro({ from: 'e', cid: cid, eid: s.companyId, jobId: v.sel, note: v.note });
      APP.toast('Introduction requested ✓');
      APP.render();
    }
  });
};
APP.confirmAcceptIntro = function (id) {
  const i = APP.intros()[id]; if (!i) return;
  const job = i.jobId ? APP.job(i.jobId) : null, c = APP.consultant(i.cid), co = APP.company(i.eid);
  const toPro = i.from === 'e';
  const who = toPro ? APP.coLabel(co, job, i.cid) : APP.personLabel(c, i.eid);
  APP.openDialog({
    title: toPro ? 'Share your profile with ' + APP.h(who) + '?' : 'Accept and reveal?',
    sub: toPro ? 'They will see your name, LinkedIn and full profile, and you will see who they are. A chat opens.'
      : APP.h(who) + ' will be able to see who you are, and you will see them. A chat opens.',
    body: (i.note ? '<div class="app-note"><span class="muted small">Their message</span><p>“' + APP.h(i.note) + '”</p></div>' : '') +
      (toPro ? '<label class="chk-line"><input type="checkbox" id="dlg-cv" checked> <span>Also share my CV</span></label>' : ''),
    confirmLabel: toPro ? 'Accept and share' : 'Accept and reveal',
    onConfirm: function (v) { APP.respondIntro(id, true, { shareCv: !!v.cv }); }
  });
};
APP.confirmDeclineIntro = function (id) {
  APP.openDialog({
    title: 'Decline this request?', sub: 'Nothing about you is revealed. They are told it was not accepted this time.', body: '',
    confirmLabel: 'Decline', danger: true, onConfirm: function () { APP.respondIntro(id, false); }
  });
};
APP.pendingIntrosFor = function () {
  const s = APP.db && APP.db.session; if (!s) return 0;
  return Object.values(APP.intros()).filter(i => i.status === 'pending' && (i.from === 'e' ? (s.role === 'consultant' && s.consultantId === i.cid) : (s.role === 'employer' && s.companyId === i.eid))).length;
};
/* open invitations to apply (company invited me, I have not applied yet, role still open) */
APP.openInvitesFor = function () {
  const s = APP.db && APP.db.session; if (!s || s.role !== 'consultant') return [];
  return Object.values(APP.db.jobs || {}).filter(j => j.status === 'open' && (j.invited || []).indexOf(s.consultantId) !== -1 && (j.applicants || []).indexOf(s.consultantId) === -1);
};
/* everything waiting for the current user's answer: introductions (both roles) + invitations (professional) */
APP.waitingForMe = function () { return APP.pendingIntrosFor() + APP.openInvitesFor().length; };
APP.introStatusPill = function (i) {
  return i.status === 'accepted' ? '<span class="pill inv">' + APP.icon('check', 12) + ' Accepted</span>'
    : i.status === 'declined' ? '<span class="pill muted-pill">Not accepted</span>' : '<span class="pill warn-pill">Awaiting reply</span>';
};
/* One "Visibility" card for every profile (Skills first, names second): two big choices + a live preview of what the other side sees.
   kind: 'pro' (professional), 'co' (company default for new roles), 'pt' (SI/Partner name)
   ctx: where the choice is stored (see the 'vis-set' action). priv: true = name hidden until accepted. */
APP.visibilityHtml = function (o) {
  const priv = !!o.priv, kind = o.kind, h = APP.h;
  const T = {
    pro: { title: 'Who can see your name?', lead: 'Companies find you by your skills (product, module, projects), not by your name.',
      a: ['Hide my identity', 'Companies see your skills and experience. Your name, photo, LinkedIn and CV are shared only when you accept their request.'],
      b: ['Show my name', 'Companies see your full profile, with your name and photo, straight away.'],
      hid: 'Hidden until you accept: name, photo, LinkedIn, summary, city, nationality and CV.' },
    co: { title: 'Should your company name show on new jobs?', lead: 'This is the starting choice for every job you post. You can still change it on each job.',
      a: ['Hide our identity', 'Professionals see the job and the industry, not which company is hiring, until you accept their interest.'],
      b: ['Show our company name', 'Professionals see your company name and logo on your jobs.'],
      hid: 'Hidden until you accept: company name, logo, website and contact.' },
    pt: { title: 'Who can see your company name?', lead: 'Customers find you by what your team delivers, not by your name.',
      a: ['Hide our identity', 'Customers see your products, modules and reach. Your name, contact person and the text about your team are shared only when you accept a request.'],
      b: ['Show our name', 'Customers see your company name and profile on Find partners.'],
      hid: 'Hidden until you accept: company name, contact person and the text about your team.' }
  }[kind];
  const tile = (on, v, txt, rec) => '<button type="button" class="vis-tile' + (on ? ' on' : '') + '" data-action="vis-set" data-ctx="' + o.ctx + '" data-v="' + v + '" aria-pressed="' + on + '">' +
    '<span class="vis-ico" aria-hidden="true">' + APP.icon(v === 'private' ? 'lock' : 'users', 18) + '</span>' +
    '<span class="vis-t"><b>' + txt[0] + '</b>' + (rec ? ' <span class="vis-rec">Recommended</span>' : '') + '<small>' + txt[1] + '</small></span>' +
    '<span class="vis-radio" aria-hidden="true">' + (on ? APP.icon('check', 12) : '') + '</span></button>';
  const pv = priv ? o.hidden : o.shown;
  const preview = pv ? '<div class="anon-preview vis-preview"><span class="muted small">' + (priv ? 'Others will see you as' : 'Others will see') + '</span>' +
    '<div class="ap-row">' + pv.avatar + '<div><b>' + h(pv.name) + '</b><div class="muted small">' + h(pv.sub || '') + '</div></div></div>' +
    ((priv ? '<p class="muted small">' + T.hid + (o.after || '') + '</p>' : (o.after ? '<p class="muted small">' + o.after.trim() + '</p>' : ''))) + '</div>' : '';
  return '<div class="card privacy-card vis-card' + (o.cls ? ' ' + o.cls : '') + '"><div class="card-h" style="margin:0">' + APP.icon('lock', 16) + ' ' + T.title + APP.hintHtml(T.lead + ' A reveal cannot be undone, so it only happens when you accept.') + '</div>' +
        '<div class="vis-tiles" role="group" aria-label="' + h(T.title) + '">' + tile(priv, 'private', T.a, false) + tile(!priv, 'public', T.b, false) + '</div>' + preview + '</div>';
};
/* professional: preview built from the (draft) profile */
APP.visPro = function (d, ctx, extra) {
  let nm = 'SAP professional', sub = '', full = ((d.firstName || '') + ' ' + (d.lastName || '')).trim() || 'Your name';
  try { const x = APP.cv(Object.assign({ id: 'preview' }, d), true); nm = APP.consultantFullName(x); sub = x.headline; } catch (e) {}
  const loc = d.country ? ' · ' + (APP.countryName(d.country) || '') : '';
  return APP.visibilityHtml(Object.assign({ kind: 'pro', ctx: ctx, priv: !!d.anon,
    hidden: { avatar: APP.avatarHtml(nm, 'lg', true), name: nm, sub: (sub || '') + loc },
    shown: { avatar: APP.avatarHtml(full, 'lg', false, d.photo), name: full, sub: (d.headline || '') + loc } }, extra || {}));
};
/* contact email of a company: shared only after an accepted introduction or request; empty = the sign-in email */
APP.validEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(v || '').trim());
APP.contactEmailField = (d) => '<label class="field"><span class="label">Contact email <span class="muted">(optional)</span>' + APP.hintHtml('Shared with the other side only when you accept an introduction or request, never before.') + '</span>' +
  '<input name="contactEmail" type="email" class="input" maxlength="120" value="' + APP.h(d.contactEmail || '') + '" placeholder="Leave empty to use your sign-in email">' +
  '</label>';
APP.visPt = function (d, ctx, extra) {
  const p = d.partner || {}, nm = d.name || 'Your company', loc = (APP.countryName(d.country) || '') + (p.teamSize ? ' · ' + p.teamSize + ' consultants' : '');
  return APP.visibilityHtml(Object.assign({ kind: 'pt', ctx: ctx, priv: !!p.hideName,
    hidden: { avatar: APP.avatarHtml('Confidential SI/Partner', 'lg'), name: 'Confidential SI/Partner', sub: loc },
    shown: { avatar: APP.avatarHtml(nm, 'lg', false, d.logo), name: nm, sub: loc } }, extra || {}));
};
APP.visCo = function (d, ctx, extra) {
  const nm = d.name || 'Your company', ind = (d.industry || '') + (d.country ? ' · ' + (APP.countryName(d.country) || '') : '');
  return APP.visibilityHtml(Object.assign({ kind: 'co', ctx: ctx, priv: d.confidentialDefault === true,
    hidden: { avatar: APP.avatarHtml('Confidential company', 'lg'), name: 'Confidential company', sub: ind },
    shown: { avatar: APP.avatarHtml(nm, 'lg', false, d.logo), name: nm, sub: ind } }, extra || {}));
};
/* the card on the user's own profile page */
APP.privacyCardHtml = function () {
  const s = APP.db.session; if (!s) return '';
  if (s.role === 'consultant') { const me = APP.consultant(s.consultantId); return me ? APP.visPro(me, 'profile', { after: ' You can change this any time.' }) : ''; }
  const co = APP.company(s.companyId);
  if (!co || co.companyType === 'partner') return ''; /* partners set their name on the Reach & visibility tab */
  return APP.visCo(co, 'company');
};

/* Introductions page for both roles */
APP.introsPageHtml = function (embed) {
  const s = APP.db.session, isC = s.role === 'consultant';
  const mineId = isC ? s.consultantId : s.companyId;
  const all = Object.values(APP.intros()).filter(i => (isC ? i.cid : i.eid) === mineId).sort((a, b) => b.ts - a.ts);
  const incoming = (i) => isC ? i.from === 'e' : i.from === 'c';
  const row = (i) => {
    const job = i.jobId ? APP.job(i.jobId) : null, c = APP.consultant(i.cid), co = APP.company(i.eid);
    const other = isC ? APP.coLabel(co, job, i.cid) : APP.personLabel(c, i.eid);
    const shown = (isC ? (APP.revealed(i.cid, i.eid) ? co : APP.coFor(co, job)) : APP.cv(c));
    const head = (isC ? (shown && shown.headline) : '') || (isC ? ((co && co.industry) || '') : (shown && shown.headline) || '');
    const acts = (i.status === 'pending' && incoming(i))
      ? '<div class="btn-row"><button class="btn btn-primary btn-sm" data-action="intro-accept" data-id="' + i.id + '">Accept</button><button class="btn btn-outline btn-sm" data-action="intro-decline" data-id="' + i.id + '">Decline</button></div>'
      : (i.status === 'accepted' ? '<div class="btn-row"><button class="btn btn-outline btn-sm" data-action="start-chat" data-cid="' + i.cid + '" data-eid="' + i.eid + '">Open chat</button></div>' : '');
    return '<article class="card intro-card"><div class="card-top">' + APP.avatarHtml(other, 'lg', !isC && shown && shown._anon, shown && APP.picOf(shown)) +
      '<div class="card-id"><p class="card-sub">' + (incoming(i) ? 'Wants to connect' : 'You asked to connect') + ' · ' + APP.timeAgo(i.ts) + '</p><h3 class="card-title">' + APP.h(other) + '</h3>' +
      '<p class="muted small">' + APP.h(head) + (job ? (head ? ' · ' : '') + 'about “' + APP.h(job.title) + '”' : '') + '</p></div>' +
      '<div class="card-side">' + ((i.status === 'pending' && incoming(i)) ? '<span class="pill warn-pill">Needs your answer</span>' : APP.introStatusPill(i)) + '</div></div>' +
      (i.note ? '<div class="app-note"><p>“' + APP.h(i.note) + '”</p></div>' : '') + acts + '</article>';
  };
  const pend = all.filter(i => i.status === 'pending' && incoming(i)), sent = all.filter(i => i.status === 'pending' && !incoming(i)), done = all.filter(i => i.status !== 'pending');
  const sec = (t, l) => l.length ? '<div class="feed-head mt16"><h3>' + t + ' (' + l.length + ')</h3></div>' + l.map(row).join('') : '';
  return (embed ? '<div>' : '<div class="narrow"><h2 class="page-title">Introductions</h2>') +
    '<p class="muted">' + (isC ? 'Companies that would like to connect, and jobs where you expressed interest. Your identity stays private until you accept.' : 'Professionals you asked to connect with, and anonymous interest in your jobs. Identities are revealed when an introduction is accepted.') + '</p>' +
    (all.length ? sec('Waiting for your answer', pend) + sec('Waiting for their answer', sent) + sec('Answered', done)
      : '<div class="card empty">No introductions yet.' + (isC ? ' When a company asks to connect, it appears here.' : ' Use “Request introduction” on an anonymous profile to start one.') + '</div>') +
    '</div>';
};

/* ---------------------------- formatting ---------------------------- */

APP.h = function (s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
};

/* Normalizes a user-typed profile URL: trims, adds https:// when missing. */
/* External apply link on a role: only plain http(s) links are ever used. Returns the clean URL or ''. */
APP.safeApplyUrl = function (job) {
  if (job && job.confidential === true && !job.external) return ''; /* a company's confidential job takes applications on Arnour: its own career link would name the company */
  const raw = job && job.applyUrl ? APP.normUrl(job.applyUrl) : '';
  if (!raw || raw.length > 500) return '';
  try { const u = new URL(raw); return (u.protocol === 'https:' || u.protocol === 'http:') && u.hostname.indexOf('.') > 0 ? u.href : ''; } catch (e) { return ''; }
};
/* What we show next to the button: the site's domain — but never for a confidential role, where the domain would name the company. */
APP.applyDomain = function (job) {
  const u = APP.safeApplyUrl(job); if (!u) return '';
  const hidden = job.confidential || APP.coHidden(APP.company(job.companyId), job);
  return hidden ? 'the company career portal' : new URL(u).hostname.replace(/^www\./, '');
};
APP.openExternalApply = function (jobId) {
  const job = APP.job(jobId); const u = job && APP.safeApplyUrl(job);
  if (!u) return;
  window.open(u, '_blank', 'noopener,noreferrer');
  APP.state.extOpened = APP.state.extOpened || {}; APP.state.extOpened[jobId] = true;
  APP.render();
};
APP.normUrl = function (v) {
  v = String(v == null ? '' : v).trim();
  if (!v) return '';
  if (!/^https?:\/\//i.test(v)) v = 'https://' + v;
  return v;
};

APP.fmtRate = (amount, cur) => (cur || '') + ' ' + Number(amount || 0).toLocaleString() + '/day';

/* Pay is optional. Legacy jobs have no ratePeriod and were always day rates. */
APP.fmtRange = function (job) {
  const cur = job.currency || 'USD';
  const per = { day: '/day', month: '/month', year: '/year' }[job.ratePeriod || 'day'] || '/day';
  const lo = Number(job.rateMin) || 0, hi = Number(job.rateMax) || 0;
  const f = (n) => n.toLocaleString();
  if (!lo && !hi) return 'Pay not disclosed';
  if (lo && hi) return cur + ' ' + f(lo) + ' – ' + f(hi) + per;
  return lo ? 'From ' + cur + ' ' + f(lo) + per : 'Up to ' + cur + ' ' + f(hi) + per;
};

/* Experience label: "6–8 yrs", "6+ yrs", "Up to 8 yrs" (or '' when neither is set). */
APP.expLabel = function (job) {
  const lo = Number(job.minExp) || 0;
  return lo ? lo + '+ yrs' : '';
};

/* Industries: jobs may list several. Older jobs only carry a single `industry`. */
APP.jobIndustries = function (job) {
  if (job && Array.isArray(job.industries) && job.industries.length) return job.industries;
  return job && job.industry ? [job.industry] : [];
};
APP.jobIndustryLabel = function (job, max) {
  const l = APP.jobIndustries(job);
  const n = max || 2;
  return l.length > n ? l.slice(0, n).join(', ') + ' +' + (l.length - n) : l.join(', ');
};

/* Requirement rows → groups. A row flagged `orPrev` is an alternative to the row above it
   (either one satisfies the requirement); different groups must all be satisfied. */
APP.reqGroups = function (job, which) {
  const groups = [];
  /* which: 'must' (default) = the required rows, 'nice' = rows flagged nice-to-have (r.nice), 'all' = both */
  const want = which || 'must';
  for (const r of (job && job.requires) || []) {
    if (!r || !r.productId || !r.moduleId) continue;
    if (want !== 'all' && !!r.nice !== (want === 'nice')) continue;
    if (r.orPrev && groups.length) groups[groups.length - 1].push(r);
    else groups.push([r]);
  }
  return groups;
};
/* Requirement labels for the role cards (company list and professional list): the product is written once, first, then its modules.
   - required rows of the same product join into one label: "S/4 Private · Fiori / UI5 Development + ABAP / ABAP Cloud" (all needed)
   - an "any one of" group is one label: "Any of: S/4 Private · FI / MM / SD / PP or Ariba +7 more" (first 4 shown, the rest in the hover text)
   Minimum-project numbers are not shown on cards (they stay on the role page). Returns [{ text, title, anyOf }]. */
APP.REQ_ANYOF_SHOW = 4;
APP.reqPillLabels = function (job) {
  const sk = r => APP.productShort(r.productId) + ': ' + APP.skillName(r.productId, r.moduleId);
  const lbl = r => APP.reqLabel(r);
  const byProduct = rows => { const out = []; rows.forEach(r => { let b = out.find(x => x.p === r.productId); if (!b) { b = { p: r.productId, r: [] }; out.push(b); } b.r.push(r); }); return out; };
  const out = []; const merged = {};
  APP.reqGroups(job).forEach(g => {
    if (g.length === 1) {
      const r = g[0]; let m = merged[r.productId];
      if (!m) { m = merged[r.productId] = { p: r.productId, r: [], t: [] }; out.push({ m }); }
      m.r.push(r); m.t.push(sk(r));
      return;
    }
    const shown = g.slice(0, APP.REQ_ANYOF_SHOW), rest = g.length - shown.length;
    const text = 'Any of: ' + byProduct(shown).map(b => APP.productTiny(b.p) + (b.r.some(r => r.moduleId === '*') ? '' : ' · ' + b.r.map(lbl).join(' / '))).join(' or ') + (rest > 0 ? ' +' + rest + ' more' : '');
    out.push({ text, title: 'Any one of: ' + g.map(sk).join(' or '), anyOf: true });
  });
  return out.map(o => {
    if (!o.m) return o;
    const m = o.m, specific = m.r.filter(r => r.moduleId !== '*');
    return { text: APP.productTiny(m.p) + (specific.length ? ' · ' + specific.map(lbl).join(' + ') : ''), title: m.t.join(' + ') };
  });
};
/* ---- Skill matching: see Match v19 below. Core SAP products (a module learned in one can transfer to another). ---- */
APP.CORE_PRODUCTS = { s4onprem: 1, ecc: 1, s4public: 1 };
/* The Public Cloud "FICO" module covers what FI and CO do in the other two cores. */
APP.equivModules = function (m) {
  if (m === 'fico') return ['fico', 'fi', 'co'];
  if (m === 'fi' || m === 'co') return [m, 'fico'];
  return [m];
};
APP.reqLabel = function (r) {
  if (r.moduleId === '*') return APP.productShort(r.productId);
  const mod = CAT_INDEX.mods[r.productId + ':' + r.moduleId] || {};
  return APP.moduleShort(mod.name || r.moduleId);
};
/* Match bands used for the colour of the % pill and the label in lists. */
APP.matchBand = function (score) {
  return score >= 75 ? { cls: 'm-strong', label: 'Strong' } : score >= 50 ? { cls: 'm-mid', label: 'Good' } : { cls: 'm-low', label: 'Partial' };
};

APP.initials = function (name) {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
};

APP.avColor = function (name) {
  let h = 0;
  for (let i = 0; i < (name || 'A').length; i++) h = (h * 31 + name.charCodeAt(i)) % 997;
  return 'av-' + (h % 8);
};

APP.timeAgo = function (ts) {
  const diff = Date.now() - ts;
  const min = Math.floor(diff / 6e4);
  if (min < 1) return 'just now';
  if (min < 60) return min + 'm ago';
  const hr = Math.floor(min / 60);
  if (hr < 24) return hr + (hr === 1 ? ' hour ago' : ' hours ago');
  const d = Math.floor(hr / 24);
  if (d === 1) return 'yesterday';
  if (d < 7) return d + ' days ago';
  if (d < 30) return Math.floor(d / 7) + 'w ago';
  return Math.floor(d / 30) + 'mo ago';
};

APP.fmtSize = function (bytes) {
  if (!bytes && bytes !== 0) return '';
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1048576) return (bytes / 1024).toFixed(0) + ' KB';
  return (bytes / 1048576).toFixed(1) + ' MB';
};

/* ---------------------------- icons ---------------------------- */

APP.ICO = {
  upload: '<svg width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 16V4M7 9l5-5 5 5M4 20h16"/></svg>',
  chart: '<svg width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg>',
  list: '<svg width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/></svg>',
  msg: '<svg width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>',
  bell: '<svg width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/></svg>',
  filter: '<svg width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M22 3H2l8 9.46V19l4 2v-8.54z"/></svg>',
  search: '<svg width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/></svg>',
  pin: '<svg width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0z"/><circle cx="12" cy="10" r="3"/></svg>',
  briefcase: '<svg width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/></svg>',
  clip: '<svg width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m21.4 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l8.57-8.57A4 4 0 1 1 18 8.84l-8.59 8.57a2 2 0 0 1-2.83-2.83l8.49-8.48"/></svg>',
  file: '<svg width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/></svg>',
  building: '<svg width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="2" width="16" height="20" rx="1"/><path d="M9 22v-4h6v4"/><path d="M8 6h.01M12 6h.01M16 6h.01M8 10h.01M12 10h.01M16 10h.01M8 14h.01M12 14h.01M16 14h.01"/></svg>',
  check: '<svg width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>',
  plus: '<svg width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14M5 12h14"/></svg>',
  x: '<svg width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18M6 6l12 12"/></svg>',
  users: '<svg width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>',
  spark: '<svg width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1"/></svg>',
  home: '<svg width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M9 22V12h6v10"/></svg>',
  up: '<svg width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5"/><path d="m5 12 7-7 7 7"/></svg>',
  share: '<svg width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><polyline points="16 6 12 2 8 6"/><line x1="12" y1="2" x2="12" y2="15"/></svg>',
  lock: '<svg width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>',
  ext: '<svg width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><path d="M15 7h6v6"/><path d="M10 14 21 3"/></svg>'
};

/* one line of profile facts with an icon; nothing at all when every fact is empty (no lone icons, no "undefined") */
APP.metaSpan = function (icon, parts) {
  const t = (parts || []).filter(x => x !== undefined && x !== null && String(x).trim() !== '').map(x => APP.h(x)).join(' · ');
  return t ? '<span>' + APP.icon(icon, 14) + ' ' + t + '</span>' : '';
};
APP.icon = function (name, size) {
  const s = APP.ICO[name];
  if (!s) return '';
  const sz = size || 18;
  return s.replace('width="1em" height="1em"', 'width="' + sz + '" height="' + sz + '"');
};

/* ---------------------------- smart matching ---------------------------- */

/**
 * Match v19 — each role type has its own calculation (see the block comment below). Job role types are inferred from the title for older roles.
 */
APP.JOB_RT_KEYWORDS = [
  ['delivery', /\b(project|programme|program|delivery|pmo|scrum master)\b.*\b(manager|lead|director|head)\b|\b(manager|director)\b.*\b(project|programme|program|delivery)\b|\bpmo\b/i],
  ['architect', /\barchitect/i],
  ['basis', /\bbasis\b|\bhana (admin|dba)|\bcloud infrastructure|\bdevops\b/i],
  ['technical', /\b(abap|developer|technical|fiori developer|btp developer|integration developer|programmer)\b/i],
  ['support', /\b(support|ams|application lead|incident)\b/i],
  ['keyuser', /\b(key user|business expert|business analyst)\b/i],
  ['junior', /\b(junior|trainee|graduate|intern)\b/i]
];
/* A job's role type: the one the company chose, otherwise inferred from the title (older roles), otherwise Functional. */
APP.jobRoleType = function (job) {
  if (job && APP.roleTypeById[job.roleType]) return job.roleType;
  const t = String((job && job.title) || '');
  for (const kv of APP.JOB_RT_KEYWORDS) if (kv[1].test(t)) return kv[0];
  return 'functional';
};
/* Product-level types: the SAP product matters, not each module */
/* Job roles: a product alone ("product only", stored as module '*') is a valid requirement for every role type except Functional. */
/* text used by the free-text search boxes; the database search (030/031) still calls a product-only row 'Any module', so the website search keeps that word to give the same results */
APP.skillSearchName = function (pid, mid) { return mid === '*' ? 'Any module' : APP.skillName(pid, mid); };
APP.rtProductLevel = function (rt) { return !!rt && rt !== 'functional'; };
/* Role types where the product usually matters more than single modules (the form words its hint that way) */
APP.rtProductFirst = function (rt) { return rt === 'architect' || rt === 'delivery' || rt === 'basis' || rt === 'junior'; };
/* ---- Match v19: every role type has its own calculation ----
   Score = Skills × Role type × Experience & seniority × Context factor   (0–100)
   - Skills: product AND module always act together. For Functional, Technical, Basis, Support and Key User a different module
     in the same product earns 0. The same module in another SAP generation earns partial credit from the transfer matrix
     (APP.XFER). Architect, Delivery Manager and Junior are read at product level.
   - Role type: the professional is scored as the role type the job asks for. Holding it = 100%; no primary/secondary distinction.
   - Experience & seniority: what "ready" means differs per role (APP.MATCH_PROFILE.*.ready).
   - Context: industry, specialties, languages, certification, location. It nudges the score by at most `swing` (per role).
   Availability and gender preference are NOT part of the score. */
/* Transfer matrix [job product][professional's product]: how much of the same module's experience carries across SAP generations. */
APP.XFER = {
  ecc:      { ecc: 1,    s4onprem: 0.80, s4public: 0.60 },
  s4onprem: { ecc: 0.75, s4onprem: 1,    s4public: 0.70 },
  s4public: { ecc: 0.65, s4onprem: 0.80, s4public: 1 }
};
APP.MODULE_FAMILY = {
  /* S/4HANA / ECC */
  fi: 'fin', co: 'fin', cfin: 'fin', groupreporting: 'fin', trm: 'fin', fico: 'fin', fscm: 'fin', grants: 'fin',
  sd: 'log', mm: 'log', pp: 'log', qm: 'log', pm: 'log', ewm: 'log', tm: 'log', cs: 'log', ps: 'log', scm: 'log', cbc: 'log', ehs: 'log', gts: 'log',
  abap: 'tech', basis: 'tech', hanadba: 'tech', securitygrc: 'tech', solman: 'tech', po: 'tech', bobods: 'tech', fioriui5: 'tech',
  /* BTP */
  integration: 'btp-int', eventmesh: 'btp-int',
  buildapps: 'btp-build', buildpa: 'btp-build', basfiori: 'btp-build', cap: 'btp-build', abapcloud: 'btp-build', workzone: 'btp-build',
  btpadmin: 'btp-plat', identity: 'btp-plat', hanacloud: 'btp-plat',
  /* Data & Analytics */
  bistories: 'da-analytics', planning: 'da-analytics',
  datasphere: 'da-dwh', bw: 'da-dwh', bods: 'da-dwh',
  mdg: 'da-gov', datamigration: 'da-gov', archiving: 'da-gov',
  /* Supply Chain Cloud */
  ibp: 'scm-plan', dmc: 'scm-exec', apm: 'scm-exec', oms: 'scm-exec'
};
APP.MODULE_FAMILY_DEFAULT = Object.assign({}, APP.MODULE_FAMILY);
/* strict: skills read module by module (wrong module = 0).  floor: credit for a module held with 0 projects when the job asks for a minimum.
   slope: how steeply credit falls when years are below the minimum.  swing: the most context can move the score.
   ready: weights of experience / seniority / programs.  ctx: weights of industry, specialties, languages, certification, location. */
APP.MATCH_PROFILE = {
  functional: { strict: true,  floor: 0.55, slope: 0.55, swing: 0.30, ready: { exp: 0.6,  lvl: 0.4,  prog: 0 },    ctx: { ind: 3, spec: 2, lang: 2, cert: 2, loc: 2 } },
  technical:  { strict: true,  floor: 0.70, slope: 0.50, swing: 0.25, ready: { exp: 0.7,  lvl: 0.3,  prog: 0 },    ctx: { ind: 1, spec: 4, lang: 1, cert: 1, loc: 1 } },
  basis:      { strict: true,  floor: 0.70, slope: 0.50, swing: 0.30, ready: { exp: 0.7,  lvl: 0.3,  prog: 0 },    ctx: { ind: 0, spec: 4, lang: 1, cert: 3, loc: 1 } },
  support:    { strict: true,  floor: 0.70, slope: 0.45, swing: 0.30, ready: { exp: 0.5,  lvl: 0.2,  prog: 0 },    ctx: { ind: 2, spec: 2, lang: 3, cert: 1, loc: 3 } },
  keyuser:    { strict: true,  floor: 0.70, slope: 0.40, swing: 0.40, ready: { exp: 0.5,  lvl: 0,    prog: 0 },    ctx: { ind: 5, spec: 4, lang: 2, cert: 1, loc: 3 } },
  architect:  { strict: false, floor: 0.70, slope: 0.60, swing: 0.35, ready: { exp: 0.25, lvl: 0.35, prog: 0.4 },  ctx: { ind: 4, spec: 4, lang: 1, cert: 1, loc: 1 } },
  delivery:   { strict: false, floor: 0.70, slope: 0.60, swing: 0.30, ready: { exp: 0.4,  lvl: 0.15, prog: 0.45 }, ctx: { ind: 4, spec: 4, lang: 3, cert: 0, loc: 2 } },
  junior:     { strict: false, floor: 0.70, slope: 0,    swing: 0.25, ready: { exp: 0,    lvl: 1,    prog: 0 },    ctx: { ind: 1, spec: 3, lang: 2, cert: 0, loc: 3 } }
};
/* Seniority fit [job level][professional level]: below the ask costs a lot, above it costs a little. */
APP.LEVEL_FIT = { Junior: { Junior: 1, Mid: 0.92, Senior: 0.8 }, Mid: { Junior: 0.7, Mid: 1, Senior: 0.92 }, Senior: { Junior: 0.45, Mid: 0.8, Senior: 1 } };
APP.RT_ADJACENT = { functional: ['keyuser', 'support', 'junior'], keyuser: ['functional'], support: ['functional', 'technical', 'basis'], technical: ['basis', 'support', 'architect'], basis: ['technical', 'support'], architect: ['delivery', 'functional', 'technical'], delivery: ['architect'], junior: ['functional', 'technical'] };

/* Does the profile show evidence for a role type? Used only to recognise techno-functional people. */
APP.roleEvidence = function (c, rt) {
  const sk = c.skills || [], FAM = APP.MODULE_FAMILY;
  const tech = sk.some(k => FAM[k.moduleId] === 'tech' || k.productId === 'btp');
  const mod = sk.some(k => k.moduleId !== '*' && FAM[k.moduleId] !== 'tech');
  return rt === 'technical' ? tech : rt === 'functional' ? mod : false;
};
/* Role type fit: the professional is scored as the role type the job asks for. Holding it (in any position) = 100%. */
APP.roleFit = function (c, rt) {
  const mine = APP.rtList(c), nm = APP.roleTypeLabel(rt);
  if (!mine.length) return { f: 0.6, note: 'Role type not set on the profile' };
  if (mine.indexOf(rt) !== -1) return { f: 1, note: nm + ' — scored as this role type' };
  const adj = mine.some(m => (APP.RT_ADJACENT[m] || []).indexOf(rt) !== -1 || (APP.RT_ADJACENT[rt] || []).indexOf(m) !== -1) ||
    (rt === 'technical' && mine.indexOf('functional') !== -1 && APP.roleEvidence(c, 'technical')) ||
    (rt === 'functional' && mine.indexOf('technical') !== -1 && APP.roleEvidence(c, 'functional'));
  return adj ? { f: 0.75, note: 'Job is ' + nm + '; you are ' + APP.roleTypeLabel(mine[0]) + ' (related)' }
             : { f: 0.5, note: 'Job is ' + nm + '; you are ' + APP.roleTypeLabel(mine[0]) };
};

/* Credit 0–1 of one requirement row for one professional, read the way the job's role type reads skills.
   kind: direct (full) · depth (right product+module, fewer projects than asked) · wildcard (product-only profile for a module job, Basis) · transfer (same module, other SAP generation) · adjacent (product-level roles only) · none */
APP.reqFit = function (c, r, rt) {
  const pf = APP.MATCH_PROFILE[rt] || APP.MATCH_PROFILE.functional;
  return pf.strict ? APP.reqFitModule(c, r, rt, pf) : APP.reqFitProduct(c, r);
};
APP.reqFitModule = function (c, r, rt, pf) {
  const sk = c.skills || [], CORE = APP.CORE_PRODUCTS, min = r.minProjects || 0;
  const tracked = APP.countsTracked(c);
  const proj = (k) => tracked ? (Number(k.projects) || 0) : Infinity;
  const depth = (p) => !min ? 1 : (p >= min ? 1 : pf.floor + (1 - pf.floor) * (p / min));
  /* Public Cloud "FICO" is FI + CO together */
  if (r.moduleId === 'fico' && !sk.some(k => k.productId === r.productId && k.moduleId === 'fico')) {
    const a = APP.reqFitModule(c, { productId: r.productId, moduleId: 'fi', minProjects: min }, rt, pf);
    const b = APP.reqFitModule(c, { productId: r.productId, moduleId: 'co', minProjects: min }, rt, pf);
    const cr = (a.credit + b.credit) / 2;
    if (cr > 0) return { credit: cr, kind: (a.kind === 'direct' && b.kind === 'direct') ? 'direct' : (a.kind === 'transfer' || b.kind === 'transfer') ? 'transfer' : 'depth', have: Math.max(a.have, b.have), via: a.via || b.via };
  }
  let d = 0, dk = null, dw = false, t = 0, tk = null;
  for (const k of sk) {
    if (k.productId !== r.productId) continue;
    if (r.moduleId === '*' || k.moduleId === r.moduleId) { const v = depth(proj(k)); if (v > d) { d = v; dk = k; dw = false; } }
    else if (k.moduleId === '*' && (APP.ROLE_PROFILE[rt] || {}).skills === 'products' && APP.rtList(c).indexOf(rt) !== -1) { if (0.85 > d) { d = 0.85; dk = k; dw = true; } } /* Basis profiles record the product only */
  }
  if (CORE[r.productId]) {
    const mods = r.moduleId === '*' ? null : APP.equivModules(r.moduleId);
    for (const k of sk) {
      if (!CORE[k.productId] || k.productId === r.productId) continue;
      if (mods && mods.indexOf(k.moduleId) === -1) continue;
      const w = APP.XFER[r.productId][k.productId];
      const v = r.moduleId === '*' ? w : w * depth(proj(k) * w);
      if (v > t) { t = v; tk = k; }
    }
  }
  let credit = Math.max(d, t);
  if (d > 0 && t > 0) credit = Math.min(1, credit + 0.2 * Math.min(d, t)); /* direct and cross-generation evidence reinforce each other */
  const kind = d >= t && d > 0 ? (d >= 0.999 ? 'direct' : dw ? 'wildcard' : 'depth') : t > 0 ? 'transfer' : 'none';
  return { credit: credit, kind: kind, have: dk ? (Number(dk.projects) || 0) : (tk ? (Number(tk.projects) || 0) : 0), via: kind === 'transfer' ? tk : null };
};
/* Product-level roles (Architect, Delivery Manager, Junior) */
APP.reqFitProduct = function (c, r) {
  const sk = c.skills || [], CORE = APP.CORE_PRODUCTS, FAM = APP.MODULE_FAMILY;
  const own = sk.filter(k => k.productId === r.productId);
  let cr = 0, kind = 'none', via = null;
  if (own.length) {
    if (r.moduleId === '*' || own.some(k => k.moduleId === r.moduleId)) { cr = 1; kind = 'direct'; }
    else if (own.some(k => FAM[k.moduleId] && FAM[k.moduleId] === FAM[r.moduleId])) { cr = 0.9; kind = 'direct'; }
    else if (own.every(k => k.moduleId === '*')) { cr = 0.85; kind = 'direct'; }
    else { cr = 0.6; kind = 'adjacent'; }
  }
  if (CORE[r.productId]) {
    let w = 0, v = null;
    for (const k of sk) { if (CORE[k.productId] && k.productId !== r.productId) { const x = APP.XFER[r.productId][k.productId]; if (x > w) { w = x; v = k; } } }
    if (0.85 * w > cr) { cr = 0.85 * w; kind = 'transfer'; via = v; }
  }
  return { credit: cr, kind: kind, have: 0, via: via };
};

/* How much of the job's list a professional covers: matches count up to 3 (a job listing 5 industries does not need 5), and
   a professional who ticks very long lists gets a discounted match (free up to `free` items, never below 40%). */
APP.overlapFit = function (asked, mine, free, test) {
  if (!asked.length) return null;
  const m = asked.filter(test).length;
  const disc = Math.max(0.4, Math.min(1, free / Math.max(1, mine.length)));
  return Math.min(1, m * disc / Math.min(asked.length, 3));
};
APP.matchDetail = function (c, job) {
  const parts = [], gaps = [];
  const rt = APP.jobRoleType(job);
  const pf = APP.MATCH_PROFILE[rt] || APP.MATCH_PROFILE.functional;
  const pct = (x) => Math.round(Math.max(0, Math.min(1, x)) * 100);

  /* ---- role type ---- */
  const rf = APP.roleFit(c, rt);
  parts.push({ stage: 'role', label: 'Role type', pct: pct(rf.f), note: rf.note });
  if (rf.f < 1) gaps.push('Role type: ' + rf.note.toLowerCase());

  /* ---- skills (product + module together) ---- */
  let core = 1; const missing = [];
  const groups = APP.reqGroups(job);
  if (groups.length) {
    let acc = 0;
    for (const g of groups) {
      const ms = g.map(r => ({ r: r, m: APP.reqFit(c, r, rt) }));
      const best = ms.reduce((x, y) => (y.m.credit > x.m.credit ? y : x));
      let gc = best.m.credit;
      if (g.length >= 4) { /* broad any-of list: one module reads as a partial fit, two or more as full */
        const hits = ms.filter(x => x.m.credit >= 0.5).length;
        if (hits < 2) gc = Math.min(gc, 0.9);
      }
      acc += gc;
      if (best.m.credit < 0.3) { missing.push(g.map(APP.reqLabel).join(' / ')); gaps.push('Missing: ' + g.map(APP.reqLabel).join(' / ')); }
      else if (best.m.kind === 'depth' && best.r.minProjects) gaps.push(APP.reqLabel(best.r) + ': ' + best.m.have + ' of ' + best.r.minProjects + '+ projects');
    }
    core = acc / groups.length;
    parts.push({ stage: 'core', label: pf.strict ? 'Required skills' : 'SAP product experience', pct: pct(core), note: missing.length ? 'Missing ' + missing.join(', ') : (core >= 0.99 ? 'All required skills covered' : 'Partly covered') });
  }

  /* ---- experience & seniority ---- */
  const R = pf.ready, rd = [];
  if (R.exp && job.minExp) {
    const known = c.yearsExp != null && c.yearsExp !== '';
    const y = +c.yearsExp || 0, u = Math.min(1, y / job.minExp), ratio = y / job.minExp;
    const f = !known ? 0.6 : y < job.minExp ? 1 - pf.slope * (1 - u) : (ratio <= 2 ? 1 : Math.max(0.85, 1 - 0.05 * (ratio - 2)));
    rd.push({ w: R.exp, f: f, label: 'Experience', note: known ? y + ' yrs vs ' + job.minExp + '+ wanted' : 'Not on the profile' });
    if (known && y < job.minExp) gaps.push('Experience: ' + y + ' yrs, job wants ' + job.minExp + '+');
  }
  if (R.lvl && job.level) {
    const f = (APP.LEVEL_FIT[job.level] && APP.LEVEL_FIT[job.level][c.level]) || 0.8;
    rd.push({ w: R.lvl, f: f, label: 'Seniority', note: c.level ? c.level + ' vs ' + job.level : 'Not on the profile' });
  }
  if (R.prog && +job.minPrograms > 0) {
    const need = +job.minPrograms, have = +c.programs || 0;
    const lbl = (APP.ROLE_PROFILE[rt] && APP.ROLE_PROFILE[rt].prog) || 'Programs delivered';
    rd.push({ w: R.prog, f: have >= need ? 1 : have > 0 ? 0.4 + 0.6 * have / need : 0.4, label: lbl, note: have ? have + ' vs ' + need + '+ wanted' : 'Not on the profile' });
    if (have < need) gaps.push(lbl + ': ' + have + ', job wants ' + need + '+');
  }
  const rw = rd.reduce((a, x) => a + x.w, 0);
  const ready = rw ? rd.reduce((a, x) => a + x.f * x.w, 0) / rw : 1;
  rd.sort((a, b) => b.w - a.w).forEach(x => parts.push({ stage: 'ready', label: x.label, pct: pct(x.f), note: x.note, weight: x.w }));

  /* ---- context (preferences: they nudge, never decide) ---- */
  const W = pf.ctx, ctx = [];
  const add = (key, label, f, note) => { if (W[key] > 0 && f != null) ctx.push({ key: key, label: label, f: f, w: W[key], note: note || '' }); };
  const ind = APP.jobIndustries(job);
  if (ind.length) { const mine = c.industries || []; add('ind', 'Industry', APP.overlapFit(ind, mine, 8, i => mine.indexOf(i) !== -1)); }
  if (job.preferredSpecialties && job.preferredSpecialties.length) {
    const mine = c.specialties || [];
    add('spec', 'Specialties', APP.overlapFit(job.preferredSpecialties, mine, 12, id => mine.indexOf(id) !== -1 || mine.some(x => ((APP.SPECIAL_IDX[x] || {}).categoryId) === id)));
  }
  const langs = c.languages || [], lr = [];
  if (job.languages && job.languages.length) {
    const miss = job.languages.filter(l => langs.indexOf(l) === -1);
    lr.push(miss.length ? 0 : 1);
    if (miss.length) gaps.push('Missing required language: ' + miss.join(' / '));
  }
  if (job.preferredLangs && job.preferredLangs.length) {
    const ok = job.preferredLangs.some(l => langs.indexOf(l) !== -1);
    lr.push(ok ? 1 : 0);
    if (!ok) gaps.push('Preferred language: ' + job.preferredLangs.join(' / '));
  }
  if (lr.length) add('lang', 'Languages', lr.reduce((a, b) => a + b, 0) / lr.length);
  if (job.certification) {
    const ok = APP.consultantCertInJob(c, job);
    add('cert', 'Certification', ok ? 1 : (job.certification === 'required' ? 0 : 0.3));
    if (!ok) gaps.push(job.certification === 'required' ? 'Missing required module certification' : 'Preferred certification not held');
  }
  if (job.remote) add('loc', 'Location', 1, 'Remote-friendly');
  else {
    const cc = APP.countriesById[c.country], jc = APP.countriesById[job.country];
    if (jc) {
      const l = !cc ? 0.4 : (job.city && c.city === job.city) ? 1 : cc.id === jc.id ? 0.9 : cc.region === jc.region ? 0.6 : 0.3;
      add('loc', 'Location', l);
      if (cc && l < 0.9) gaps.push('Based in ' + (c.city || cc.name) + ', job is in ' + (job.city || jc.name));
    }
  }
  const cw = ctx.reduce((a, x) => a + x.w, 0);
  const other = cw ? ctx.reduce((a, x) => a + x.f * x.w, 0) / cw : 1;
  const ctxFactor = 1 - pf.swing * (1 - other);
  ctx.sort((a, b) => b.w - a.w).forEach(x => parts.push({ stage: 'other', label: x.label, pct: pct(x.f), note: x.note, weight: x.w }));

  /* ---- nice-to-have products: a modest bonus (up to 10 points), scaled by how well everything required fits; missing them costs nothing ---- */
  let niceFit = 0; const niceMissing = [];
  const nGroups = APP.reqGroups(job, 'nice');
  if (nGroups.length) {
    let nacc = 0;
    for (const g of nGroups) {
      const best = g.map(r => APP.reqFit(c, r, rt).credit).reduce((a, b) => Math.max(a, b), 0);
      nacc += best;
      if (best < 0.3) niceMissing.push(g.map(APP.reqLabel).join(' / '));
    }
    niceFit = nacc / nGroups.length;
    parts.push({ stage: 'other', label: 'Nice-to-have skills', pct: pct(niceFit), note: niceMissing.length ? 'Not on the profile: ' + niceMissing.join(', ') : 'All nice-to-have skills covered', weight: 0 });
  }
  const bonus = 10 * niceFit * core * rf.f * ready;

  /* ---- must-have seniority / minimum years: if not met the role is flagged and the score stays below Strong ---- */
  const mustMiss = [];
  if (job.mustLevel && job.level) {
    const ord = { Junior: 1, Mid: 2, Senior: 3 };
    if (!ord[c.level] || ord[c.level] < ord[job.level]) mustMiss.push('Seniority: ' + job.level + (c.level ? ' (profile: ' + c.level + ')' : ' (not on the profile)'));
  }
  if (job.mustExp && +job.minExp > 0) {
    const known = c.yearsExp != null && c.yearsExp !== '';
    if (!known || (+c.yearsExp || 0) < +job.minExp) mustMiss.push('Experience: ' + job.minExp + '+ years' + (known ? ' (profile: ' + (+c.yearsExp || 0) + ')' : ' (not on the profile)'));
  }
  /* must-have languages / certification / specialties: same rule - flagged, and the score stays below Strong (the role is never hidden) */
  const hasLangs = c.languages || [];
  const missL = (job.languages || []).filter(l => hasLangs.indexOf(l) === -1);
  if (missL.length) mustMiss.push('Language: ' + missL.join(' / '));
  if (job.certification === 'required' && !APP.consultantCertInJob(c, job)) mustMiss.push('SAP certification');
  if (job.mustSpec && (job.preferredSpecialties || []).length) {
    const mineS = c.specialties || [];
    if (!job.preferredSpecialties.some(id => mineS.indexOf(id) !== -1 || mineS.some(x => ((APP.SPECIAL_IDX[x] || {}).categoryId) === id))) mustMiss.push('Specialty: ' + job.preferredSpecialties.map(APP.specialtyName).join(' / '));
  }
  if (job.mustInd) {
    const indJ = APP.jobIndustries(job), mineI = c.industries || [];
    if (indJ.length && !indJ.some(i => mineI.indexOf(i) !== -1)) mustMiss.push('Industry: ' + indJ.join(' / '));
  }
  mustMiss.forEach(t => gaps.push('Must have, not met - ' + t));

  const raw = core * rf.f * ready * ctxFactor * 100 + bonus;
  let score = Math.max(0, Math.min(100, Math.round(raw)));
  const cap = mustMiss.length ? 74 : null;
  if (cap != null) score = Math.min(score, cap);
  return { score: score, parts: parts, gaps: gaps, cap: cap, mustMiss: mustMiss, niceMissing: niceMissing, bonus: Math.round(bonus * 10) / 10, coreFit: pct(core), readyFit: pct(ready), otherFit: pct(other), roleFit: pct(rf.f), ctxSwing: Math.round(pf.swing * 100), roleType: rt };
};
APP.matchScore = function (c, job) { return APP.matchDetail(c, job).score; };

/** Compact label for a module name: "FI (Financial Accounting)" → "FI", "ABAP" → "ABAP". */
/* Full module name for the projects list: "PS (Project System)" → "Project System". Names without a leading abbreviation stay as they are. */
APP.moduleFull = function (name) {
  const n = String(name || '').trim();
  const m = /^([A-Z0-9&/+ -]{2,12}?)\s\((.+)\)$/.exec(n);
  return m && !/^formerly/i.test(m[2]) ? m[2] : n;
};
APP.moduleShort = function (name) {
  /* compact label for chips: "FI (Financial Accounting)" → "FI", "SAP Analytics Cloud (SAC) - Planning (FP&A)" → "Planning" */
  let n = String(name || '').trim();
  if (n.indexOf(' - ') > 0 && !/^IS-|^[A-Z]{2,}-/.test(n)) n = n.slice(n.lastIndexOf(' - ') + 3);
  n = n.replace(/^SAP\s+/, '');
  const abbr = /^([A-Z0-9&/+ -]{2,12}?)\s\(/.exec(n);
  let out = abbr ? abbr[1].trim() : n.split(/\s+\(/)[0];
  out = out.trim() || n;
  return out.length > 28 ? out.slice(0, 27) + '…' : out;
};

/**
 * Human "why it fits" drivers for a consultant + job pair — surfaced under the
 * match % so users can trust the number. Deduped, capped at 5 chips.
 */
APP.fitReasons = function (c, job) {
  if (!c || !job) return [];
  const out = [];
  const push = (t) => { if (t && out.indexOf(t) === -1) out.push(t); };
  for (const r of (job.requires || [])) {
    const m = APP.reqFit(c, r, APP.jobRoleType(job));
    if (m.kind === 'none' || m.kind === 'adjacent' || m.credit < 0.3) continue;
    let label = APP.reqLabel(r);
    if (m.kind === 'transfer' && m.via) label += ' (' + APP.productShort(m.via.productId) + ')';
    else if (m.kind === 'direct' && r.minProjects) label += ' ✓';
    push(label);
  }
  if (job.languages && job.languages.length && job.languages.every(l => (c.languages || []).indexOf(l) !== -1)) {
    push(job.languages.join(' · '));
  }
  if (job.minExp && c.yearsExp >= job.minExp && true) push(c.yearsExp + ' yrs');
  if (job.level && c.level === job.level) push(c.level);
  const cc = APP.countriesById[c.country];
  const jc = APP.countriesById[job.country];
  if (job.remote && (c.workPrefs || []).indexOf('Remote') !== -1) {
    push('Remote ok');
  } else if (cc && jc) {
    if (job.city && c.city === job.city) push(job.city);
    else if (cc.id === jc.id) push(cc.name);
  }
  { const ind = APP.jobIndustries(job).find(i => (c.industries || []).indexOf(i) !== -1); if (ind) push(ind); }
  if (job.certification && APP.consultantCertInJob(c, job)) push('Certified');
  for (const id of (job.preferredSpecialties || [])) {
    if ((c.specialties || []).indexOf(id) !== -1) push(APP.specialtyName(id));
  }
  return out.slice(0, 5);
};

/** Certified in at least one of the job's required modules — or in any module if the job lists none. */
APP.consultantCertInJob = function (c, job) {
  const reqs = (job.requires || []).filter(r => r.productId && r.moduleId);
  if (reqs.length) return reqs.some(r => (c.skills || []).some(k => k.productId === r.productId && (r.moduleId === '*' || k.moduleId === r.moduleId) && k.certified));
  return (c.skills || []).some(k => k.certified);
};
/** Hard gate for "required" certification; vacuously true otherwise. */
APP.certOkForJob = function (c, job) {
  return true; /* since release 43 a required certification no longer hides the role: it is flagged and capped in the score */
};
/** Hard gate for "required" languages: consultant must speak every one listed. */
APP.langOkForJob = function (c, job) {
  return true; /* since release 43 required languages no longer hide the role: flagged and capped in the score */
};
/** Should the job appear in this consultant's feed? Applied jobs always stay visible; otherwise gated on cert + required languages. */
APP.jobVisibleToConsultant = function (c, job) {
  if ((job.applicants || []).indexOf(c.id) !== -1) return true;
  return APP.certOkForJob(c, job) && APP.langOkForJob(c, job);
};
/** Top-N consultants for a job (employer "Recommended talent"). Excludes current applicants; gated on cert + required languages; min score 50 unless minScore says otherwise. */
APP.consultantsForJob = function (job, n, minScore) {
  if (!job) return [];
  const min = typeof minScore === 'number' ? minScore : 50;
  return Object.values(APP.db.consultants)
    .filter(c => (job.applicants || []).indexOf(c.id) === -1 && APP.certOkForJob(c, job) && APP.langOkForJob(c, job))
    .map(c => ({ c: c, score: APP.matchScore(c, job) }))
    .filter(x => x.score >= min)
    .sort((a, b) => b.score - a.score)
    .slice(0, n || 5);
};
/* Professionals with a strong match who should hear about a freshly posted role.
   On the live site the database does this (match_alerts_run, release 31: same Match v19 score, at most 5 alerts a day per person,
   70%+ for roles posted by employers, 80%+ for imported roles). This browser version only serves the offline demo. */
APP.notifyMatches = function (job, before) {
  if (APP.LIVE) return 0;
  const co = APP.company(job.companyId);
  let n = 0;
  for (const c of Object.values(APP.db.consultants)) {
    if (!APP.jobVisibleToConsultant(c, job)) continue;
    const sc = APP.matchScore(c, job);
    /* after an edit, only people who did not already match the earlier version hear about it */
    if (before && APP.jobVisibleToConsultant(c, before) && APP.matchScore(c, before) >= 70) continue;
    if (sc >= 70) { APP.addNotif(c.id, 'job', (before ? 'Updated job now matches your profile at ' : 'New job matches your profile at ') + sc + '%: ' + job.title + (co ? ' — ' + APP.coLabel(co, job, c.id).replace('A confidential company', 'Confidential company') : ''), '#/job/' + job.id); n++; }
  }
  return n;
};

/* Open roles this professional can't see (certification or required language missing) — shown as a note so an empty feed is never a mystery. */
APP.hiddenJobsInfo = function (c) {
  const open = Object.values(APP.db.jobs).filter(j => j.status === 'open' && !APP.jobVisibleToConsultant(c, j));
  const lang = open.filter(j => !APP.langOkForJob(c, j)).length, cert = open.filter(j => !APP.certOkForJob(c, j)).length;
  return { n: open.length, lang: lang, cert: cert };
};
APP.jobsForConsultant = function (c) {
  if (APP.PAGED && APP.backend && APP.backend.jobsPage) {
    /* paged mode: the 20 best stored matches from the database, plus the roles the person was invited to */
    const seen = {};
    return APP.pagedJobs(APP.backend.jobsPage({}, 'match', true))
      .concat(Object.values(APP.db.jobs).filter(j => j.status === 'open' && (j.invited || []).indexOf(c.id) !== -1))
      .filter(j => !seen[j.id] && (seen[j.id] = 1))
      .map(j => ({ job: j, score: APP.matchScore(c, j) }))
      .sort((a, b) => b.score - a.score);
  }
  return Object.values(APP.db.jobs)
    .filter(j => j.status === 'open' && APP.jobVisibleToConsultant(c, j))
    .map(j => ({ job: j, score: APP.matchScore(c, j) }))
    .sort((a, b) => b.score - a.score);
};

/* ---------------------------- state (ui) ---------------------------- */

APP.TF_DEFAULTS = function () {
  return { q: '', product: '', module: '', region: 'all', country: '', nationality: '', roleType: '', levels: [], langs: [], industries: [], specialties: [], workPref: '', cert: '', availability: '', minYears: 0, minProjects: 0, gender: '', sort: 'best' };
};

APP.JF_DEFAULTS = function () {
  return { types: [], region: 'all', sort: 'match', q: '', product: '', module: '', country: '', roleType: '', levels: [], workMode: '', industries: [], cert: '', lang: '', posted: '', direct: '' };
};

APP.state = {
  jobFilters: APP.JF_DEFAULTS(),
  talentFilters: APP.TF_DEFAULTS(),
  communityFilters: { type: 'all', product: '', module: '', q: '', sort: 'active' },
  profileEdit: false,
  coEdit: false,
  pendingCv: false
};

APP.wizC = null; // consultant wizard draft
APP.wizE = null; // employer wizard draft
APP.profileDraft = null;
APP.jobNewDraft = null;
APP.chatDraft = {};   // in-progress message, keyed by conversation id (survives re-renders)
APP.commAskDraft = null;   // ask-a-question form-in-progress (survives navigation)
APP.commShareDraft = null; // share-an-article form-in-progress
APP.commAnsDraft = {};     // in-progress answer, keyed by question id
APP.commCmtDraft = {};     // in-progress article comment, keyed by article id
APP._formSyncSkip = [];    // form names to exclude from the next DOM→draft sync (resets / just-posted forms)

APP.getScope = function (scope) {
  switch (scope) {
    case 'jobFilters': return APP.state.jobFilters;
    case 'talentFilters': return APP.state.talentFilters;
    case 'wizC': return APP.wizC ? APP.wizC.data : null;
    case 'wizE': return APP.wizE ? APP.wizE.data : null;
    case 'profile': return APP.profileDraft;
    case 'partnerCaps': { const hd = APP.ptHost ? APP.ptHost() : APP.profileDraft; return hd && hd.partner ? hd.partner : null; } /* an SI/Partner's capabilities (js/partners.js) */
    case 'jobNew': return APP.jobNewDraft;
    default: return null;
  }
};

/* Job posts store their skill rows under `requires`; wizards/profiles use `skills`. */
APP.scopeSkillKey = function (scope) {
  if (!scope) return 'skills';
  return Array.isArray(scope.requires) ? 'requires' : 'skills';
};

/* ---------------------------- toasts ---------------------------- */

APP.toast = function (msg) {
  /* the toast area lives outside #app, so a re-render never wipes a message the user has not read yet */
  let slot = document.getElementById('toasts');
  if (slot && slot.closest('#app')) { slot.remove(); slot = null; }
  if (!slot) {
    if (!document.body) return;
    slot = document.createElement('div'); slot.id = 'toasts'; slot.setAttribute('role', 'status'); slot.setAttribute('aria-live', 'polite');
    document.body.appendChild(slot);
  }
  const long = /could not|couldn.t|not allowed|problem|failed|undone|try again/i.test(String(msg));
  const el = document.createElement('div');
  el.className = 'toast';
  el.innerHTML = APP.h(msg);
  slot.appendChild(el);
  setTimeout(() => { el.classList.add('show'); }, 20);
  if (long) el.classList.add('toast-warn');
  setTimeout(() => { el.classList.remove('show'); setTimeout(() => el.remove(), 350); }, long ? 6000 : 2600);
};

/* ---------------------------- shared card builders (v2: 3-level hierarchy) ----------------------------
   L1 anchor: avatar · name/title · match pill + rate.  L2 context: one meta bar (max 3 facts) + top-4 pills.
   L3 deep dive: footer with the main action and a "Match breakdown" side drawer (no inline score maths). */

APP.metaBarHtml = function (items) {
  const list = (items || []).filter(Boolean).slice(0, 3);
  return list.length ? '<div class="card-meta"><div class="mrow">' + list.map(function (x) { return '<span class="mi">' + x + '</span>'; }).join('') + '</div></div>' : '';
};
APP.availInfo = function (a) {
  if (!a) return null;
  const m = /^Within (\d+) days$/.exec(a);
  if (a === 'Immediate') return { text: 'Available immediately', tone: 'on' };
  if (m) return { text: 'Available in ' + m[1] + ' days', tone: +m[1] <= 30 ? 'soon' : 'later' };
  return { text: 'Available: ' + a, tone: 'later' };
};
APP.availHtml = function (a) {
  const i = APP.availInfo(a);
  return i ? '<span class="avail avail-' + i.tone + '"><i aria-hidden="true"></i>' + APP.h(i.text) + '</span>' : '';
};
/* Certified in at least one module. There is no identity verification yet, so the badge says so rather than "verified". */
APP.certBadgeHtml = function (c) {
  return !c.certRevoked && (c.skills || []).some(k => k.certified)
    ? '<span class="vbadge" title="' + (APP.LIVE ? 'Certified (self-declared) in at least one SAP module' : 'SAP-certified in at least one module') + '" aria-label="' + (APP.LIVE ? 'Certified, self-declared' : 'SAP-certified') + '">' + APP.icon('check', 11) + '</span>'
    : '';
};
APP.matchPillHtml = function (score, cid, jid) {
  if (typeof score !== 'number') return '';
  const b = APP.matchBand(score);
  /* with a professional and a role the percentage is a button that opens the match breakdown (same as the "Match breakdown" link) */
  if (cid && jid) return '<button type="button" class="match match-btn ' + b.cls + '" data-action="match-drawer" data-cid="' + APP.h(cid) + '" data-jid="' + APP.h(jid) + '" title="' + b.label + ' match: tap to see the breakdown" aria-label="' + score + '% match, show the match breakdown">' + score + '% Match <span class="match-go" aria-hidden="true">›</span></button>';
  return '<span class="match ' + b.cls + '" title="' + b.label + ' match">' + score + '% Match</span>';
};
/* Top-N pills (neutral style) + a quiet "+N more" that opens the full page. */
APP.pillsHtml = function (labels, n, href) {
  if (!labels.length) return '<span class="muted small">No skills tagged yet</span>';
  const top = labels.slice(0, n || 4), rest = labels.length - top.length;
  return top.map(l => '<span class="chip skill' + (l.anyOf ? ' req-or' : '') + '" title="' + APP.h(l.title || l.text) + '">' + APP.h(l.text) + '</span>').join('') +
    (rest > 0 ? (href ? '<button type="button" class="more-link" data-action="go" data-href="' + APP.h(href) + '">+' + rest + ' more</button>' : '<span class="more-link">+' + rest + ' more</span>') : '');
};
APP.productTiny = function (id) {
  return APP.productShort(id).replace(/^S\/4HANA Private Cloud.*$/, 'S/4 Private').replace(/^S\/4HANA Public Cloud.*$/, 'S/4 Public').replace(/ \/ On-Prem$/, '');
};
/* A professional's skills as card tags, one per module: "S/4 Private · FI · 12 projects ✓".
   Products and modules most relevant to the role come first, then the ones with most projects. */
APP.skillPillLabels = function (skills, job) {
  const rel = (k) => (job && (job.requires || []).some(r => r.productId === k.productId && (r.moduleId === '*' || r.moduleId === k.moduleId))) ? 0 : 1;
  return (skills || []).slice().sort((a, b) => rel(a) - rel(b) || (Number(b.projects) || 0) - (Number(a.projects) || 0)).map(k => {
    const n = Number(k.projects) || 0;
    const t = APP.productTiny(k.productId) + ' · ' + APP.moduleShort(APP.skillName(k.productId, k.moduleId)) + (n ? ' · ' + n + ' project' + (n === 1 ? '' : 's') : '') + (k.certified ? ' ✓' : '');
    return { text: t, title: APP.skillLabel(k) + (k.certified ? ', certified' : '') };
  });
};

/* ---- pictures: professional photo (data.photo) and company logo (data.logo) ----
   The profile stores a short path into the public "avatars" bucket (random file name); the server only hands it to people who may see the name.
   The offline demo keeps the small picture itself as a data address. */
APP.photoUrl = function (p) {
  if (!p || typeof p !== 'string') return '';
  if (p.indexOf('data:image/') === 0) return p;
  const u = (window.ARNOUR_CONFIG && window.ARNOUR_CONFIG.url) || '';
  return u && /^[0-9a-f-]{36}\/[a-z0-9]{8,40}\.(jpg|png|webp)$/.test(p) ? u.replace(/\/$/, '') + '/storage/v1/object/public/avatars/' + p : '';
};
APP.logoImgHtml = function (img) { const src = APP.photoUrl(img); return src ? '<img class="av-img" src="' + APP.h(src) + '" alt="" decoding="async">' : ''; };
APP.picOf = function (x) { return (x && (x.photo || x.logo)) || ''; };
document.addEventListener('error', function (e) { const t = e.target; if (t && t.classList && t.classList.contains('av-img')) t.remove(); }, true); /* a missing picture falls back to the initials */
APP.avatarHtml = function (name, size, anon, img) {
  if (anon || name === 'Confidential company' || name === 'A confidential company') return '<span class="avatar anon' + (size ? ' ' + size : '') + '" title="Identity private">' + APP.icon('lock', size === 'xl' ? 26 : size === 'lg' ? 20 : 15) + '</span>';
  const src = APP.photoUrl(img);
  return '<span class="avatar ' + APP.avColor(name) + (size ? ' ' + size : '') + '">' + APP.h(APP.initials(name)) + (src ? '<img class="av-img" src="' + APP.h(src) + '" alt="" loading="lazy" decoding="async">' : '') + '</span>';
};

/* The browser makes the picture small before it leaves the device: 256 px square, JPEG, under 150 KB. Photos fill the square; logos are shown whole on white. */
APP.photoPrepare = function (file, kind) {
  return new Promise(function (resolve) {
    if (!file || !/^image\/(jpeg|png|webp)$/.test(file.type)) { APP.toast('Please choose a JPG, PNG or WebP picture'); return resolve(null); }
    if (file.size > 15 * 1024 * 1024) { APP.toast('That picture is larger than 15 MB'); return resolve(null); }
    const url = URL.createObjectURL(file), im = new Image();
    im.onload = function () {
      URL.revokeObjectURL(url);
      const S = 256, w = im.naturalWidth, h = im.naturalHeight;
      if (!w || !h) return resolve(null);
      const cv = document.createElement('canvas'); cv.width = cv.height = S;
      const cx = cv.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, S, S); cx.imageSmoothingQuality = 'high';
      const k = kind === 'logo' ? Math.min(S / w, S / h) : Math.max(S / w, S / h), dw = w * k, dh = h * k;
      cx.drawImage(im, (S - dw) / 2, (S - dh) / 2, dw, dh);
      let q = 0.86;
      (function go() { cv.toBlob(function (b) { if (!b) return resolve(null); if (b.size > 150000 && q > 0.4) { q -= 0.12; return go(); } resolve(b.size > 150000 ? null : b); }, 'image/jpeg', q); })();
    };
    im.onerror = function () { URL.revokeObjectURL(url); APP.toast('We could not read that picture. Please try another one.'); resolve(null); };
    im.src = url;
  });
};
/* where each picture field lives */
APP.photoTarget = function (sc) {
  if (sc === 'wizC') return APP.wizC ? { o: APP.wizC.data, k: 'photo' } : null;
  if (sc === 'wizE') return APP.wizE ? { o: APP.wizE.data, k: 'logo' } : null;
  if (sc === 'profile') return APP.profileDraft ? { o: APP.profileDraft, k: 'photo' } : null;
  if (sc === 'company') return APP.profileDraft ? { o: APP.profileDraft, k: 'logo' } : null;
  return null;
};
APP._picTmp = {}; /* pictures uploaded in this editing session and not saved yet: deleted again when replaced or removed */
APP.photoSet = function (sc, file) {
  const kind = sc === 'wizE' || sc === 'company' ? 'logo' : 'photo';
  APP.photoPrepare(file, kind).then(function (blob) {
    if (!blob) return;
    const put = function (val) {
      const T = APP.photoTarget(sc); if (!T || !val) return;
      const old = T.o[T.k];
      if (old && APP._picTmp[old]) { delete APP._picTmp[old]; if (APP.LIVE) APP.backend.dropPicture(old); }
      T.o[T.k] = val; if (APP.LIVE) APP._picTmp[val] = 1;
      APP.render();
    };
    if (APP.LIVE) APP.backend.uploadPicture(blob).then(put);
    else { const fr = new FileReader(); fr.onload = function () { put(String(fr.result)); }; fr.readAsDataURL(blob); }
  });
};
APP.photoClear = function (sc) {
  const T = APP.photoTarget(sc); if (!T) return;
  const old = T.o[T.k];
  if (old && APP._picTmp[old]) { delete APP._picTmp[old]; if (APP.LIVE) APP.backend.dropPicture(old); }
  T.o[T.k] = ''; /* empty, not deleted, so saving really clears it */
  APP.render();
};
APP.photoFieldHtml = function (sc, cur, name, kind) {
  const logo = kind === 'logo', has = !!APP.photoUrl(cur);
  return '<div class="photo-field"><div class="photo-row">' + APP.avatarHtml(name || (logo ? 'Company' : 'You'), 'xl', false, cur) +
    '<div class="photo-act"><div class="photo-btns"><label class="btn btn-outline btn-sm photo-pick">' + (has ? 'Change ' : 'Upload ') + (logo ? 'logo' : 'photo') +
    '<input type="file" accept="image/jpeg,image/png,image/webp" data-photo-input="' + sc + '" hidden></label>' +
    (has ? '<button type="button" class="btn btn-ghost btn-sm" data-action="photo-clear" data-scope="' + sc + '">Remove</button>' : '') + '</div>' +
    '<p class="muted small">JPG, PNG or WebP — we resize it for you. ' + (logo ? 'If your company is confidential, the logo stays hidden until you reveal it.' : 'If your profile is private, your photo stays hidden until you accept an introduction.') + '</p></div></div></div>';
};

APP.skillChipsHtml = function (skills) {
  const all = APP.skillPillLabels(skills);
  if (!all.length) return '<span class="muted small">No skills tagged yet</span>';
  return all.slice(0, 4).map(l => '<span class="chip skill" title="' + APP.h(l.title) + '">' + APP.h(l.text) + '</span>').join('') +
    (all.length > 4 ? '<span class="more-link">+' + (all.length - 4) + '</span>' : '');
};

APP.countryName = (id) => (APP.countriesById[id] || {}).name || '';
/* "Dubai, United Arab Emirates" / "United Arab Emirates" / "Dubai" / "Location not specified" */
APP.locText = function (o, fallback) {
  const parts = [o && o.city, o && APP.countryName(o.country)].filter(Boolean);
  return parts.length ? parts.join(', ') : (fallback === undefined ? 'Location not specified' : fallback);
};

APP.niceTagsHtml = function (job) {
  const nice = APP.reqGroups(job, 'nice').map(g => g.map(r => APP.productTiny(r.productId) + (r.moduleId === '*' ? '' : ' · ' + APP.reqLabel(r))).join(' or '));
  if (job.certification && job.certification !== 'required') nice.push('SAP certification');
  if (!nice.length) return '';
  return '<div class="card-pills nice"><span class="req-label">Nice to have</span>' + nice.slice(0, 4).map(t => '<span class="chip nice-tag">' + APP.h(t) + '</span>').join('') + (nice.length > 4 ? '<span class="more-link">+' + (nice.length - 4) + '</span>' : '') + '</div>';
};
APP.jobCard = function (job, score, actionsHtml, link) {
  const co = APP.coFor(APP.company(job.companyId), job);
  const isExt = !!job.external;
  const coName = isExt ? (job.extEmployer || '') : (co ? co.name : '');
  const coHref = (!isExt && co && !co._anon) ? APP.authorHref(co.id) : null;
  if (!link) {
    const s = APP.db.session;
    link = (s && s.role === 'employer' && s.companyId === job.companyId) ? '#/e/jobs/' + job.id : '#/job/' + job.id;
  }
  const fitC = APP.db.session && APP.db.session.role === 'consultant' ? APP.consultant(APP.db.session.consultantId) : null;
  const invited = fitC && (job.invited || []).indexOf(fitC.id) !== -1;
  const canBreak = typeof score === 'number' && fitC;
  const reqLabels = APP.reqPillLabels(job);
  const loc = APP.locText(job, job.remote ? 'Remote' : undefined) + (job.remote && (job.city || job.country) ? ' (remote ok)' : '');
  const meta = APP.metaBarHtml([APP.h(loc), APP.h(job.employmentType || ''), APP.expLabel(job) ? APP.h(APP.expLabel(job)) + ' exp' : (job.level ? APP.h(job.level) + ' level' : '')]);
  return '<article class="card job-card"' + (link ? ' data-card-href="' + APP.h(link) + '"' : '') + '>' +
    '<div class="card-top">' +
    (isExt ? APP.avatarHtml(coName || 'Jobs', 'lg') : (co ? APP.avatarHtml(co.name, 'lg', false, co.logo) : '')) +
    '<div class="card-id">' +
    '<p class="card-sub">' + (coHref ? '<a class="co-link" href="' + APP.h(coHref) + '">' + APP.h(coName) + '</a>' : APP.h(coName)) + APP.coTypeBadgeOf(APP.jobPosterType(job)) + '</p>' +
    '<h3 class="card-title">' + (link ? '<a href="' + APP.h(link) + '">' : '') + APP.h(job.title) + (link ? '</a>' : '') + APP.samplePill(job) +
    (job.status !== 'open' ? ' <span class="pill muted-pill">' + (job.status === 'draft' ? APP.draftWord() : 'Closed') + '</span>' : '') +
    (isExt ? ' <span class="pill ext-badge" title="Listed by Arnour. You apply on the employer\'s own site.">External listing</span>' : '') +
    (!isExt && co && co._anon ? ' <span class="pill anon-pill">' + APP.icon('lock', 11) + ' Confidential</span>' : '') +
    (invited ? ' <span class="pill inv">' + APP.icon('check', 12) + ' Invited</span>' : '') + '</h3>' +
    '</div>' +
    '<div class="card-side">' + (fitC && !APP.profileReady(fitC) ? APP.matchLockedHtml() : APP.matchPillHtml(score, canBreak ? fitC.id : '', job.id)) + (APP.SHOW_RATES ? '<span class="card-rate">' + APP.h(APP.fmtRange(job)) + '</span>' : '') + '</div>' +
    '</div>' +
    meta +
    (reqLabels.length ? '<div class="card-pills"><span class="req-label">Must have</span>' + APP.pillsHtml(reqLabels, 4, link) + '</div>' : '') +
    APP.niceTagsHtml(job) +
    '<div class="card-foot"><span class="muted small">Posted ' + APP.timeAgo(job.postedTs) + '</span><span class="grow"></span>' +
    (job.status === 'open' ? APP.shareIconBtn({ title: job.title, url: APP.shareUrl('#/job/' + job.id), text: job.title + (isExt ? (coName ? ' at ' + coName : '') : co && !co._anon ? ' at ' + co.name : '') + ' — hiring on Arnour, the SAP talent network.', tags: '#SAP #SAPJobs #Hiring' }) : '') +
    (canBreak ? '<button type="button" class="link" data-action="match-drawer" data-cid="' + fitC.id + '" data-jid="' + job.id + '">Match breakdown</button>' : '') +
    (actionsHtml || '') + '</div>' +
    '</article>';
};

/* Compact person row (level 1 + 2 only) for dashboards: avatar, name, headline, meta bar, actions. opts: { sub, actions } */
APP.personRowHtml = function (c, opts) {
  opts = opts || {};
  c = APP.cv(c);
  const name = APP.consultantFullName(c);
  const profile = '#/e/talent/' + c.id;
  return '<div class="person-row" data-card-href="' + profile + '">' + APP.avatarHtml(name, '', c._anon, c.photo) +
    '<div class="card-id"><p class="card-name"><a class="person-link" href="' + profile + '">' + APP.h(name) + '</a>' + APP.certBadgeHtml(c) + APP.samplePill(c) + '</p>' +
    '<p class="person-title">' + APP.h(c.headline || '') + '</p>' +
    APP.metaBarHtml([APP.h(APP.locText(c)), c.yearsExp != null ? APP.h(c.yearsExp) + ' yrs' : '', APP.availHtml(c.availability)]) +
    (opts.sub ? '<p class="person-sub">' + opts.sub + '</p>' : '') + '</div>' +
    '<div class="person-actions"><button class="btn btn-ghost btn-sm" data-action="start-chat" data-cid="' + c.id + '">' + APP.icon('clip', 14) + ' Message</button>' +
    '<button class="btn btn-primary btn-sm" data-action="go" data-href="' + profile + '">View Profile</button></div></div>';
};

/* opts: { score, job, extra, note } — score + job enable the match pill and drawer (job context only); extra = more footer actions. */
/* Message button for a revealed profile; for an anonymous one: request / status / answer buttons */
APP.talentContactHtml = function (c, size) {
  const s = APP.db.session, sm = size === 'sm';
  if (!s && APP.isAdminSession()) return '<button class="btn btn-ghost btn-sm" data-action="adm-message" data-id="' + c.id + '">' + APP.icon('clip', 14) + ' Message as Arnour team</button>';
  const msg = '<button class="btn ' + (sm ? 'btn-ghost btn-sm' : 'btn-primary jd-apply') + '" data-action="start-chat" data-cid="' + c.id + '">' + APP.icon('clip', sm ? 14 : 15) + ' Message' + (sm || c._anon ? '' : ' ' + APP.h(c.firstName)) + '</button>';
  if (!c._anon || !s || s.role !== 'employer') return msg;
  const i = APP.introFor(c.id, s.companyId);
  if (i && i.status === 'pending' && i.from === 'c') return '<button class="btn btn-primary btn-sm" data-action="intro-accept" data-id="' + i.id + '">Accept and reveal</button>' + msg;
  return msg;
};
APP.moduleTableHtml = function (c, job, href) {
  const rel = (k) => (job && (job.requires || []).some(r => r.productId === k.productId && (r.moduleId === '*' || r.moduleId === k.moduleId))) ? 0 : 1;
  const all = (c.skills || []).slice().sort((a, b) => rel(a) - rel(b) || (Number(b.projects) || 0) - (Number(a.projects) || 0));
  if (!all.length) return '<div class="card-pills"><span class="muted small">No skills tagged yet</span></div>';
  const rows = all.slice(0, 4).map(k => '<tr><td><b>' + APP.h(APP.productTiny(k.productId)) + ' · ' + APP.h(APP.moduleShort(APP.skillName(k.productId, k.moduleId))) + '</b></td><td>' + (Number(k.projects) || 0) + '</td></tr>').join('');
  const tags = (all.some(k => k.certified) ? '<span class="chip cert">' + APP.icon('check', 12) + ' SAP certification</span>' : '') +
    (c.languages || []).map(l => '<span class="chip">' + APP.h(l) + '</span>').join('') +
    (all.length > 4 ? '<button type="button" class="more-link" data-action="go" data-href="' + APP.h(href) + '">+' + (all.length - 4) + ' more modules</button>' : '');
  return '<table class="mod-table"><thead><tr><th>Product · module</th><th>Projects</th></tr></thead><tbody>' + rows + '</tbody></table><div class="card-pills">' + tags + '</div>';
};
APP.talentCard = function (c, opts) {
  opts = opts || {};
  c = APP.cv(c);
  const name = APP.consultantFullName(c);
  const hasScore = typeof opts.score === 'number' && opts.job;
  const profile = (APP.isAdminSession() ? '#/talent/' : '#/e/talent/') + c.id; /* the admin opens the public profile page */
  const meta = APP.metaBarHtml([
    APP.h(APP.locText(c)),
    c.yearsExp != null ? APP.h(c.yearsExp) + ' yrs experience' : '',
    APP.availHtml(c.availability)
  ]);
  return '<article class="card talent-card" data-card-href="' + profile + '">' +
    '<div class="card-top">' +
    APP.avatarHtml(name, 'lg', c._anon, c.photo) +
    '<div class="card-id">' +
    '<p class="card-name"><a class="person-link" href="' + profile + '">' + APP.h(name) + '</a>' + APP.certBadgeHtml(c) + APP.samplePill(c) + (c._anon ? ' <span class="pill anon-pill">' + APP.icon('lock', 11) + ' Anonymous</span>' : '') + (APP.profileReady(c) ? '' : ' <span class="pill muted-pill" title="This professional has not added SAP skills yet">Profile in progress</span>') + (opts.note || '') + '</p>' +
    '<h3 class="card-title">' + APP.h(c.headline || APP.roleTypeLabel(c.roleType) || c.level || '') + '</h3>' +
    '</div>' +
    '<div class="card-side">' + (hasScore ? APP.matchPillHtml(opts.score, c.id, opts.job.id) : '') + (APP.SHOW_RATES ? '<span class="card-rate">' + APP.rateHtml(c) + '</span>' : '') + '</div>' +
    '</div>' +
    meta +
    APP.moduleTableHtml(c, opts.job, profile) +
    (opts.quote || '') +
    '<div class="card-foot"><span class="grow"></span>' +
    (hasScore ? '<button type="button" class="link" data-action="match-drawer" data-cid="' + c.id + '" data-jid="' + opts.job.id + '">Match breakdown</button>' : '') +
    APP.talentContactHtml(c, 'sm') +
    (opts.extra || '') +
    '<button class="btn btn-primary btn-sm" data-action="go" data-href="' + profile + '">View Profile</button>' +
    '</div>' +
    '</article>';
};

/* ---------------------------- skeletons + empty states ---------------------------- */

/* Placeholder that mirrors the talent card's skeleton: avatar, name/title, meta bar, pills, footer. */
APP.skeletonCardHtml = function () {
  return '<div class="card skel-card" aria-hidden="true">' +
    '<div class="card-top"><span class="skeleton skel-avatar"></span><div class="card-id"><span class="skeleton skel-line" style="width:38%"></span><span class="skeleton skel-line" style="width:66%;height:16px"></span></div><span class="skeleton skel-line" style="width:88px"></span></div>' +
    '<span class="skeleton skel-line" style="width:72%;margin-top:14px"></span>' +
    '<div class="card-pills"><span class="skeleton skel-pill"></span><span class="skeleton skel-pill"></span><span class="skeleton skel-pill" style="width:64px"></span></div>' +
    '<div class="card-foot"><span class="grow"></span><span class="skeleton skel-btn"></span><span class="skeleton skel-btn" style="width:110px"></span></div></div>';
};
APP.skeletonCards = function (n) {
  let h = '';
  for (let i = 0; i < (n || 3); i++) h += APP.skeletonCardHtml();
  return h;
};
/* Briefly swaps a results container for skeletons, then restores the real HTML. Skipped for reduced-motion users. */
APP.showSkeleton = function (sel, n, ms) {
  if (typeof document === 'undefined') return;
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const el = document.querySelector(sel);
  if (!el) return;
  const real = el.innerHTML;
  el.setAttribute('aria-busy', 'true');
  el.innerHTML = APP.skeletonCards(n);
  setTimeout(() => {
    if (!document.contains(el)) return;
    el.innerHTML = real;
    el.removeAttribute('aria-busy');
  }, ms || 160);
};

/* opts: { icon, title, text, actionLabel, action (data-action), extra (html) } */
APP.emptyStateHtml = function (o) {
  o = o || {};
  return '<div class="card empty-state" role="status">' +
    '<span class="es-icon" aria-hidden="true">' + APP.icon(o.icon || 'search', 26) + '</span>' +
    '<h3>' + APP.h(o.title || 'Nothing here yet') + '</h3>' +
    (o.text ? '<p>' + APP.h(o.text) + '</p>' : '') +
    ((o.action || o.extra) ? '<div class="btn-row es-actions">' + (o.action ? '<button type="button" class="btn btn-primary" data-action="' + APP.h(o.action) + '">' + APP.h(o.actionLabel || 'Reset') + '</button>' : '') + (o.extra || '') + '</div>' : '') +
    '</div>';
};

/* ---------------------------- match breakdown drawer ---------------------------- */

/* "How the score is built": role fit, then skills (the ceiling), then the other factors; shared by the drawer and the job page */
APP.matchPartsHtml = function (d) {
  const row = (p, cls) => '<li class="' + (cls || '') + '"><div class="mb-row"><span>' + APP.h(p.label) + (p.note ? ' <em>' + APP.h(p.note) + '</em>' : '') + '</span><b>' + p.pct + '%</b></div>' +
    '<div class="mb-bar"><span class="' + (p.pct >= 75 ? 'hi' : p.pct >= 40 ? 'mid' : 'lo') + '" style="width:' + p.pct + '%"></span></div></li>';
  const by = (st) => d.parts.filter(p => p.stage === st);
  const role = by('role'), core = by('core'), ready = by('ready'), other = by('other');
  return '<ul class="mb-parts">' + core.map(p => row(p)).join('') + role.map(p => row(p)).join('') + '</ul>' +
    (ready.length ? '<h5 class="mb-sub">Experience &amp; seniority <span>' + d.readyFit + '%</span></h5><ul class="mb-parts mb-other">' + ready.map(p => row(p)).join('') + '</ul>' : '') +
    (other.length ? '<h5 class="mb-sub">Context <span>' + d.otherFit + '%</span></h5><ul class="mb-parts mb-other">' + other.map(p => row(p)).join('') + '</ul>' : '') +
    '<p class="muted small mb-how">Score = skills × role type × experience &amp; seniority × context. Product and module count together, so a different module earns nothing. Industry, specialties, languages and location can lift or lower the score by at most ' + d.ctxSwing + '%. Required certification and languages still hide jobs from people who don’t meet them.</p>';
};

APP.matchDrawerHtml = function (c, job) {
  const d = APP.matchDetail(c, job);
  const b = APP.matchBand(d.score);
  const why = APP.fitReasons(c, job);
  return '<div class="drawer-back" data-action="close-drawer"></div>' +
    '<aside class="drawer" role="dialog" aria-modal="true" aria-labelledby="drawer-title">' +
    '<header class="drawer-head"><div><h2 id="drawer-title">Match breakdown</h2>' +
    '<p class="muted small">' + APP.h(APP.consultantFullName(c)) + ' · ' + APP.h(job.title) + '</p></div>' +
    '<button type="button" class="icon-btn" data-action="close-drawer" aria-label="Close">' + APP.icon('x', 16) + '</button></header>' +
    '<div class="drawer-body">' +
    '<div class="mb-score"><strong>' + d.score + '%</strong><span class="match ' + b.cls + '">' + b.label + ' match</span></div>' +
    (why.length ? '<h4>Why it fits</h4><div class="chip-wrap">' + why.map(t => '<span class="chip">' + APP.h(t) + '</span>').join('') + '</div>' : '') +
    (APP.jobSections ? APP.jobSections(job, c, { third: true, heading: 'Requirements check' }).req : '') +
    (d.gaps.length ? '<h4>To check</h4><ul class="mb-gaps">' + d.gaps.slice(0, 5).map(t => '<li>' + APP.h(t) + '</li>').join('') + '</ul>' : '') +
    '<h4>How the score is built</h4>' + APP.matchPartsHtml(d) +
    '</div></aside>';
};
APP.openMatchDrawer = function (cid, jid) {
  const c = APP.consultant(cid), job = APP.job(jid);
  if (!c || !job) return;
  APP.closeMatchDrawer(true);
  APP._drawerFrom = document.activeElement;
  const root = document.createElement('div');
  root.id = 'drawer-root';
  root.innerHTML = APP.matchDrawerHtml(c, job);
  document.body.appendChild(root);
  { const sbw = window.innerWidth - document.documentElement.clientWidth; document.body.style.paddingRight = sbw > 0 ? sbw + 'px' : ''; }
  document.body.classList.add('no-scroll');
  requestAnimationFrame(() => root.classList.add('open'));
  const x = root.querySelector('.drawer .icon-btn'); if (x) x.focus();
  if (!APP._drawerKeys) {
    APP._drawerKeys = true;
    document.addEventListener('keydown', (e) => {
      const r = document.getElementById('drawer-root'); if (!r) return;
      if (e.key === 'Escape') { APP.closeMatchDrawer(); return; }
      if (e.key === 'Tab') {
        const f = r.querySelectorAll('.drawer button, .drawer a[href]');
        if (!f.length) return;
        const first = f[0], last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    });
  }
};
APP.closeMatchDrawer = function (quick) {
  const r = document.getElementById('drawer-root');
  if (!r) return;
  r.id = 'drawer-closing';
  r.classList.remove('open');
  document.body.classList.remove('no-scroll');
  document.body.style.paddingRight = '';
  setTimeout(() => r.remove(), quick ? 0 : 220);
  if (!quick && APP._drawerFrom && document.contains(APP._drawerFrom)) { try { APP._drawerFrom.focus(); } catch (e) {} }
};

/* ---------------------------- messaging actions ---------------------------- */

APP.addNotif = function (key, type, text, link) {
  if (!key) return;
  const list = APP.db.notifications[key] = APP.db.notifications[key] || [];
  list.unshift({ id: 'n' + Date.now() + Math.floor(Math.random() * 1e4), type, text, ts: Date.now(), read: false, link: link || null });
};

APP.unreadMsgs = function () {
  const k = APP.userKey();
  const s = APP.db.session;
  if (!k || !s) return 0;
  return Object.values(APP.db.conversations).reduce((n, cv) => {
    const mineConv = s.role === 'consultant' ? (cv.cId === k || cv.c2Id === k) : cv.eId === k;
    return n + (mineConv ? (cv.unread[APP.convSide(cv)] || 0) : 0);
  }, 0);
};

APP.unreadNotifs = function () {
  const k = APP.userKey();
  return k ? (APP.db.notifications[k] || []).filter(n => !n.read).length : 0;
};

APP.openConversation = function (convId) {
  const cv = APP.conv(convId);
  if (!cv) return;
  cv.unread[APP.convSide(cv)] = 0;
  APP.save();
};

APP.createConversation = function (cId, eId, firstMsg, jobId) {
  let cv = APP.convBetween(cId, eId);
  if (!cv) {
    cv = { id: 'cv' + Date.now() + Math.floor(Math.random() * 1e3), cId, eId, jobId: jobId || '', botReplyUsed: false, messages: [], unread: { c: 0, e: 0 }, lastTs: Date.now(), mine: true };
    APP.db.conversations[cv.id] = cv;
  }
  if (firstMsg) APP.pushMessage(cv.id, firstMsg.side, firstMsg.text, firstMsg.cv);
  return cv;
};

APP.createPeerConversation = function (meId, otherId) {
  let cv = APP.peerConvBetween(meId, otherId);
  if (!cv) {
    cv = { id: 'cv' + Date.now() + Math.floor(Math.random() * 1e3), cId: meId, eId: null, c2Id: otherId, jobId: '', botReplyUsed: true, messages: [], unread: { c: 0, e: 0 }, lastTs: Date.now(), mine: true };
    APP.db.conversations[cv.id] = cv;
  }
  return cv;
};
/* the starter of a conversation may send 2 messages until the other side replies */
APP.convWaiting = function (cv) {
  if (!cv || !cv.mine) return false;
  const sd = APP.convSide(cv);
  if (cv.messages.some(m => m.side !== sd)) return false;
  return cv.messages.length >= 2;
};
APP.pushMessage = function (convId, side, text, cvAttached, extra) {
  const cv = APP.conv(convId);
  if (!cv) return;
  const other = side === 'c' ? 'e' : 'c';
  const myCv = cvAttached && APP.LIVE && APP.currentUser() && APP.currentUser().cv && APP.currentUser().cv.path ? Object.assign({}, APP.currentUser().cv) : !!cvAttached;
  if (text || extra || cvAttached) cv.messages.push(Object.assign({ side, text: text || '', ts: Date.now(), cv: myCv }, APP.LIVE ? {} : { id: 'lm' + Math.random().toString(36).slice(2, 10) }, extra || {}));
  cv.lastTs = Date.now();
  cv.unread[other] = (cv.unread[other] || 0) + 1;
  if (cv.staff) { APP.save(); return; } /* the Arnour team is told through the admin inbox, not a notification */
  if (cv.c2Id) { /* professional to professional */
    const fromId = side === 'c' ? cv.cId : cv.c2Id, toId = side === 'c' ? cv.c2Id : cv.cId, fromP = APP.consultant(fromId);
    if (fromP) APP.addNotif(toId, 'msg', ((!fromP.anon || (side === 'c' ? cv.revC : cv.revE)) ? fromP.firstName + ' ' + fromP.lastName : APP.anonLabel(fromP)) + ' sent you a message', '#/c/messages/' + cv.id);
    APP.save();
    return;
  }
  const otherKey = side === 'c' ? cv.eId : cv.cId;
  const from = side === 'c' ? APP.consultant(cv.cId) : APP.company(cv.eId);
  if (from) {
    const jb = cv.jobId ? APP.job(cv.jobId) : null;
    const who = side === 'c' ? APP.personLabel(from, cv.eId) : (APP.coHidden(from, jb) && !APP.revealed(cv.cId, cv.eId) ? 'A confidential company' : (from.name + (from.contactName ? ' — ' + from.contactName : '')));
    APP.addNotif(otherKey, 'msg', who + (extra && extra.call ? ' proposed a call' : ' sent you a message'), (side === 'c' ? '#/e/messages/' : '#/c/messages/') + cv.id);
  }
  APP.save();

  /* Demo liveliness: canned reply from companies when a consultant writes */
  if (!APP.LIVE && side === 'c' && !cv.botReplyUsed && APP.db.session && APP.db.session.role === 'consultant') {
    cv.botReplyUsed = true;
    APP.save();
    setTimeout(() => {
      const replies = [
        'Thanks! I\'ve shared your CV with the project lead — expect a call from us this week.',
        'Noted. Could you tell me a bit about the most recent rollout you worked on?',
        'Great — let\'s find a slot for a quick call. I\'ll send an invite shortly.'
      ];
      const cv2 = APP.conv(convId);
      if (!cv2) return;
      cv2.messages.push({ side: 'e', text: replies[cv2.messages.length % replies.length], ts: Date.now() });
      cv2.lastTs = Date.now();
      cv2.unread.c = (cv2.unread.c || 0) + 1;
      APP.addNotif(APP.userKey(), 'msg', (APP.company(cv2.eId) || {}).name + ' replied to your message', '#/c/messages/' + cv2.id);
      APP.save();
      APP.render();
    }, 900);
  }
};

/* ---------------------------- job actions ---------------------------- */

APP.applyToJob = function (jobId, note) {
  const job = APP.job(jobId);
  const k = APP.userKey();
  const c = APP.currentUser();
  if (!job || !k || !c || job.status !== 'open' || job.applicants.includes(k)) return;
  job.applicants.push(k);
  job.appliedTs = job.appliedTs || {}; job.appliedTs[k] = Date.now();
  const n = String(note || '').replace(/\s+\n/g, '\n').trim().slice(0, 300);
  if (n) { job.applyNotes = job.applyNotes || {}; job.applyNotes[k] = n; }
  const coA = APP.company(job.companyId);
  /* anonymity on either side: the application doubles as an introduction request, answered by the company */
  if ((c.anon || APP.coHidden(coA, job)) && !APP.revealed(c.id, job.companyId)) {
    APP.createIntro({ from: 'c', cid: c.id, eid: job.companyId, jobId: job.id, note: n });
  }
  APP.addNotif(job.companyId, 'app', APP.personLabel(c, job.companyId) + ' applied to "' + job.title + '"' + (n ? ' — with a note' : ''), '#/e/jobs/' + job.id);
  APP.save();
  APP.render();
  APP.toast('Application sent to ' + APP.coLabel(coA, job, c.id) + ' ✓');
};
APP.applyQuoteHtml = function (job, cid) {
  const ts = job.appliedTs && job.appliedTs[cid], note = job.applyNotes && job.applyNotes[cid];
  if (!ts && !note) return '';
  return '<div class="app-note">' + (ts ? '<span class="muted small">Applied ' + APP.timeAgo(ts) + '</span>' : '') +
    (note ? '<p>“' + APP.h(note).replace(/\n/g, '<br>') + '”</p>' : '') + '</div>';
};
APP.withdrawApplication = function (jobId) {
  const job = APP.job(jobId);
  const k = APP.userKey();
  const c = APP.currentUser();
  if (!job || !k || !c || !job.applicants.includes(k)) return;
  job.applicants = job.applicants.filter(x => x !== k);
  if (job.appliedTs) delete job.appliedTs[k];
  if (job.applyNotes) delete job.applyNotes[k];
  Object.values(APP.intros()).forEach(i => { if (i.cid === c.id && i.jobId === job.id && i.from === 'c' && i.status === 'pending') delete APP.intros()[i.id]; });
  APP.addNotif(job.companyId, 'app', APP.personLabel(c, job.companyId) + ' withdrew their application for "' + job.title + '"', '#/e/jobs/' + job.id);
  APP.save();
  APP.render();
  APP.toast('Application withdrawn');
};
/* what the person confirms before anything is sent */
APP.confirmApply = function (jobId) {
  const job = APP.job(jobId), c = APP.currentUser();
  if (!job || !c || !APP.userKey() || job.applicants.includes(APP.userKey())) return;
  const co = APP.coFor(APP.company(job.companyId), job) || {};
  const name = (c.firstName || '') + ' ' + (c.lastName || '');
  const score = APP.matchScore(c, job);
  APP.openDialog({
    title: 'Apply to ' + APP.h(job.title) + '?',
    sub: APP.h(co.name || 'The employer') + ' will receive your application right away.',
    body:
      '<div class="dlg-who">' + APP.avatarHtml(name, '', false, c.photo) + '<div class="dlg-who-t"><b>' + APP.h(name.trim()) + '</b><span class="muted small">' + APP.h(c.headline || '') + '</span></div>' +
      (typeof score === 'number' ? '<span class="dlg-match">' + score + '% match</span>' : '') + '</div>' +
      '<label class="field"><span class="label">Note to ' + APP.h(co.name || 'the employer') + ' <span class="muted">(optional)</span></span>' +
      '<textarea id="dlg-note" class="input" rows="3" maxlength="300" placeholder="Why you are a good fit, your availability, anything useful…"></textarea>' +
      '<span class="muted small dlg-count" id="dlg-count">0 / 300</span></label>' +
      '<p class="muted small">' + (c.anon ? 'Your identity stays private until they accept — they see your skills and experience only.' : 'They see your profile.') + (co._anon ? ' The company is confidential: it is revealed to you when it accepts.' : '') + ' Your CV is only shared if you send it in a message.</p>',
    confirmLabel: 'Send application',
    onConfirm: function (v) { APP.applyToJob(jobId, v.note); }
  });
};
APP.confirmWithdraw = function (jobId) {
  const job = APP.job(jobId); if (!job) return;
  const co = APP.coFor(APP.company(job.companyId), job) || {};
  APP.openDialog({
    title: 'Withdraw your application?',
    sub: APP.h(job.title) + ' at ' + APP.h(co.name || 'the company') + ' will be removed from their applicant list, and they are told you withdrew. You can apply again while the job is open.',
    body: '',
    confirmLabel: 'Withdraw application', danger: true,
    onConfirm: function () { APP.withdrawApplication(jobId); }
  });
};
/* generic confirm dialog: { title, sub, body, confirmLabel, danger, onConfirm(values) } — Esc / backdrop / Cancel close it */
APP.openDialog = function (o) {
  APP.closeDialog(true);
  APP._dlgFrom = document.activeElement; APP._dlgConfirm = o.onConfirm || null;
  const root = document.createElement('div');
  root.id = 'dlg-root';
  root.innerHTML = '<div class="dlg-back" data-action="dlg-cancel"></div>' +
    '<div class="dlg" role="dialog" aria-modal="true" aria-labelledby="dlg-title">' +
    '<h2 id="dlg-title">' + o.title + '</h2>' + (o.sub ? '<p class="dlg-sub">' + o.sub + '</p>' : '') +
    (o.body ? '<div class="dlg-body">' + o.body + '</div>' : '') +
    '<div class="dlg-foot"><button type="button" class="btn btn-ghost" data-action="dlg-cancel">' + APP.h(o.cancelLabel || 'Cancel') + '</button>' +
    '<button type="button" class="btn ' + (o.danger ? 'btn-danger' : 'btn-primary') + '" data-action="dlg-ok" id="dlg-ok">' + APP.h(o.confirmLabel || 'Confirm') + '</button></div></div>';
  document.body.appendChild(root);
  { const sbw = window.innerWidth - document.documentElement.clientWidth; document.body.style.paddingRight = sbw > 0 ? sbw + 'px' : ''; }
  document.body.classList.add('no-scroll');
  requestAnimationFrame(() => root.classList.add('open'));
  const ok = document.getElementById('dlg-ok'); if (ok) ok.focus();
  if (!APP._dlgKeys) {
    APP._dlgKeys = true;
    document.addEventListener('keydown', (e) => {
      const r = document.getElementById('dlg-root'); if (!r) return;
      if (e.key === 'Escape') { e.preventDefault(); APP.closeDialog(); return; }
      if (e.key === 'Tab') {
        const f = r.querySelectorAll('.dlg button, .dlg textarea, .dlg input, .dlg a[href]');
        if (!f.length) return;
        const first = f[0], last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    });
    document.addEventListener('input', (e) => {
      if (e.target && e.target.id === 'dlg-note') { const c = document.getElementById('dlg-count'); if (c) c.textContent = e.target.value.length + ' / 300'; }
    });
  }
};
APP.closeDialog = function (quick) {
  const r = document.getElementById('dlg-root');
  if (!r) return;
  r.id = 'dlg-closing';
  r.classList.remove('open');
  document.body.classList.remove('no-scroll');
  document.body.style.paddingRight = '';
  setTimeout(() => r.remove(), quick ? 0 : 160);
  if (!quick && APP._dlgFrom && document.contains(APP._dlgFrom)) { try { APP._dlgFrom.focus(); } catch (e) {} }
};

APP.toggleSaveJob = function (jobId) {
  const c = APP.currentUser();
  if (!c || c.role !== undefined && c.role !== 'consultant') { /* only consultants */ }
  const user = APP.db.session && APP.db.session.role === 'consultant' ? APP.consultant(APP.db.session.consultantId) : null;
  if (!user) return;
  const arr = user.savedJobIds = user.savedJobIds || [];
  const i = arr.indexOf(jobId);
  if (i >= 0) arr.splice(i, 1); else arr.push(jobId);
  APP.save();
  APP.render();
  APP.toast(i >= 0 ? 'Removed from saved jobs' : 'Job saved ✓');
};

APP.isSavedJob = function (jobId) {
  const user = APP.db.session && APP.db.session.role === 'consultant' ? APP.consultant(APP.db.session.consultantId) : null;
  return user ? (user.savedJobIds || []).includes(jobId) : false;
};

APP.jobActionButtons = function (job, kind) {
  const isC = APP.db.session && APP.db.session.role === 'consultant';
  const isE = APP.db.session && APP.db.session.role === 'employer';
  const viewer = kind || (isC ? 'consultant' : (isE ? 'employer' : 'anon'));
  let html = '';
  if (viewer === 'employer') return '';
  if (viewer === 'anon') {
    /* anonymous visitor on a public job page — applying, saving and messaging all need an account */
    html += job.status === 'open'
      ? '<a class="btn btn-primary btn-sm" href="#/register" data-action="remember-job" data-id="' + job.id + '">Sign up to apply</a>'
      : '<button class="btn btn-outline btn-sm" disabled>' + APP.icon('check', 14) + ' Closed</button>';
    html += '<a class="btn btn-ghost btn-sm" href="#/login" data-action="remember-job" data-id="' + job.id + '">Sign in</a>';
    return html;
  }
  const applied = APP.userKey() && (job.applicants || []).includes(APP.userKey());
  if (!applied) html += APP.safeApplyUrl(job) ? '<button class="btn btn-primary btn-sm" data-action="ext-apply" data-id="' + job.id + '">Apply on company site ' + APP.icon('ext', 13) + '</button>' + (!job.external && APP.state.extOpened && APP.state.extOpened[job.id] ? '<button class="btn btn-outline btn-sm" data-action="ext-applied" data-id="' + job.id + '">I have applied</button>' : '') : '<button class="btn btn-primary btn-sm" data-action="apply" data-id="' + job.id + '">Apply</button>';
  else html += '<button class="btn btn-outline btn-sm" disabled>' + APP.icon('check', 14) + ' Applied</button>';
  html += '<button class="btn btn-ghost btn-sm" data-action="toggle-save" data-id="' + job.id + '">' + (APP.isSavedJob(job.id) ? '★ Saved' : '☆ Save') + '</button>';
  if (!job.external && APP.company(job.companyId)) html += '<button class="btn btn-outline btn-sm" data-action="start-chat" data-eid="' + job.companyId + '" data-jid="' + job.id + '">' + APP.icon('clip', 14) + ' Message</button>';
  return html;
};

/* ---------------------------- external sharing ---------------------------- */

/* Brand glyphs (simple, single-colour, inline so there is nothing to download) */
APP.SHARE_ICO = {
  whatsapp: '<path d="M12 3a9 9 0 0 0-7.8 13.5L3 21l4.6-1.2A9 9 0 1 0 12 3z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M9 8.3c.2 3 2.6 5.6 5.7 6.1l1.3-1.5-2.1-1-.9.8c-1-.4-1.8-1.2-2.3-2.2l.8-.9-1-2.1z" fill="currentColor"/>',
  linkedin: '<rect x="3" y="9" width="4" height="12" rx=".6" fill="currentColor"/><circle cx="5" cy="5" r="2.2" fill="currentColor"/><path d="M10 9h3.8v1.8c.8-1.4 2.2-2.1 3.9-2.1 3.1 0 4.3 2 4.3 5.1V21h-4v-6.2c0-1.4-.6-2.3-1.9-2.3-1.4 0-2.1 1-2.1 2.4V21h-4z" fill="currentColor"/>',
  telegram: '<path d="M21.5 3.5 2.5 10.8l6 2.3 2.3 6.4 3.3-4.1 5 3.6z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="m8.5 13.1 8.6-6.3-6.3 8.1" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>',
  x: '<path d="M4 4l16 16M20 4 4 20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>',
  facebook: '<path d="M14 8.5h3V4.5h-3.2A4.3 4.3 0 0 0 9.5 8.8V11H7v4h2.5v6.5h4V15H16.8l.7-4h-4V9c0-.3.2-.5.5-.5z" fill="currentColor"/>',
  email: '<rect x="3" y="5" width="18" height="14" rx="2" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="m3.5 7 8.5 6.5L20.5 7" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>',
  sms: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M8 9h8M8 12.5h5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>',
  link: '<path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
  post: '<rect x="4" y="3" width="16" height="18" rx="2" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M8 8h8M8 12h8M8 16h5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>',
  native: '<path d="M4 12v7a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7M16 6l-4-4-4 4M12 2v13" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>'
};
/* Icon channels, in the order SAP professionals in the region use them. */
APP.shareChannels = [
  ['whatsapp', 'WhatsApp'],
  ['linkedin', 'LinkedIn'],
  ['telegram', 'Telegram'],
  ['x', 'X'],
  ['facebook', 'Facebook'],
  ['email', 'Email'],
  ['sms', 'SMS']
];
APP.isMobileUA = () => /iPhone|iPad|iPod|Android/i.test((typeof navigator !== 'undefined' && navigator.userAgent) || '');
APP.canNativeShare = () => typeof navigator !== 'undefined' && typeof navigator.share === 'function';
APP.shareIcon = (name, size) => '<svg width="' + (size || 18) + '" height="' + (size || 18) + '" viewBox="0 0 24 24" aria-hidden="true" focusable="false">' + (APP.SHARE_ICO[name] || '') + '</svg>';

/* Absolute URL for a given hash route, e.g. '#/job/j11' -> https://site/#/job/j11 */
APP.shareUrl = function (hash) {
  /* live site: roles and community posts are shared through /share/… so social sites can show a real preview */
  if (APP.LIVE) {
    const sm = hash.replace(/^#?\/?/, '').match(/^(job|community\/q|community\/a|talent|company)\/([A-Za-z0-9_-]+)$/);
    /* roles and companies have clean entry URLs (/job/<id>, /company/<id>); the rest still go through /share/… */
    if (sm && (sm[1] === 'job' || sm[1] === 'company')) return (location.origin || '') + '/' + sm[1] + '/' + sm[2];
    if (sm) return (location.origin || '') + '/share/' + { 'community/q': 'q', 'community/a': 'a', talent: 'p' }[sm[1]] + '/' + sm[2];
  }
  let base = (location.origin || '') + (location.pathname || '');
  if (/index\.html$/i.test(base)) base = base.replace(/index\.html.*$/i, '');
  if (!/\/$/.test(base)) base += '/';
  return base + '#' + (hash.charAt(0) === '#' ? hash.slice(1) : hash);
};
/* Tag a shared link with where it was shared, so visits can be attributed (…/?utm_source=whatsapp&utm_medium=share#/job/j1). */
APP.tagUrl = function (url, channel) {
  if (!url || !channel) return url;
  const hi = url.indexOf('#');
  const base = hi >= 0 ? url.slice(0, hi) : url, hash = hi >= 0 ? url.slice(hi) : '';
  if (/[?&]utm_source=/.test(base)) return url;
  return base + (base.indexOf('?') >= 0 ? '&' : '?') + 'utm_source=' + channel + '&utm_medium=share' + hash;
};

/* item: { title, text, url, tags? }. Native share button first (phones), then the icon row, then copy buttons. */
APP.shareHtml = function (item) {
  const attrs = ' data-share-url="' + APP.h(item.url) + '" data-share-title="' + APP.h(item.title || '') + '" data-share-text="' + APP.h(item.text || '') + '" data-share-tags="' + APP.h(item.tags || '') + '"';
  const mobile = APP.isMobileUA();
  const icons = APP.shareChannels.filter(ch => ch[0] !== 'sms' || mobile).map(ch =>
    '<button type="button" class="share-ic share-' + ch[0] + '" data-action="share" data-channel="' + ch[0] + '"' + attrs + ' aria-label="Share on ' + ch[1] + '" title="' + ch[1] + '">' + APP.shareIcon(ch[0]) + '</button>'
  ).join('');
  return '<div class="share-row" role="group" aria-label="Share">' +
    '<span class="share-label">' + APP.icon('share', 13) + ' Share</span>' +
    (APP.canNativeShare() ? '<button type="button" class="share-pill share-native" data-action="share" data-channel="native"' + attrs + '>' + APP.shareIcon('native', 16) + ' Share…</button>' : '') +
    icons +
    '<button type="button" class="share-pill" data-action="share" data-channel="copy"' + attrs + '>' + APP.shareIcon('link', 16) + ' <span class="share-pill-t">Copy link</span></button>' +
    '<button type="button" class="share-pill" data-action="share" data-channel="post"' + attrs + ' title="Copies a ready-to-paste post with hashtags">' + APP.shareIcon('post', 16) + ' <span class="share-pill-t">Copy post text</span></button>' +
    '</div>';
};

/* Short "icon only" share button for list cards: phone share sheet when available, otherwise copies the link. */
APP.shareIconBtn = function (item) {
  return '<button type="button" class="share-ic share-mini" data-action="share" data-channel="' + (APP.canNativeShare() ? 'native' : 'copy') + '" data-share-url="' + APP.h(item.url) + '" data-share-title="' + APP.h(item.title || '') + '" data-share-text="' + APP.h(item.text || '') + '" data-share-tags="' + APP.h(item.tags || '') + '" aria-label="Share ' + APP.h(item.title || 'this') + '" title="Share">' + APP.shareIcon('native', 16) + '</button>';
};

APP._flashBtn = function (el, label) {
  if (!el || !el.querySelector) return;
  const t = el.querySelector('.share-pill-t');
  if (!t) { el.classList.add('done'); setTimeout(() => el.classList.remove('done'), 1600); return; }
  const old = t.textContent;
  t.textContent = label; el.classList.add('done');
  setTimeout(() => { t.textContent = old; el.classList.remove('done'); }, 1800);
};

APP.doShare = function (channel, item, el) {
  try { if (APP.gaEvent) APP.gaEvent('share', '', channel); } catch (e) { /* ignore */ }
  const enc = encodeURIComponent;
  const url = APP.tagUrl(item.url, channel === 'copy' || channel === 'post' ? 'copy' : channel);
  const hashtags = item.tags || '#SAP';
  const postText = (item.text ? item.text + '\n\n' : (item.title ? item.title + '\n\n' : '')) + url + '\n\n' + hashtags;
  if (channel === 'copy') {
    APP._copyText(url);
    APP._flashBtn(el, 'Copied ✓');
    APP.toast('Link copied — paste it anywhere ✓');
    return;
  }
  if (channel === 'post') {
    APP._copyText(postText);
    APP._flashBtn(el, 'Copied ✓');
    APP.toast('Post text copied — paste it into LinkedIn, WhatsApp or anywhere ✓');
    return;
  }
  if (channel === 'native') {
    if (!APP.canNativeShare()) { APP._copyText(url); APP.toast('Link copied ✓'); return; }
    navigator.share({ title: item.title || 'Arnour', text: item.text || '', url: APP.tagUrl(item.url, 'native') }).catch(function () { /* cancelled */ });
    return;
  }
  let href = null;
  if (channel === 'whatsapp') {
    href = 'https://wa.me/?text=' + enc((item.text ? item.text + ' ' : '') + url);
  } else if (channel === 'linkedin') {
    href = 'https://www.linkedin.com/sharing/share-offsite/?url=' + enc(url);
  } else if (channel === 'telegram') {
    href = 'https://t.me/share/url?url=' + enc(url) + '&text=' + enc(item.text || item.title || '');
  } else if (channel === 'x') {
    href = 'https://x.com/intent/post?text=' + enc(item.text || item.title || '') + '&url=' + enc(url);
  } else if (channel === 'facebook') {
    href = 'https://www.facebook.com/sharer/sharer.php?u=' + enc(url);
  } else if (channel === 'email') {
    href = 'mailto:?subject=' + enc(item.title || 'Arnour') + '&body=' + enc((item.text ? item.text + '\n\n' : '') + url);
  } else if (channel === 'sms') {
    href = 'sms:?&body=' + enc((item.text ? item.text + ' ' : '') + url);
  }
  if (!href) return;
  if (channel === 'email' || channel === 'sms') { location.href = href; return; }
  if (window.open) window.open(href, '_blank', 'noopener');
  else location.href = href;
};

/* ---------------------------- shared searches ----------------------------
   A search on the roles board can be shared as a plain link: https://arnour.com/jobs?country=eg&product=s4public&module=sd
   The edge function netlify/edge-functions/jobs-search.js serves that address (link preview with a live count); the app then reads the
   filters out of the address once at start-up (APP.applyEntrySearch). The same rules, in Node form, are in netlify/edge-lib/searchlink.mjs;
   tests/searchlink_test.mjs proves the two agree. The link carries filters only: never the sort, an id or anything personal. */
APP.SEARCH_ORDER = ['country', 'region', 'role', 'product', 'module', 'type', 'level', 'mode', 'industry', 'cert', 'lang', 'posted', 'direct', 'q'];
APP.SEARCH_ROLE_WORD = { functional: 'functional', technical: 'technical', basis: 'Basis & cloud', architect: 'architect', delivery: 'project / delivery', support: 'support & AMS', keyuser: 'key user', junior: 'junior' };
APP.SEARCH_CERT_WORD = { none: 'no certification needed', preferred: 'certification preferred', required: 'certification required' };
APP.SEARCH_POSTED_WORD = { 1: 'posted in the last 24 hours', 7: 'posted in the last 7 days', 30: 'posted in the last 30 days' };
APP.SEARCH_TAGS = { ae: '#UAE', sa: '#SaudiArabia', gb: '#UK', us: '#USA' };

/* the filters as the readable part of a link (no "?"); empty values are left out */
APP.searchQuery = function (f) {
  f = f || {};
  const enc = encodeURIComponent, out = [];
  const add = (k, v) => { if (v !== '' && v != null) out.push(k + '=' + enc(v)); };
  const addList = (k, a) => { if (Array.isArray(a) && a.length) out.push(k + '=' + a.map(x => enc(x)).join(',')); };
  add('country', f.country);
  if (f.region && f.region !== 'all') add('region', f.region);
  add('role', f.roleType);
  add('product', f.product);
  if (f.product) add('module', f.module);
  addList('type', f.types);
  addList('level', f.levels);
  add('mode', f.workMode);
  addList('industry', f.industries);
  add('cert', f.cert);
  add('lang', f.lang);
  add('posted', f.posted ? String(f.posted) : '');
  if (f.direct) add('direct', '1');
  add('q', f.q ? String(f.q).trim() : '');
  return out.join('&');
};

/* Read the filters out of an address (?country=eg&module=sd...). Every value is checked against this site's own lists;
   anything unknown or malformed is ignored. Returns { f (a full filter object), any (at least one filter understood) }. */
APP.searchFilters = function (search) {
  const f = APP.JF_DEFAULTS(), first = {};
  const dec = (s) => { try { return decodeURIComponent(String(s).replace(/\+/g, ' ')); } catch (e) { return ''; } };
  String(search || '').replace(/^\?/, '').split('&').forEach(kv => {
    if (!kv) return;
    const i = kv.indexOf('='), k = i < 0 ? kv : kv.slice(0, i);
    if (APP.SEARCH_ORDER.indexOf(k) >= 0 && !(k in first)) first[k] = i < 0 ? '' : kv.slice(i + 1);
  });
  const one = (k, re) => { if (!(k in first)) return ''; const v = dec(first[k]).trim(); return re.test(v) ? v : ''; };
  const list = (k, ok) => { if (!(k in first)) return []; return first[k].split(',').map(x => dec(x).trim()).filter(ok).filter((v, i, a) => a.indexOf(v) === i).slice(0, 12); };
  const ID = /^[A-Za-z0-9_-]{1,40}$/;
  const country = one('country', ID).toLowerCase(); if (country && APP.countriesById[country]) f.country = country;
  const region = one('region', ID).toLowerCase(); if (region && region !== 'all' && APP.regions[region]) f.region = region;
  const role = one('role', ID).toLowerCase(); if (role && APP.roleTypeById[role]) f.roleType = role;
  const product = one('product', ID).toLowerCase(), prod = product ? APP.product(product) : null;
  if (prod && (prod.modules || []).length) {
    f.product = product;
    const module = one('module', ID).toLowerCase();
    if (module && prod.modules.some(m => m.id === module)) f.module = module;
  }
  const types = list('type', x => APP.jobTypes.indexOf(x) >= 0); if (types.length) f.types = types;
  const levels = list('level', x => APP.levels.indexOf(x) >= 0); if (levels.length) f.levels = levels;
  const mode = one('mode', /^[a-z]{1,10}$/); if (mode === 'remote' || mode === 'onsite') f.workMode = mode;
  const inds = list('industry', x => APP.industries.indexOf(x) >= 0); if (inds.length) f.industries = inds;
  const cert = one('cert', /^[a-z]{1,12}$/); if (APP.SEARCH_CERT_WORD[cert]) f.cert = cert;
  const lang = one('lang', /^[\p{L}]{2,30}$/u), lg = lang ? APP.languages.find(l => l.toLowerCase() === lang.toLowerCase()) : '';
  if (lg) f.lang = lg;
  const posted = one('posted', /^[0-9]{1,2}$/); if (APP.SEARCH_POSTED_WORD[posted]) f.posted = posted;
  if (one('direct', /^[a-z0-9]{1,5}$/) === '1') f.direct = 'yes';
  if ('q' in first) { const q = dec(first.q).replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80); if (q) f.q = q; }
  const any = !!(f.country || (f.region && f.region !== 'all') || f.roleType || f.product || f.types.length || f.levels.length || f.workMode || f.industries.length || f.cert || f.lang || f.posted || f.direct || f.q);
  return { f: f, any: any };
};

/* "SD (Sales & Distribution)" -> "SD", "Sales (SD)" -> "SD", "Central Finance (cFin)" -> "Central Finance", "Fiori / UI5 Development" stays whole */
APP.searchModShort = function (n) {
  const s = String(n || '').trim(), m = /^(.+?) \((.+)\)$/.exec(s);
  if (!m) return s;
  return /^[A-Z0-9][A-Z0-9/ +&.-]{1,9}$/.test(m[2]) && /[a-z]/.test(m[1]) ? m[2] : m[1].trim();
};

/* The words for a search: { head: "SAP S/4HANA Public Cloud SD functional jobs in Egypt", extras[], text, tags }. */
APP.searchPhrase = function (f) {
  f = f || {};
  const bits = [], p = f.product ? String(APP.productShort(f.product) || '').trim() : '';
  if (p) bits.push(p);
  const m = p && f.module ? APP.searchModShort(APP.skillName(f.product, f.module)) : '';
  if (m) bits.push(m);
  let skill = bits.join(' ');
  if (!/^SAP\b/i.test(skill)) skill = 'SAP' + (skill ? ' ' + skill : '');
  const role = f.roleType && APP.SEARCH_ROLE_WORD[f.roleType] ? ' ' + APP.SEARCH_ROLE_WORD[f.roleType] : '';
  let where = '';
  if (f.country) where = String(APP.countryName(f.country) || '').trim();
  else if (f.region && f.region !== 'all') where = String(APP.regionName(f.region) || '').trim();
  const head = skill + role + ' jobs' + (where ? ' in ' + where : '');
  const extras = [];
  if (f.workMode === 'remote') extras.push('remote-friendly'); else if (f.workMode === 'onsite') extras.push('on-site');
  if ((f.types || []).length) extras.push(f.types.join(' / ').toLowerCase());
  if ((f.levels || []).length) extras.push(f.levels.join(' / ').toLowerCase() + ' level');
  if ((f.industries || []).length) extras.push(f.industries.slice(0, 2).join(' / ') + (f.industries.length > 2 ? ' +' + (f.industries.length - 2) : ''));
  if (f.cert && APP.SEARCH_CERT_WORD[f.cert]) extras.push(APP.SEARCH_CERT_WORD[f.cert]);
  if (f.lang) extras.push(f.lang);
  if (f.posted && APP.SEARCH_POSTED_WORD[f.posted]) extras.push(APP.SEARCH_POSTED_WORD[f.posted]);
  if (f.direct) extras.push('direct employers only');
  if (f.q) extras.push('matching “' + f.q + '”');
  const text = 'Open ' + head + (extras.length ? ' (' + extras.join(', ') + ')' : '') + ' on Arnour';
  const tags = '#SAP #SAPJobs' + (f.country && where ? ' ' + (APP.SEARCH_TAGS[f.country] || '#' + where.replace(/[^A-Za-z]/g, '')) : '');
  return { head: head, extras: extras, text: text, tags: tags };
};

/* the link for the search on screen */
APP.searchLinkUrl = function (f) {
  const q = APP.searchQuery(f);
  if (APP.LIVE) return (location.origin || 'https://arnour.com') + '/jobs' + (q ? '?' + q : '');
  let base = (location.origin || '') + (location.pathname || '');
  if (/index\.html$/i.test(base)) base = base.replace(/index\.html.*$/i, '');
  if (!/\/$/.test(base)) base += '/';
  return base + (q ? '?' + q : '') + '#/jobs'; /* the offline practice copy has no /jobs address */
};

APP.shareSearchItem = function () {
  const f = APP.state.jobFilters, ph = APP.searchPhrase(f);
  return { title: ph.head.charAt(0).toUpperCase() + ph.head.slice(1), text: ph.text, url: APP.searchLinkUrl(f), tags: ph.tags };
};

/* "Share" in the results bar: a small sheet with the words, the link and the usual share buttons */
APP.openShareSearch = function () {
  APP.syncFormsToDrafts(null); /* a keyword typed but not yet searched is part of the search */
  const it = APP.shareSearchItem(), E = APP.h;
  const attrs = ' data-share-url="' + E(it.url) + '" data-share-title="' + E(it.title) + '" data-share-text="' + E(it.text) + '" data-share-tags="' + E(it.tags) + '"';
  const mobile = APP.isMobileUA();
  const icons = APP.shareChannels.filter(ch => ch[0] !== 'sms' || mobile).map(ch =>
    '<button type="button" class="share-ic share-' + ch[0] + '" data-action="share" data-channel="' + ch[0] + '"' + attrs + ' aria-label="Share on ' + ch[1] + '" title="' + ch[1] + '">' + APP.shareIcon(ch[0]) + '</button>').join('');
  const body =
    '<div class="ss-text">' + E(it.text) + '</div>' +
    '<label class="field"><span class="label">Link</span><input type="text" class="input ss-link" id="ss-link" readonly value="' + E(it.url) + '" aria-label="Link to this search"></label>' +
    '<div class="share-row" role="group" aria-label="Share this search">' +
    (APP.canNativeShare() ? '<button type="button" class="share-pill share-native" data-action="share" data-channel="native"' + attrs + '>' + APP.shareIcon('native', 16) + ' Share…</button>' : '') +
    icons +
    '<button type="button" class="share-pill" data-action="share" data-channel="post"' + attrs + ' title="Copies the words, the link and hashtags">' + APP.shareIcon('post', 16) + ' <span class="share-pill-t">Copy post text</span></button>' +
    '</div>' +
    '<p class="field-hint">To put it in a comment on LinkedIn or Facebook, copy the link or the post text and paste it there. Whoever opens it sees the jobs open at that moment; no sign-in needed.</p>';
  APP.openDialog({ title: 'Share this search', body: body, confirmLabel: 'Copy link', cancelLabel: 'Close', onConfirm: () => APP.doShare('copy', it, null) });
  const inp = document.getElementById('ss-link');
  if (inp) inp.addEventListener('focus', () => { try { inp.select(); } catch (e) { /* ignore */ } });
};

/* A person arriving by a shared search link (arnour.com/jobs?country=eg&module=sd, served as /?country=eg&module=sd#/jobs):
   take the filters out of the address once, and clean them off it so a reload shows the normal board. A signed-in professional
   continues on their own Find roles page (ranked by their own match). Returns true when filters were applied. */
APP.applyEntrySearch = function () {
  try {
    if (typeof location === 'undefined' || (location.hash || '') !== '#/jobs' || !location.search) return false;
    const r = APP.searchFilters(location.search);
    if (!r.any) return false;
    APP.state.jobFilters = r.f;
    const keep = location.search.replace(/^\?/, '').split('&').filter(kv => kv && APP.SEARCH_ORDER.indexOf(kv.split('=')[0]) < 0).join('&');
    const s = APP.db && APP.db.session;
    const hash = s && s.role === 'consultant' ? '#/c/jobs' : '#/jobs';
    try { history.replaceState(null, '', location.pathname + (keep ? '?' + keep : '') + hash); } catch (e) { /* ignore */ }
    return true;
  } catch (e) { return false; }
};

APP._copyText = function (text) {
  if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).catch(function () { APP._copyFallback(text); });
  } else {
    APP._copyFallback(text);
  }
};

APP._copyFallback = function (text) {
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  if (document.body && document.body.appendChild) document.body.appendChild(ta);
  if (ta.select) ta.select();
  try { document.execCommand('copy'); } catch (e) { /* clipboard unavailable */ }
  if (document.body && document.body.removeChild) document.body.removeChild(ta);
};

/* ---------------------------- notifications panel ---------------------------- */

APP.notifPanelHtml = function () {
  const k = APP.userKey();
  const list = (k ? APP.db.notifications[k] : null) || [];
  const rows = list.slice(0, 12).map(n => {
    const inner =
    '<span class="notif-ico n-' + n.type + '">' + APP.icon(n.type === 'msg' ? 'msg' : n.type === 'comm' ? 'spark' : 'briefcase') + '</span>' +
    '<div class="notif-tt"><p>' + APP.h(n.text) + '</p><small>' + APP.timeAgo(n.ts) + '</small></div>' +
    (n.read ? '' : '<span class="dot"></span>');
    return (n.link ? '<button type="button" class="notif ' + (n.read ? '' : 'unread') + '" data-action="notif-open" data-nid="' + n.id + '" data-href="' + APP.h(n.link) + '">' + inner + '</button>' : '<div class="notif ' + (n.read ? '' : 'unread') + '">' + inner + '</div>');
  }).join('');
  return '<div class="notif-panel" id="notif-panel">' +
    '<div class="card-h">Notifications <button class="link" data-action="notif-all">Mark all read</button></div>' +
    (rows || '<div class="empty small">No notifications yet</div>') +
    '</div>';
};

/* ---------------------------- navbar / chrome ---------------------------- */


/* ---- Header shortcuts (v21): counts that mean something ---- */
/* Strong matches (75%+) posted since the professional last opened Jobs. */
APP.newStrongMatches = function (c) {
  const seen = c.jobsSeenTs || 0;
  return APP.jobsForConsultant(c).filter(m => m.score >= 75 && (m.job.postedTs || 0) > seen && (m.job.applicants || []).indexOf(c.id) === -1).length;
};
/* Applicants a company has not looked at yet (per-role count since the role page was last opened). */
APP.newApplicants = function (co) {
  const seen = co.seenApplicants || {};
  return Object.values(APP.db.jobs || {}).filter(j => j.companyId === co.id).reduce((n, j) => n + Math.max(0, (j.applicants || []).length - (seen[j.id] || 0)), 0);
};
APP.newApplicants1 = function (co, j) { return Math.max(0, (j.applicants || []).length - ((co.seenApplicants || {})[j.id] || 0)); };
/* ---------- simple applicant pipeline: New → Shortlisted, or Not selected (company); Applied → Viewed → Shortlisted (professional) ---------- */
APP.appStage = (job, cid) => (job && job.appStage && job.appStage[cid]) || 'new';
/* what the professional sees on My jobs → Applied */
APP.appProgressHtml = function (j, cid) {
  const ts = (j.appliedTs || {})[cid], viewed = (j.appViewed || {})[cid], short = APP.appStage(j, cid) === 'shortlisted';
  if (j.status !== 'open') return '<span class="app-status app-closed">Job closed · the company is not moving forward</span>';
  const step = (on, label, when) => '<li class="' + (on ? 'done' : '') + '">' + (on ? APP.icon('check', 12) : '<i></i>') + '<span>' + label + (on && when ? ' <small>' + APP.timeAgo(when) + '</small>' : '') + '</span></li>';
  return '<ol class="app-steps" aria-label="Application progress">' + step(true, 'Applied', ts) + step(!!viewed || short, 'Viewed', viewed) + step(short, 'Shortlisted', null) + '</ol>';
};
/* the company's two buttons on each applicant */
APP.appStageHtml = function (job, cid) {
  const st = APP.appStage(job, cid), b = (stage, label, cls) => '<button type="button" class="btn ' + cls + ' btn-sm" data-action="app-stage" data-jid="' + job.id + '" data-cid="' + cid + '" data-stage="' + stage + '">' + label + '</button>';
  if (st === 'shortlisted') return '<span class="pill inv">' + APP.icon('check', 12) + ' Shortlisted</span>' + b('new', 'Undo', 'btn-ghost');
  if (st === 'declined') return '<span class="pill muted-pill">Not selected</span>' + b('new', 'Undo', 'btn-ghost');
  return b('declined', 'Not selected', 'btn-ghost') + b('shortlisted', APP.icon('check', 13) + ' Shortlist', 'btn-outline');
};
APP.countBadge = function (n, title) { return n ? '<span class="nav-count" title="' + APP.h(title) + '">' + (n > 9 ? '9+' : n) + '</span>' : ''; };
/* Phone-only bottom tab bar for the signed-in app. */
APP.tabbarHtml = function () {
  const s = APP.db.session, u = APP.currentUser(); if (!s || !u) return '';
  const h = location.hash || '';
  if (/^#\/[ce]\/messages\/./.test(h)) return ''; /* an open conversation has its own composer */
  const isC = s.role === 'consultant';
  const m = APP.unreadMsgs();
  const nq = APP.communityNew();
  const tabs = isC ? [
    ['#/c/dashboard', 'home', 'Home', 0], ['#/c/jobs', 'briefcase', 'Jobs', APP.newStrongMatches(u) + APP.waitingForMe()],
    ['#/community', 'users', 'Community', nq], ['#/c/messages', 'msg', 'Messages', m], ['#/c/profile', 'clip', 'Profile', 0]
  ] : [
    ['#/e/dashboard', 'home', 'Home', 0], ['#/e/talent', 'search', 'Talent', 0],
    ['#/e/jobs', 'briefcase', 'Jobs', APP.newApplicants(u) + APP.waitingForMe()], ['#/community', 'users', 'Community', nq], ['#/e/messages', 'msg', 'Messages', m]
  ];
  return '<nav class="tabbar" aria-label="Main">' + tabs.map(t =>
    '<a class="tab' + (h === t[0] || (t[0] !== '#/c/dashboard' && t[0] !== '#/e/dashboard' && h.indexOf(t[0]) === 0) || (t[0] === '#/c/jobs' && /^#\/c\/(applied|saved|intros)/.test(h)) || (t[0] === '#/e/jobs' && h === '#/e/intros') ? ' active' : '') + '" href="' + t[0] + '">' +
    '<span class="tab-ico">' + APP.icon(t[1], 22) + (t[3] ? '<span class="nav-count">' + (t[3] > 9 ? '9+' : t[3]) + '</span>' : '') + '</span><span class="tab-lbl">' + t[2] + '</span></a>'
  ).join('') + '</nav>';
};

/* Announcement banner (Admin > Announcements). One at a time; closing it is remembered on this device. */
APP.annDismissed = function () { try { return localStorage.getItem('arnour_ann_dismissed') || ''; } catch (e) { return APP._annSeen || ''; } };
APP.bannerHtml = function () {
  const b = APP.banner;
  if (!b || !b.id || !APP.db.session || String(APP.annDismissed()) === String(b.id) || String(APP._annSeen || '') === String(b.id)) return '';
  const link = b.link && /^#\//.test(b.link) ? ' <a class="ann-link" href="' + APP.h(b.link) + '">' + APP.h(b.label || 'Learn more') + ' →</a>' : '';
  return '<div class="ann-banner" role="status"><div class="ann-text"><strong>' + APP.h(b.title) + '</strong>' + (b.body ? ' <span>' + APP.h(b.body) + '</span>' : '') + link + '</div>' +
    '<button type="button" class="ann-x" data-action="ann-dismiss" data-id="' + APP.h(b.id) + '" aria-label="Close this announcement">' + APP.icon('x', 16) + '</button></div>';
};
APP.navbar = function () {
  const s = APP.db.session;
  const u = APP.currentUser();
  if (!s || !u) return '';
  const isC = s.role === 'consultant';
  const name = isC ? APP.consultantFullName(u) : u.name;
  const m = APP.unreadMsgs();
  const n = APP.unreadNotifs();
  const ncount = APP.communityNew();
  const home = isC ? '#/c/dashboard' : '#/e/dashboard';
  const searchTarget = isC ? '#/c/jobs' : '#/e/talent';
  const ph = isC ? 'Search SAP jobs, e.g. S/4HANA FICO' : 'Search SAP talent, e.g. SuccessFactors Recruiting';
  return '<header class="nav">' +
    '<div class="nav-inner">' +
    '<a class="brand" href="' + home + '"><span class="brand-logo">A</span>Arnour</a>' +
    '<form data-form="nav-search" data-target="' + searchTarget + '" class="nav-search" role="search"><span class="nav-search-ico">' + APP.icon('search') + '</span><input name="q" value="' + APP.h(APP.state.navQ || '') + '" placeholder="Search jobs, people, companies, SAP modules…" aria-label="Search Arnour" autocomplete="off"></form>' +
    '<nav class="nav-actions">' +
    (isC
      ? '<a class="nav-link' + (/^#\/c\/(jobs|applied|saved|intros)/.test(location.hash) ? ' active' : '') + '" href="#/c/jobs">' + APP.icon('briefcase', 16) + ' Jobs' + APP.countBadge(APP.newStrongMatches(u) + APP.waitingForMe(), 'New strong matches (75%+), invitations and introductions waiting for your answer') + '</a>'
      : '<a class="nav-link' + (location.hash.indexOf('#/e/talent') === 0 ? ' active' : '') + '" href="#/e/talent">' + APP.icon('search', 16) + ' Talent</a>' +
        '<a class="nav-link' + ((location.hash.indexOf('#/e/jobs') === 0 && location.hash !== '#/e/jobs/new') || location.hash === '#/e/intros' ? ' active' : '') + '" href="#/e/jobs">' + APP.icon('briefcase', 16) + ' My jobs' + APP.countBadge(APP.newApplicants(u) + APP.waitingForMe(), 'New applicants and introductions waiting for your answer') + '</a>') +
    '<a class="nav-link' + (location.hash.indexOf('#/community') === 0 ? ' active' : '') + '" href="#/community">' + APP.icon('users', 16) + ' Community' + (ncount ? '<span class="nav-count" title="New unanswered questions in your SAP areas since your last visit">' + ncount + '</span>' : '') + (u.communitySeen ? '' : '<span class="new-dot" title="New — the community is where SAP people ask and answer"></span>') + (u.communitySeen || u.pointerGone ? '' : '<span class="nav-pointer" id="nav-pointer">New: ask and answer SAP questions</span>') + '</a>' +
    (isC ? '' : '<a class="btn btn-primary btn-sm nav-post" href="#/e/jobs/new">' + APP.icon('plus', 14) + ' Post a job</a>') +
    '<a class="nav-ico nav-search-m" href="#/search" title="Search" aria-label="Search">' + APP.icon('search', 20) + '</a>' +
    '<button class="nav-ico" data-action="go" data-href="' + (isC ? '#/c/messages' : '#/e/messages') + '" title="Messages">' + APP.icon('msg', 20) + (m ? '<span class="badge">' + m + '</span>' : '') + '</button>' +
    '<button class="nav-ico" data-action="toggle-notif" title="Notifications">' + APP.icon('bell', 20) + (n ? '<span class="badge">' + n + '</span>' : '') + '</button>' +
    '<div class="nav-user">' +
    '<button class="avatar ' + APP.avColor(name) + '" data-action="toggle-menu" title="' + APP.h(name) + '">' + APP.h(APP.initials(name)) + (APP.photoUrl(APP.picOf(u)) ? '<img class="av-img" src="' + APP.h(APP.photoUrl(APP.picOf(u))) + '" alt="" decoding="async">' : '') + '</button>' +
    '<div class="menu" id="user-menu">' +
    '<div class="menu-head"><strong>' + APP.h(name) + '</strong><small>' + APP.h(isC ? u.headline : (u.industry || 'Company')) + '</small></div>' +
    '<a class="menu-item" href="' + (isC ? '#/c/profile' : '#/e/company') + '">' + (isC ? 'View my profile' : 'Company profile') + '</a>' +
    (isC
      ? '<a class="menu-item" href="' + (APP.waitingForMe() ? '#/c/intros' : '#/c/applied') + '">My jobs' + (APP.waitingForMe() ? ' <span class="count-pill">' + APP.waitingForMe() + '</span>' : '') + '</a>'
      : '<a class="menu-item" href="' + (APP.pendingIntrosFor() ? '#/e/intros' : '#/e/jobs') + '">My jobs' + ((APP.pendingIntrosFor() + APP.newApplicants(u)) ? ' <span class="count-pill">' + (APP.pendingIntrosFor() + APP.newApplicants(u)) + '</span>' : '') + '</a>') +
    '<button class="menu-item" data-action="sign-out">Sign out</button>' +
    (APP.LIVE && APP.backend && APP.backend.isAdmin ? '<a class="menu-item" href="#/admin">Admin</a>' : '') +
    (APP.LIVE ? '<button class="menu-item" data-action="fb-open">Report a problem</button><a class="menu-item" href="#/account">Account</a>' : '<button class="menu-item danger" data-action="reset-demo">Reset demo data</button>') +
    '</div></div>' +
    '</nav></div>' +
    APP.notifPanelHtml() +
    '</header>' + APP.tabbarHtml();
};

/* the SAP jobs dashboard is its own page; on a file:// practice copy it sits in the folder next to index.html */
APP.dashUrl = function () { return location.protocol === 'file:' ? 'sap-jobs-dashboard/index.html' : '/sap-jobs-dashboard/'; };

APP.pubHeader = function () {
  return '<header class="nav pub">' +
    '<div class="nav-inner pub-inner">' +
    '<a class="brand" href="#/"><span class="brand-logo">A</span>Arnour</a>' +
    '<form data-form="nav-search" class="nav-search" role="search"><span class="nav-search-ico">' + APP.icon('search') + '</span><input name="q" value="' + APP.h(APP.state.navQ || '') + '" placeholder="Search jobs, people, companies, SAP modules…" aria-label="Search Arnour" autocomplete="off"></form>' +
    '<nav class="nav-actions">' +
    '<a class="nav-ico nav-search-m" href="#/search" title="Search" aria-label="Search">' + APP.icon('search', 20) + '</a>' +
    (APP.isAdminSession() ? '<a class="nav-link' + (/^#\/talent(\/|$)/.test(location.hash) ? ' active' : '') + '" href="#/talent">' + APP.icon('search', 16) + ' Talent</a>' : '') +
    '<a class="nav-link' + (location.hash.indexOf('#/jobs') === 0 ? ' active' : '') + '" href="#/jobs">' + APP.icon('briefcase', 16) + ' Jobs</a>' +
    '<a class="nav-link nav-market" href="' + APP.dashUrl() + '">' + APP.icon('chart', 16) + ' Job market</a>' +
    '<a class="nav-link' + (location.hash.indexOf('#/community') === 0 ? ' active' : '') + '" href="#/community">' + APP.icon('users', 16) + ' Community</a>' +
    (APP.LIVE && APP.backend && APP.backend.user
      /* signed in without a profile (an admin, or someone who has not finished sign-up): never offer Sign in / Join */
      ? (APP.backend.isAdmin ? '<a class="nav-ico nav-inbox" href="#/admin/messages" title="Messages from people (Arnour team inbox)" aria-label="Arnour team inbox' + (APP.staffUnread ? ', ' + APP.staffUnread + ' unread' : '') + '">' + APP.icon('msg', 20) + (APP.staffUnread ? '<span class="badge">' + APP.staffUnread + '</span>' : '') + '</a><a class="btn btn-primary" href="#/admin">' + APP.icon('lock', 14) + ' Admin</a>' : '<a class="btn btn-primary" href="' + (APP.backend.metaRole() === 'e' ? '#/onboard-e' : '#/onboard') + '">Finish your profile</a>') +
        '<a class="btn btn-ghost" href="#/account">Account</a><button type="button" class="btn btn-ghost" data-action="sign-out">Sign out</button>'
      : '<a class="btn btn-ghost" href="#/login">Sign in</a>' +
        '<a class="btn btn-primary" href="#/register">Join Arnour</a>') +
    '</nav></div>' +
    '</header>';
};

/* ---------------------------- shared UI bits ---------------------------- */

APP.opt = function (pairs, sel) {
  return pairs.map(p =>
    '<option value="' + APP.h(p[0]) + '"' + (p[0] === sel ? ' selected' : '') + '>' + APP.h(p[1]) + '</option>'
  ).join('');
};

/* Country is required in every form; the city is optional and only makes sense inside a country. */
APP.countryOptions = (sel, noBlank) => (noBlank ? '' : '<option value=""' + (sel ? '' : ' selected') + '>Select a country…</option>') + APP.opt(APP.countries.map(c => [c.id, c.name]).concat(sel && !APP.countries.some(c => c.id === sel) && APP.countriesById[sel] ? [[sel, APP.countriesById[sel].name]] : []), sel);
APP.cityOptions = function (countryId, sel) {
  const cities = ((APP.countriesById[countryId] || {}).cities || []);
  const keep = sel && cities.indexOf(sel) === -1 ? [sel] : []; /* an older saved city that is not in the list stays selectable */
  return '<option value=""' + (sel ? '' : ' selected') + '>' + (countryId ? 'Not specified' : 'Choose a country first') + '</option>' +
    APP.opt(keep.concat(cities).map(x => [x, x]), sel);
};
/* Free-text city input for company / job forms, with the chosen country's cities as suggestions. */
APP.cityInputHtml = function (countryId, city) {
  const cities = ((APP.countriesById[countryId] || {}).cities || []);
  return '<label class="field"><span class="label">City <span class="muted">(optional)</span></span>' +
    '<input name="city" class="input" list="city-list" autocomplete="off" value="' + APP.h(city || '') + '" placeholder="' + (cities[0] ? 'e.g. ' + APP.h(cities[0]) : 'City') + '">' +
    '<datalist id="city-list">' + cities.map(x => '<option value="' + APP.h(x) + '"></option>').join('') + '</datalist></label>';
};
/* visible products, plus the one already chosen even if it was hidden later */
APP.productsPick = function (sel) {
  const l = CATALOG.products.slice();
  if (sel && !l.some(p => p.id === sel) && CAT_INDEX.byId[sel]) l.push(CAT_INDEX.byId[sel]);
  return l;
};
APP.productOptions = (sel) => APP.opt(APP.productsPick(sel).map(p => [p.id, p.name]), sel);

APP.moduleOptions = function (productId, sel, allowAny) {
  const p = CAT_INDEX.byId[productId];
  const list = p ? p.modules.filter(m => !m.hidden || m.id === sel) : [];
  return '<option value="">Module…</option>' +
    (allowAny ? '<option value="*"' + (sel === '*' ? ' selected' : '') + '>Any module (general)</option>' : '') +
    APP.opt(list.map(m => [m.id, m.name]), sel);
};

APP.chipGroup = function (scope, group, options, selected, single) {
  selected = selected || [];
  const isOn = (v) => single ? selected === v : selected.includes(v);
  return options.map(o => {
    const val = typeof o === 'string' ? o : o.id;
    const label = typeof o === 'string' ? o : o.name;
    const on = isOn(val);
    return '<button type="button" class="chip ' + (on ? 'chip-on' : '') + '" data-action="chip" data-scope="' + scope + '" data-group="' + group + '"' + (single ? ' data-single="1"' : '') + ' data-value="' + APP.h(val) + '">' + APP.h(label) + '</button>';
  }).join('');
};

/* Grouped specialty picker — one collapsible panel per practice area (open state survives re-renders), a "Selected (n)" strip on top
   so choices stay visible while panels are closed. Reused by the consultant wizard, profile edit, Find Talent and job posting. */
APP.specialtyChipsHtml = function (scope, selected, group, opts) {
  selected = selected || [];
  opts = opts || {};
  const g = group || 'specialties';
  const sel = (id) => selected.indexOf(id) !== -1;
  const sug = (opts.roles && opts.roles.length) ? APP.specialtiesForRoles(opts.roles) : [];
  const roleMode = sug.length > 0;
  const chip = (val, label, on, title) =>
    '<button type="button" class="chip' + (on ? ' chip-on' : '') + '" aria-pressed="' + (on ? 'true' : 'false') + '"' + (title ? ' title="' + APP.h(title) + '"' : '') +
    ' data-action="chip" data-scope="' + scope + '" data-group="' + g + '" data-value="' + APP.h(val) + '">' + APP.h(label) + '</button>';
  const known = selected.filter(id => APP.SPECIAL_IDX[id] || APP.specialties.some(c => c.id === id));
  const warn = opts.softMax && known.length > opts.softMax
    ? '<span class="spec-warn">' + opts.softMax + ' or fewer reads strongest</span>' : '';
  const strip = '<div class="spec-selected" role="status" aria-live="polite"><span class="spec-selected-label">Selected (' + known.length + (opts.softMax ? ' of ' + opts.softMax : '') + ')</span>' +
    (known.length
      ? known.map(id => chip(id, APP.specialtyName(id) + ' ×', true, 'Remove ' + APP.specialtyLabel(id))).join('')
      : '<span class="muted small">' + (roleMode ? 'None yet. Select what applies below.' : 'None yet. Open an area below and select what applies.') + '</span>') + warn + '</div>';
  const open = APP.state.specOpen || (APP.state.specOpen = {});
  const none = known.length === 0;
  const panels = APP.specialties.map((cat, ci) => {
    const ids = [];
    cat.groups.forEach(gr => gr.items.forEach(it => ids.push(it.id)));
    const n = ids.filter(sel).length;
    const key = scope + ':' + g + ':' + cat.id;
    const isOpen = key in open ? open[key] : (n > 0 || (none && ci === 0 && !roleMode));
    return '<details class="spec-cat" data-spec-key="' + key + '"' + (isOpen ? ' open' : '') + '>' +
      '<summary><span class="spec-cat-name">' + APP.h(cat.name) + '</span>' +
      '<span class="spec-count' + (n ? ' on' : '') + '">' + (n ? n + ' selected' : ids.length + ' options') + '</span></summary>' +
      cat.groups.map(gr =>
        '<div class="spec-group">' + (gr.name ? '<span class="spec-group-name">' + APP.h(gr.name) + '</span>' : '') +
        '<div class="chip-wrap">' + gr.items.map(it => chip(it.id, it.short || it.name, sel(it.id), it.name)).join('') + '</div></div>'
      ).join('') + '</details>';
  }).join('');
  if (!roleMode) return strip + panels;
  /* Role-aware: the role's own specialties first; the full grouped list sits behind "Add other specialties". */
  const outside = known.filter(id => sug.indexOf(id) === -1).length;
  const mkey = scope + ':' + g + ':more';
  const mOpen = mkey in open ? open[mkey] : false;
  const suggested = '<div class="spec-suggest"><span class="spec-group-name">' + (opts.sugLabel || ('Suggested for your job' + (opts.roles.length > 1 ? 's' : ''))) + '</span>' +
    '<div class="chip-wrap">' + sug.map(id => { const it = APP.SPECIAL_IDX[id]; return chip(id, it.short || it.name, sel(id), it.name); }).join('') + '</div></div>';
  return strip + suggested +
    '<details class="spec-more" data-spec-key="' + mkey + '"' + (mOpen ? ' open' : '') + '><summary>Add other specialties' + (outside ? ' <span class="spec-count on">' + outside + ' selected</span>' : '') + '</summary>' + panels + '</details>';
};

/* Select rows for "skill pairs" (product + module + count) */
APP.skillRowsHtml = function (target, skills, withMin, withCert) {
  return (skills || []).map((k, i) =>
    '<div class="skill-row' + (withCert ? ' with-cert' : '') + (withMin ? ' with-or' : '') + '" data-skill-row="' + i + '" data-target="' + target + '">' +
    '<select data-skill-field="productId">' + APP.productOptions(k.productId) + '</select>' +
    '<select data-skill-field="moduleId">' + APP.moduleOptions(k.productId, k.moduleId, withMin) + '</select>' +
    (withMin
      ? '<input type="number" inputmode="numeric" class="narrow" min="0" max="99" data-skill-field="minProjects" value="' + Number(k.minProjects || 0) + '" title="Minimum projects" placeholder="min">'
      : '<input type="number" inputmode="numeric" class="narrow" min="0" max="99" data-skill-field="projects" value="' + Number(k.projects || 0) + '" title="Projects done" placeholder="×">') +
    (withMin ? (i === 0
      ? '<span class="skill-or skill-or-off" title="Add a second requirement to make it an alternative">—</span>'
      : '<label class="skill-or" title="Tick if this is an alternative to the row above — either one is enough"><input type="checkbox" data-skill-field="orPrev"' + (k.orPrev ? ' checked' : '') + '> or</label>') : '') +
    (withCert ? '<label class="skill-cert" title="SAP certified in this module (shown to recruiters)"><input type="checkbox" data-skill-field="certified"' + (k.certified ? ' checked' : '') + '></label>' : '') +
    '<button type="button" class="icon-btn" data-action="rm-skill" data-idx="' + i + '" data-target="' + target + '" title="Remove">' + APP.icon('x', 15) + '</button>' +
    '</div>'
  ).join('') +
  '<p class="muted small" style="margin-top:4px">Pick a product first — the module list updates to that product’s modules. Switch products and any module that exists in both is kept.</p>';
};


/* ---------------------------- job post: requirement rows, summary, wizard helpers ---------------------------- */
/* ---- module chips (shared by job requirement cards and professional skill cards) ---- */
APP.moduleChipsHtml = function (pid, selected, attrs, qKey, allowAny, showSearch) {
  const mods = (CAT_INDEX.byId[pid] ? CAT_INDEX.byId[pid].modules : []).filter(m => !m.hidden || selected.indexOf(m.id) !== -1);
  const q = ((APP.state.modQ || {})[qKey] || '').toLowerCase();
  const one = function (id, name, title) {
    const on = selected.indexOf(id) !== -1;
    const hide = q && !on && (name + ' ' + title).toLowerCase().indexOf(q) === -1;
    return '<button type="button" class="mchip' + (on ? ' on' : '') + '" data-action="mod-toggle" ' + attrs + ' data-mid="' + APP.h(id) + '" aria-pressed="' + (on ? 'true' : 'false') + '" title="' + APP.h(title) + '"' + (hide ? ' hidden' : '') + '>' + (on ? APP.icon('check', 12) + ' ' : '') + APP.h(name) + '</button>';
  };
  return '<div class="mod-wrap">' +
    ((allowAny || showSearch) && mods.length > 12 ? '<input type="search" class="input mod-q" data-mod-q="' + APP.h(qKey) + '" value="' + APP.h((APP.state.modQ || {})[qKey] || '') + '" placeholder="Filter ' + mods.length + ' modules…" aria-label="Filter modules">' : '') +
    '<div class="chip-wrap mod-chips">' +
    (allowAny ? one('*', 'Product only', 'Product only: no specific module needed') : '') +
    mods.map(m => one(m.id, APP.moduleShort(m.name), m.name)).join('') +
    '</div></div>';
};
/* run a skills mutation safely: harvest the DOM first (indexes still match), mutate, then stop the next render re-harvesting a stale DOM */
APP.skillMutate = function (el, fn) {
  const f = el && el.closest ? el.closest('form[data-form]') : null;
  APP.syncFormsToDrafts([]);
  fn();
  if (f) APP._formSyncSkip = [f.dataset.form];
  APP.renderKeep();
};

/* ---- job requirement cards: one card = one product + one or more modules (any one is enough) ---- */
/* Small ⓘ button: the explanation opens in a bubble on click (keeps forms free of grey helper text). `html` must be trusted markup. */
APP.hintHtml = function (html) {
  return '<span class="hint-wrap"><button type="button" class="hint-i" data-action="hint-toggle" aria-label="More information" aria-expanded="false">i</button><span class="hint-pop" role="note">' + html + '</span></span>';
};
if (typeof document !== 'undefined' && document.addEventListener) document.addEventListener('click', function (e) {
  const t = e && e.target; if (!t || !t.closest) return;
  if (t.closest('.hint-wrap')) return;
  document.querySelectorAll('.hint-wrap.open').forEach(w => { w.classList.remove('open'); const b = w.querySelector('.hint-i'); if (b) b.setAttribute('aria-expanded', 'false'); });
});
APP.jobReqNormalize = function (rows) {
  /* required rows first, nice-to-have rows after (the form shows them in two boxes); each box starts a fresh requirement */
  if (rows.some(r => r.nice) && rows.some(r => !r.nice)) {
    const ordered = rows.filter(r => !r.nice).concat(rows.filter(r => r.nice));
    if (ordered.some((r, i) => r !== rows[i])) rows.splice(0, rows.length, ...ordered);
  }
  let mx = 0; rows.forEach(r => { if (r.cid != null && r.cid > mx) mx = r.cid; });
  rows.forEach(function (r, i) {
    if (r.cid != null) return;
    const prev = rows[i - 1];
    if (i > 0 && r.orPrev && prev && prev.productId === r.productId) r.cid = prev.cid; /* legacy: same-product "or" rows read as one card */
    else r.cid = ++mx;
    if (r.cid == null) r.cid = ++mx;
  });
  if (rows[0]) rows[0].orPrev = false;
  const fn = rows.findIndex(r => r.nice); if (fn > 0) rows[fn].orPrev = false;
  return rows;
};
APP.jobReqCards = function (rows) {
  APP.jobReqNormalize(rows);
  const cards = [];
  rows.forEach(function (r, i) {
    const last = cards[cards.length - 1];
    if (last && rows[i - 1].cid === r.cid) last.end = i; else cards.push({ start: i, end: i, cid: r.cid });
  });
  return cards.map(c => ({ start: c.start, end: c.end, cid: c.cid, rows: rows.slice(c.start, c.end + 1), productId: rows[c.start].productId, alt: c.start > 0 && !!rows[c.start].orPrev, all: c.end > c.start && !(c.start > 0 && rows[c.start].orPrev) && !rows[c.start + 1].orPrev, min: rows[c.start].minProjects || 0 }));
};
APP.jobReqRowsHtml = function (rows, box) {
  rows = rows || [];
  const nice = box === 'nice';
  const bad = (APP.state.jobErr && APP.state.jobErr.rows) || [];
  const all = APP.jobReqCards(rows);
  const cards = all.filter(c => !!rows[c.start].nice === nice);
  const nMust = all.filter(c => !rows[c.start].nice && !c.alt).length;
  let g = 0;
  return cards.map(function (c, ci) {
    if (!c.alt) g++;
    const sel = c.rows.map(r => r.moduleId).filter(Boolean);
    const err = bad.some(i => i >= c.start && i <= c.end);
    const join = ci === 0 ? '' :
      '<div class="req-join" role="group" aria-label="How this relates to the requirement above">' +
      '<button type="button" class="seg' + (c.alt ? '' : ' on') + '" data-action="req-mode" data-idx="' + c.start + '" data-mode="and" aria-pressed="' + (c.alt ? 'false' : 'true') + '">And also</button>' +
      '<button type="button" class="seg' + (c.alt ? ' on' : '') + '" data-action="req-mode" data-idx="' + c.start + '" data-mode="or" aria-pressed="' + (c.alt ? 'true' : 'false') + '">Or instead</button></div>';
    const shut = !!(APP.state.reqShut && APP.state.reqShut[c.cid]) && sel.length > 0 && !err;
    if (shut) {
      const mods = sel.filter(m => m !== '*').map(m => APP.moduleShort(APP.skillName(c.productId, m))).join(', ');
      return join + '<div class="req-card req-compact' + (c.alt ? ' is-alt' : '') + '" data-req-card="' + c.cid + '"><div class="req-card-h"><span class="req-n">' + (c.alt ? 'Alternative' : (nice ? 'Nice to have ' : 'Requirement ') + g) + '</span>' +
        '<span class="rc-sum"><b>' + APP.h(APP.productShort(c.productId)) + '</b>' + (mods ? ' · ' + APP.h(mods) : '') + (c.min ? ' · ' + c.min + '+ projects' : '') + '</span>' +
        '<button type="button" class="link" data-action="req-shut" data-cid="' + c.cid + '" data-open="1">Edit</button>' +
        (!c.alt && (nice || nMust > 1) ? '<button type="button" class="link req-move" data-action="req-nice" data-idx="' + c.start + '">' + (nice ? '↑ Must have' : '↓ Nice to have') + '</button>' : '') +
        ((nice || cards.length > 1) ? '<button type="button" class="icon-btn" data-action="req-rm" data-idx="' + c.start + '" title="Remove this requirement" aria-label="Remove this requirement">' + APP.icon('x', 15) + '</button>' : '') + '</div></div>';
    }
    return join +
      '<div class="req-card' + (c.alt ? ' is-alt' : '') + (err ? ' has-err' : '') + '" data-req-card="' + c.cid + '">' +
      '<div class="req-card-h"><span class="req-n">' + (c.alt ? 'Alternative' : (nice ? 'Nice to have ' : 'Requirement ') + g) + '</span>' +
      ((nice || cards.length > 1) ? '<button type="button" class="icon-btn" data-action="req-rm" data-idx="' + c.start + '" title="Remove this requirement" aria-label="Remove this requirement">' + APP.icon('x', 15) + '</button>' : '') + '</div>' +
      '<div class="req-fields">' +
      '<label class="field"><span class="label">SAP product</span><select class="input" data-prod-sel data-target="jobNew" data-idx="' + c.start + '">' + APP.productOptions(c.productId) + '</select></label>' +
      (APP.rtCounts(APP.jobNewDraft && APP.jobNewDraft.roleType) || !(APP.jobNewDraft && APP.jobNewDraft.roleType) ? '<label class="field req-min"><span class="label">Min. projects <span class="muted">(optional)</span></span><input type="number" inputmode="numeric" min="0" max="99" class="input" data-req-min data-idx="' + c.start + '" value="' + (c.min ? Number(c.min) : '') + '" placeholder="Any"></label>' : '') +
      '</div>' +
      '<div class="field"><span class="label">Modules <span class="muted">— tick one or more</span></span>' +
      APP.moduleChipsHtml(c.productId, sel, 'data-target="jobNew" data-idx="' + c.start + '"', 'jobNew:' + c.cid, APP.rtProductLevel(APP.jobNewDraft && APP.jobNewDraft.roleType), true) + '</div>' +
      (c.rows.length > 1 && !c.alt ?
        '<div class="req-anyall" role="group" aria-label="How many of these modules the professional needs">' +
        '<span class="muted small">The professional needs</span>' +
        '<span class="req-join"><button type="button" class="seg' + (c.all ? '' : ' on') + '" data-action="req-all" data-idx="' + c.start + '" data-mode="any" aria-pressed="' + (c.all ? 'false' : 'true') + '">Any one of these</button>' +
        '<button type="button" class="seg' + (c.all ? ' on' : '') + '" data-action="req-all" data-idx="' + c.start + '" data-mode="all" aria-pressed="' + (c.all ? 'true' : 'false') + '">All of these</button></span></div>' : '') +
      ((!c.alt && (nice || nMust > 1)) || sel.length ? '<div class="req-foot">' +
        (!c.alt && (nice || nMust > 1) ? '<button type="button" class="link req-move" data-action="req-nice" data-idx="' + c.start + '">' + (nice ? '↑ Move to Must have' : '↓ Move to Nice to have') + '</button>' : '<span></span>') +
        (sel.length ? '<button type="button" class="btn btn-outline btn-sm" data-action="req-shut" data-cid="' + c.cid + '">Done</button>' : '') + '</div>' : '') +
      '</div>';
  }).join('');
};
/* ---- professional skills: one card per product, tick modules, then projects + certified per module ---- */
APP.skillCardsHtml = function (target, skills, mode) {
  skills = skills || [];
  mode = mode || 'full';
  if (mode === 'products') return APP.productChipsHtml(target, skills);
  const real = (k) => k.moduleId && k.moduleId !== '*';
  const order = []; skills.forEach(k => { if (k.productId && order.indexOf(k.productId) === -1) order.push(k.productId); });
  const unused = CATALOG.products.filter(p => order.indexOf(p.id) === -1);
  let nMods = 0;
  const dT = target === 'wizC' ? (APP.wizC && APP.wizC.data) : APP.profileDraft;
  const leadT = APP.modulesOptional(dT); /* modules optional: leadership, and every primary role except Functional */
  const strictT = leadT && !APP.isLeadRole(dT); /* Technical, Support, Key user: matched on exact modules */
  const cards = order.map(function (pid) {
    const idxs = []; skills.forEach((k, i) => { if (k.productId === pid) idxs.push(i); });
    const sel = idxs.filter(i => real(skills[i])).map(i => skills[i].moduleId); nMods += sel.length;
    const opts = APP.opt(APP.productsPick(pid).filter(p => p.id === pid || order.indexOf(p.id) === -1).map(p => [p.id, p.name]), pid);
    const lines = mode === 'modules' ? '' : idxs.filter(i => real(skills[i])).map(function (i) {
      const k = skills[i]; const m = (CAT_INDEX.byId[pid] ? CAT_INDEX.byId[pid].modules : []).find(x => x.id === k.moduleId);
      const nm = m ? APP.moduleFull(m.name) : k.moduleId, n = Number(k.projects || 0);
      return '<div class="skill-row mod-line mod-card' + (k.certified ? ' is-cert' : '') + '" data-skill-row="' + i + '" data-target="' + target + '">' +
        '<span class="ml-n" title="' + APP.h(m ? m.name : k.moduleId) + '">' + APP.h(nm) + '</span>' +
        '<button type="button" class="cert-sw' + (k.certified ? ' on' : '') + '" data-action="cert-toggle" data-target="' + target + '" data-pid="' + APP.h(pid) + '" data-mid="' + APP.h(k.moduleId) + '" aria-pressed="' + (k.certified ? 'true' : 'false') + '">' + APP.icon(k.certified ? 'check' : 'plus', 13) + ' ' + (k.certified ? 'SAP-certified' : 'Certified?') + '</button>' +
        '<div class="ml-step" role="group" aria-label="Projects delivered in ' + APP.h(nm) + '">' +
        '<button type="button" class="step-b" data-action="proj-step" data-d="-1" data-target="' + target + '" data-i="' + i + '" aria-label="One project less"' + (n <= 0 ? ' disabled' : '') + '>&minus;</button>' +
        '<input type="number" inputmode="numeric" min="0" max="99" class="step-n" data-skill-field="projects" value="' + n + '" aria-label="Number of projects">' +
        '<button type="button" class="step-b" data-action="proj-step" data-d="1" data-target="' + target + '" data-i="' + i + '" aria-label="One project more"' + (n >= 99 ? ' disabled' : '') + '>+</button>' +
        '</div></div>';
    }).join('');
    const certChips = sel.map(function (mid) {
      const k = skills.find(x => x.productId === pid && x.moduleId === mid) || {};
      const m = (CAT_INDEX.byId[pid] ? CAT_INDEX.byId[pid].modules : []).find(x => x.id === mid);
      return '<button type="button" class="mchip cert-chip' + (k.certified ? ' on' : '') + '" data-action="cert-toggle" data-target="' + target + '" data-pid="' + APP.h(pid) + '" data-mid="' + APP.h(mid) + '" aria-pressed="' + (k.certified ? 'true' : 'false') + '" title="' + APP.h(m ? m.name : mid) + '">' + (k.certified ? APP.icon('check', 12) + ' ' : '') + APP.h(m ? APP.moduleShort(m.name) : mid) + '</button>';
    }).join('');
    return '<div class="prod-card" data-prod="' + APP.h(pid) + '">' +
      '<div class="req-card-h"><label class="field prod-sel"><span class="label">SAP product</span><select class="input" data-prod-sel data-target="' + target + '" data-pid="' + APP.h(pid) + '">' + opts + '</select></label>' +
      '<button type="button" class="icon-btn" data-action="prod-rm" data-target="' + target + '" data-pid="' + APP.h(pid) + '" title="Remove this product" aria-label="Remove this product">' + APP.icon('x', 15) + '</button></div>' +
      '<div class="field"><span class="label">Modules ' + (mode === 'modules' ? 'you work with' : 'you\'ve delivered') + ' <span class="muted">(' + (leadT ? 'optional, choose any' : 'choose one or more') + ')</span>' + (strictT ? APP.hintHtml('Without modules you match only jobs that ask for the product alone. Jobs that name specific modules need you to tick them.') : '') + '</span>' +
      APP.moduleChipsHtml(pid, sel, 'data-target="' + target + '" data-pid="' + APP.h(pid) + '"', target + ':' + pid, false) + '</div>' +
      (lines ? '<div class="mod-lines"><div class="mod-lines-h">Projects delivered and SAP certification, per module' + (mode === 'optional' ? ' <span class="muted">(project numbers optional)</span>' : '') + '</div>' + lines + '</div>' : '') +
      (sel.length && !lines ? '<div class="cert-box"><div class="mod-lines-h"><b>SAP certification</b> <span class="muted">(optional)</span> <span class="muted small">— select the modules you\'re certified in</span></div><div class="chip-wrap">' + certChips + '</div></div>' : '') +
      '</div>';
  }).join('');
  const emptyCard = order.length ? '' :
    '<div class="prod-card prod-empty"><div class="req-card-h"><label class="field prod-sel"><span class="label">SAP product</span><select class="input" data-prod-sel data-target="' + target + '" data-pid="">' +
    '<option value="">Choose your SAP product…</option>' + APP.opt(CATALOG.products.map(p => [p.id, p.name]), '') + '</select></label></div>' +
    '<p class="muted small prod-empty-h">Pick a product to see its modules.</p></div>';
  return '<div class="prod-cards">' + cards + emptyCard + '</div>' +
    (unused.length && (nMods || (leadT && order.length)) ? '<div class="prod-add-box"><button type="button" class="prod-add-card" data-action="prod-add" data-target="' + target + '"><span class="pa-ico">' + APP.icon('plus', 18) + '</span><span class="pa-t"><b>Add another SAP product</b><small>e.g. BTP, SuccessFactors, Ariba</small></span></button></div>' : '') +
    (nMods ? '<p class="muted small prod-count">' + nMods + ' module' + (nMods === 1 ? '' : 's') + ' across ' + order.length + ' product' + (order.length === 1 ? '' : 's') + '</p>' : '');
};
/* Products only (Basis, Project / Delivery Manager, Junior): tick the SAP products you work with — no modules, no counts. */
APP.productChipsHtml = function (target, skills) {
  skills = skills || [];
  const on = (pid) => skills.some(k => k.productId === pid && k.moduleId);
  const chips = CATALOG.products.map(p =>
    '<button type="button" class="chip' + (on(p.id) ? ' chip-on' : '') + '" aria-pressed="' + (on(p.id) ? 'true' : 'false') + '" data-action="prod-chip" data-target="' + target + '" data-pid="' + APP.h(p.id) + '">' + APP.h(p.name) + '</button>'
  ).join('');
  const certs = skills.map((k, i) => ({ k: k, i: i })).filter(x => x.k.moduleId && x.k.productId).map(x =>
    '<div class="skill-row mod-line" data-skill-row="' + x.i + '" data-target="' + target + '"><span class="ml-n">' + APP.h(APP.productShort(x.k.productId)) + (x.k.moduleId !== '*' ? ' · ' + APP.h(APP.moduleShort(APP.skillName(x.k.productId, x.k.moduleId))) : '') + '</span>' +
    '<label class="ml-c"><input type="checkbox" data-skill-field="certified"' + (x.k.certified ? ' checked' : '') + '> <span>SAP-certified</span></label></div>'
  ).join('');
  return '<div class="chip-wrap">' + chips + '</div>' +
    (certs ? '<div class="mod-lines"><div class="mod-lines-h muted small">Are you SAP-certified?</div>' + certs + '</div>' : '');
};
APP.jobPreviewObj = function (d, co) {
  const rows = (d.requires || []).filter(r => r.productId && (r.moduleId || APP.rtProductLevel(d.roleType))).map(r => Object.assign({}, r, { moduleId: r.moduleId || '*' }));
  return Object.assign({}, d, { requires: rows, id: 'preview', companyId: (co && co.id) || (APP.db.session && APP.db.session.companyId), applicants: [], invited: [], postedTs: Date.now(), status: 'open', title: d.title || 'Untitled job' });
};
APP.jobMatchCount = function (d) {
  const job = APP.jobPreviewObj(d);
  if (!job.requires.length) return null;
  let n = 0;
  try {
    for (const c of Object.values(APP.db.consultants)) if (APP.jobVisibleToConsultant(c, job) && APP.matchScore(c, job) >= 50) n++;
  } catch (e) { return null; }
  return n;
};
APP.jobReqSummary = function (d, short) {
  const groups = APP.reqGroups(d);
  if (!groups.length) return short ? '' : '<p class="field-hint req-sum">Pick a product and module to see who matches.</p>';
  const part = function (g) {
    const byP = []; g.forEach(r => { let b = byP.find(x => x.p === r.productId); if (!b) { b = { p: r.productId, r: [] }; byP.push(b); } b.r.push(r); });
    return byP.map(b => {
      const any = b.r.some(r => r.moduleId === '*');
      const mods = any ? '' : b.r.map(r => APP.h(APP.moduleShort(APP.skillName(r.productId, r.moduleId)))).join(' or ');
      const min = Math.max.apply(null, b.r.map(r => +r.minProjects || 0));
      return '<b>' + APP.h(APP.productShort(b.p)) + (mods ? ' · ' + mods : '') + '</b>' + (min ? ' (' + min + '+ projects)' : '');
    }).join(' or ');
  };
  const txt = groups.map(part).join(' <span class="and-w">and</span> ');
  const niceG = APP.reqGroups(d, 'nice');
  const niceTxt = niceG.length ? ' <span class="muted">Nice to have: ' + niceG.map(part).join(', ') + '.</span>' : '';
  const n = APP.jobMatchCount(d);
  const cnt = n == null ? '' : n === 0
    ? '<span class="rs-warn">No strong matches yet</span> — try fewer modules, or add an alternative.'
    : '<b>' + n + '</b> professional' + (n === 1 ? '' : 's') + ' on Arnour already look like a good fit (50%+ match).';
  return short
    ? '<p class="muted small">' + cnt + '</p>'
    : '<div class="req-sum">' + APP.icon('spark', 14) + '<div><p>Looking for ' + txt + '.' + niceTxt + '</p><p class="muted small">' + cnt + '</p></div></div>';
};
/* every role type except Functional: a product alone is a valid requirement ("product only") */
APP.jobRowsAnyModule = function (d) {
  if (!d || !APP.rtProductLevel(d.roleType)) return d;
  (d.requires || []).forEach(r => { if (r.productId && !r.moduleId) r.moduleId = '*'; });
  return d;
};
APP.jobStepErrors = function (d, step) {
  const e = {};
  APP.jobRowsAnyModule(d);
  if (step === 1) {
    if (!String(d.title || '').trim()) e.title = 'Add a job title';
    if (!APP.roleTypeById[d.roleType]) e.roleType = 'Choose the type of role — it decides how professionals are ranked';
    if (!d.country) e.country = 'Select the country for this job';
    if (APP.jobTypes.indexOf(d.employmentType) === -1) e.employmentType = 'Choose the type: Full-time, Contract or Freelance';
    if (!d.confidential && d.applyUrl && String(d.applyUrl).trim() && !APP.safeApplyUrl(d)) e.applyUrl = 'Enter a full link such as https://careers.yourcompany.com/job/123';
    if (APP.SHOW_RATES && d.rateMin && d.rateMax && +d.rateMin > +d.rateMax) e.pay = 'Pay minimum should be lower than the maximum';
  }
  if (step === 2) {
    const rows = d.requires || [];
    if (!rows.some(r => r.productId && r.moduleId && !r.nice)) { e.req = 'Pick a SAP product and a module for at least one requirement'; e.rows = rows.map((r, i) => i); }
    else {
      const half = []; rows.forEach((r, i) => { if ((r.productId && !r.moduleId) || (!r.productId && r.moduleId)) half.push(i); });
      if (half.length) { e.req = 'Finish or remove the requirement with no module selected'; e.rows = half; }
      else if (d.roleType === 'functional') { /* Functional roles are matched on exact modules: a product alone is not enough */
        const star = []; rows.forEach((r, i) => { if (r.productId && r.moduleId === '*') star.push(i); });
        if (star.length) {
          const names = star.map(i => APP.productShort(rows[i].productId)).filter((x, i, a) => a.indexOf(x) === i);
          e.req = 'Pick at least one module for ' + names.join(', ') + ': a Functional job needs a module, not just the product'; e.rows = star;
        }
      }
    }
  }
  return e;
};
/* what a draft is called: the company calls it a draft; a professional who applied sees "On hold" */
APP.draftWord = function () { return APP.db.session && APP.db.session.role === 'consultant' ? 'On hold' : 'Draft'; };
APP.jobGoStep = function (n) {
  const d = APP.jobNewDraft;
  if (!d || d.editId) return;
  APP.syncFormsToDrafts([]);
  const cur = APP.state.jobStep || 1;
  n = Math.min(3, Math.max(1, n));
  if (n > cur) {
    for (let s = cur; s < n; s++) {
      const er = APP.jobStepErrors(d, s);
      if (Object.keys(er).length) { APP.state.jobStep = s; APP.state.jobErr = er; APP.render(); APP.jobFocusError(); return false; }
    }
  }
  APP.state.jobErr = null; APP.state.jobStep = n;
  APP.render();
  window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  const h = document.querySelector('.job-wizard .jw-step:not([hidden]) input:not([type=hidden]), .job-wizard .jw-step:not([hidden]) select');
  if (h && n < 3) h.focus({ preventScroll: true });
  return true;
};
/* Edit role: show the section a problem is in (the form keeps every section, so nothing typed is lost) */
APP.jobEditJump = function (id) {
  const d = APP.jobNewDraft;
  if (!d || !d.editId || APP.state.jobEditSec === id) return;
  APP.syncFormsToDrafts([]);
  APP.state.jobEditSec = id;
  APP.render();
};
APP.jobFocusError = function () {
  const el = document.querySelector('.job-wizard [aria-invalid="true"], .job-wizard .has-err select, .job-wizard select[name="country"]');
  const first = document.querySelector('.job-wizard .field-error');
  if (first && first.scrollIntoView) first.scrollIntoView({ block: 'center', behavior: 'instant' });
  if (el && APP.state.jobErr) { if (APP.state.jobErr.title) { const t = document.querySelector('.job-wizard [name="title"]'); if (t) t.focus({ preventScroll: true }); } else if (APP.state.jobErr.country) { const c = document.querySelector('.job-wizard [name="country"]'); if (c) c.focus({ preventScroll: true }); } else if (el.focus) el.focus({ preventScroll: true }); }
};
APP.jobSummaryRefresh = function () {
  const d = APP.jobNewDraft; if (!d) return;
  const a = document.getElementById('req-summary'); if (a) a.innerHTML = APP.jobReqSummary(d);
  const b = document.getElementById('req-summary-2'); if (b) b.innerHTML = APP.jobReqSummary(d, true);
};

/* ---------------------------- routing ---------------------------- */

APP.views = {};

APP.routes = [
  { re: /^#?\/?$/, view: 'landing', auth: null },
  { re: /^#\/home$/, view: 'landing', auth: null },
  { re: /^#\/welcome$/, view: 'welcome', auth: null },
  { re: /^#\/login$/, view: 'login', auth: null },
  { re: /^#\/register(?:\/([ce]))?$/, view: 'register', auth: null },
  { re: /^#\/forgot$/, view: 'forgot', auth: null },
  { re: /^#\/reset$/, view: 'reset', auth: null },
  { re: /^#\/check-email$/, view: 'check-email', auth: null },
  { re: /^#\/account$/, view: 'account', auth: null },
  { re: /^#\/start$/, view: 'start', auth: null },
  { re: /^#\/search(?:\?.*)?$/, view: 'search', auth: null },
  { re: /^#\/unsubscribe(?:\?.*)?$/, view: 'unsubscribe', auth: null },
  { re: /^#\/suspended$/, view: 'suspended', auth: null },
  { re: /^#\/admin(?:\/([a-z]+)(?:\/(.+))?)?$/, view: 'admin', auth: null },
  { re: /^#\/terms$/, view: 'terms', auth: null },
  { re: /^#\/privacy$/, view: 'privacy', auth: null },
  { re: /^#\/onboard$/, view: 'wiz-c', auth: null },
  { re: /^#\/onboard-e$/, view: 'wiz-e', auth: null },
  { re: /^#\/community$/, view: 'community', auth: null },
  { re: /^#\/community\/q\/([A-Za-z0-9-]+)$/, view: 'community-q', auth: null },
  { re: /^#\/community\/a\/([A-Za-z0-9-]+)$/, view: 'community-a', auth: null },
  { re: /^#\/community\/ask$/, view: 'community-ask', auth: null },
  { re: /^#\/community\/people$/, view: 'community-people', auth: null },
  { re: /^#\/community\/share$/, view: 'community-share', auth: null },
  { re: /^#\/jobs$/, view: 'jobs', auth: null },
  { re: /^#\/job\/([A-Za-z0-9-]+)$/, view: 'job-detail', auth: null },
  { re: /^#\/talent$/, view: 'a-talent', auth: 'admin' },
  { re: /^#\/talent\/([A-Za-z0-9-]+)$/, view: 'talent-public', auth: null },
  { re: /^#\/company\/([A-Za-z0-9-]+)$/, view: 'company-public', auth: null },
  { re: /^#\/c\/dashboard$/, view: 'c-dash', auth: 'consultant' },
  { re: /^#\/c\/profile$/, view: 'c-profile', auth: 'consultant' },
  { re: /^#\/c\/jobs$/, view: 'c-jobs', auth: 'consultant' },
  { re: /^#\/c\/saved$/, view: 'c-saved', auth: 'consultant' },
  { re: /^#\/c\/applied$/, view: 'c-saved', auth: 'consultant' },
  { re: /^#\/c\/intros$/, view: 'c-saved', auth: 'consultant' },
  { re: /^#\/c\/preview$/, view: 'c-preview', auth: 'consultant' },
  { re: /^#\/e\/intros$/, view: 'e-jobs', auth: 'employer' },
  { re: /^#\/c\/messages$/, view: 'c-msgs', auth: 'consultant' },
  { re: /^#\/c\/messages\/(.+)$/, view: 'c-msg', auth: 'consultant' },
  { re: /^#\/e\/dashboard$/, view: 'e-dash', auth: 'employer' },
  { re: /^#\/e\/company$/, view: 'e-company', auth: 'employer' },
  { re: /^#\/e\/talent$/, view: 'e-talent', auth: 'employer' },
  { re: /^#\/e\/talent\/(.+)$/, view: 'e-talent-detail', auth: 'employer' },
  { re: /^#\/e\/jobs$/, view: 'e-jobs', auth: 'employer' },
  { re: /^#\/e\/jobs\/new$/, view: 'e-job-new', auth: 'employer' },
  { re: /^#\/e\/jobs\/([^/]+)\/edit$/, view: 'e-job-edit', auth: 'employer' },
  { re: /^#\/e\/jobs\/(.+)$/, view: 'e-job-detail', auth: 'employer' },
  { re: /^#\/e\/messages$/, view: 'e-msgs', auth: 'employer' },
  { re: /^#\/e\/messages\/(.+)$/, view: 'e-msg', auth: 'employer' }
];

APP.parseRoute = function () {
  const hash = location.hash || '#/';
  for (const r of APP.routes) {
    const m = hash.match(r.re);
    if (m) return { view: r.view, auth: r.auth, p: m.slice(1) };
  }
  return { view: 'notfound', auth: null, p: [] };
};

/* ---------------------------- access control ----------------------------
   Who may open which page. 'public' pages need nothing; 'any' needs a signed-in person; the rest need that exact role.
   This is the user-facing gate. The database enforces the same rules again on every call (row rules + admin checks),
   so hiding a page here never replaces those. */
APP.ROUTE_ROLE = { admin: 'admin', account: 'any', start: 'any' };
APP.routeRole = function (route) { return APP.ROUTE_ROLE[route.view] || route.auth || 'public'; };
APP.isAdminSession = function () { return !!(APP.backend && APP.backend.isAdmin); }; /* the flag is set only after the database confirms it, and cleared on sign-out */
APP.homeFor = function (s) { return s && s.role === 'consultant' ? '#/c/dashboard' : '#/e/dashboard'; };
/* null = allowed, otherwise { to, msg, remember } */
APP.canAccessRoute = function (route) {
  const need = APP.routeRole(route);
  if (need === 'public') return null;
  const s = APP.db.session, signedIn = !!(s || (APP.backend && APP.backend.user) || APP.isAdminSession());
  if (!signedIn) return { to: '#/login', remember: true, msg: 'Please sign in to continue.' };
  if (need === 'admin') return APP.isAdminSession() ? null : { to: s ? APP.homeFor(s) : '#/', msg: 'That page is for administrators.' };
  if (need === 'any' || !s) return null; /* signed in without a finished profile: the sign-up flow decides */
  if (s.role !== need) return { to: APP.homeFor(s), msg: need === 'employer' ? 'That page is for companies. Here is your dashboard.' : 'That page is for professionals. Here is your dashboard.' };
  if (route.view === 'e-job-edit' || route.view === 'e-job-detail') {
    const j = APP.db.jobs && APP.db.jobs[route.p[0]];
    if (j && j.companyId !== s.companyId) return { to: '#/e/jobs', msg: 'That job belongs to another company.' };
  }
  return null;
};
/* action guards: the first line of every privileged click / form handler (see APP.guardAction) */
APP.requireRole = function (roles) {
  roles = [].concat(roles);
  const s = APP.db.session, role = APP.isAdminSession() ? 'admin' : (s ? s.role : null);
  if (role && roles.indexOf(role) !== -1) return true;
  APP.toast(role ? 'You do not have permission to do that.' : 'Please sign in to continue.');
  return false;
};
APP.requireOwner = function (kind, id) {
  const s = APP.db.session;
  if (!s) { APP.toast('Please sign in to continue.'); return false; }
  if (kind === 'job') {
    const j = APP.db.jobs && APP.db.jobs[id];
    if (!j) return true; /* not loaded here: the handler stops, and the database decides */
    if (j.companyId === s.companyId) return true;
  } else return true;
  APP.toast('That belongs to another account.');
  return false;
};
APP.ACTION_RULES = {
  employer: ['job-post', 'job-draft', 'job-publish', 'job-delete', 'close-job', 'reopen-job', 'job-status', 'job-duplicate', 'invite', 'app-stage', 'company-edit', 'co-edit-on', 'co-edit-off'],
  /* cert-toggle is shared by professionals' and SI/Partners' skill cards, so it has no role rule */
  consultant: ['apply', 'withdraw', 'attach-cv', 'send-cv', 'clear-cv', 'cv-clear', 'profile-edit', 'cert-add', 'cert-check', 'cert-remove', 'cert-prompt-go', 'cert-prompt-off'],
  ownJob: { 'job-publish': 'id', 'job-delete': 'id', 'close-job': 'id', 'reopen-job': 'id', 'job-status': 'id', 'job-duplicate': 'id', 'invite': 'jid', 'app-stage': 'jid' }
};
APP.guardAction = function (name, d) {
  if (!name) return true;
  d = d || {};
  if (name.indexOf('adm-') === 0) return APP.requireRole('admin');
  const R = APP.ACTION_RULES, s = APP.db.session;
  const only = R.employer.indexOf(name) !== -1 ? 'employer' : R.consultant.indexOf(name) !== -1 ? 'consultant' : '';
  /* a signed-out visitor falls through: those handlers send them to sign in. Someone signed in as the wrong role is stopped here. */
  if (only && (s || APP.isAdminSession()) && !APP.requireRole(only)) return false;
  if (R.ownJob[name] && s && !APP.requireOwner('job', d[R.ownJob[name]])) return false;
  return true;
};

/* leave a form (Edit role, Post a role) for `target`: the form must not stay in the browser history, so Back never returns to it.
   Back to the page we came from when that is the target; otherwise replace the form's entry. */
APP.goAfterForm = function (path) {
  const target = path.startsWith('#') ? path : '#' + path;
  const st = APP._nav || [], ok = APP._navOk || [];
  if (location.hash === target) { APP.render(); return; }
  if (st.length > 1 && st[st.length - 2] === target && ok[st.length - 2] !== false && window.history.length > 1) { window.history.back(); return; }
  try { location.replace(location.pathname + location.search + target); } catch (e) { location.hash = target; }
};
APP.go = function (path) {
  const target = path.startsWith('#') ? path : '#' + path;
  if (location.hash === target) APP.render();
  else location.hash = target;
};

/* ---------------------------- DOM → draft sync ----------------------------
   Typed values live in the DOM until written back. Any action that triggers a
   re-render (chips, buttons, navigation) must first harvest the open forms into
   their drafts, or whatever the user typed is silently lost on the rebuild. */

APP.formDraftTarget = function (f) {
  const name = f.dataset.form;
  switch (name) {
    case 'wiz-c': return APP.wizC ? APP.wizC.data : null;
    case 'wiz-e': return APP.wizE ? APP.wizE.data : null;
    case 'profile-edit':
    case 'company-edit': return APP.profileDraft;
    case 'msg-edit': return APP.state.editMsg;
    case 'job-post': return APP.jobNewDraft;
    case 'talent-search':
    case 'talent-q': return APP.state.talentFilters;
    case 'job-filters':
    case 'job-q': return APP.state.jobFilters;
    case 'community-filters': return APP.state.communityFilters;
    case 'people-filters': return APP.state.peopleFilters;
    case 'nav-search':
      return { set q(v) { APP.state.navQ = v; } };
    case 'search-filters': return APP.state.searchF;
    case 'chat':
      if (f.dataset.convId) {
        if (!APP.chatDraft[f.dataset.convId]) APP.chatDraft[f.dataset.convId] = {};
        return APP.chatDraft[f.dataset.convId];
      }
      return null;
    case 'community-ask': return APP.commAskDraft;
    case 'community-share': return APP.commShareDraft;
    case 'community-comment':
      if (f.dataset.aid) {
        if (!APP.commCmtDraft[f.dataset.aid]) APP.commCmtDraft[f.dataset.aid] = {};
        return APP.commCmtDraft[f.dataset.aid];
      }
      return null;
    case 'community-answer':
      if (f.dataset.qid) {
        if (!APP.commAnsDraft[f.dataset.qid]) APP.commAnsDraft[f.dataset.qid] = {};
        return APP.commAnsDraft[f.dataset.qid];
      }
      return null;
    default: return null;
  }
};

APP.syncFormsToDrafts = function (skip) {
  if (typeof document === 'undefined' || !document.getElementById) return;
  const app = document.getElementById('app');
  if (!app) return;
  const forms = app.querySelectorAll('form[data-form]');
  Array.prototype.forEach.call(forms, function (f) {
    if (skip && skip.indexOf(f.dataset.form) !== -1) return;
    const target = APP.formDraftTarget(f);
    if (!target) return;
    /* named fields (file inputs carry no name and are set in their change handler) */
    const els = f.querySelectorAll('input[name], select[name], textarea[name]');
    Array.prototype.forEach.call(els, function (el) {
      const n = el.name;
      if (!n || el.type === 'file') return;
      if (el.type === 'range' && el.hasAttribute('data-wizard-years')) return; /* live-synced to the hidden yearsExp input */
      if (el.type === 'hidden' && el.hasAttribute('data-chip-echo')) return; /* chip-driven: the click already updated the draft; re-harvesting the stale DOM value would silently revert the selection */
      if (el.type === 'checkbox') { target[n] = el.checked; return; }
      if (el.type === 'radio') { if (el.checked) target[n] = el.value; return; }
      if (el.type === 'number' || el.type === 'range') { target[n] = el.value === '' ? '' : Number(el.value); return; }
      target[n] = el.value; /* text, hidden, textarea, select, … */
    });
    /* skill rows (product / module / count) — resolve the array key per scope */
    const key = APP.scopeSkillKey(target);
    if (!Array.isArray(target[key])) return;
    const rows = f.querySelectorAll('.skill-row');
    Array.prototype.forEach.call(rows, function (row) {
      const k = target[key][+row.dataset.skillRow];
      if (!k) return;
      const pid = row.querySelector('[data-skill-field="productId"]');
      const mid = row.querySelector('[data-skill-field="moduleId"]');
      const num = row.querySelector('input[data-skill-field="projects"], input[data-skill-field="minProjects"]');
      if (pid) k.productId = pid.value;
      if (mid) k.moduleId = mid.value;
      if (num) {
        const v = num.value === '' ? 0 : Number(num.value);
        if (num.dataset.skillField === 'projects') k.projects = v; else k.minProjects = v;
      }
      const cert = row.querySelector('input[data-skill-field="certified"]');
      if (cert) k.certified = cert.checked;
      const orp = row.querySelector('input[data-skill-field="orPrev"]');
      if (orp) k.orPrev = orp.checked;
    });
    if (key === 'requires') {
      Array.prototype.forEach.call(f.querySelectorAll('input[data-req-min]'), function (el) {
        const c = APP.jobReqCards(target.requires).find(x => x.start === +el.dataset.idx);
        if (c) { const v = el.value === '' ? 0 : Number(el.value); c.rows.forEach(r => { r.minProjects = v; }); }
      });
    }
  });
};

APP.pageTitle = function (view) {
  const T = { landing: 'Arnour — SAP Jobs in the Middle East, Matched by Module', welcome: 'SAP jobs matched to your modules', login: 'Sign in', register: 'Join Arnour', forgot: 'Reset your password', reset: 'Choose a new password', 'check-email': 'Check your email', account: 'Account',
    community: 'Community', 'community-q': 'Question', 'community-a': 'Article', 'community-ask': 'Ask a question', 'community-share': 'Share an article', 'community-people': 'People', jobs: 'Open SAP jobs', 'job-detail': 'Job', 'talent-public': 'Professional profile', 'company-public': 'Company',
    'wiz-c': 'Create your profile', 'wiz-e': 'Create your company profile', 'c-dash': 'Home', 'c-profile': 'My profile', 'c-jobs': 'Jobs', 'c-saved': 'My jobs', 'c-preview': 'Profile preview', 'c-msgs': 'Messages', 'c-msg': 'Messages',
    'e-dash': 'Home', 'e-company': 'Company profile', 'e-talent': 'Talent', 'a-talent': 'Talent', 'e-talent-detail': 'Talent', 'e-jobs': 'My jobs', 'e-job-new': 'Post a job', 'e-job-edit': 'Edit job', 'e-job-detail': 'Job', 'e-msgs': 'Messages', 'e-msg': 'Messages', terms: 'Terms of Use', privacy: 'Privacy Policy', admin: 'Admin', suspended: 'Account suspended' };
  const t = T[view];
  return !t ? 'Arnour' : (view === 'landing' ? t : t + ' — Arnour');
};
APP.render = function () {
  const skip = APP._formSyncSkip;
  APP._formSyncSkip = [];
  APP.syncFormsToDrafts(skip);
  const route = APP.parseRoute();
  /* redirects replace the current history entry, so the Back button never bounces */
  const redirect = (h) => { try { history.replaceState(null, '', location.pathname + location.search + h); } catch (e) { location.hash = h; } APP.render(); };
  const home = (ss) => ss.role === 'consultant' ? '#/c/dashboard' : '#/e/dashboard';
  if (APP.LIVE && APP.backend && APP.backend.guard) {
    const gh = APP.backend.guard(route);
    if (gh && gh !== location.hash) { redirect(gh); return; }
  }
  /* a signed-in person opening the bare address lands on their own page; #/home is the public page */
  if (route.view === 'landing' && !/^#\/home/.test(location.hash)) {
    const ls = APP.db.session;
    if (ls) { redirect(home(ls)); return; }
    if (APP.LIVE && APP.backend && APP.backend.user && APP.backend.isAdmin) { redirect('#/admin'); return; }
  }
  /* one central gate: nothing below this line runs (no view is built) unless this person may open the page */
  {
    const acc = APP.canAccessRoute(route);
    if (acc) {
      if (acc.remember) APP.state.afterAuth = location.hash; /* come back here after signing in */
      redirect(acc.to);
      setTimeout(() => APP.toast(acc.msg), 300);
      return;
    }
  }
  document.title = APP.pageTitle(route.view);
  /* one-time markers for discoverability: visiting the community retires the nav "new" dot */
  if (location.hash.indexOf('#/community') === 0 && APP.db.session) {
    const su = APP.currentUser();
    if (su && !su.communitySeen) { su.communitySeen = true; APP.save(); }
  }
  /* header counts reset when the user opens the page they point to */
  if (APP.db.session) {
    const hu = APP.currentUser(), hh = location.hash;
    if (hu && APP.db.session.role === 'consultant' && hh.indexOf('#/c/jobs') === 0) {
      if (APP._shownHash !== hh) APP.state.jobsPrevSeen = hu.jobsSeenTs || 0; /* remember what was new when the page was opened */
      hu.jobsSeenTs = Date.now(); APP.save();
    }
    if (hu && hh.indexOf('#/community') === 0 && (!hu.commSeenTs || Date.now() - hu.commSeenTs > 5000)) { hu.commSeenTs = Date.now(); APP.save(); }
    const hm = hh.match(/^#\/e\/jobs\/(?!new)([^/?]+)/);
    if (hu && APP.db.session.role === 'employer' && hm && APP.db.jobs[hm[1]]) {
      hu.seenApplicants = hu.seenApplicants || {};
      hu.seenApplicants[hm[1]] = (APP.db.jobs[hm[1]].applicants || []).length; APP.save();
    }
  }
  /* in-app history: lets "Back" return to the page the person came from, at the same scroll position */
  let navBackY = null;
  {
    const hh = location.hash || '#/', st = APP._nav || (APP._nav = []), ok = APP._navOk || (APP._navOk = []);
    if (st[st.length - 1] !== hh) {
      if (st.length > 1 && st[st.length - 2] === hh) {
        /* a real browser Back keeps the stack and the browser history in step; opening an earlier page again by a link does not (the browser added a new entry), so browser-Back from here must not be trusted */
        const viaBack = !!(history.state && history.state.nv); /* an entry the browser already had carries our mark; a new one does not */
        st.pop(); ok.length = st.length; if (!viaBack && st.length > 1) ok[st.length - 2] = false;
        navBackY = (APP._scrollMem || {})[hh] || 0;
      }
      else { st.push(hh); ok.length = st.length - 1; ok[st.length - 2] = true; if (st.length > 60) { st.shift(); ok.shift(); } }
    }
  }
  try { if (!history.state) history.replaceState({ nv: 1 }, ''); } catch (e) { } /* mark this history entry, so a later visit to it can be told from a new one */
  const view = APP.views[route.view] || APP.views.landing;
  const body = view({ p: route.p });
  const noChrome = ['landing', 'login', 'register', 'forgot', 'reset', 'check-email', 'wiz-c', 'wiz-e', 'notfound', 'admin', 'suspended'];
  const bare = route.view === 'admin';
  const chrome = bare ? '' : (route.auth === 'admin' && !APP.db.session) ? APP.pubHeader() /* the admin has no member session: show the public top bar, never an empty one */ : route.auth || (APP.db.session && (noChrome.indexOf(route.view) < 0 || route.view === 'notfound')) ? APP.navbar() : APP.pubHeader();
  const footer = route.auth || bare ? '' : APP.footerHtml();
  const keepY = navBackY != null ? navBackY : bare && APP._lastRoute === location.hash.split('?')[0] ? window.scrollY : 0;
  const tfOld = document.getElementById('tf-panel'), tfTop = tfOld && APP.state.tfMobile ? tfOld.scrollTop : 0; /* the filter sheet scrolls by itself */
  document.getElementById('app').innerHTML =
    chrome + (bare || chrome.indexOf('class="nav"') < 0 ? '' : APP.bannerHtml()) + '<main class="main" id="main">' + body + '</main>' + footer;
  if (tfTop) { const tfNew = document.getElementById('tf-panel'); if (tfNew) tfNew.scrollTop = tfTop; }
  APP.a11yPass();
  APP._shownHash = location.hash;
  APP.captureEditBase();
  window.scrollTo(0, keepY);
  if (navBackY) setTimeout(function () { window.scrollTo(0, navBackY); }, 0); /* after images and fonts settle */
  { /* fade the page in on navigation only — not on in-page re-renders (chips, sort) */
    const key = location.hash.split('?')[0];
    const m = document.getElementById('main');
    if (m && key !== APP._lastRoute) m.classList.add('page-in');
    APP._lastRoute = key;
  }
  if (APP._skel) { APP._skel = false; APP.showSkeleton('#tf-results', 3, 160); }
  if (route.view === 'c-msg' || route.view === 'e-msg') {
    const sc = document.querySelector('.chat-scroll');
    if (sc) sc.scrollTop = sc.scrollHeight;
  }
  document.querySelectorAll('.menu.open, .notif-panel.open').forEach(el => el.classList.remove('open'));
};

/* Accessibility pass: runs after every render. Adds names to icon-only controls and roles to dialogs. */
APP.a11yPass = function () {
  const root = document.getElementById('app');
  if (!root) return;
  root.querySelectorAll('button[title], a[title]').forEach(el => {
    if (!el.hasAttribute('aria-label') && !el.textContent.trim().replace(/\d+/g, '')) el.setAttribute('aria-label', el.getAttribute('title'));
  });
  root.querySelectorAll('.brand-logo').forEach(el => { if (el.textContent.trim().length === 1) el.setAttribute('aria-hidden', 'true'); });
  root.querySelectorAll('.modal').forEach(el => {
    el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true');
    const h = el.querySelector('h1, h2, h3');
    if (h) { if (!h.id) h.id = 'modal-title'; el.setAttribute('aria-labelledby', h.id); }
  });
  const t = document.getElementById('toasts');
  if (t) { t.setAttribute('role', 'status'); t.setAttribute('aria-live', 'polite'); }
  root.querySelectorAll('input:not([type=hidden]):not([type=checkbox]):not([type=radio]), select, textarea').forEach(el => {
    if (el.getAttribute('aria-label') || el.closest('label') || (el.id && root.querySelector('label[for="' + el.id + '"]'))) return;
    let name = el.getAttribute('placeholder') || '';
    if (!name && el.tagName === 'SELECT' && el.options.length) name = el.options[0].text.replace(/…$/, '') || el.name;
    el.setAttribute('aria-label', name || el.name || 'Field');
  });
  root.querySelectorAll('select[name=module]').forEach(el => { if (!el.getAttribute('aria-label') || el.getAttribute('aria-label') === 'Module') el.setAttribute('aria-label', 'SAP module'); });
  root.querySelectorAll('.nav-link').forEach(el => { if (!el.getAttribute('aria-label')) el.setAttribute('aria-label', el.textContent.trim()); });
  const n = root.querySelector('.nav'); if (n) n.setAttribute('role', 'navigation');
};

APP.rateHtml = function (c) {
  return c && +c.dailyRate > 0
    ? APP.h(c.currency || 'USD') + ' ' + Number(c.dailyRate).toLocaleString() + '<small>' + APP.periodSuffix(c.ratePeriod) + '</small>'
    : 'Rate on request';
};

APP.footerHtml = function () {
  return '<footer class="site-footer"><div class="site-footer-inner">' +
    '<span class="brand sm"><span class="brand-logo" aria-hidden="true">A</span>Arnour</span>' +
    '<nav aria-label="Footer">' + (APP.db.session ? '<a href="#/home">Home page</a>' : '') + '<a href="#/jobs">Open jobs</a><a href="#/community">Community</a><a href="#/login">Sign in</a><a href="#/register">Join</a><a href="mailto:contact@arnour.com">Contact</a>' + (APP.LIVE ? '<a href="#" data-action="fb-open">Report a problem</a>' : '') + '</nav>' +
    '<small>Prototype for customer validation — all companies, profiles and jobs shown are sample data.</small>' +
    '</div></footer>';
};

/* Re-render after an in-page interaction (chip, add/remove row) without jumping to the top or dropping keyboard focus */
/* Filter sheet (phones, tablets). fromButton: closed with the close or Show button, so go back one history step if we added one. */
APP.closeFilterSheet = function (fromButton) {
  if (fromButton && APP._tfPushed) { APP._tfPushed = false; APP._tfBack = true; history.back(); return; }
  APP._tfPushed = false;
  if (!APP.state.tfMobile) return;
  APP.state.tfMobile = false;
  APP.renderKeep('.tf-mobile-btn');
  const bar = document.querySelector('.results-bar');
  if (bar && bar.getBoundingClientRect().top < 0) window.scrollTo({ top: bar.getBoundingClientRect().top + window.scrollY - 60, left: 0, behavior: 'instant' });
};
window.addEventListener('popstate', function () {
  if (APP._tfBack) { APP._tfBack = false; APP._tfPushed = false; APP.closeFilterSheet(false); return; }
  if (APP.state.tfMobile) { APP._tfPushed = false; APP.closeFilterSheet(false); }
});
document.addEventListener('keydown', function (e) {
  if (e.key === 'Escape' && APP.state && APP.state.tfMobile && !document.querySelector('#dlg-root .dlg-back, #dlg-root .modal')) APP.closeFilterSheet(true);
});

APP.renderKeep = function (focusSel) {
  const y = window.scrollY;
  APP.render();
  window.scrollTo({ top: y, left: 0, behavior: 'instant' });
  if (focusSel) { const el = document.querySelector(focusSel); if (el) el.focus({ preventScroll: true }); }
};

/* ---------- editing: clear Cancel / Save, and no silent loss of unsaved edits ---------- */
/* Profile edit: the form is split into sections; this lists them with a done mark each and the overall completeness. */
APP.profileSections = function (d, rp) {
  const has = (v) => !!(v && String(v).trim());
  const lead = APP.isLeadRole(d);
  const skills = (d.skills || []).filter(k => k.productId && k.moduleId);
  const spec = (d.specialties || []).length + (Array.isArray(d.otherSkills) ? d.otherSkills.length : (has(d.otherSkills) ? 1 : 0));
  const list = [
    { id: 'basics', label: 'Basics', ok: has(d.firstName) && has(d.lastName) && has(d.headline) && !!d.roleType && !!d.country && (d.languages || []).length > 0, hint: 'Name, job, country, languages', req: true },
    { id: 'privacy', label: 'Privacy', ok: true, hint: d.anon ? 'Name hidden until you accept' : 'Name visible', req: false },
    { id: 'experience', label: 'Experience', ok: +d.yearsExp > 0 && has(d.availability), hint: 'Years, availability, industries', req: true },
    { id: 'skills', label: 'SAP skills', ok: skills.length > 0, hint: skills.length ? skills.length + ' skill' + (skills.length === 1 ? '' : 's') : 'Add your products and modules', req: true },
    { id: 'specialties', label: 'Specialties', ok: spec > 0, hint: spec ? spec + ' chosen' : (lead ? 'Pick what you are known for' : 'Optional'), req: lead },
    { id: 'about', label: 'About & CV', ok: has(d.summary), hint: 'Summary, LinkedIn, CV', req: true }
  ];
  if (lead) { const a = list.findIndex(x => x.id === 'skills'), b = list.findIndex(x => x.id === 'specialties'); const t = list[a]; list[a] = list[b]; list[b] = t; } /* people who lead start with their specialties */
  const need = list.filter(x => x.req), done = need.filter(x => x.ok).length;
  list.pct = need.length ? Math.round(done * 100 / need.length) : 100;
  return list;
};
/* ------------------------------ save now, finish later ------------------------------ */
/* A profile is "ready" for matching once it has at least one SAP skill. Until then the person sees the Example match card
   and a "Finish your profile" prompt instead of match percentages, and companies see "Profile in progress". */
APP.profileReady = function (c) { return !!c && (c.skills || []).some(k => k && k.productId && k.moduleId); };
APP.WIZ_POS = { 1: 'about', 7: 'privacy', 2: 'experience', 3: 'skills', 4: 'specialties', 5: 'rate', 6: 'finish' };
APP.wizPos = (step) => APP.WIZ_POS[step] || '';

/* Build the profile from the wizard answers and save it. `later` = the person pressed "Save and finish later": whatever is
   missing gets a plain default and the SAP skills may be empty. */
APP.wizFinishC = function (d, later) {
  d.yearsExp = Math.max(1, +d.yearsExp || 1);
  if (!d.availability) d.availability = APP.availability[0];
  if (!d.level) d.level = APP.roleProfile(d).lvl ? 'Mid' : (d.roleType === 'junior' ? 'Junior' : APP.levelFromYears(d.yearsExp));
  const c = Object.assign({}, d);
  c.id = 'c' + Date.now();
  delete c._rtFor;
  if (!(c.programs > 0)) delete c.programs;
  c.skills = (APP.needsModules(d) ? (d.skills || []).filter(APP.isRealSkill) : (d.skills || []).filter(k => k.productId && k.moduleId)).map(k => ({ productId: k.productId, moduleId: k.moduleId, projects: +k.projects || 0, certified: !!k.certified }));
  c.industries = d.industries || [];
  c.workPrefs = (Array.isArray(d.workPrefs) ? d.workPrefs : APP.tagList(d.workPrefs)).filter(Boolean);
  c.specialties = (Array.isArray(d.specialties) ? d.specialties : APP.tagList(d.specialties)).filter(Boolean);
  c.otherSkills = APP.tagList(d.otherSkills);
  c.otherTools = APP.tagList(d.otherTools);
  c.savedJobIds = [];
  const note = later && !APP.profileReady(c) ? 'Profile saved. Add your SAP skills any time to see your matches.' : '';
  if (APP.LIVE) { APP.backend.finishWizard('consultant', c, note); return; }
  APP.db.consultants[c.id] = c;
  APP.addNotif(c.id, 'job', 'Welcome to Arnour — your smart job feed is ready', '#/c/jobs');
  APP.login('consultant', c.id);
  APP.signupCommunityNotif(c.id);
  APP.wizC = null;
  APP.save();
  { const back = APP.state.afterAuth || ''; APP.state.afterAuth = ''; APP.go(back || '#/c/dashboard'); }
  APP.toast(note || (c.anon ? 'Welcome to Arnour — your identity is private 🔒' : 'Welcome to Arnour, ' + c.firstName + ' 🎉'));
};

/* the small grey pill that replaces the match percentage on role cards while the profile has no SAP skills */
APP.matchLockedHtml = function () {
  return '<button type="button" class="match match-locked" data-action="finish-profile" data-where="card" data-sec="skills" title="Add your SAP skills to see how well you match each job" aria-label="Add your SAP skills to see your match">Add skills to see match</button>';
};

/* "Finish your profile" box with the Example match card: dashboard, roles list and role page of a profile without SAP skills */
APP.finishProfileHtml = function (c, where) {
  const rp = APP.roleProfile(c), secs = APP.profileSections(c, rp);
  const pct = secs.pct, sk = secs.find(x => x.id === 'skills');
  const sec = sk && !sk.ok ? 'skills' : ((secs.find(x => x.req && !x.ok) || secs[0]).id);
  const lead = APP.isLeadRole(c);
  return '<div class="card finish-card" data-where="' + APP.h(where) + '">' +
    '<div class="finish-top"><div class="finish-txt">' +
    '<h2>Finish your profile to see your matches</h2>' +
    '<p class="muted">Your profile is saved. Add your ' + (lead ? 'SAP landscape' : 'SAP products and modules') + ' and every job gets a match % from your real experience, with what fits and what to check. This is what it will look like:</p>' +
    '<div class="finish-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + pct + '" aria-label="Profile complete"><span style="width:' + Math.max(4, pct) + '%"></span></div>' +
    '<p class="muted small finish-pct">' + pct + '% of your profile is complete</p>' +
    '<button type="button" class="btn btn-primary" data-action="finish-profile" data-where="' + APP.h(where) + '" data-sec="' + sec + '">' + APP.icon('spark', 15) + ' Add my SAP skills</button>' +
    '</div>' + APP.exampleMatchCardHtml() + '</div></div>';
};
APP.peJump = function (id) { APP.state.profileSec = id; APP.render(); };
APP.editBarHtml = function (title, formId) {
  return '<div class="edit-bar"><h2 class="page-title">' + APP.h(title) + '</h2><div class="edit-bar-acts">' +
    '<button type="button" class="btn btn-outline btn-sm" data-action="edit-cancel">Cancel</button>' +
    (formId ? '<button type="submit" form="' + formId + '" class="btn btn-primary btn-sm">' + APP.icon('check', 14) + ' Save changes</button>' : '') + '</div></div>';
};
APP.editFootHtml = function () {
  return '<div class="publish-bar edit-foot"><button type="button" class="btn btn-outline" data-action="edit-cancel">Cancel</button>' +
    '<button type="submit" class="btn btn-primary">' + APP.icon('check', 15) + ' Save changes</button></div>';
};
/* what is being edited on a page, if anything */
APP.editInfo = function (hash) {
  const h = hash || location.hash || '#/', st = APP.state;
  if (/^#\/c\/profile$/.test(h) && st.profileEdit && APP.profileDraft) return { draft: APP.profileDraft, what: 'your profile', exit: null, off: function () { st.profileEdit = false; APP.profileDraft = null; } };
  if (/^#\/e\/company$/.test(h) && st.coEdit && APP.profileDraft) return { draft: APP.profileDraft, what: 'your company profile', exit: null, off: function () { st.coEdit = false; APP.profileDraft = null; } };
  let m = h.match(/^#\/e\/jobs\/([^/]+)\/edit$/);
  if (m && APP.jobNewDraft && APP.jobNewDraft.editId === m[1]) return { draft: APP.jobNewDraft, what: 'this job', exit: '#/e/jobs/' + m[1], off: function () { APP.jobNewDraft = null; } };
  if (/^#\/e\/jobs\/new$/.test(h) && APP.jobNewDraft && !APP.jobNewDraft.editId) return { draft: APP.jobNewDraft, what: 'this new job', exit: '#/e/jobs', off: function () { APP.jobNewDraft = null; st.jobStep = 1; } };
  return null;
};
APP._editBase = null;
APP.captureEditBase = function () {
  const info = APP.editInfo();
  if (!info) { APP._editBase = null; return; }
  if (APP._editBase && APP._editBase.obj === info.draft) return;
  APP.syncFormsToDrafts();
  APP._editBase = { obj: info.draft, json: JSON.stringify(info.draft) };
};
APP.editDirty = function (hash) {
  const info = APP.editInfo(hash);
  if (!info || !APP._editBase || APP._editBase.obj !== info.draft) return false;
  APP.syncFormsToDrafts();
  return JSON.stringify(info.draft) !== APP._editBase.json;
};
APP.discardDialog = function (info, then) {
  APP.openDialog({
    title: 'Discard your changes?',
    sub: 'Your unsaved changes to ' + APP.h(info.what) + ' will be lost.',
    confirmLabel: 'Discard', cancelLabel: 'Keep editing', danger: true,
    onConfirm: function () { info.off(); APP._editBase = null; then(); }
  });
};
/* runs before the normal hashchange handling; true = navigation was held back */
APP.editNavGuard = function () {
  const to = location.hash, from = APP._shownHash;
  if (APP._editLeaving || !from || from === to || !APP.editDirty(from)) { APP._shownHash = to; return false; }
  const info = APP.editInfo(from);
  try { history.replaceState(null, '', location.pathname + location.search + from); } catch (e) { return false; }
  APP.discardDialog(info, function () { APP._editLeaving = true; location.hash = to; setTimeout(function () { APP._editLeaving = false; }, 0); });
  return true;
};
window.addEventListener('beforeunload', function (e) { try { if (APP.editDirty()) { e.preventDefault(); e.returnValue = ''; } } catch (x) { } });

APP.start = function () {
  APP.load();
  APP.applyEntrySearch();
  window.addEventListener('hashchange', () => { if (APP.editNavGuard()) return; APP.state.tfMobile = false; APP._tfPushed = false; APP.closeMatchDrawer(true); APP.closeDialog(true); APP.render(); });
  APP.bindGlobal();
  APP.render();
};

/* ---------------------------- global event handling ---------------------------- */

/* ---------- navigation: "Back to …" that returns where the person came from ---------- */
APP._navSkip = /^#\/(login|register|forgot|reset|check-email|onboard|unsubscribe)|\/edit$|^#\/e\/jobs\/new$/;
APP.navPrev = function () {
  const st = APP._nav || [];
  const cur = st[st.length - 1];
  for (let i = st.length - 2; i >= 0; i--) { if (st[i] !== cur && !APP._navSkip.test(st[i])) return { hash: st[i], direct: i === st.length - 2 && (APP._navOk || [])[i] !== false }; }
  return null;
};
APP.navLabel = function (hash) {
  const cut = (t) => { t = String(t || '').trim(); return t.length > 34 ? t.slice(0, 32) + '…' : t; };
  let m;
  if ((m = hash.match(/^#\/(?:job|e\/jobs)\/([^/?]+)$/)) && m[1] !== 'new') { const j = APP.job(m[1]); return j ? cut(j.title) : 'the job'; }
  if ((m = hash.match(/^#\/(?:talent|e\/talent)\/([^/?]+)$/))) { const c = APP.consultant(m[1]); return c ? cut(APP.consultantFullName(c)) : 'the profile'; }
  if ((m = hash.match(/^#\/company\/([^/?]+)$/))) { const co = APP.company(m[1]); return co && !co._anon ? cut(co.name) : 'the company page'; }
  if ((m = hash.match(/^#\/community\/q\/([^/?]+)$/))) { const q = (APP.db.questions || {})[m[1]]; return q ? cut(q.title) : 'the question'; }
  if ((m = hash.match(/^#\/community\/a\/([^/?]+)$/))) { const a = (APP.db.articles || {})[m[1]]; return a ? cut(a.title) : 'the article'; }
  if (/^#\/[ce]\/messages/.test(hash)) return 'Messages';
  if ((m = hash.match(/^#\/search\?q=([^&]*)/))) { const sq = decodeURIComponent(m[1] || '').trim(); return sq ? 'results for “' + cut(sq) + '”' : 'search'; }
  const map = [[/^#\/community\/people/, 'People'], [/^#\/community/, 'Community'], [/^#\/c\/jobs/, 'your job search'], [/^#\/c\/(saved)/, 'My jobs'],
    [/^#\/c\/applied/, 'your applications'], [/^#\/c\/intros/, 'Introductions'], [/^#\/c\/profile/, 'My profile'], [/^#\/c\/dashboard|^#\/e\/dashboard|^#\/?$|^#\/home/, 'Home'],
    [/^#\/e\/talent/, 'Talent search'], [/^#\/e\/jobs/, 'My jobs'], [/^#\/e\/intros/, 'Introductions'], [/^#\/e\/company/, 'Company profile'], [/^#\/jobs/, 'Open jobs'],
    [/^#\/account/, 'Account'], [/^#\/admin/, 'Admin']];
  for (const x of map) if (x[0].test(hash)) return x[1];
  return 'the previous page';
};
/* the "←" link at the top of a page: back to where you came from, or to the page's natural parent */
APP.crumbHtml = function (fallbackHref, fallbackLabel, extra) {
  const pv = APP.navPrev();
  const inner = pv
    ? '<a class="link" href="' + APP.h(pv.hash) + '" data-action="nav-back" data-href="' + APP.h(pv.hash) + '"' + (pv.direct ? ' data-direct="1"' : '') + '>← Back to ' + APP.h(APP.navLabel(pv.hash)) + '</a>'
    : '<a class="link" href="' + APP.h(fallbackHref) + '">← ' + APP.h(fallbackLabel) + '</a>';
  return '<div class="crumb">' + inner + (extra || '') + '</div>';
};
/* scroll positions per page, so going back lands on the same spot */
(function () {
  if (typeof window === 'undefined') return;
  let tk = false;
  window.addEventListener('scroll', function () {
    if (tk) return; tk = true;
    requestAnimationFrame(function () { tk = false; (APP._scrollMem || (APP._scrollMem = {}))[location.hash || '#/'] = window.scrollY; });
  }, { passive: true });
})();

APP.bindGlobal = function () {
  /* remember which optional sections of a form the user opened (toggle does not bubble, so capture it) */
  document.addEventListener('toggle', (e) => {
    const t = e.target;
    if (t && t.dataset && t.dataset.det) { APP.state.jobDet = APP.state.jobDet || {}; APP.state.jobDet[t.dataset.det] = t.open; }
  }, true);
  document.addEventListener('click', (e) => {
    APP.retirePointer();
    if (e.target.closest('.rt-list')) { const l = document.querySelector('.rt-list.rt-error'); if (l) l.classList.remove('rt-error'); const er = document.getElementById('rt-err'); if (er) er.remove(); }
    const t = e.target.closest('[data-action]');
    if (t) APP.onClick(t, e);
    /* whole cards open their page; links, buttons and form fields inside keep their own job */
    else {
      const cardEl = e.target.closest('[data-card-href]');
      if (cardEl && !e.target.closest('a, button, input, select, textarea, label, summary, details') && !(window.getSelection && String(window.getSelection()).length)) APP.go(cardEl.dataset.cardHref);
    }
    /* close menus on outside click */
    if (!e.target.closest('.nav-user') && !e.target.closest('.notif-panel') && !e.target.closest('[data-action="toggle-notif"]')) {
      document.querySelectorAll('.menu.open, .notif-panel.open').forEach(el => el.classList.remove('open'));
    }
  });

  document.addEventListener('toggle', (e) => {
    const el = e.target;
    if (el && el.matches && el.matches('details[data-spec-key]')) (APP.state.specOpen || (APP.state.specOpen = {}))[el.dataset.specKey] = el.open;
  }, true);

  document.addEventListener('submit', (e) => {
    const f = e.target;
    if (!(f instanceof HTMLFormElement) || !f.dataset.form) return;
    e.preventDefault();
    APP.onSubmit(f);
  });

  const clearJobErr = (e) => {
    const t = e.target;
    if (!t || !t.name || !t.closest || !t.closest('.job-wizard') || !APP.state.jobErr) return;
    const k = t.name === 'rateMin' || t.name === 'rateMax' ? 'pay' : t.name;
    const er = document.querySelector('.job-wizard .field-error[data-for="' + k + '"]');
    if (er) er.remove();
    t.removeAttribute('aria-invalid');
    delete APP.state.jobErr[k];
  };
  document.addEventListener('input', function (e) {
    const q = e.target && e.target.getAttribute && e.target.getAttribute('data-mod-q');
    if (q == null) return;
    APP.state.modQ = APP.state.modQ || {};
    APP.state.modQ[q] = e.target.value;
    const v = e.target.value.toLowerCase();
    Array.prototype.forEach.call(e.target.closest('.mod-wrap').querySelectorAll('.mchip'), function (c) {
      const on = c.classList.contains('on');
      c.hidden = !!v && !on && ((c.textContent + ' ' + (c.title || '')).toLowerCase().indexOf(v) === -1);
    });
  });
  document.addEventListener('change', function (e) {
    const t = e.target;
    if (!t || !t.getAttribute) return;
    if (t.hasAttribute('data-prod-sel')) {
      const scope = APP.getScope(t.dataset.target);
      if (!scope) return;
      const key = APP.scopeSkillKey(scope);
      const rows = scope[key];
      if (!Array.isArray(rows)) return;
      APP.skillMutate(t, function () {
        const np = CAT_INDEX.byId[t.value]; const ids = np ? np.modules.map(m => m.id) : [];
        const fix = function (r) { r.productId = t.value; if (r.moduleId && r.moduleId !== '*' && ids.indexOf(r.moduleId) === -1) r.moduleId = ''; };
        if (key === 'requires') {
          const c = APP.jobReqCards(rows).find(x => x.start === +t.dataset.idx);
          if (!c) return;
          const wasAll = !!c.all;
          c.rows.forEach(fix);
          /* keep one row per distinct module; blank rows collapse into one placeholder */
          const seen = {}; let keepBlank = false;
          for (let i = c.end; i >= c.start; i--) {
            const r = rows[i];
            if (!r.moduleId) { if (keepBlank) { rows.splice(i, 1); } keepBlank = true; }
            else if (seen[r.moduleId]) rows.splice(i, 1); else seen[r.moduleId] = true;
          }
          const left = APP.jobReqCards(rows).find(x => x.cid === c.cid);
          if (left && left.rows.length > 1) { const blank = left.rows.findIndex(r => !r.moduleId); if (blank !== -1) rows.splice(left.start + blank, 1); }
          APP.jobReqNormalize(rows);
          if (rows[0]) rows[0].orPrev = false;
          APP.jobReqCards(rows).forEach(cc => { if (cc.rows.length > 1 && !(cc.cid === c.cid && wasAll)) cc.rows.forEach((r, j) => { if (j > 0) r.orPrev = true; }); });
        } else if (t.dataset.pid === '') {
          if (t.value && !rows.some(r => r.productId === t.value)) rows.push({ productId: t.value, moduleId: '', projects: 0, certified: false });
        } else {
          rows.forEach(r => { if (r.productId === t.dataset.pid) fix(r); });
          const seen = {}; let blank = false;
          for (let i = rows.length - 1; i >= 0; i--) {
            const r = rows[i]; if (r.productId !== t.value) continue;
            if (!r.moduleId) { if (blank) rows.splice(i, 1); blank = true; }
            else if (seen[r.moduleId]) rows.splice(i, 1); else seen[r.moduleId] = true;
          }
          const mine = rows.filter(r => r.productId === t.value);
          if (mine.length > 1) { const bi = rows.findIndex(r => r.productId === t.value && !r.moduleId); if (bi !== -1) rows.splice(bi, 1); }
        }
      });
      return;
    }
    if (t.hasAttribute('data-req-min')) {
      const dr = APP.jobNewDraft;
      if (!dr || !dr.requires) return;
      const c = APP.jobReqCards(dr.requires).find(x => x.start === +t.dataset.idx);
      if (c) { const v = +t.value || 0; c.rows.forEach(r => { r.minProjects = v; }); APP.jobSummaryRefresh(); }
    }
  });
  const wizLive = (e) => {
    const f = e.target.closest && e.target.closest('form[data-form="wiz-c"][data-step="1"]');
    if (!f || !APP.wizC) return;
    const v = (n) => { const x = f.elements[n]; return x ? x.value : ''; };
    const d = Object.assign({}, APP.wizC.data, { firstName: v('firstName'), lastName: v('lastName'), headline: v('headline'), nationality: v('nationality'), country: v('country'), gender: v('gender') || APP.wizC.data.gender });
    const dn = APP.wizSecDone(d);
    Object.keys(dn).forEach(k => {
      const sec = document.querySelector('.wiz-sec[data-sec="' + k + '"]'); if (sec) sec.classList.toggle('done', dn[k]);
    });
  };
  document.addEventListener('input', wizLive);
  document.addEventListener('change', wizLive);
  document.addEventListener('input', clearJobErr);
  document.addEventListener('change', clearJobErr);

  document.addEventListener('change', (e) => {
    const t = e.target;
    const sf = t.getAttribute && t.getAttribute('data-skill-field');
    if (sf && t.tagName === 'SELECT') {
      const row = t.closest('[data-skill-row]');
      if (!row) return;
      const idx = +row.dataset.skillRow;
      const scope = APP.getScope(row.dataset.target);
      if (!scope) return;
      const arr = scope[APP.scopeSkillKey(scope)];
      if (!arr) return;
      const k = arr[idx];
      if (!k) return;
      if (sf === 'productId') {
        k.productId = t.value;
        /* Keep the module if the new product also has a module with the same id — only reset when it truly doesn't exist there. */
        const np = CAT_INDEX.byId[t.value];
        const jobRow = !!row.querySelector('[data-skill-field="minProjects"]');
        if (!(k.moduleId === '*' && jobRow) && !(np && k.moduleId && np.modules.some((m) => m.id === k.moduleId))) k.moduleId = '';
        row.querySelector('[data-skill-field="moduleId"]').innerHTML = APP.moduleOptions(t.value, k.moduleId, jobRow);
      } else if (sf === 'moduleId') {
        k.moduleId = t.value;
      }
      if (row.dataset.target === 'jobNew') { APP.jobSummaryRefresh(); const er = document.querySelector('.job-wizard .field-error[data-for="req"]'); if (er) er.remove(); const rl = document.querySelector('.job-wizard .req-list'); if (rl) rl.classList.remove('has-err'); row.classList.remove('has-err'); if (APP.state.jobErr) { delete APP.state.jobErr.req; delete APP.state.jobErr.rows; } }
      return;
    }
    if (t.getAttribute && t.getAttribute('data-skill-field') === 'projects') {
      const row = t.closest('[data-skill-row]');
      if (!row) return;
      const scope = APP.getScope(row.dataset.target);
      const arr = scope && scope[APP.scopeSkillKey(scope)];
      const k = arr && arr[+row.dataset.skillRow];
      if (k) k.projects = +t.value || 0;
      return;
    }
    if (t.getAttribute && t.getAttribute('data-skill-field') === 'orPrev') {
      const row = t.closest('[data-skill-row]');
      if (!row) return;
      const scope = APP.getScope(row.dataset.target);
      const arr = scope && scope[APP.scopeSkillKey(scope)];
      const k = arr && arr[+row.dataset.skillRow];
      if (k) k.orPrev = t.checked;
      return;
    }
    if (t.getAttribute && t.getAttribute('data-skill-field') === 'minProjects') {
      const row = t.closest('[data-skill-row]');
      if (!row) return;
      const scope = APP.getScope(row.dataset.target);
      const arr = scope && scope[APP.scopeSkillKey(scope)];
      const k = arr && arr[+row.dataset.skillRow];
      if (k) { k.minProjects = +t.value || 0; if (row.dataset.target === 'jobNew') APP.jobSummaryRefresh(); }
      return;
    }
    if (t.hasAttribute && t.hasAttribute('data-photo-input')) {
      const file = t.files && t.files[0], sc = t.dataset.photoInput;
      if (file) APP.photoSet(sc, file);
      try { t.value = ''; } catch (e2) { /* ignore */ }
      return;
    }
    /* CV file uploads */
    if (t.getAttribute('data-wiz-cv')) {
      const file = t.files && t.files[0];
      if (file && APP.wizC) {
        if (APP.LIVE) APP.backend.uploadCv(file).then(cv => { if (cv && APP.wizC) { APP.wizC.data.cv = cv; APP._formSyncSkip = []; APP.render(); } });
        else { APP.wizC.data.cv = { name: file.name, size: APP.fmtSize(file.size) }; APP.render(); }
      }
      return;
    }
    if (t.hasAttribute && t.hasAttribute('data-profile-cv')) {
      const file = t.files && t.files[0];
      if (file && APP.profileDraft) {
        if (APP.LIVE) APP.backend.uploadCv(file).then(cv => { if (cv && APP.profileDraft) { APP.profileDraft.cv = cv; APP.render(); } });
        else { APP.profileDraft.cv = { name: file.name, size: APP.fmtSize(file.size) }; APP.render(); }
      }
      return;
    }

    /* country → city cascade in wizard */
    /* country → city cascade (select for professionals; suggestions + free text for company / job) */
    if (t.name === 'country' && t.form && t.form.querySelector('[name="city"]')) {
      const fm = t.form.dataset.form || '';
      const cityEl = t.form.querySelector('[name="city"]');
      const cities = ((APP.countriesById[t.value] || {}).cities || []);
      if (cityEl.tagName === 'SELECT') {
        cityEl.innerHTML = APP.cityOptions(t.value, '');
      } else {
        if (cities.indexOf(cityEl.value) === -1) cityEl.value = '';
        const dl = t.form.querySelector('#city-list');
        if (dl) dl.innerHTML = cities.map(x => '<option value="' + APP.h(x) + '"></option>').join('');
        cityEl.placeholder = cities[0] ? 'e.g. ' + cities[0] : 'City';
      }
      if (APP.wizC && t.dataset.wizard === 'c') APP.wizC.data.city = '';
      if (APP.wizE && fm.indexOf('wiz') === 0 && APP.wizE.data) APP.wizE.data.city = '';
      if (APP.jobNewDraft && fm === 'job-post') APP.jobNewDraft.city = '';
    }
    /* product → module cascade in talent search filters (keep module if it exists in the new product) */
    if (t.name === 'product' && t.form && t.form.dataset.form === 'talent-search') {
      APP.state.talentFilters.product = t.value;
      const np = CAT_INDEX.byId[t.value];
      if (!(np && APP.state.talentFilters.module && np.modules.some((m) => m.id === APP.state.talentFilters.module))) APP.state.talentFilters.module = '';
      const modSel = t.form.querySelector('[name="module"]');
      if (modSel) modSel.innerHTML = APP.moduleOptions(t.value || null, APP.state.talentFilters.module);
    }
    /* faceted search: selects and sliders apply immediately (no Apply button) */
    if (t.form && t.form.dataset.form === 'talent-search' && (t.tagName === 'SELECT' || t.type === 'range')) { APP._tfKeep = '#app [name="' + t.name + '"]'; APP.onSubmit(t.form); return; }
    if (t.form && t.form.dataset.form === 'talent-q' && t.name === 'sort') { APP._tfKeep = '#app [name="sort"]'; APP.onSubmit(t.form); return; }
    /* product → module cascade in consultant job search filters (keep module if it exists in the new product) */
    if (t.name === 'product' && t.form && t.form.dataset.form === 'job-filters') {
      APP.state.jobFilters.product = t.value;
      const np2 = CAT_INDEX.byId[t.value];
      if (!(np2 && APP.state.jobFilters.module && np2.modules.some((m) => m.id === APP.state.jobFilters.module))) APP.state.jobFilters.module = '';
      const modSel2 = t.form.querySelector('[name="module"]');
      if (modSel2) modSel2.innerHTML = APP.moduleOptions(t.value || null, APP.state.jobFilters.module);
    }
    /* job search: selects apply immediately, like the talent search */
    if (t.form && t.form.dataset.form === 'job-filters' && t.tagName === 'SELECT') { APP._tfKeep = '#app [name="' + t.name + '"]'; APP.onSubmit(t.form); return; }
    if (t.form && t.form.dataset.form === 'job-q' && t.name === 'sort') { APP._tfKeep = '#app [name="sort"]'; APP.onSubmit(t.form); return; }
    if (t.form && t.form.dataset.form === 'search-filters' && t.tagName === 'SELECT') { APP._tfKeep = '#app [name="' + t.name + '"]'; APP.onSubmit(t.form); return; }
    /* People search: a filter change searches right away (product → module cascade first) */
    if (t.form && t.form.dataset.form === 'people-filters' && t.tagName === 'SELECT') {
      if (t.name === 'product') { const ms = t.form.querySelector('[name="module"]'); const npx = CAT_INDEX.byId[t.value]; const keep = ms && npx && npx.modules.some(m => m.id === ms.value) ? ms.value : ''; if (ms) ms.innerHTML = APP.moduleOptions(t.value || null, keep); }
      APP._tfKeep = '#app [name="' + t.name + '"]'; APP.onSubmit(t.form); return;
    }
    /* product → module cascade in community feed filters (keep module if it exists in the new product) */
    if (t.name === 'product' && t.form && t.form.dataset.form === 'community-filters') {
      const cf = APP.state.communityFilters;
      cf.product = t.value;
      const npx = CAT_INDEX.byId[t.value];
      if (!(npx && cf.module && npx.modules.some((m) => m.id === cf.module))) cf.module = '';
      const modSelC = t.form.querySelector('[name="module"]');
      if (modSelC) modSelC.innerHTML = APP.moduleOptions(t.value || null, cf.module);
    }
    /* product → module cascade in community ask/share forms (keep-if-valid; no re-render so typed fields survive) */
    if (t.name === 'product' && t.form && (t.form.dataset.form === 'community-ask' || t.form.dataset.form === 'community-share')) {
      const modSelD = t.form.querySelector('[name="module"]');
      if (modSelD) {
        const selOpt = modSelD.querySelector('option:checked');
        let keep = selOpt ? selOpt.value : '';
        const npx2 = CAT_INDEX.byId[t.value];
        if (!(npx2 && keep && npx2.modules.some((m) => m.id === keep))) keep = '';
        modSelD.innerHTML = APP.moduleOptions(t.value || null, keep);
      }
    }
    /* confidential job: the career-portal link is hidden and not saved (it would name the company) */
    if (t.name === 'confidential' && t.form && t.form.dataset.form === 'job-post') {
      const w = t.form.querySelector('.apply-wrap'); if (w) w.classList.toggle('conf-on', !!t.checked);
      if (APP.jobNewDraft) APP.jobNewDraft.confidential = !!t.checked;
    }
    /* employment type → duration on the job form: Full-time locks to Permanent; others pick months (no re-render — typed fields survive) */
    if (t.name === 'employmentType' && t.form && t.form.dataset.form === 'job-post') {
      const durSel = t.form.querySelector('[name="duration"]');
      if (durSel) {
        const isFT = t.value === 'Full-time';
        const opts = isFT ? ['Permanent'] : APP.durations.filter(x => x !== 'Permanent');
        const cur = durSel.value;
        const val = opts.indexOf(cur) !== -1 ? cur : (isFT ? 'Permanent' : '6 months');
        durSel.innerHTML = APP.opt(opts.map(x => [x, x]), val);
        if (APP.jobNewDraft) APP.jobNewDraft.duration = val;
      }
      /* Full-time roles are usually quoted per month, contracts per day */
      const perSel = t.form.querySelector('[name="ratePeriod"]');
      if (perSel) { perSel.value = t.value === 'Full-time' ? 'month' : 'day'; if (APP.jobNewDraft) APP.jobNewDraft.ratePeriod = perSel.value; }
    }
  });

  /* jobs filters apply as soon as a dropdown changes (registered after the main change handler so the product → module cascade has already run) */
  document.addEventListener('change', (e) => {
    const t = e.target;
    if (t.tagName === 'SELECT' && t.form && t.form.dataset.form === 'job-filters') t.form.requestSubmit();
  });

  document.addEventListener('input', (e) => {
    const t = e.target;
    if (t.matches('input[data-slider-out]')) {
      const row = t.closest('.range-row');
      const out = row ? row.querySelector('output') : null;
      if (out) out.textContent = t.value + (t.getAttribute('data-suffix') || '');
    }
    /* wizard years sync */
    if (t.matches('input[data-wizard-years]')) {
      const num = t.form ? t.form.querySelector('[name="yearsExp"]') : null;
      if (num) num.value = t.value;
    }
  });
};

APP.retirePointer = function () {
  const p = document.getElementById('nav-pointer');
  if (!p) return;
  p.remove();
  const u = APP.db && APP.db.session ? APP.currentUser() : null;
  if (u && !u.pointerGone) { u.pointerGone = true; APP.save(); }
};
APP.onClick = function (el, e) {
  const a = el.dataset.action;
  const d = el.dataset;
  switch (a) {
    case 'go':
      APP.go(d.href);
      break;

    case 'nav-back': {
      if (e && e.preventDefault) e.preventDefault();
      if (d.direct && window.history.length > 1) window.history.back();
      else APP.go(d.href);
      break;
    }

    case 'match-drawer':
      APP.openMatchDrawer(d.cid, d.jid);
      break;

    case 'close-drawer':
      APP.closeMatchDrawer();
      break;

    case 'share':
      APP.doShare(d.channel, { title: d.shareTitle || '', text: d.shareText || '', url: d.shareUrl || location.href, tags: d.shareTags || '' }, el);
      break;

    case 'share-search':
      APP.openShareSearch();
      break;

    case 'login': {
      APP.login(d.role, d.id);
      { const back = (d.role === 'consultant' && APP.state.afterAuth) || ''; APP.state.afterAuth = ''; APP.go(back || (d.role === 'consultant' ? '#/c/dashboard' : '#/e/dashboard')); }
      break;
    }

    case 'sign-out':
      APP.logout();
      break;

    case 'reset-demo':
      APP.resetDb();
      APP.go('#/');
      APP.toast('Demo data reset');
      break;

    case 'ann-dismiss': {
      APP._annSeen = String(el.dataset.id || '');
      try { localStorage.setItem('arnour_ann_dismissed', APP._annSeen); } catch (e) { /* the banner stays closed for this visit */ }
      APP.render();
      break;
    }
    case 'gs-dismiss': {
      const u = APP.db.session ? APP.currentUser() : null;
      if (u) { u.getStartedDismissed = true; APP.save(); }
      APP.render();
      break;
    }

    case 'comm-open-tab': {
      e && e.preventDefault && e.preventDefault();
      APP.state.communityFilters = { type: 'open', product: '', module: '', topic: '', q: '', sort: 'active' };
      APP.go('#/community');
      APP.render();
      break;
    }

    case 'toggle-menu': {
      const m = document.getElementById('user-menu');
      if (m) m.classList.toggle('open');
      break;
    }

    case 'toggle-notif': {
      const p = document.getElementById('notif-panel');
      if (p) p.classList.toggle('open');
      break;
    }

    case 'notif-all': {
      const k = APP.userKey();
      (APP.db.notifications[k] || []).forEach(n => n.read = true);
      APP.save();
      APP.render();
      break;
    }

    case 'notif-open': {
      const k = APP.userKey();
      const n = k ? (APP.db.notifications[k] || []).find(x => x.id === d.nid) : null;
      if (n) {
        if (!n.read) { n.read = true; APP.save(); }
        if (d.href === '#/community/open') { APP.state.communityFilters = { type: 'open', product: '', module: '', topic: '', q: '', sort: 'active' }; APP.go('#/community'); APP.render(); }
        else if (d.href) APP.go(d.href);
      }
      break;
    }

    case 'chip': {
      const scope = APP.getScope(d.scope);
      if (!scope) break;
      const grp = scope[d.group];
      if (d.scope === 'talentFilters') APP._skel = true;
      if (d.single) {
        scope[d.group] = (scope[d.group] === d.value) ? '' : d.value;
        APP.renderKeep('[data-action="chip"][data-scope="' + d.scope + '"][data-group="' + d.group + '"][data-value="' + String(d.value).replace(/"/g, '\\"') + '"]');
      } else if (Array.isArray(grp)) {
        const i = grp.indexOf(d.value);
        if (i >= 0) grp.splice(i, 1); else grp.push(d.value);
        APP.renderKeep('[data-action="chip"][data-scope="' + d.scope + '"][data-group="' + d.group + '"][data-value="' + String(d.value).replace(/"/g, '\\"') + '"]');
      }
      break;
    }

    case 'rt-toggle': {
      const sc = APP.getScope(d.scope);
      if (!sc) break;
      let l = APP.rtList(sc);
      const i = l.indexOf(d.value);
      if (d.single) l = [d.value];
      else if (i !== -1) l.splice(i, 1);
      else if (d.value === 'junior') l = ['junior'];
      else {
        l = l.filter(x => x !== 'junior');
        if (l.length >= APP.RT_MAX) { APP.toast('You can pick up to ' + APP.RT_MAX + ' role types — untick one first'); break; }
        l.push(d.value);
      }
      APP.rtSet(sc, l);
      if (d.single && d.scope === 'wizC' && APP.wizC) APP.wizC.roleOpen = false;
      if (d.scope === 'wizC' && APP.wizC && APP.wizC.err) { delete APP.wizC.err.role; if (!Object.keys(APP.wizC.err).length) APP.wizC.err = null; }
      APP.renderKeep('[data-action="rt-toggle"][data-scope="' + d.scope + '"][data-value="' + d.value + '"]');
      break;
    }

    case 'role-change': {
      if (APP.wizC) { APP.wizC.roleOpen = true; APP.render(); }
      break;
    }

    case 'rt-primary': {
      const sc = APP.getScope(d.scope);
      if (!sc) break;
      const l = APP.rtList(sc).filter(x => x !== d.value);
      l.unshift(d.value);
      APP.rtSet(sc, l);
      APP.renderKeep('[data-action="rt-toggle"][data-scope="' + d.scope + '"][data-value="' + d.value + '"]');
      break;
    }

    case 'add-skill': {
      const scope = APP.getScope(d.target);
      if (!scope) break;
      const skey = APP.scopeSkillKey(scope);
      if (!Array.isArray(scope[skey])) scope[skey] = [];
      const last = scope[skey][scope[skey].length - 1] || { productId: 's4onprem', moduleId: '', projects: 0 };
      scope[skey].push({ productId: last.productId || 's4onprem', moduleId: '', projects: 1, minProjects: 0, certified: false, orPrev: false });
      APP.renderKeep();
      break;
    }

    case 'job-step': {
      APP.jobGoStep(+d.step);
      break;
    }

    case 'jobedit-sec': { /* Edit role: open another section */
      const dr = APP.jobNewDraft;
      if (!dr || !dr.editId) break;
      APP.syncFormsToDrafts([]);
      APP.state.jobEditSec = d.s || '';
      APP.render();
      { const m = document.querySelector('.pe-card'); if (m && m.getBoundingClientRect().top < 0) window.scrollTo(0, Math.max(0, m.getBoundingClientRect().top + window.scrollY - 70)); }
      break;
    }
    case 'roles-tab':
      APP.state.rolesTab = d.tab === 'drafts' || d.tab === 'closed' ? d.tab : 'live';
      if (location.hash !== '#/e/jobs') APP.go('#/e/jobs'); /* coming back from Introductions */
      else APP.renderKeep();
      break;

    case 'req-mode': {
      const dr = APP.jobNewDraft;
      if (!dr || !dr.requires || !dr.requires[+d.idx]) break;
      APP.skillMutate(el, function () { dr.requires[+d.idx].orPrev = d.mode === 'or'; });
      break;
    }

    case 'req-all': {
      const dr = APP.jobNewDraft;
      if (!dr || !dr.requires) break;
      APP.skillMutate(el, function () {
        const c = APP.jobReqCards(dr.requires).find(x => x.start === +d.idx);
        if (!c || c.alt) return;
        c.rows.forEach(function (r, j) { if (j > 0) r.orPrev = d.mode !== 'all'; });
      });
      break;
    }

    case 'req-nice': { /* move a requirement (with its alternatives) between "Must have" and "Nice to have" */
      const dr = APP.jobNewDraft;
      if (!dr || !dr.requires) break;
      APP.skillMutate(el, function () {
        const rows = dr.requires, cards = APP.jobReqCards(rows);
        let i = cards.findIndex(x => x.start === +d.idx); if (i < 0) return;
        while (i > 0 && cards[i].alt) i--;
        let e = i; while (e + 1 < cards.length && cards[e + 1].alt) e++;
        const a = cards[i].start, b = cards[e].end, toNice = !rows[a].nice;
        if (toNice && rows.filter((r, k) => !r.nice && (k < a || k > b)).length === 0) { APP.toast('Keep at least one must-have requirement'); return; }
        for (let k = a; k <= b; k++) { if (toNice) rows[k].nice = true; else delete rows[k].nice; }
        rows[a].orPrev = false;
        APP.jobReqNormalize(rows);
      });
      break;
    }

    case 'job-must': { /* Nice | Must switch for seniority, years, languages and specialties */
      const dr = APP.jobNewDraft;
      if (!dr) break;
      APP.skillMutate(el, function () {
        const must = d.val === 'must';
        if (d.key === 'level') dr.mustLevel = must;
        else if (d.key === 'exp') dr.mustExp = must;
        else if (d.key === 'spec') dr.mustSpec = must;
        else if (d.key === 'ind') dr.mustInd = must;
        else if (d.key === 'lang') {
          const a = dr.languages || [], b = dr.preferredLangs || [], all = Array.from(new Set(a.concat(b)));
          dr.languages = must ? all : []; dr.preferredLangs = must ? [] : all; dr.langMust = must;
        }
      });
      break;
    }

    case 'hint-toggle': {
      const w = el.closest('.hint-wrap'); if (!w) break;
      document.querySelectorAll('.hint-wrap.open').forEach(x => { if (x !== w) { x.classList.remove('open'); const b = x.querySelector('.hint-i'); if (b) b.setAttribute('aria-expanded', 'false'); } });
      const on = w.classList.toggle('open'); el.setAttribute('aria-expanded', on ? 'true' : 'false');
      const pop = w.querySelector('.hint-pop'); if (pop) { pop.style.left = ''; if (on) { const r = pop.getBoundingClientRect(); const vw = document.documentElement.clientWidth; if (r.right > vw - 8) pop.style.left = (-8 - (r.right - (vw - 8))) + 'px'; } }
      break;
    }

    case 'req-shut': { /* collapse / expand a requirement card to one line */
      APP.skillMutate(el, function () {
        APP.state.reqShut = APP.state.reqShut || {};
        if (d.open) delete APP.state.reqShut[d.cid]; else APP.state.reqShut[d.cid] = true;
      });
      break;
    }

    case 'req-rm': {
      const dr = APP.jobNewDraft;
      if (!dr || !dr.requires) break;
      APP.skillMutate(el, function () {
        const cards = APP.jobReqCards(dr.requires); const c = cards.find(x => x.start === +d.idx);
        if (!c) return;
        if (!dr.requires[c.start].nice && cards.filter(x => !dr.requires[x.start].nice).length < 2) return; /* keep one must-have */
        dr.requires.splice(c.start, c.end - c.start + 1);
        APP.jobReqNormalize(dr.requires);
      });
      break;
    }

    case 'mod-toggle': {
      const scope = APP.getScope(d.target);
      if (!scope) break;
      const key = APP.scopeSkillKey(scope);
      const rows = scope[key];
      if (!Array.isArray(rows)) break;
      APP.skillMutate(el, function () {
        if (key === 'requires') {
          const cards = APP.jobReqCards(rows); const c = cards.find(x => x.start === +d.idx);
          if (!c) return;
          const has = c.rows.findIndex(r => r.moduleId === d.mid);
          if (has !== -1) {
            const at = c.start + has;
            if (c.rows.length === 1) rows[at].moduleId = '';
            else { const gone = rows.splice(at, 1)[0]; if (has === 0) rows[c.start].orPrev = gone.orPrev; }
          } else {
            if (d.mid === '*') { /* "any module" replaces specific ones */
              rows.splice(c.start + 1, c.end - c.start); rows[c.start].moduleId = '*';
            } else {
              const star = c.rows.findIndex(r => r.moduleId === '*');
              if (star !== -1) { rows[c.start + star].moduleId = d.mid; }
              else {
                const ph = c.rows.findIndex(r => !r.moduleId);
                if (ph !== -1) rows[c.start + ph].moduleId = d.mid;
                else rows.splice(c.end + 1, 0, Object.assign({ productId: c.productId, moduleId: d.mid, minProjects: c.min, orPrev: !c.all, cid: c.cid, projects: 0 }, c.rows[0].nice ? { nice: true } : {}));
              }
            }
          }
        } else {
          const i = rows.findIndex(r => r.productId === d.pid && r.moduleId === d.mid);
          if (i !== -1) {
            rows.splice(i, 1);
            if (!rows.some(r => r.productId === d.pid)) rows.push({ productId: d.pid, moduleId: '', projects: 0, certified: false });
          } else {
            const ph = rows.findIndex(r => r.productId === d.pid && !r.moduleId);
            if (ph !== -1) { rows[ph].moduleId = d.mid; rows[ph].projects = APP.countsTracked(scope) ? 1 : 0; rows[ph].certified = false; }
            else {
              let last = -1; rows.forEach((r, j) => { if (r.productId === d.pid) last = j; });
              rows.splice(last + 1, 0, { productId: d.pid, moduleId: d.mid, projects: APP.countsTracked(scope) ? 1 : 0, certified: false });
            }
          }
        }
      });
      break;
    }

    case 'prod-add': {
      const scope = APP.getScope(d.target);
      if (!scope) break;
      const key = APP.scopeSkillKey(scope);
      if (!Array.isArray(scope[key])) scope[key] = [];
      APP.skillMutate(el, function () {
        const used = scope[key].map(r => r.productId);
        const p = CATALOG.products.find(x => used.indexOf(x.id) === -1);
        if (p) scope[key].push({ productId: p.id, moduleId: '', projects: 0, certified: false });
      });
      break;
    }

    case 'proj-step': {
      const scope = APP.getScope(d.target);
      if (!scope) break;
      const rows = scope[APP.scopeSkillKey(scope)];
      const k = Array.isArray(rows) ? rows[+d.i] : null;
      if (!k) break;
      APP.skillMutate(el, function () { k.projects = Math.max(0, Math.min(99, (Number(k.projects) || 0) + (+d.d || 0))); });
      break;
    }

    case 'pc-step': {
      const wd = APP.wizC && APP.wizC.data; const k = wd && wd.skills ? wd.skills[+d.i] : null;
      if (!k) break;
      k.projects = Math.max(0, Math.min(99, (Number(k.projects) || 0) + (+d.d || 0)));
      const row = document.querySelector('.pc-row[data-pc="' + (+d.i) + '"]');
      if (row) { const v = row.querySelector('.pc-val'); if (v) v.textContent = k.projects; row.classList.toggle('low', k.projects <= 1); }
      break;
    }

    case 'cert-toggle': {
      const scope = APP.getScope(d.target);
      if (!scope) break;
      const rows = scope[APP.scopeSkillKey(scope)];
      if (!Array.isArray(rows)) break;
      APP.skillMutate(el, function () {
        const k = rows.find(r => r.productId === d.pid && r.moduleId === d.mid);
        if (k) k.certified = !k.certified;
      });
      break;
    }

    case 'prod-chip': {
      const scope = APP.getScope(d.target);
      if (!scope) break;
      const key = APP.scopeSkillKey(scope);
      if (!Array.isArray(scope[key])) scope[key] = [];
      APP.skillMutate(el, function () {
        const rows = scope[key];
        if (rows.some(r => r.productId === d.pid && r.moduleId)) scope[key] = rows.filter(r => r.productId !== d.pid);
        else scope[key] = rows.filter(r => !(r.productId === d.pid && !r.moduleId)).concat([{ productId: d.pid, moduleId: '*', projects: 0, certified: false }]);
      });
      break;
    }

    case 'prod-rm': {
      const scope = APP.getScope(d.target);
      if (!scope) break;
      const key = APP.scopeSkillKey(scope);
      if (!Array.isArray(scope[key])) break;
      APP.skillMutate(el, function () { scope[key] = scope[key].filter(r => r.productId !== d.pid); });
      break;
    }

    case 'add-req': {
      const dr = APP.jobNewDraft;
      if (!dr) break;
      APP.skillMutate(el, function () {
        const rows = dr.requires = dr.requires || [];
        APP.jobReqNormalize(rows);
        const last = rows[rows.length - 1];
        let mx = 0; rows.forEach(r => { if (r.cid > mx) mx = r.cid; });
        const nr = { productId: (last && last.productId) || 's4onprem', moduleId: '', minProjects: 0, orPrev: false, cid: mx + 1, projects: 0 };
        if (d.nice) { nr.nice = true; rows.push(nr); }
        else { const fn = rows.findIndex(r => r.nice); if (fn < 0) rows.push(nr); else rows.splice(fn, 0, nr); }
      });
      break;
    }

    case 'rm-skill': {
      const scope = APP.getScope(d.target);
      if (!scope) break;
      const rkey = APP.scopeSkillKey(scope);
      if (!Array.isArray(scope[rkey])) break;
      scope[rkey].splice(+d.idx, 1);
      APP.renderKeep();
      break;
    }

    case 'comment-delete': {
      const a = APP.article(d.aid);
      const k = APP.userKey();
      if (!a || !k) break;
      const c = (a.comments || []).find(x => x.id === d.cid);
      if (!c || c.authorId !== k) break;
      a.comments = a.comments.filter(x => x.id !== d.cid);
      APP.save();
      APP.renderKeep();
      break;
    }

    case 'invite': {
      const s0 = APP.db.session, job = APP.job(d.jid), c = APP.consultant(d.cid);
      if (!s0 || s0.role !== 'employer' || !job || !c || job.companyId !== s0.companyId) break;
      job.invited = job.invited || [];
      if (job.invited.indexOf(c.id) === -1) {
        job.invited.push(c.id);
        const co = APP.company(s0.companyId);
        APP.addNotif(c.id, 'job', (co ? APP.coLabel(co, job, c.id) : 'A company') + ' invited you to apply for "' + job.title + '"', '#/job/' + job.id);
        APP.save();
        APP.toast('Invitation sent to ' + c.firstName + ' ✓');
      }
      APP.renderKeep();
      break;
    }

    case 'toggle-weak':
      APP.state.showWeak = APP.state.showWeak || {};
      APP.state.showWeak[d.jid] = !APP.state.showWeak[d.jid];
      APP.renderKeep();
      break;

    case 'apply':
      APP.confirmApply(d.id);
      break;

    case 'ext-apply':
      APP.openExternalApply(d.id);
      break;

    case 'ext-applied':
      APP.applyToJob(d.id, 'Applied on the company career portal');
      break;

    case 'withdraw':
      APP.confirmWithdraw(d.id);
      break;

    case 'dlg-cancel':
      APP.closeDialog();
      break;

    case 'dlg-ok': {
      const fn = APP._dlgConfirm;
      const nEl = document.getElementById('dlg-note');
      const selEl = document.getElementById('dlg-sel'), cvEl = document.getElementById('dlg-cv');
      const v = { note: nEl ? nEl.value : '', sel: selEl ? selEl.value : '', cv: cvEl ? cvEl.checked : false };
      APP._dlgConfirm = null;
      APP.closeDialog(true);
      if (fn) fn(v);
      break;
    }

    case 'long-toggle': {
      const box = el.closest('.long-text'); if (!box) break;
      const open = box.classList.toggle('is-open');
      el.textContent = open ? 'Show less' : 'Show more'; el.setAttribute('aria-expanded', open ? 'true' : 'false');
      break;
    }

    case 'toggle-save':
      APP.toggleSaveJob(d.id);
      break;

    case 'intro-request': APP.confirmRequestIntro(d.cid); break;
    case 'intro-accept': APP.confirmAcceptIntro(d.id); break;
    case 'intro-decline': APP.confirmDeclineIntro(d.id); break;
    case 'vis-set': {
      const on = d.v === 'private', ctx = d.ctx;
      if (ctx === 'wizC' || ctx === 'wizE') {
        const w = ctx === 'wizC' ? APP.wizC : APP.wizE; if (!w) break;
        APP.syncFormsToDrafts(null);
        if (ctx === 'wizC') w.data.anon = on; else w.data.confidentialDefault = on;
        APP.renderKeep(); break;
      }
      if (ctx === 'pt' || ctx === 'pedit' || ctx === 'coedit') {
        APP.syncFormsToDrafts(null);
        const hd = ctx === 'pt' ? APP.ptHost() : APP.profileDraft; if (!hd) break;
        if (ctx === 'pt') APP.ptEnsure(hd).hideName = on; else if (ctx === 'pedit') hd.anon = on; else hd.confidentialDefault = on;
        APP.renderKeep(); break;
      }
      const s0 = APP.db.session; if (!s0) break;
      if (ctx === 'profile' && s0.role === 'consultant') {
        const me = APP.consultant(s0.consultantId); if (!me) break;
        me.anon = on; APP.save(); APP.render();
        APP.toast(on ? 'Your name is hidden until you accept' : 'Your name is now visible to companies'); break;
      }
      if (ctx === 'company' && s0.role === 'employer') {
        const co = APP.company(s0.companyId); if (!co) break;
        co.confidentialDefault = on; APP.save(); APP.render();
        APP.toast(on ? 'New jobs start confidential' : 'New jobs show your company name'); break;
      }
      break;
    }
    case 'toggle-anon': {
      const s0 = APP.db.session; if (!s0) break;
      const tgt = s0.role === 'consultant' ? APP.consultant(s0.consultantId) : APP.company(s0.companyId);
      if (!tgt) break;
      tgt.anon = !tgt.anon;
      APP.save(); APP.render();
      APP.toast(tgt.anon ? (s0.role === 'consultant' ? 'Your profile is now anonymous' : 'Your company is now confidential') : 'Your identity is visible again');
      break;
    }

    case 'start-chat': {
      /* open messaging: anyone can start a conversation; private people and confidential roles stay anonymous inside it */
      const s = APP.db.session;
      if (!s && APP.isAdminSession() && APP.adminMessage) { APP.adminMessage(d.cid || d.eid); break; } /* the admin writes as the Arnour team */
      if (!s) { APP.go('#/login'); break; }
      const jid = d.jid || '';
      if (s.role === 'employer') {
        const c = APP.consultant(d.cid);
        if (!c) break;
        const ex0 = APP.convBetween(c.id, s.companyId); if (ex0) { APP.go('#/e/messages/' + ex0.id); break; }
        const cv = APP.createConversation(c.id, s.companyId, null, jid);
        APP.chatDraft[cv.id] = { q: 'Hi' + (APP.canSeePerson(c) && c.firstName ? ' ' + c.firstName : '') + ', your profile looks relevant for a job we are hiring for. Are you available for a quick call?' };
        APP.go('#/e/messages/' + cv.id);
      } else if (d.cid) {
        if (d.cid === s.consultantId) break;
        const p2 = APP.consultant(d.cid); if (!p2) break;
        const exP = APP.peerConvBetween(s.consultantId, p2.id); if (exP) { APP.go('#/c/messages/' + exP.id); break; }
        const cvP = APP.createPeerConversation(s.consultantId, p2.id);
        APP.chatDraft[cvP.id] = { q: 'Hi, I saw your profile on Arnour and would like to connect.' };
        APP.go('#/c/messages/' + cvP.id);
      } else {
        const co = APP.company(d.eid);
        if (!co) break;
        const ex = Object.values(APP.db.conversations).find(c0 => !c0.c2Id && c0.cId === s.consultantId && c0.eId === co.id && (c0.jobId || '') === jid) || (!jid ? APP.convBetween(s.consultantId, co.id) : null);
        if (ex) { APP.go('#/c/messages/' + ex.id); break; }
        const job = jid ? APP.job(jid) : null;
        const cv = APP.createConversation(s.consultantId, co.id, null, jid);
        APP.chatDraft[cv.id] = { q: job ? 'Hi, I am interested in the job "' + job.title + '". Could we talk?' : 'Hi, I am interested in jobs at ' + (co._anon ? 'your company' : co.name) + '. Do you have openings that match my profile?' };
        APP.go('#/c/messages/' + cv.id);
      }
      break;
    }

    case 'share-identity': {
      const cv = APP.conv(d.conv); if (!cv) break;
      const sd = APP.convSide(cv);
      APP.openDialog({
        title: 'Share your identity?',
        sub: cv.c2Id ? 'This professional will see your name, photo, LinkedIn and full profile.' : (APP.db.session.role === 'employer' ? 'The professional will see your company name for this job.' : 'The company will see your name, photo, LinkedIn, CV and full profile.'),
        confirmLabel: 'Share my identity',
        onConfirm: function () {
          const done = function () { if (sd === 'c') cv.revC = true; else cv.revE = true; APP.toast('Identity shared ✓'); APP.render(); };
          if (APP.LIVE && APP.backend) APP.backend.rpc('reveal_in_conversation', { p_conv: cv.id }).then(function () { done(); if (APP.backend.poll) APP.backend.poll(true); }, function () { APP.toast('Could not share your identity. Please try again.'); });
          else { done(); APP.save(); }
        }
      });
      break;
    }

    case 'send-cv': {
      const cv = APP.conv(d.conv), me = APP.currentUser(); if (!cv || !me) break;
      if (!me.cv) {
        APP.state.profileEdit = true; APP.profileDraft = APP.clone(me);
        APP.go('#/c/profile'); APP.toast('Upload your CV here, then send it from the chat');
        break;
      }
      if (cv.blockedByMe || cv.blockedMe) { APP.toast('This conversation is closed'); break; }
      if (APP.convWaiting(cv)) { APP.toast('You can send 2 messages until they reply'); break; }
      const co = APP.company(cv.eId), jb = cv.jobId ? APP.job(cv.jobId) : null;
      const coName = co && !(APP.coHidden(co, jb) && !APP.revealedJob(cv.cId, cv.eId, cv.jobId)) ? co.name : 'this company';
      const willReveal = me.anon && !cv.revC;
      APP.openDialog({
        title: 'Send your CV to ' + APP.h(coName) + '?',
        sub: APP.h(me.cv.name) + (me.cv.size ? ' · ' + APP.h(me.cv.size) : '') + '. They will be able to view and download it.' +
          (willReveal ? '<br><br><strong>Your CV shows your name, so sending it also shares your identity in this chat.</strong>' : ''),
        confirmLabel: 'Send CV',
        onConfirm: function () {
          APP.pushMessage(cv.id, 'c', '', true);
          if (willReveal) cv.revC = true;
          APP.toast('CV sent ✓');
          APP.render();
        }
      });
      break;
    }

    case 'msg-edit': {
      APP.state.editMsg = { conv: d.conv, i: +d.i };
      APP.render();
      { const ta = document.querySelector('.msg-edit textarea'); if (ta) { ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); } }
      break;
    }

    case 'msg-edit-cancel': {
      APP.state.editMsg = null;
      APP.render();
      break;
    }

    case 'msg-delete': {
      const cv = APP.conv(d.conv); const m = cv && cv.messages[+d.i]; if (!m || m.deleted) break;
      APP.openDialog({
        title: 'Delete this message?',
        sub: m.cv ? 'Your CV will be removed from this chat and can no longer be downloaded from it.' : 'Both of you will see “This message was deleted”. Email notifications already sent cannot be recalled.',
        confirmLabel: 'Delete', danger: true,
        onConfirm: function () {
          /* a background refresh may have rebuilt the chat while the dialog was open or the request was under way: mark the message that is in the chat now, not the copy this dialog started with */
          const apply = function () { const t = APP.liveMsg(d.conv, m); t.deleted = true; t.text = ''; t.cv = false; delete t.call; t.editedTs = Date.now(); APP.render(); };
          if (APP.LIVE && APP.backend) APP.backend.rpc('delete_message', { p_msg: m.id }).then(apply, function () { APP.toast('Could not delete the message. Please try again.'); });
          else { apply(); APP.save(); }
        }
      });
      break;
    }

    case 'conv-block': {
      const cv = APP.conv(d.conv); if (!cv) break;
      const on = d.on === '1';
      const apply = function () { cv.blockedByMe = on; APP.toast(on ? 'Blocked — they can no longer message you' : 'Unblocked'); APP.render(); };
      const run = function () {
        if (APP.LIVE && APP.backend) APP.backend.rpc('set_block', { p_conv: cv.id, p_on: on }).then(apply, function () { APP.toast('Could not do that. Please try again.'); });
        else { apply(); APP.save(); }
      };
      if (on) APP.openDialog({ title: 'Block this person?', sub: 'They will not be able to message you, and you will not receive messages from them. You can unblock later.', confirmLabel: 'Block', danger: true, onConfirm: run });
      else run();
      break;
    }

    case 'inbox-filter': {
      APP.state.inbox.f = d.f || 'all';
      APP.inboxRefresh();
      break;
    }

    case 'inbox-clear': {
      APP.state.inbox = { q: '', f: 'all', role: '' };
      APP.render();
      break;
    }

    case 'chat-insert': {
      const ta = document.querySelector('.chat-ta');
      if (!ta) break;
      const me = APP.currentUser();
      let t = '';
      if (d.kind === 'avail') {
        const i = me && APP.availInfo(me.availability);
        t = i ? 'I\'m ' + i.text.toLowerCase().replace(':', '') + '. Happy to talk whenever suits you.' : 'I\'m available to talk whenever suits you.';
      } else t = 'Could you please share your latest CV? It will help us move forward.';
      ta.value = (ta.value ? ta.value.replace(/\s*$/, '') + ' ' : '') + t;
      ta.dispatchEvent(new Event('input', { bubbles: true }));
      ta.focus();
      break;
    }

    case 'chat-invite': {
      const s0 = APP.db.session, cand = APP.consultant(d.cid);
      if (!s0 || s0.role !== 'employer' || !cand) break;
      const open = APP.companyJobs(s0.companyId).filter(j => j.status === 'open' && (j.applicants || []).indexOf(cand.id) === -1 && (j.invited || []).indexOf(cand.id) === -1);
      if (!open.length) { APP.toast('No open jobs left to invite ' + (cand.firstName || 'them') + ' to'); break; }
      APP.openDialog({
        title: 'Invite to apply',
        sub: 'Choose the job to invite ' + APP.h(APP.consultantFullName(cand)) + ' to.',
        body: '<label class="field"><span class="label">Job</span><select id="dlg-sel" class="input">' + open.map(j => '<option value="' + j.id + '">' + APP.h(j.title) + '</option>').join('') + '</select></label>',
        confirmLabel: 'Send invitation',
        onConfirm: (v) => { APP.onClick({ dataset: { action: 'invite', cid: cand.id, jid: v.sel } }); }
      });
      break;
    }

    case 'call-propose': {
      const cv = APP.conv(d.conv);
      if (!cv) break;
      const dt = new Date(Date.now() + 864e5), pad = (n) => String(n).padStart(2, '0');
      const today = new Date(), min = today.getFullYear() + '-' + pad(today.getMonth() + 1) + '-' + pad(today.getDate());
      const def = dt.getFullYear() + '-' + pad(dt.getMonth() + 1) + '-' + pad(dt.getDate());
      const times = []; for (let h = 8; h <= 20; h++) { times.push(pad(h) + ':00'); if (h < 20) times.push(pad(h) + ':30'); }
      APP.openDialog({
        title: 'Propose a call',
        sub: 'Times are shown in each person’s own time zone. They can accept or decline from the chat.',
        body: '<div class="form-grid"><label class="field"><span class="label">Date</span><input id="dlg-date" type="date" class="input" min="' + min + '" value="' + def + '"></label>' +
          '<label class="field"><span class="label">Time</span><select id="dlg-time" class="input">' + times.map(t => '<option' + (t === '10:00' ? ' selected' : '') + '>' + t + '</option>').join('') + '</select></label>' +
          '<label class="field"><span class="label">Length</span><select id="dlg-dur" class="input"><option value="15">15 min</option><option value="30" selected>30 min</option><option value="45">45 min</option><option value="60">60 min</option></select></label></div>' +
          '<label class="field"><span class="label">Note <span class="muted">(optional)</span></span><textarea id="dlg-note" class="input" rows="2" maxlength="300" placeholder="Agenda, meeting link, anything useful…"></textarea></label>',
        confirmLabel: 'Send proposal',
        onConfirm: (v) => {
          const dEl = document.getElementById('dlg-date'), tEl = document.getElementById('dlg-time'), uEl = document.getElementById('dlg-dur');
          const ts = new Date((dEl && dEl.value) + 'T' + (tEl ? tEl.value : '10:00')).getTime();
          if (!ts || ts < Date.now()) { APP.toast('Pick a time in the future'); return; }
          const side = APP.convSide(cv);
          APP.pushMessage(cv.id, side, '', false, { call: { ts: ts, dur: +(uEl ? uEl.value : 30) || 30, note: String(v.note || '').trim().slice(0, 300), status: 'proposed' } });
          APP.toast('Call proposed ✓');
          APP.render();
        }
      });
      break;
    }

    case 'call-reply': {
      const cv = APP.conv(d.conv), m = cv && cv.messages[+d.i];
      if (!m || !m.call || m.call.status !== 'proposed') break;
      m.call.status = d.ans === 'accepted' ? 'accepted' : 'declined';
      const side = APP.convSide(cv);
      APP.pushMessage(cv.id, side, m.call.status === 'accepted' ? 'Confirmed — talk on ' + APP.callWhen(m.call) + ' ✓' : 'That time doesn’t work for me — could you suggest another?');
      APP.render();
      break;
    }

    case 'open-conv': {
      APP.openConversation(d.id);
      APP.go((APP.db.session.role === 'consultant' ? '#/c/messages/' : '#/e/messages/') + d.id);
      break;
    }

    case 'attach-cv': {
      APP.state.pendingCv = true;
      APP.render();
      break;
    }

    case 'clear-cv': {
      APP.state.pendingCv = false;
      APP.render();
      break;
    }

    case 'photo-clear': { APP.photoClear(d.scope); break; }

    case 'cv-clear': {
      if (d.scope === 'wizC' && APP.wizC) { APP.wizC.data.cv = null; APP.render(); }
      break;
    }

    case 'job-draft': { /* Save as draft: runs the normal form save with the draft flag */
      const fm = document.querySelector('form[data-form="job-post"]');
      if (!fm) break;
      APP.state.draftSave = true;
      if (fm.requestSubmit) fm.requestSubmit(); else fm.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
      break;
    }

    case 'consent-open': if (e && e.preventDefault) e.preventDefault(); if (window.ArnourConsent) { ArnourConsent.hide(); ArnourConsent.show(); } break;
    case 'jobs-more': if (APP.backend && APP.backend.jobsMore) APP.backend.jobsMore(d.key); break;
    case 'job-text-retry': if (APP.backend && APP.backend.retryJobText) APP.backend.retryJobText(d.id); break;
    case 'job-publish': { /* publish a saved draft */
      const j = APP.job(d.id);
      if (!j || j.status !== 'draft') break;
      const chk = Object.assign({}, j, { requires: (j.requires || []).map(r => Object.assign({}, r)) });
      let bad = null;
      for (let st = 1; st <= 2 && !bad; st++) { const er = APP.jobStepErrors(chk, st); const k = Object.keys(er).filter(x => x !== 'rows')[0]; if (k) bad = er[k]; }
      if (bad) { APP.toast('Not ready to publish: ' + bad); APP.go('#/e/jobs/' + j.id + '/edit'); break; }
      j.requires = chk.requires.filter(r => r.productId && r.moduleId);
      j.status = 'open'; j.postedTs = Date.now();
      const nn = APP.notifyMatches(j);
      if (nn) APP.addNotif(j.companyId, 'app', nn + ' professional' + (nn > 1 ? 's' : '') + ' match "' + j.title + '" at 70%+ and ' + (nn > 1 ? 'have' : 'has') + ' been notified', '#/e/jobs/' + j.id);
      APP.save(); APP.render(); APP.toast('Job published ✓ — professionals can see it now');
      break;
    }

    case 'job-delete': {
      const j = APP.job(d.id);
      if (!j) break;
      const nApp = (j.applicants || []).length;
      const draft = j.status === 'draft';
      APP.openDialog({
        title: 'Delete ' + APP.h(j.title || 'this job') + '?',
        sub: draft ? 'This draft is removed for good.' : 'The job is removed for good' + (nApp ? ', together with its ' + nApp + ' application' + (nApp > 1 ? 's' : '') + ' and their notes' : '') + '. This cannot be undone. To keep the history, close the job instead.',
        confirmLabel: 'Delete', danger: true,
        onConfirm: function () {
          delete APP.db.jobs[j.id];
          APP.save(); APP.toast(draft ? 'Draft deleted' : 'Job deleted');
          APP.go('#/e/jobs');
        }
      });
      break;
    }

    case 'job-status': { /* Status box on the role page: Live / Draft / Closed. Publish, Reopen and Close keep their own checks and dialogs. */
      const j = APP.job(d.id);
      if (!j || j.companyId !== APP.db.session.companyId) break;
      const from = j.status === 'open' ? 'open' : j.status === 'draft' ? 'draft' : 'closed';
      const to = d.to === 'open' ? 'open' : d.to === 'draft' ? 'draft' : 'closed';
      if (to === from) break;
      const run = act => APP.onClick({ dataset: { action: act, id: j.id } }, e);
      if (to === 'open') { run(from === 'draft' ? 'job-publish' : 'reopen-job'); break; }
      if (to === 'closed') { if (from === 'open') run('close-job'); else APP.toast('A draft was never live. Publish it first, or delete it.'); break; }
      const nApp = (j.applicants || []).length;
      APP.openDialog({
        title: 'Move ' + APP.h(j.title || 'this job') + ' to drafts?',
        sub: from === 'closed'
          ? 'The job stays hidden from professionals. You can edit it and publish it again.'
          : 'Professionals will no longer find this job, and only you can see it.' + (nApp ? ' Its ' + nApp + ' applicant' + (nApp > 1 ? 's' : '') + ' keep their application and see the job marked On hold. We do not send them a message.' : '') + ' Publish it again whenever you are ready.',
        confirmLabel: 'Move to drafts',
        onConfirm: function () { j.status = 'draft'; APP.save(); APP.render(); APP.toast('Job moved to drafts'); }
      });
      break;
    }

    case 'job-duplicate': { /* "Duplicate as new role": Post a role opens filled in with this role. Nothing is saved until Save as draft or Publish. */
      const j = APP.job(d.id);
      if (!j || j.companyId !== APP.db.session.companyId) break;
      const make = function () {
        const copy = JSON.parse(JSON.stringify(j));
        ['id', 'editId', 'companyId', 'status', 'postedTs', 'editedTs', 'applicants', 'invited', 'appliedTs', 'applyNotes', 'hiredId', 'closedTs', 'external', 'extEmployer', 'extSource', 'expiresTs', 'sample', 'mine', 'maxExp', 'applyUrl'].forEach(k => { delete copy[k]; });
        copy.title = 'Copy of ' + (j.title || 'role');
        copy.roleType = APP.jobRoleType(j);
        copy.requires = (copy.requires || []).map(r => Object.assign({ minProjects: 0, orPrev: false }, r));
        if (!copy.requires.length) copy.requires = [{ productId: 's4onprem', moduleId: '', minProjects: 0, orPrev: false }];
        copy.industries = copy.industries && copy.industries.length ? copy.industries : (copy.industry ? [copy.industry] : []);
        copy.languages = copy.languages || []; copy.preferredLangs = copy.preferredLangs || []; copy.preferredSpecialties = copy.preferredSpecialties || [];
        copy.rateMin = copy.rateMin || ''; copy.rateMax = copy.rateMax || ''; copy.minExp = copy.minExp || '';
        copy.ratePeriod = copy.ratePeriod || 'day'; copy.currency = copy.currency || 'USD';
        APP.jobNewDraft = Object.assign(APP.jobNewDefaults(), copy);
        APP.jobCopyDraft = APP.jobNewDraft;
        APP.state.jobStep = 1; APP.state.jobErr = null; APP.state.reqShut = {}; APP.state.jobDet = undefined;
        APP.go('#/e/jobs/new');
      };
      const cur = APP.jobNewDraft;
      if (cur && !cur.editId && String(cur.title || '').trim()) {
        APP.openDialog({ title: 'Replace the job you were starting?', sub: 'You have a new job that is not saved yet. Duplicating this job replaces it.', confirmLabel: 'Replace', onConfirm: make });
      } else make();
      break;
    }

    case 'reopen-job': {
      const j = APP.job(d.id);
      if (j && j.companyId === APP.db.session.companyId) { j.status = 'open'; APP.save(); APP.render(); APP.toast('Job reopened ✓'); }
      break;
    }

    case 'close-job': {
      const j = APP.job(d.id);
      if (!j) break;
      const nApp = (j.applicants || []).length;
      const opts = (j.applicants || []).map(id => APP.consultant(id)).filter(Boolean)
        .sort((a, b) => (APP.appStage(j, b.id) === 'shortlisted') - (APP.appStage(j, a.id) === 'shortlisted'))
        .map(c => '<option value="' + c.id + '">' + APP.h(APP.consultantFullName(c)) + (APP.appStage(j, c.id) === 'shortlisted' ? ' (shortlisted)' : '') + '</option>').join('');
      APP.openDialog({
        title: 'Close ' + APP.h(j.title) + '?',
        sub: 'It disappears from the job feed and professionals can no longer apply.' + (nApp ? ' Applicants you did not hire get a short, polite message that the job is closed.' : '') + ' You can reopen it any time.',
        body: '<label class="field"><span class="label">Did you hire someone through Arnour? <span class="muted">(optional)</span></span><select id="dlg-hired" class="input">' +
          '<option value="">Skip this question</option>' + opts + '<option value="none">No one from Arnour</option></select></label>',
        confirmLabel: 'Close job', danger: true,
        onConfirm: function () {
          const sel = document.getElementById('dlg-hired'), hv = sel ? sel.value : '';
          const hired = hv && hv !== 'none' ? hv : '';
          const close = function () {
            if (hv) j.hiredId = hired;
            if (!APP.LIVE) (j.applicants || []).forEach(cid => { if (cid !== hired) APP.addNotif(cid, 'job', 'The job "' + j.title + '" is now closed. Thank you for applying — ' + APP.coLabel(APP.company(j.companyId), j, cid) + ' has decided not to move forward this time.', '#/c/applied'); });
            j.status = 'closed'; APP.save(); APP.render(); APP.toast(hired ? 'Job closed · congratulations on the hire 🎉' : 'Job closed');
          };
          if (APP.LIVE && APP.backend && hv) APP.backend.rpc('set_job_hired', { p_job: j.id, p_cid: hired || null }).then(close, close);
          else close();
        }
      });
      break;
    }

    case 'app-stage': {
      const j = APP.job(d.jid); if (!j) break;
      const was = APP.appStage(j, d.cid), to = d.stage;
      const apply = function () {
        j.appStage = j.appStage || {};
        if (to === 'new') delete j.appStage[d.cid]; else j.appStage[d.cid] = to;
        if (to === 'shortlisted') { j.appViewed = j.appViewed || {}; if (!j.appViewed[d.cid]) j.appViewed[d.cid] = Date.now(); }
        if (!APP.LIVE && to === 'shortlisted' && was !== 'shortlisted') APP.addNotif(d.cid, 'job', APP.coLabel(APP.company(j.companyId), j, d.cid) + ' shortlisted you for "' + j.title + '"', '#/c/applied');
        if (!APP.LIVE) APP.save();
        APP.toast(to === 'shortlisted' ? 'Shortlisted ✓ — they have been told' : to === 'declined' ? 'Marked not selected — they will be told politely when the job closes' : 'Moved back to new');
        APP.renderKeep();
      };
      if (APP.LIVE && APP.backend) APP.backend.rpc('set_application_stage', { p_job: j.id, p_cid: d.cid, p_stage: to }).then(apply, function () { APP.toast('Could not update the applicant. Please try again.'); });
      else apply();
      break;
    }
    case 'jd-tab':   /* professional's job page: My match / Job post */
      APP.state.jdTab = APP.state.jdTab || {};
      APP.state.jdTab[d.jid] = d.tab === 'post' ? 'post' : 'match';
      APP.renderKeep();
      break;
    case 'job-tab':
      APP.state.jobTab = APP.state.jobTab || {};
      APP.state.jobTab[d.jid] = d.tab;
      APP.renderKeep();
      break;
    case 'app-filter':
      APP.state.appFilter = APP.state.appFilter || {};
      APP.state.appFilter[d.jid] = d.f;
      APP.renderKeep();
      break;

    case 'reset-filters':
    case 'talent-reset': {
      { const keepSort = APP.state.talentFilters.sort; APP.state.talentFilters = APP.TF_DEFAULTS(); APP.state.talentFilters.sort = keepSort || 'best'; }
      APP._formSyncSkip = ['talent-search', 'talent-q', 'nav-search']; APP._skel = true;
      APP.render();
      break;
    }

    case 'tf-remove': {
      const tf = APP.state.talentFilters, k = d.key;
      if (Array.isArray(tf[k])) { const i = tf[k].indexOf(d.value); if (i >= 0) tf[k].splice(i, 1); }
      else if (k === 'product') { tf.product = ''; tf.module = ''; if (tf.cert === 'in-module') tf.cert = ''; }
      else if (k === 'region') tf.region = 'all';
      else if (k === 'minYears' || k === 'minProjects') tf[k] = 0;
      else if (k) tf[k] = '';
      APP._formSyncSkip = ['talent-search', 'talent-q', 'nav-search']; APP._skel = true;
      APP.renderKeep();
      break;
    }

    case 'tf-toggle':
      if (!APP.state.tfMobile) { /* open the sheet; the Back button / swipe closes it before it leaves the page */
        APP.state.tfMobile = true;
        try { history.pushState({ arnourTf: 1 }, ''); APP._tfPushed = true; } catch (e) { APP._tfPushed = false; }
        APP.renderKeep('.tf-close');
      } else APP.closeFilterSheet(true);
      break;

    case 'wiz-back': {
      if (d.target === 'wizC' && APP.wizC) { APP.wizC.step = APP.wizPrevStep(APP.wizC.step); APP.render(); }
      if (d.target === 'wizE' && APP.wizE) { APP.wizE.step = Math.max(1, APP.wizE.step - 1); APP.render(); }
      break;
    }

    case 'psec':
      APP.state.profileSec = el.dataset.s || 'basics';
      APP.render();
      { const m = document.querySelector('.pe-card'); if (m && m.getBoundingClientRect().top < 0) window.scrollTo(0, Math.max(0, m.getBoundingClientRect().top + window.scrollY - 70)); }
      break;
    case 'profile-edit-on':
      APP.state.profileEdit = true; APP.state.profileSec = 'basics';
      APP.profileDraft = APP.clone(APP.currentUser());
      APP.render();
      break;

    case 'profile-privacy': { /* own profile page: open Edit profile at the Privacy section */
      const pme = APP.currentUser(); if (!pme || !APP.db.session || APP.db.session.role !== 'consultant') break;
      APP.state.profileEdit = true; APP.state.profileSec = 'privacy';
      APP.profileDraft = APP.clone(pme);
      APP.render();
      break;
    }

    case 'edit-cancel': {
      const info = APP.editInfo();
      const leave = function () { if (info && info.exit) APP.goAfterForm(info.exit); else APP.render(); };
      if (!info) { APP.render(); break; }
      if (APP.editDirty()) { APP.discardDialog(info, leave); break; }
      info.off(); APP._editBase = null; leave();
      break;
    }

    case 'profile-edit-off':
      APP.state.profileEdit = false;
      APP.profileDraft = null;
      APP.render();
      break;

    case 'co-edit-on':
      APP.state.coEdit = true; APP.state.profileSec = 'basics';
      APP.profileDraft = APP.clone(APP.currentUser());
      APP.render();
      break;

    case 'co-edit-off':
      APP.state.coEdit = false;
      APP.profileDraft = null;
      APP.render();
      break;

    case 'q-upvote':
      APP.toggleUpvote('q', d.id);
      break;

    case 'article-upvote':
      APP.toggleUpvote('a', d.id);
      break;

    case 'answer-upvote':
      APP.toggleUpvote('answer', d.qid, d.aid);
      break;

    case 'accept-answer': {
      const q = APP.question(d.qid);
      const k = APP.userKey();
      if (!q || !k) break;
      if (q.authorId !== k) { APP.toast('Only the question author can accept an answer'); break; }
      const acc = (q.answers || []).find(x => x.id === d.aid);
      if (!acc) break;
      if (acc.authorId === k) { APP.toast('You can\'t accept your own answer'); break; }
      acc.accepted = !acc.accepted;
      if (acc.accepted) (q.answers || []).forEach(x => { if (x.id !== acc.id) x.accepted = false; });
      const lvlB = APP.reputation(acc.authorId).level;
      if (acc.accepted) APP.addNotif(acc.authorId, 'comm', 'Your answer on "' + q.title + '" was marked accepted', '#/community/q/' + q.id);
      if (acc.accepted) APP.repLevelNotify(acc.authorId, lvlB);
      APP.save();
      APP.render();
      break;
    }

    case 'go-jobs-for-skill': {
      APP.state.jobFilters = Object.assign(APP.JF_DEFAULTS(), { product: d.product || '', module: d.module || '' });
      APP._formSyncSkip = ['nav-search'];
      APP.go('#/c/jobs');
      break;
    }

    case 'search-reset': {
      const sf = APP.state.searchF; if (sf) { sf.product = ''; sf.country = ''; sf.industry = ''; sf.roleType = ''; sf.show = 20; }
      APP._formSyncSkip = ['search-filters']; APP.render();
      break;
    }

    case 'search-more': {
      if (APP.state.searchF) APP.state.searchF.show += 20; APP.renderKeep();
      break;
    }

    case 'people-reset': {
      APP.state.peopleFilters = APP.peopleFilterDefaults(); APP.state.peopleShow = 30;
      APP._formSyncSkip = ['people-filters']; APP.render();
      break;
    }

    case 'people-more': {
      APP.state.peopleShow = (APP.state.peopleShow || 30) + 30; APP.renderKeep();
      break;
    }

    case 'comm-type': {
      const f = APP.state.communityFilters;
      f.type = f.type === d.value ? 'all' : d.value;
      APP.render();
      break;
    }

    case 'comm-reset': {
      APP.state.communityFilters = { type: 'all', product: '', module: '', topic: '', q: '', sort: 'active' };
      APP._formSyncSkip = ['community-filters'];
      APP.render();
      break;
    }

    case 'wiz-anon': {
      const w = d.r === 'c' ? APP.wizC : APP.wizE;
      if (!w) break;
      APP.syncFormsToDrafts(null);
      w.data.anon = !w.data.anon;
      APP.renderKeep();
      break;
    }

    case 'wiz-later': {
      /* save what is filled in now (from step 2 on); the SAP skills and the rest are added later from the dashboard */
      if (!APP.wizC) return;
      APP.syncFormsToDrafts(null);
      const wl = APP.wizC.data;
      if (APP.trackEvent) APP.trackEvent('wz:later:' + (APP.wizPos(APP.wizC.step) || 'x'));
      if (APP.modulesOptional(wl)) wl.skills = APP.normalizeLandscape(wl.skills);
      if (APP.needsModules(wl)) wl.skills = APP.wildToPlaceholder(wl.skills);
      APP.wizFinishC(wl, true);
      break;
    }

    case 'finish-profile': {
      /* from the "Finish your profile" cards: open Edit profile at the section that is missing */
      const fme = APP.currentUser(); if (!fme || !APP.db.session || APP.db.session.role !== 'consultant') break;
      if (APP.trackEvent) APP.trackEvent('fp:go:' + (d.where || 'dash'));
      APP.state.profileEdit = true; APP.state.profileSec = d.sec || 'skills';
      APP.profileDraft = APP.clone(fme);
      APP.go('#/c/profile');
      break;
    }

    case 'remember-job':
      APP.state.afterAuth = '#/job/' + d.id;
      break;

    case 'match-gate': APP.matchGate(d.where, d.id); break;
    case 'match-signin': APP.matchSignIn(d.id); break;
    case 'nudge-go': case 'nudge-no': case 'nudge-open': APP.nudgeAction(a); break;

    case 'filter-remove': {
      const jf = APP.state.jobFilters, k = d.key;
      if (Array.isArray(jf[k])) { const i = jf[k].indexOf(d.value); if (i >= 0) jf[k].splice(i, 1); }
      else if (k === 'product') { jf.product = ''; jf.module = ''; }
      else if (k === 'region') jf.region = 'all';
      else if (k) jf[k] = '';
      APP._formSyncSkip = ['job-filters', 'job-q', 'nav-search'];
      APP.renderKeep();
      break;
    }

    case 'filters-reset': {
      APP.state.jobFilters = APP.JF_DEFAULTS();
      APP._formSyncSkip = ['job-filters', 'job-q', 'nav-search'];
      APP.render();
      break;
    }
  }
};

APP.onSubmit = function (f) {
  APP.syncFormsToDrafts(null);
  const type = f.dataset.form;
  const fd = new FormData(f);
  const g = (n) => { const v = fd.get(n); return v == null ? '' : String(v).trim(); };

  switch (type) {
    case 'nav-search':
    case 'search-page': {
      /* one search for everything: roles, people, companies and community */
      const q = g('q');
      const sg = document.getElementById('sr-sug'); if (sg) sg.remove();
      APP.state.navQ = q;
      APP._formSyncSkip = ['nav-search', 'search-page'];
      APP.go(APP.searchHref(q));
      break;
    }

    case 'search-filters': {
      const sf = APP.state.searchF || {};
      ['product', 'country', 'industry', 'roleType'].forEach(n => { const el = f.querySelector('[name="' + n + '"]'); if (el) sf[n] = el.value; });
      sf.show = 20;
      if (APP._tfKeep) { const k = APP._tfKeep; APP._tfKeep = null; APP.renderKeep(k); } else APP.render();
      break;
    }

    case 'wiz-c': {
      if (!APP.wizC) return;
      const step = +f.dataset.step;
      const d = APP.wizC.data;
      if (step === 1) {
        d.firstName = g('firstName'); d.lastName = g('lastName');
        d.headline = g('headline'); d.nationality = g('nationality');
        d.linkedin = g('linkedin'); /* optional — shown on the public profile */
        d.country = g('country'); d.city = d.country ? g('city') : '';
        d.gender = g('gender') || d.gender || '';
        APP.rtSet(d, APP.rtList(d));
        const er = {};
        if (!d.roleType) er.role = 'Choose your main role. Everything after this is tailored to it.';
        if (!d.firstName) er.firstName = 'Add your first name';
        if (!d.lastName) er.lastName = 'Add your last name';
        if (!d.headline) er.headline = 'Add your title or headline';
        if (!APP.genders.some(x => x[0] === d.gender)) er.gender = 'Select Male or Female';
        if (!d.nationality) er.nationality = 'Select your nationality';
        if (!d.country) er.country = 'Select your current location';
        if (!(d.languages || []).length) er.languages = 'Choose at least one language you speak';
        if (Object.keys(er).length) {
          APP.wizC.err = er;
          APP.toast('Please complete the highlighted fields');
          APP._formSyncSkip = ['wiz-c']; APP.render();
          setTimeout(function () { const first = document.querySelector('.wiz-sec.has-err'); if (first) first.scrollIntoView({ block: 'start', behavior: 'smooth' }); }, 30);
          return;
        }
        APP.wizC.err = null;
        d._rtFor = d.roleType; /* changing role reorders the steps; nothing already entered is dropped */
        if (d.roleType === 'junior') d.level = 'Junior';
      } else if (step === 2) {
        d.yearsExp = Math.max(1, +g('yearsExp') || 1);
        d.level = APP.roleProfile(d).lvl ? (g('level') || 'Mid') : (d.roleType === 'junior' ? 'Junior' : APP.levelFromYears(d.yearsExp));
        d.availability = g('availability') || APP.availability[0];
      } else if (step === 3) {
        const pm = APP.roleProfile(d).skills, opt = APP.modulesOptional(d), needM = APP.needsModules(d);
        if (opt) d.skills = APP.normalizeLandscape(d.skills);
        if (needM) d.skills = APP.wildToPlaceholder(d.skills);
        const ok = (d.skills || []).some(k => k.productId && k.moduleId && (+k.projects || 0) >= 0) && (!needM || ((d.skills || []).some(APP.isRealSkill) && !APP.productsMissingModule(d.skills).length));
        if (!ok) {
          const msg = (pm === 'products' || opt) ? 'Pick at least one SAP product you work with' : APP.moduleMissingMsg(APP.productsMissingModule(d.skills));
          APP.wizC.err = { skills: msg }; APP.toast(msg); APP._formSyncSkip = ['wiz-c']; APP.render();
          const el = document.querySelector('.wiz-sec.has-err'); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
          return;
        }
        if (!APP.wizC.projChecked && APP.lowProjectRows(d).length) {
          APP.projectCheckDialog(function () {
            APP.wizC.projChecked = true; APP._formSyncSkip = ['wiz-c']; APP.render();
            const fin = document.querySelector('form[data-form="wiz-c"]'); if (fin) fin.requestSubmit();
          });
          return;
        }
        if (f.querySelector('[name="programs"]')) d.programs = Math.max(0, +g('programs') || 0);
        if (f.querySelector('[name="otherTools"]')) d.otherTools = g('otherTools');
      } else if (step === 4) {
        if (f.querySelector('[name="programs"]')) d.programs = Math.max(0, +g('programs') || 0);
        if (f.querySelector('[name="otherSkills"]')) d.otherSkills = g('otherSkills');
        if (APP.isLeadRole(d) && (d.specialties || []).length < 2) {
          const msg = 'Pick at least 2 specialties — for your job they matter most to companies';
          APP.wizC.err = { spec: msg }; APP.toast(msg); APP._formSyncSkip = ['wiz-c']; APP.render();
          const el = document.querySelector('.wiz-sec.has-err'); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
          return;
        }
      } else if (step === 5 && APP.SHOW_RATES) {
        d.currency = g('currency') || APP.defaultCurrency(d.country); d.currencyChosen = true;
        d.ratePeriod = g('ratePeriod') || 'day';
        d.dailyRate = +g('dailyRate') || 0; /* optional — profiles without a rate read "Rate on request" and the dashboard nudges to add one */
      } else if (step === 6) {
        d.summary = g('summary');
        APP.wizFinishC(d, false);
        return;
      }
      APP.wizC.err = null;
      if (APP.trackEvent) APP.trackEvent('wz:next:' + (APP.wizPos(step) || 'x'));
      APP.wizC.step = APP.wizNextStep(step);
      APP.render();
      break;
    }

    case 'wiz-e': {
      if (!APP.wizE) return;
      const step = +f.dataset.step;
      const d = APP.wizE.data;
      if (step === 1) {
        d.name = g('name'); d.industry = g('industry'); d.size = g('size');
        d.country = g('country'); d.city = d.country ? g('city') : ''; d.website = g('website');
        d.companyType = g('companyType');
        if (d.name && d.country && !APP.coTypeById[d.companyType]) { APP.toast('Please tell us what best describes you'); return; }
        if (!d.name || !d.country) { APP.toast(!d.name ? 'Please enter your company name' : 'Please select the headquarters country'); return; }
      } else if (step === 2 && d.companyType === 'partner') {
        if (APP.ptSkillCount && !APP.ptSkillCount(APP.ptEnsure(d))) { APP.toast('Add at least one SAP product your team delivers'); return; }
      } else if (step === 3 && d.companyType === 'partner') {
        d.contactName = g('contactName'); d.contactTitle = g('contactTitle'); d.contactEmail = g('contactEmail').trim();
        if (d.contactEmail && !APP.validEmail(d.contactEmail)) { APP.toast('That contact email does not look right'); return; }
        const miss = APP.ptMissing(APP.ptEnsure(d));
        if (miss) { APP.toast(miss); return; }
        if (!d.contactName) { APP.toast('Add a contact name so customers know who they\'re talking to'); return; }
      } else if (step === 3) {
        if (f.querySelector('[name="about"]')) d.about = g('about'); /* About lives on step 1 — never clobber it here */
        d.contactName = g('contactName'); d.contactTitle = g('contactTitle'); d.contactEmail = g('contactEmail').trim();
        if (d.contactEmail && !APP.validEmail(d.contactEmail)) { APP.toast('That contact email does not look right'); return; }
        if (!d.contactName) { APP.toast('Add a contact name so professionals know who they\'re talking to'); return; }
      } else if (step === 4) {
        d.sapSystems = d.sapSystems || [];
        const co = Object.assign({}, d);
        if (co.companyType !== 'partner') delete co.partner; /* capabilities belong to SI/Partners only */
        co.id = 'co' + Date.now();
        if (APP.LIVE) { APP.backend.finishWizard('employer', co); return; }
        APP.db.companies[co.id] = co;
        APP.login('employer', co.id);
        APP.signupCommunityNotif(co.id);
        APP.wizE = null;
        APP.save();
        APP.go('#/e/dashboard');
        APP.toast('Company profile created 🎉');
        return;
      }
      APP.wizE.step = step + 1;
      APP.render();
      break;
    }

    case 'profile-edit': {
      const user = APP.db.session.role === 'consultant' ? APP.consultant(APP.db.session.consultantId) : null;
      if (!user) return;
      const d = APP.profileDraft || {};
      d.firstName = g('firstName'); d.lastName = g('lastName');
      d.headline = g('headline'); d.nationality = g('nationality');
      d.linkedin = g('linkedin'); /* optional — plain assignment so it can be cleared */
      d.country = g('country'); d.city = d.country ? g('city') : '';
      if (!d.country) { APP.toast('Please select your current location'); APP.peJump('basics'); return; }
      d.yearsExp = +g('yearsExp') || user.yearsExp;
      d.gender = g('gender') || user.gender || '';
      if (!d.gender) delete d.gender;
      APP.rtSet(d, APP.rtList(APP.profileDraft ? d : user));
      d.level = APP.roleProfile(d).lvl ? (g('level') || user.level) : (d.roleType === 'junior' ? 'Junior' : (g('level') || APP.levelFromYears(d.yearsExp)));
      if (f.querySelector('[name="programs"]')) { d.programs = Math.max(0, +g('programs') || 0); }
      if (!d.roleType) { APP.toast('Please choose your role type'); APP.peJump('basics'); APP.flagRoleType(); return; }
      if (APP.profileDraft && !(APP.profileDraft.languages || user.languages || []).length) { APP.toast('Please choose at least one language you speak'); APP.peJump('basics'); return; }
      d.availability = g('availability') || user.availability;
      if (APP.SHOW_RATES) {
        d.currency = g('currency') || user.currency;
        d.ratePeriod = g('ratePeriod') || user.ratePeriod || 'day';
        d.dailyRate = +g('dailyRate') || user.dailyRate;
      }
      d.summary = g('summary') || user.summary;
      if (APP.profileDraft && APP.needsModules(d)) {
        APP.profileDraft.skills = APP.wildToPlaceholder(APP.profileDraft.skills);
        const miss = APP.productsMissingModule(APP.profileDraft.skills);
        if (miss.length || !(APP.profileDraft.skills || []).some(APP.isRealSkill)) { APP.toast(APP.moduleMissingMsg(miss)); APP._formSyncSkip = ['profile-edit']; APP.peJump('skills'); return; }
      }
      if (APP.profileDraft) { d.skills = (APP.modulesOptional(d) ? APP.normalizeLandscape(APP.profileDraft.skills) : (APP.profileDraft.skills || [])).filter(k => k.productId && k.moduleId); d.industries = APP.profileDraft.industries || []; }
      if (APP.modulesOptional(d) && !(d.skills || []).length) { APP.toast('Pick at least one SAP product you work with'); APP.peJump('skills'); return; }
      d.workPrefs = (APP.profileDraft && Array.isArray(APP.profileDraft.workPrefs) ? APP.profileDraft.workPrefs : user.workPrefs) || [];
      d.specialties = (APP.profileDraft && Array.isArray(APP.profileDraft.specialties) ? APP.profileDraft.specialties : user.specialties) || [];
      d.otherSkills = APP.tagList(g('otherSkills') || ((APP.profileDraft || user).otherSkills || ''));
      d.otherTools = APP.tagList(fd.has('otherTools') ? g('otherTools') : ((APP.profileDraft || user).otherTools || ''));
      Object.assign(user, d);
      APP.state.profileEdit = false;
      APP.profileDraft = null;
      APP.save();
      APP.render();
      APP.toast('Profile updated ✓');
      break;
    }

    case 'company-edit': {
      const co = APP.db.session.role === 'employer' ? APP.company(APP.db.session.companyId) : null;
      if (!co) return;
      const d = APP.profileDraft || {};
      d.name = g('name'); d.industry = g('industry'); d.size = g('size');
      d.country = g('country'); d.city = d.country ? g('city') : '';
      if (!d.country) { APP.toast('Please select the headquarters country'); return; }
      d.companyType = g('companyType') || co.companyType || ''; /* companies that have not chosen yet are asked on their dashboard, not blocked here */
      d.website = g('website'); d.about = g('about');
      d.contactName = g('contactName'); d.contactTitle = g('contactTitle'); d.contactEmail = g('contactEmail').trim();
      if (d.contactEmail && !APP.validEmail(d.contactEmail)) { APP.toast('That contact email does not look right'); APP.peJump('contact'); return; }
      if (APP.profileDraft) d.sapSystems = APP.profileDraft.sapSystems;
      if (d.companyType === 'partner' && APP.ptSkillCount) {
        const pm = !APP.ptSkillCount(APP.ptEnsure(d)) ? ['skills', 'Add at least one SAP product your team delivers'] : (APP.ptMissing(d.partner) ? ['reach', APP.ptMissing(d.partner)] : null);
        if (pm) { APP.toast(pm[1]); APP.peJump(pm[0]); return; }
      }
      if (APP.ptCollect) APP.ptCollect(d, co); /* SI/Partner capabilities are kept for partners only */
      Object.assign(co, d);
      APP.state.coEdit = false;
      APP.profileDraft = null;
      APP.save();
      APP.render();
      APP.toast('Company profile updated ✓');
      break;
    }

    case 'co-type': {
      const co = APP.db.session && APP.db.session.role === 'employer' ? APP.company(APP.db.session.companyId) : null;
      if (!co) return;
      const ty = g('companyType');
      if (!APP.coTypeById[ty]) { APP.toast('Please choose the one that describes you best'); return; }
      co.companyType = ty;
      APP.save();
      APP.render();
      APP.toast('Thank you ✓');
      break;
    }

    case 'talent-search': {
      const f2 = APP.state.talentFilters;
      f2.product = g('product');
      f2.module = g('module');
      /* region is driven by chips, not this form — only overwrite if the form carries a region input */
      if (f.querySelectorAll('[name="region"]').length) f2.region = g('region') || 'all';
      f2.country = g('country');
      f2.nationality = g('nationality');
      f2.gender = g('gender');
      f2.roleType = g('roleType');
      f2.availability = g('availability');
      f2.workPref = g('workPref'); /* specialties are chip-driven, not form fields — keep the draft array */
      f2.minYears = +g('minYears') || 0;
      f2.minProjects = +g('minProjects') || 0;
      APP._formSyncSkip = ['nav-search']; APP._skel = true;
      if (APP._tfKeep) { const k = APP._tfKeep; APP._tfKeep = null; APP.renderKeep(k); } else APP.render();
      break;
    }

    case 'talent-q': {
      APP.state.talentFilters.q = g('q');
      APP.state.talentFilters.sort = g('sort') || 'best';
      APP._formSyncSkip = ['nav-search']; APP._skel = true;
      if (APP._tfKeep) { const k = APP._tfKeep; APP._tfKeep = null; APP.renderKeep(k); } else APP.render();
      break;
    }

    case 'job-filters': {
      const f2 = APP.state.jobFilters;
      ['product', 'module', 'country', 'roleType', 'lang', 'posted'].forEach(n => { if (f.querySelector('[name="' + n + '"]')) f2[n] = g(n); });
      if (!f2.product) f2.module = '';
      APP._formSyncSkip = ['nav-search', 'job-q'];
      if (APP._tfKeep) { const k = APP._tfKeep; APP._tfKeep = null; APP.renderKeep(k); } else APP.render();
      break;
    }

    case 'job-q': {
      const f2 = APP.state.jobFilters;
      f2.q = g('q');
      if (f.querySelector('[name="sort"]')) f2.sort = g('sort') || 'match';
      APP._formSyncSkip = ['nav-search', 'job-filters'];
      if (APP._tfKeep) { const k = APP._tfKeep; APP._tfKeep = null; APP.renderKeep(k); } else APP.render();
      break;
    }

    case 'job-post': {
      if (!APP.jobNewDraft) return;
      const d = APP.jobNewDraft;
      const asDraft = !!APP.state.draftSave; APP.state.draftSave = false; /* "Save as draft": only a title is needed */
      const origJ = d.editId ? APP.db.jobs[d.editId] : null;
      const editingDraft = !!(origJ && origJ.status === 'draft');
      /* wizard: Enter / Continue on steps 1–2 moves forward; only step 3 publishes */
      if (!d.editId && !asDraft && (APP.state.jobStep || 1) < 3) { APP.jobGoStep((APP.state.jobStep || 1) + 1); return; }
      d.title = g('title');
      d.roleType = g('roleType') || d.roleType;
      APP.jobRowsAnyModule(d);
      d.country = g('country'); d.city = d.country ? g('city') : '';
      d.remote = fd.get('remote') === 'on';
      d.confidential = fd.get('confidential') === 'on';
      d.employmentType = APP.jobTypes.indexOf(g('employmentType')) !== -1 ? g('employmentType') : ''; /* left empty when the job ad did not say: the company must choose before publishing */
      d.duration = g('duration') || '';
      if (fd.has('rateMin')) { /* pay fields are hidden while APP.SHOW_RATES is off — keep whatever is saved */
        d.currency = g('currency') || 'USD';
        d.ratePeriod = g('ratePeriod') || (d.employmentType === 'Full-time' ? 'month' : 'day');
        d.rateMin = +g('rateMin') || 0;
        d.rateMax = +g('rateMax') || 0;
      }
      d.applyUrl = d.confidential ? '' : APP.normUrl(g('applyUrl')); /* confidential jobs apply on Arnour */
      if (d.applyUrl && !APP.safeApplyUrl(d)) { APP.toast('The apply link looks invalid — use a full link such as https://careers.yourcompany.com/job/123'); return; }
      if (!d.applyUrl) delete d.applyUrl;
      d.minExp = +g('minExp') || 0;
      delete d.maxExp; delete d.langMust;
      if (fd.has('minPrograms')) { d.minPrograms = Math.max(0, +g('minPrograms') || 0); if (!d.minPrograms || !APP.LEAD_RTS.includes(d.roleType)) delete d.minPrograms; }
      d.level = g('level');
      d.industries = (d.industries || []).filter(Boolean);
      d.industry = d.industries[0] || ''; /* kept for older code paths and saved data */
      d.certification = g('certification');
      delete d.preferredGender; /* no longer part of matching (Match v19); older roles lose the setting when saved */
      /* keep the poster's line breaks, but tidy pasted text: unify newlines, cap blank lines, trim */
      d.description = g('description').replace(/\r\n?/g, '\n').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
      d.languages = (d.languages || []).filter(Boolean);
      d.preferredLangs = (d.preferredLangs || []).filter(l => l && (d.languages || []).indexOf(l) === -1);
      d.preferredSpecialties = (d.preferredSpecialties || []).filter(Boolean);
      if (asDraft) {
        if (!d.title) { APP.toast('Give the draft a title first'); return; }
        const dRows = (d.requires || []).filter(r => r.productId && r.moduleId).map(r => Object.assign({}, r));
        let dj;
        if (d.editId) {
          const keepD = { id: origJ.id, companyId: origJ.companyId, applicants: origJ.applicants || [], invited: origJ.invited || [], postedTs: origJ.postedTs, status: origJ.status };
          dj = Object.assign({}, d, { requires: dRows }, keepD, { editedTs: Date.now() });
          delete dj.editId; delete dj.maxExp;
          APP.db.jobs[origJ.id] = dj;
        } else {
          dj = Object.assign({}, d, { requires: dRows, id: 'j' + Date.now(), companyId: APP.db.session.companyId, applicants: [], postedTs: Date.now(), status: 'draft' });
          delete dj.editId;
          APP.db.jobs[dj.id] = dj;
        }
        APP.jobNewDraft = null; APP.state.jobStep = 1; APP.state.jobErr = null;
        APP.save();
        APP.toast('Draft saved ✓ — it is only visible to you');
        APP.goAfterForm('#/e/jobs/' + dj.id);
        break;
      }
      if (!d.editId || editingDraft) {
        for (let st = 1; st <= 2; st++) {
          const er = APP.jobStepErrors(d, st);
          if (Object.keys(er).length) { APP.state.jobStep = st; APP.state.jobErr = er; APP.render(); APP.jobFocusError(); return; }
        }
      }
      if (!d.title) { APP.jobEditJump('role'); APP.toast('Please add a job title'); return; }
      if (!APP.roleTypeById[d.roleType]) { APP.jobEditJump('role'); APP.toast('Please choose the role type'); return; }
      if (!d.country) { APP.jobEditJump('role'); APP.toast('Please select the country for this job'); return; }
      if (APP.SHOW_RATES && d.rateMin && d.rateMax && d.rateMin > d.rateMax) { APP.jobEditJump('pay'); APP.toast('Pay minimum should be lower than maximum'); return; }
      /* Don't strip incomplete rows from the draft itself — otherwise a failed publish silently deletes the rows the poster is still filling in. */
      const reqRows = (d.requires || []).filter(r => r.productId && r.moduleId);
      if (!reqRows.some(r => !r.nice)) { APP.jobEditJump('must'); APP.toast('Add at least one required SAP skill — pick a product and a module'); return; }
      if (d.editId) {
        const orig = APP.db.jobs[d.editId];
        if (!orig || orig.companyId !== APP.db.session.companyId) { APP.toast('Job not found'); return; }
        const before = JSON.parse(JSON.stringify(orig));
        const sig = j => JSON.stringify([(j.requires || []).map(r => [r.productId, r.moduleId, r.minProjects, !!r.orPrev, !!r.nice]), j.country, j.city, !!j.remote, j.languages, j.certification, j.level, j.minExp, !!j.mustLevel, !!j.mustExp, !!j.mustSpec, !!j.mustInd, j.industries]);
        const keep = { id: orig.id, companyId: orig.companyId, applicants: orig.applicants || [], invited: orig.invited || [], postedTs: orig.postedTs, status: orig.status };
        const upd = Object.assign({}, d, { requires: reqRows.map(r => Object.assign({}, r)) }, keep, { editedTs: Date.now() });
        delete upd.editId; delete upd.maxExp;
        APP.db.jobs[orig.id] = upd;
        let msg = 'Job updated ✓';
        if (upd.status === 'open' && sig(before) !== sig(upd)) {
          const nn = APP.notifyMatches(upd, before);
          if (nn) msg += ' · ' + nn + ' new match' + (nn > 1 ? 'es' : '') + ' notified';
        }
        if (editingDraft) { /* publishing a draft: it goes live now, like a new role */
          upd.status = 'open'; upd.postedTs = Date.now(); delete upd.editedTs;
          msg = 'Job published ✓';
          const nn2 = APP.notifyMatches(upd);
          if (nn2) APP.addNotif(upd.companyId, 'app', nn2 + ' professional' + (nn2 > 1 ? 's' : '') + ' match "' + upd.title + '" at 70%+ and ' + (nn2 > 1 ? 'have' : 'has') + ' been notified', '#/e/jobs/' + upd.id);
        }
        APP.jobNewDraft = null;
        APP.save();
        APP.toast(msg);
        APP.goAfterForm('#/e/jobs/' + orig.id);
        break;
      }
      const job = Object.assign({}, d, {
        requires: reqRows.map(r => Object.assign({}, r)),
        id: 'j' + Date.now(),
        companyId: APP.db.session.companyId,
        applicants: [],
        postedTs: Date.now(),
        status: 'open'
      });
      APP.db.jobs[job.id] = job;
      const nStrong = APP.notifyMatches(job);
      if (nStrong) APP.addNotif(job.companyId, 'app', nStrong + ' professional' + (nStrong > 1 ? 's' : '') + ' match "' + job.title + '" at 70%+ and ' + (nStrong > 1 ? 'have' : 'has') + ' been notified', '#/e/jobs/' + job.id);
      APP.jobNewDraft = null; /* the next "Post a job" starts from a clean form */
      APP.save();
      APP.toast('Job posted ✓');
      APP.goAfterForm('#/e/jobs/' + job.id);
      break;
    }

    case 'msg-edit': {
      const cv = APP.conv(f.dataset.conv); const m = cv && cv.messages[+f.dataset.i];
      const text = (f.querySelector('textarea').value || '').trim();
      if (!m || m.deleted) { APP.state.editMsg = null; APP.render(); return; }
      if (!text) { APP.toast('A message cannot be empty — use Delete instead'); return; }
      if (Date.now() - m.ts > 15 * 6e4) { APP.state.editMsg = null; APP.toast('Messages can be edited for 15 minutes after sending'); APP.render(); return; }
      const apply = function () { const t = APP.liveMsg(f.dataset.conv, m); if (text !== t.text) { t.text = text; t.editedTs = Date.now(); } APP.state.editMsg = null; APP.render(); };
      if (text === m.text) { apply(); return; }
      if (APP.LIVE && APP.backend) APP.backend.rpc('edit_message', { p_msg: m.id, p_text: text }).then(apply, function (e) {
        APP.toast(/edit window/i.test(String((e && e.message) || e)) ? 'Messages can be edited for 15 minutes after sending' : 'Could not save the change. Please try again.');
        APP.state.editMsg = null; APP.render();
      });
      else { apply(); APP.save(); }
      return;
    }

    case 'chat': {
      const cv = APP.conv(f.dataset.convId);
      if (!cv) return;
      const text = g('q');
      const cvAttached = APP.state.pendingCv;
      if (!text && !cvAttached) return;
      if (cv.blockedByMe || cv.blockedMe) { APP.toast('This conversation is closed'); return; }
      if (APP.convWaiting(cv)) { APP.toast('You can send 2 messages until they reply'); return; }
      const side = APP.convSide(cv);
      APP.pushMessage(cv.id, side, text, cvAttached);
      APP.state.pendingCv = false;
      APP.chatDraft[cv.id] = null;
      APP._formSyncSkip = ['chat'];
      APP.render();
      { const ta = document.querySelector('.chat-ta'); if (ta) ta.focus({ preventScroll: true }); }
      break;
    }

    case 'people-filters': {
      const pf = APP.state.peopleFilters = Object.assign(APP.peopleFilterDefaults(), APP.state.peopleFilters || {});
      ['q', 'product', 'module', 'roleType', 'level', 'country', 'specialty', 'industry', 'language', 'sort'].forEach(n => { pf[n] = g(n); });
      if (pf.module && pf.product && !APP.skillName(pf.product, pf.module)) pf.module = '';
      APP.state.peopleShow = 30;
      if (APP._tfKeep) { const k = APP._tfKeep; APP._tfKeep = null; APP.renderKeep(k); } else APP.render();
      break;
    }

    case 'community-filters': {
      const f2 = APP.state.communityFilters;
      f2.q = g('q');
      f2.product = g('product');
      f2.module = g('module');
      f2.topic = g('topic');
      f2.sort = g('sort') || 'active';
      if (f2.type === 'mine' && !APP.db.session) f2.type = 'all';
      APP.render();
      break;
    }

    case 'community-answer': {
      const q = APP.question(f.dataset.qid);
      const k = APP.userKey();
      if (!q || !k) return;
      const text = g('q');
      if (!text) { APP.toast('Write an answer first'); return; }
      q.answers = q.answers || [];
      const lvlA = APP.reputation(k).level;
      const others = Array.from(new Set(q.answers.map(a => a.authorId))).filter(x => x !== k && x !== q.authorId);
      q.answers.push({ id: 'ca' + Date.now(), authorId: k, body: text, createdTs: Date.now(), upvotes: 0, upvotedBy: [], accepted: false });
      if (q.authorId !== k) APP.addNotif(q.authorId, 'comm', APP.communityAuthorName(k) + ' answered your question "' + q.title + '"', '#/community/q/' + q.id);
      others.forEach(o => APP.addNotif(o, 'comm', 'Another answer was posted on "' + q.title + '", which you answered', '#/community/q/' + q.id));
      APP.repLevelNotify(k, lvlA);
      APP.save();
      APP.commAnsDraft[q.id] = null;
      APP._formSyncSkip = ['community-answer'];
      APP.render();
      APP.toast('Answer posted ✓');
      break;
    }

    case 'community-ask': {
      const k = APP.userKey();
      if (!k) return;
      const title = g('title');
      const body = g('body');
      const pid = g('product');
      const mid = pid ? g('module') : '';
      const topic = pid ? '' : g('topic');
      if (!title || !body) { APP.toast('Add a title and describe your question'); return; }
      if (!pid && !topic) { APP.toast('Choose an SAP product, or a general topic'); return; }
      const q = {
        id: 'q' + Date.now(),
        authorId: k,
        title, body,
        productId: pid, moduleId: mid, topic: topic,
        anonymous: fd.get('anonymous') === 'on',
        createdTs: Date.now(),
        upvotes: 0, upvotedBy: [],
        answers: []
      };
      APP.db.questions[q.id] = q;
      APP.notifyNewQuestion(q);
      APP.save();
      APP.commAskDraft = null;
      APP._formSyncSkip = ['community-ask'];
      APP.go('#/community/q/' + q.id);
      APP.toast('Question posted ✓');
      /* Demo liveliness: a consultant with that product chimes in shortly (once per question). */
      if (!APP.LIVE) setTimeout(() => {
        const q2 = APP.question(q.id);
        if (!q2 || q2.botAnswered) return;
        q2.botAnswered = true;
        const cands = Object.values(APP.db.consultants).filter(c => c.id !== q.authorId && q.productId && (c.skills || []).some(s => s.productId === q.productId));
        const pool = cands.length ? cands : Object.values(APP.db.consultants).filter(c => c.id !== q.authorId);
        const bot = pool[Math.floor(Math.random() * pool.length)];
        if (!bot) return;
        const replies = [
          'Good one. We ran into this on a recent rollout — happy to share the pattern that worked. Reach out and I\'ll go deeper.',
          'The short answer: it depends on how much custom code you\'re carrying. The details are worth a quick call — my profile has the context.',
          'Interesting. The approach shifts a lot by product line — from what we\'ve seen, the "obvious" answer is usually the wrong one. DM and I\'ll walk you through it.'
        ];
        q2.answers = q2.answers || [];
        q2.answers.push({ id: 'ca' + Date.now(), authorId: bot.id, body: replies[q2.answers.length % replies.length], createdTs: Date.now(), upvotes: 0, upvotedBy: [], accepted: false });
        APP.addNotif(q.authorId, 'comm', APP.consultantFullName(bot) + ' answered your question "' + q2.title + '"', '#/community/q/' + q2.id);
        APP.save();
        APP.render();
      }, 1200);
      break;
    }

    case 'community-comment': {
      const a = APP.article(f.dataset.aid);
      const k = APP.userKey();
      if (!a || !k) return;
      const text = g('q');
      if (!text) { APP.toast('Write a comment first'); return; }
      a.comments = a.comments || [];
      const before = Array.from(new Set(a.comments.map(c => c.authorId))).filter(x => x !== k && x !== a.authorId);
      a.comments.push({ id: 'cm' + Date.now(), authorId: k, body: text, createdTs: Date.now() });
      const who = APP.communityAuthorName(k);
      if (a.authorId !== k) APP.addNotif(a.authorId, 'comm', who + ' commented on your article "' + a.title + '"', '#/community/a/' + a.id);
      before.forEach(o => APP.addNotif(o, 'comm', who + ' also commented on "' + a.title + '"', '#/community/a/' + a.id));
      APP.save();
      APP.commCmtDraft[a.id] = null;
      APP._formSyncSkip = ['community-comment'];
      APP.render();
      APP.toast('Comment posted ✓');
      break;
    }

    case 'community-share': {
      const k = APP.userKey();
      if (!k) return;
      const title = g('title');
      const url = g('url');
      const body = g('body');
      const pid = g('product');
      const mid = pid ? g('module') : '';
      const topic = pid ? '' : g('topic');
      if (!title || !url) { APP.toast('Add a title and the article link'); return; }
      if (!pid && !topic) { APP.toast('Choose an SAP product, or a general topic'); return; }
      const lvlS = APP.reputation(k).level;
      const a = {
        id: 'art' + Date.now(),
        authorId: k,
        title, url, body,
        productId: pid, moduleId: mid, topic: topic,
        createdTs: Date.now(),
        upvotes: 0, upvotedBy: [], comments: []
      };
      APP.db.articles[a.id] = a;
      APP.repLevelNotify(k, lvlS);
      APP.save();
      APP.commShareDraft = null;
      APP._formSyncSkip = ['community-share'];
      APP.go('#/community/a/' + a.id);
      APP.toast('Shared with the community ✓');
      break;
    }
  }
};
