/* ============================================================================
   ARNOUR — EMPLOYER VIEWS (dashboard, company, find talent, jobs, inbox)
   ============================================================================ */

/* ------------------------------ dashboard ------------------------------ */

APP.views['e-dash'] = function () {
  const co = APP.company(APP.db.session.companyId);
  if (!co) return '<div class="empty">Company not found.</div>';

  const jobs = APP.companyJobs(co.id);
  const open = jobs.filter(j => j.status === 'open');
  const applicants = [...new Set(jobs.reduce((a, j) => a.concat(j.applicants || []), []))].map(id => APP.consultant(id)).filter(Boolean);
  const unread = APP.unreadMsgs();
  const systems = (co.sapSystems || []).map(id => APP.productShort(id));

  const stats = [
    [open.length, 'Open jobs', '#/e/jobs'],
    [applicants.length, 'Total applicants', '#/e/jobs'],
    [unread, 'Unread messages', '#/e/messages'],
    [systems.length, 'SAP systems', '#/e/company']
  ].map(s =>
    '<a class="card stat-card" href="' + s[2] + '"><strong>' + s[0] + '</strong><small>' + APP.h(s[1]) + '</small></a>'
  ).join('');

  const recentApps = applicants.map(c => ({ c, ts: 0 }))
    .map(x => ({ ...x, ts: Math.max(...jobs.filter(j => (j.applicants || []).includes(x.c.id)).map(j => j.postedTs), 0) }))
    .sort((a, b) => b.ts - a.ts).slice(0, 5);

  const appList = recentApps.length
    ? recentApps.map(x => {
      const applied = jobs.filter(j => (j.applicants || []).includes(x.c.id)).map(j => j.title);
      return APP.personRowHtml(x.c, { sub: applied.length ? 'Applied to ' + APP.h(applied[0]) + (applied.length > 1 ? ' +' + (applied.length - 1) + ' more' : '') : '' });
    }).join('')
    : '<div class="empty small">No applications yet.</div>';

  const jobsMini = jobs.slice(0, 5).map(j =>
    '<a class="app-item" href="#/e/jobs/' + j.id + '">' +
    '<div class="grow"><strong>' + APP.h(j.title) + '</strong><small class="muted">' + (j.applicants || []).length + ' applicant(s) · ' + j.employmentType + ' · ' + APP.h(APP.locText(j)) + (j.status === 'draft' ? ' · Draft' : j.status !== 'open' ? ' · Closed' : ' · Live') + '</small></div>' +
    APP.icon('check', 16) + '</a>'
  ).join('');

  const pulse = Object.values(APP.db.questions || {})
    .filter(q => (co.sapSystems || []).includes(q.productId))
    .sort((a, b) => (b.createdTs || 0) - (a.createdTs || 0))
    .slice(0, 3);
  /* shared item renderer for the pulse card (own-system items and network fallback) */
  const pulseItem = q => {
    const ans = (q.answers || []).length;
    const tag = APP.productShort(q.productId) + (q.moduleId ? ' · ' + APP.skillName(q.productId, q.moduleId) : '');
    return '<a class="app-item" href="#/community/q/' + q.id + '"><div class="grow"><strong>' + APP.h(q.title) + '</strong><small class="muted">' + APP.h(tag) + ' · ' + ans + ' answer' + (ans === 1 ? '' : 's') + ' · ' + APP.timeAgo(q.createdTs) + '</small></div></a>';
  };
  const enstats = APP.communityNetworkStats();
  const commPulse =
    '<div class="card"><div class="card-h">' + APP.icon('spark', 16) + ' Community pulse <a class="link" href="#/community">Browse →</a></div>' +
    (pulse.length
      ? pulse.map(pulseItem).join('')
      /* A brand-new company has no own-system chatter: fall back to the wider network so the card shows vitality, not emptiness. */
      : '<p class="muted small">No chatter on your systems yet — meanwhile across the community: ' + enstats.questions + ' questions · ' + enstats.answers + ' answers.</p>' +
        APP.recentCommunityItems(null, 2).map(pulseItem).join('')) +
    '</div>';

  return '<div>' + APP.coTypePromptHtml() + APP.getStartedHtml('employer') +
    '<div class="page-head"><h2>' + APP.h(co.name) + '</h2><p class="muted">Here\'s what\'s moving in your talent pipeline.</p>' +
    '<button class="btn btn-primary" data-action="go" data-href="#/e/jobs/new">' + APP.icon('plus', 15) + ' Post a job</button></div>' +
    '<div class="stat-row">' + stats + '</div>' +
    '<div class="dash-grid dash-grid-main mt16">' +
    '<section>' +
    '<div class="feed-head"><h2>Recent applicants</h2><a class="link" href="#/e/talent">Search all talent →</a></div>' +
    appList +
    APP.communityBlockHtml('employer') +
    '</section>' +
    '<aside>' +
    '<div class="card"><div class="card-h">Your jobs</div>' +
    (jobsMini || '<div class="empty small">No jobs posted yet.</div>') +
    '<a class="btn btn-outline btn-sm mt16" href="#/e/jobs">Manage all jobs</a>' +
    '</div>' +
    '<div class="card tip-card">' + APP.icon('spark', 18) + '<div><strong>Talent tip</strong><p class="muted small">Use the Find Talent search with the projects slider to find professionals who\'ve shipped similar work before.</p></div></div>' +
    '</aside>' +
    '</div></div>';
};

/* ------------------------------ company profile ------------------------------ */

APP.views['e-company'] = function () {
  const co = APP.company(APP.db.session.companyId);
  if (!co) return '<div class="empty">Company not found.</div>';
  const editing = APP.state.coEdit && APP.profileDraft;
  const d = editing ? APP.profileDraft : co;
  const jobs = APP.companyJobs(co.id);

  let body;
  if (!editing) {
    const shareBox = '<div class="mt16">' + APP.shareHtml({
        title: co.name,
        text: co.name + (co.industry ? ' (' + co.industry + ')' : '') + ' is hiring for SAP jobs on Arnour.',
        tags: '#SAP #Hiring',
        url: APP.shareUrl('#/company/' + co.id)
      }) + '</div>';
    const openRoles = jobs.filter(j => j.status === 'open');
    if (co.companyType === 'partner' && APP.ptOwnHtml) {
      body = '<div class="pt-wide-in">' + APP.ptOwnHtml(co, '<div class="card pt-own-card"><div class="card-h">Open jobs</div>' +
        (openRoles.length ? openRoles.map(j => '<a class="app-item" href="#/e/jobs/' + j.id + '"><div class="grow"><strong>' + APP.h(j.title) + '</strong><small class="muted">' + (j.applicants || []).length + ' applicant(s)</small></div></a>').join('') : '<p class="muted small">None open right now.</p>') + '</div>') + shareBox + '</div>';
    } else
    body = APP.privacyCardHtml() +
      '<div class="card co-banner-card">' +
      '<div class="co-banner"><span class="brand-logo xl">' + APP.h(APP.initials(co.name)) + APP.logoImgHtml(co.logo) + '</span></div>' +
      '<div class="co-banner-body">' +
      '<div class="co-id"><h2>' + APP.h(co.name) + ' ' + APP.coTypeBadgeHtml(co) + '</h2>' +
      '<p class="muted">' + APP.h(co.industry) + ' · ' + APP.h(co.size) + ' · ' + APP.icon('pin', 13) + ' ' + APP.h(APP.locText(co)) + (co.website ? ' · ' + APP.h(co.website) : '') + '</p></div>' +
      (co.contactName ? '<div class="co-contact muted small">' + APP.icon('users', 13) + ' ' + APP.h(co.contactName) + (co.contactTitle ? ' · ' + APP.h(co.contactTitle) : '') + '</div>' : '') +
      '<button class="btn btn-outline btn-sm" data-action="co-edit-on">Edit profile</button>' +
      '</div></div>' +

      (co.about ? '<div class="card"><div class="card-h">About</div><p>' + APP.h(co.about) + '</p></div>' : '') +
      (APP.ptViewHtml ? APP.ptViewHtml(co) : '') +

      '<div class="grid-2">' +
      (co.companyType === 'partner' ? '' : '<div class="card"><div class="card-h">SAP systems in use</div><div class="chip-wrap">' +
      ((co.sapSystems || []).length ? co.sapSystems.map(id => '<span class="chip">' + APP.h(APP.productShort(id)) + '</span>').join('') : '<span class="muted small">Not listed yet.</span>') +
      '</div></div>') +
      '<div class="card"><div class="card-h">Open jobs</div>' +
      (jobs.filter(j => j.status === 'open').length
        ? jobs.filter(j => j.status === 'open').map(j => '<a class="app-item" href="#/e/jobs/' + j.id + '"><div class="grow"><strong>' + APP.h(j.title) + '</strong><small class="muted">' + (j.applicants || []).length + ' applicant(s)</small></div></a>').join('')
        : '<div class="empty small">None open right now.</div>') +
      '</div></div>' +
      '<div class="mt16">' + APP.shareHtml({
        title: co.name,
        text: co.name + (co.industry ? ' (' + co.industry + ')' : '') + ' is hiring for SAP jobs on Arnour.',
        tags: '#SAP #Hiring',
        url: APP.shareUrl('#/company/' + co.id)
      }) + '</div>' +
      '<p class="muted small mt8">Anyone with this link can view your public company page — <a class="link" href="#/company/' + co.id + '" data-action="preview-public" data-href="#/company/' + co.id + '" data-back="#/e/company">open it to preview →</a></p>';
  } else {
    APP._ptHostWiz = false;
    const isPt = d.companyType === 'partner';
    const ptn = isPt ? APP.ptSkillCount(APP.ptEnsure(d)) : 0;
    const pp = isPt ? d.partner : {};
    const sec = [
      { id: 'basics', label: 'Company', sub: 'Name, type and place', ok: !!(d.name && d.country && d.companyType) },
      { id: 'about', label: 'About', sub: isPt ? 'Who you are' : 'What the company does', ok: !!(d.about && d.about.trim()) }
    ].concat(isPt
      ? [{ id: 'skills', label: 'Team skills', sub: 'What your team delivers', ok: ptn > 0 },
         { id: 'reach', label: 'Reach & visibility', sub: 'Countries, size, name', ok: !APP.ptMissing(pp) }]
      : [{ id: 'privacy', label: 'Privacy', sub: 'Who sees your name', ok: true },
         { id: 'systems', label: 'SAP systems', sub: 'What you run', ok: (d.sapSystems || []).length > 0 }]
    ).concat([{ id: 'contact', label: 'Contact', sub: 'Who professionals talk to', ok: !!(d.contactName && d.contactName.trim()) }]);
    sec.pct = Math.round(sec.filter(x => x.ok).length * 100 / sec.length);
    const cur = (sec.find(x => x.id === APP.state.profileSec) || sec[0]).id;
    const ci = sec.findIndex(x => x.id === cur);
    const pane = (id, html) => '<section class="pe-pane" data-pane="' + id + '"' + (cur === id ? '' : ' hidden') + '>' + html + '</section>';
    const PH = {
      basics: '<h3 class="pe-h">Company</h3>' +
        '<div class="field"><span class="label">Company logo <span class="muted">(optional)</span></span>' + APP.photoFieldHtml('company', d.logo, d.name || 'Company', 'logo') + '</div>' +
        '<label class="field"><span class="label">Company name</span><input name="name" class="input" value="' + APP.h(d.name) + '"></label>' +
        APP.coTypeFieldHtml(d.companyType) +
        '<div class="form-grid">' +
        '<label class="field"><span class="label">Industry</span><select name="industry" class="input">' + APP.opt(APP.industries.map(i => [i, i]), d.industry) + '</select></label>' +
        '<label class="field"><span class="label">Size</span><select name="size" class="input">' + APP.opt(APP.companySizes.map(s => [s, s]), d.size) + '</select></label>' +
        '<label class="field"><span class="label">Country *</span><select name="country" class="input">' + APP.countryOptions(d.country) + '</select></label>' +
        APP.cityInputHtml(d.country, d.city) +
        '<label class="field"><span class="label">Website</span><input name="website" class="input" inputmode="url" autocapitalize="off" autocorrect="off" value="' + APP.h(d.website) + '"></label>' +
        '</div>',
      about: '<h3 class="pe-h">About</h3>' +
        (isPt && APP.ptImportSlotHtml ? APP.ptImportSlotHtml() : '') +
        '<label class="field"><span class="label">About</span><textarea name="about" class="input" rows="6" placeholder="' + (isPt ? 'Who is your firm, and what do you do for SAP customers?' : 'What does the company do, and what SAP systems does it run?') + '">' + APP.h(d.about) + '</textarea></label>',
      skills: isPt ? '<h3 class="pe-h">Team skills</h3>' + APP.ptSkillsHtml(d) : '',
      reach: isPt ? '<h3 class="pe-h">Reach &amp; visibility</h3>' + APP.ptDetailsHtml(d) : '',
      privacy: isPt ? '' : '<h3 class="pe-h">Privacy</h3>' + APP.visCo(d, 'coedit'),
      systems: '<h3 class="pe-h">SAP systems in use</h3><div class="field"><div class="chip-wrap">' + APP.chipGroup('profile', 'sapSystems', CATALOG.products, d.sapSystems || []) + '</div></div>',
      contact: '<h3 class="pe-h">Contact</h3><div class="form-grid">' +
        '<label class="field"><span class="label">Contact name</span><input name="contactName" class="input" value="' + APP.h(d.contactName) + '"></label>' +
        '<label class="field"><span class="label">Contact title</span><input name="contactTitle" class="input" value="' + APP.h(d.contactTitle) + '"></label>' +
        '</div>' + APP.contactEmailField(d)
    };
    body =
      APP.editBarHtml('Editing your company profile', 'f-company-edit') +
      '<div class="card pe-card">' +
      '<form data-form="company-edit" id="f-company-edit">' +
      '<div class="pe-layout"><nav class="pe-nav" aria-label="Profile sections">' +
      '<div class="pe-pct"><div class="pe-pct-t"><b>' + sec.pct + '%</b> complete</div><div class="pe-bar"><span style="width:' + sec.pct + '%"></span></div></div>' +
      sec.map(x => '<button type="button" class="pe-tab' + (x.id === cur ? ' on' : '') + '" data-action="psec" data-s="' + x.id + '"><span class="pe-mark ' + (x.ok ? 'ok' : 'todo') + '" aria-hidden="true">' + (x.ok ? '✓' : '!') + '</span><span class="pe-tab-t">' + APP.h(x.label) + '<small>' + APP.h(x.sub) + '</small></span></button>').join('') +
      '</nav><div class="pe-main">' +
      sec.map(x => pane(x.id, PH[x.id])).join('') +
      '<div class="pe-step">' + (ci > 0 ? '<button type="button" class="btn btn-ghost btn-sm" data-action="psec" data-s="' + sec[ci - 1].id + '">← Back</button>' : '<span></span>') +
        (ci < sec.length - 1 ? '<button type="button" class="btn btn-outline btn-sm" data-action="psec" data-s="' + sec[ci + 1].id + '">Next: ' + APP.h(sec[ci + 1].label) + ' →</button>' : '<span></span>') + '</div>' +
      '</div></div>' +
      APP.editFootHtml() +
      '</form></div>';
  }

  return '<div class="narrow' + (editing ? ' pe-wide' : (co.companyType === 'partner' ? ' pt-wide' : '')) + '">' +
    '<div class="crumb"><a class="link" href="#/e/dashboard">← Dashboard</a>' + (editing ? '<span class="pill">Editing</span>' : '') + '</div>' +
    body + '</div>';
};

/* ------------------------------ find talent ------------------------------ */

APP.applyTalentFilters = function (list) {
  const f = APP.state.talentFilters;
  return list.filter(c0 => {
    const c = APP.cv(c0);
    if (f.q) {
      const hay = (APP.consultantFullName(c) + ' ' + c.headline + ' ' + (c.summary || '') + ' ' + APP.roleTypeLine(c) + ' ' + (c.skills || []).map(k => APP.productShort(k.productId) + ' ' + APP.skillSearchName(k.productId, k.moduleId)).join(' ') + ' ' + APP.tagList(c.otherSkills || '').join(' ') + ' ' + APP.tagList(c.otherTools || '').join(' ') + ' ' + (c.specialties || []).map(id => { const x = APP.SPECIAL_IDX[id] || {}; return APP.specialtyName(id) + ' ' + (x.name || '') + ' ' + (x.category || ''); }).join(' ')).toLowerCase();
      if (!hay.includes(f.q.toLowerCase())) return false;
    }
    if (f.product && !(c.skills || []).some(k => k.productId === f.product)) return false;
    if (f.module && !(c.skills || []).some(k => k.productId === f.product && k.moduleId === f.module)) return false;
    if (f.region && f.region !== 'all') {
      const cc = APP.countriesById[c.country];
      if (!cc || cc.region !== f.region) return false;
    }
    if (f.country && c.country !== f.country) return false;
    if (f.nationality && c.nationality !== f.nationality) return false;
    if (f.gender && c.gender !== f.gender) return false;
    if (f.roleType && APP.rtList(c).indexOf(f.roleType) === -1) return false;
    if (f.levels && f.levels.length && !f.levels.includes(c.level)) return false;
    if (f.langs && f.langs.length && !f.langs.some(l => (c.languages || []).includes(l))) return false;
    if (f.availability && c.availability !== f.availability) return false;
    if (f.minYears && c.yearsExp < f.minYears) return false;
    if (f.minProjects) {
      /* roles that don't record per-module counts (PM, Basis, Architect, Support, Key User, Junior) are judged on their single "projects led / programs" number, or not at all */
      const maxProjects = Math.max(0, +c.programs || 0, ...(c.skills || []).map(k => k.projects || 0));
      if (maxProjects < f.minProjects && (APP.countsTracked(c) || +c.programs > 0)) return false;
    }
    if (f.industries && f.industries.length) {
      if (!((c.industries || []).some(x => f.industries.indexOf(x) !== -1))) return false;
    }
    if (f.specialties && f.specialties.length) {
      const mine = c.specialties || [];
      const hit = f.specialties.some(id =>
        mine.indexOf(id) !== -1 ||
        mine.some(x => ((APP.SPECIAL_IDX[x] || {}).categoryId) === id || ((APP.SPECIAL_IDX[id] || {}).categoryId) === x)
      );
      if (!hit) return false;
    }
    if (f.workPref) { if ((c.workPrefs || []).indexOf(f.workPref) === -1) return false; }
    if (f.cert === 'any-module') {
      if (!(c.skills || []).some(k => k.certified)) return false;
    } else if (f.cert === 'in-module') {
      const inModule = f.product && f.module && (c.skills || []).some(k => k.productId === f.product && k.moduleId === f.module && k.certified);
      if (!inModule && f.product && f.module) return false;
      if (!inModule && !(c.skills || []).some(k => k.certified)) return false;
    }
    return true;
  });
};

/* ---- Find Talent: faceted search (v2) ---- */
APP.TF_REGION_LABEL = (r) => (r === 'all' ? 'All' : APP.regionName(r));

/* Every active filter as [key, value, label] — drives the dismissible chips and the per-section counters. */
APP.talentActiveFilters = function (f) {
  const out = [];
  if (f.q) out.push(['q', '', '“' + f.q + '”']);
  if (f.roleType) out.push(['roleType', '', APP.roleTypeLabel(f.roleType) || f.roleType]);
  (f.levels || []).forEach(v => out.push(['levels', v, v]));
  if (f.product) out.push(['product', '', APP.productShort(f.product)]);
  if (f.module) out.push(['module', '', APP.skillName(f.product, f.module)]);
  if (f.cert) out.push(['cert', '', f.cert === 'any-module' ? 'Certified (any module)' : 'Certified in that module']);
  (f.specialties || []).forEach(v => out.push(['specialties', v, APP.specialtyName(v)]));
  if (f.minYears) out.push(['minYears', '', f.minYears + '+ yrs experience']);
  if (f.minProjects) out.push(['minProjects', '', f.minProjects + '+ projects']);
  (f.industries || []).forEach(v => out.push(['industries', v, v]));
  if (f.country) out.push(['country', '', APP.countryName(f.country)]);
  if (f.region && f.region !== 'all') out.push(['region', '', APP.TF_REGION_LABEL(f.region)]);
  if (f.workPref) out.push(['workPref', '', 'Open to ' + f.workPref]);
  if (f.availability) out.push(['availability', '', f.availability]);
  (f.langs || []).forEach(v => out.push(['langs', v, v]));
  if (f.nationality) out.push(['nationality', '', f.nationality]);
  if (f.gender) out.push(['gender', '', APP.genderLabel(f.gender)]);
  return out;
};
APP.TF_SECTION_KEYS = {
  role: ['roleType'], products: ['product', 'module', 'cert'], specialties: ['specialties'],
  experience: ['levels', 'minYears', 'minProjects'], industry: ['industries'], availability: ['availability'],
  location: ['country', 'region', 'workPref'], people: ['langs', 'nationality', 'gender']
};
APP.tfCount = function (active, section) {
  const keys = APP.TF_SECTION_KEYS[section];
  return active.filter(a => keys.indexOf(a[0]) !== -1).length;
};
APP.tfSection = function (key, title, count, openByDefault, body) {
  const st = APP.state.jobDet || {};
  const open = st['tf-' + key] === undefined ? openByDefault : st['tf-' + key];
  return '<details class="tf-sec" data-det="tf-' + key + '"' + (open ? ' open' : '') + '><summary><span class="tf-title">' + APP.h(title) + '</span>' +
    (count ? '<span class="count-pill" title="' + count + ' active">' + count + '</span>' : '') + '</summary><div class="tf-body">' + body + '</div></details>';
};

/* Deterministic "last active" for sample data that carries no timestamp; real activity (sign-in) overrides it. */
APP.lastActive = function (c) {
  if (c.lastActiveTs) return c.lastActiveTs;
  let h = 0; const id = String(c.id || '');
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) % 9973;
  return Date.now() - (h % 21) * 864e5 - (h % 7) * 36e5;
};
/* "Best match" for a search with no job attached: keyword hits, depth in the chosen product/module, certification. */
APP.talentRelevance = function (c, f) {
  c = APP.cv(c);
  let s = 0;
  const q = (f.q || '').toLowerCase().trim();
  if (q) {
    if (APP.consultantFullName(c).toLowerCase().indexOf(q) !== -1) s += 5;
    if ((c.headline || '').toLowerCase().indexOf(q) !== -1) s += 3;
    if ((c.skills || []).some(k => (APP.productShort(k.productId) + ' ' + APP.skillName(k.productId, k.moduleId)).toLowerCase().indexOf(q) !== -1)) s += 2;
  }
  if (f.product) {
    const hit = (c.skills || []).filter(k => k.productId === f.product && (!f.module || k.moduleId === f.module));
    s += Math.min(20, Math.max(0, ...hit.map(k => Number(k.projects) || 0))) + (hit.some(k => k.certified) ? 5 : 0);
  }
  if ((c.skills || []).some(k => k.certified)) s += 1;
  return s;
};
APP.sortTalent = function (list, f) {
  const mode = f.sort || 'best';
  const idx = new Map(list.map((c, i) => [c.id, i]));
  const key = mode === 'years' ? (c => Number(c.yearsExp) || 0) : mode === 'active' ? (c => APP.lastActive(c)) : (c => APP.talentRelevance(c, f));
  return list.slice().sort((a, b) => (APP.profileReady(b) - APP.profileReady(a)) || key(b) - key(a) || idx.get(a.id) - idx.get(b.id)); /* profiles still in progress (no SAP skills yet) come last */
};
APP.TF_SORTS = [['best', 'Best match'], ['years', 'Years of experience'], ['active', 'Recently active']];

APP.activeFilterBarHtml = function (all) {
  const active = all.filter(a => ['product', 'module', 'country'].indexOf(a[0]) === -1);
  if (!active.length) return '';
  return '<div class="af-bar" role="region" aria-label="Active filters"><span class="af-label">Active filters</span>' +
    active.map(a => '<button type="button" class="chip chip-on af-chip" data-action="tf-remove" data-key="' + a[0] + '" data-value="' + APP.h(a[1]) + '" aria-label="Remove filter ' + APP.h(a[2]) + '">' + APP.h(a[2]) + ' <span aria-hidden="true">✕</span></button>').join('') +
    '<button type="button" class="link af-clear" data-action="talent-reset">Clear all</button></div>';
};

/* Phones and tablets: the filter panel is a full-screen sheet with a fixed top bar (Reset, close) and a fixed bottom button (see css, "Filter sheet"). */
APP.tfCloseBtn = function () { return '<button type="button" class="tf-close" data-action="tf-toggle" aria-label="Close filters">✕</button>'; };
APP.tfFootHtml = function (label) { return '<div class="tf-foot"><button type="button" class="btn btn-primary btn-block tf-show" data-action="tf-toggle">' + APP.h(label) + '</button></div>'; };
APP.talentFilterPanelHtml = function (f, active, nShown) {
  const cnt = (s) => APP.tfCount(active, s);
  const sel = (name, opts, cur, any) => '<select name="' + name + '" class="input" aria-label="' + APP.h(any) + '"><option value="">' + APP.h(any) + '</option>' + opts + '</select>';
  const roleBody = '<select name="roleType" class="input" aria-label="Role type"><option value="">Any role type</option>' + APP.roleTypes.map(t => '<option value="' + t.id + '"' + (f.roleType === t.id ? ' selected' : '') + '>' + APP.h(t.name) + '</option>').join('') + '</select>';
  const prodBody =
    '<label class="field"><span class="label">SAP product</span><select name="product" class="input"><option value="">Any product</option>' + APP.productOptions(f.product) + '</select></label>' +
    '<label class="field"><span class="label">Module</span><select name="module" class="input">' + APP.moduleOptions(f.product || null, f.module) + '</select></label>' +
    '<div class="field"><span class="label">Certification</span><div class="chip-wrap">' + APP.chipGroup('talentFilters', 'cert', [{ id: '', name: 'Any' }, { id: 'any-module', name: 'Certified (any module)' }, { id: 'in-module', name: 'Certified in that module' }], f.cert, true) + '</div></div>';
  const specBody = '<div class="spec-panel">' + APP.specialtyChipsHtml('talentFilters', f.specialties || []) + '</div><p class="field-hint">Shows professionals with any of the specialties you pick.</p>';
  const expBody =
    '<div class="field"><span class="label">Level</span><div class="chip-wrap">' + APP.chipGroup('talentFilters', 'levels', APP.levels, f.levels) + '</div></div>' +
    '<div class="range-row"><span class="label">Min experience</span><output>' + f.minYears + ' yrs</output><input type="range" class="range" min="0" max="20" value="' + f.minYears + '" name="minYears" data-slider-out data-suffix=" yrs"></div>' +
    '<div class="range-row"><span class="label">Min projects (any skill)</span><output>' + f.minProjects + '</output><input type="range" class="range" min="0" max="15" value="' + f.minProjects + '" name="minProjects" data-slider-out></div>';
  const indBody = '<div class="chip-wrap">' + APP.chipGroup('talentFilters', 'industries', APP.industries, f.industries) + '</div>';
  const availBody = '<label class="field"><span class="label">Can start</span><select name="availability" class="input"><option value="">Any</option>' + APP.opt(APP.availability.map(a => [a, a]), f.availability) + '</select></label>';
  const locBody =
    '<label class="field"><span class="label">Country</span><select name="country" class="input"><option value="">Any country</option>' + APP.countryOptions(f.country, true) + '</select></label>' +
    '<div class="field"><span class="label">Region</span><div class="chip-wrap">' + ['all'].concat(Object.keys(APP.regions)).map(r =>
      '<button type="button" class="chip ' + (f.region === r ? 'chip-on' : '') + '" data-action="chip" data-scope="talentFilters" data-group="region" data-single="1" data-value="' + r + '">' + APP.TF_REGION_LABEL(r) + '</button>').join('') + '</div></div>' +
    '<label class="field"><span class="label">Work preference</span><select name="workPref" class="input"><option value="">Any</option>' + APP.opt(APP.workPrefs.map(w => [w, w]), f.workPref) + '</select></label>';
  const peopleBody =
    '<div class="field"><span class="label">Languages</span><div class="chip-wrap">' + APP.chipGroup('talentFilters', 'langs', APP.languages, f.langs) + '</div></div>' +
    '<label class="field"><span class="label">Nationality</span><select name="nationality" class="input"><option value="">Any</option>' + APP.opt(APP.nationalities.map(n => [n, n]), f.nationality) + '</select></label>' +
    '<label class="field"><span class="label">Gender</span><select name="gender" class="input"><option value="">Any</option>' + APP.opt(APP.genders, f.gender) + '</select></label>';
  return '<form data-form="talent-search" class="filters card' + (APP.state.tfMobile ? ' tf-open' : '') + '" id="tf-panel">' +
    '<div class="card-h">Filters' + (active.length ? ' <span class="count-pill">' + active.length + '</span>' : '') + ' <button type="button" class="link" data-action="talent-reset">Reset</button>' + APP.tfCloseBtn() + '</div>' +
    APP.tfSection('role', 'Role type', cnt('role'), true, roleBody) +
    APP.tfSection('products', 'SAP products & modules', cnt('products'), true, prodBody) +
    APP.tfSection('specialties', 'Specialties', cnt('specialties'), false, specBody) +
    APP.tfSection('experience', 'Experience', cnt('experience'), false, expBody) +
    APP.tfSection('industry', 'Industry solutions', cnt('industry'), false, indBody) +
    APP.tfSection('availability', 'Availability', cnt('availability'), false, availBody) +
    APP.tfSection('location', 'Location & work style', cnt('location'), false, locBody) +
    APP.tfSection('people', 'Language, nationality & gender', cnt('people'), false, peopleBody) +
    APP.tfFootHtml('Show ' + nShown + ' professional' + (nShown === 1 ? '' : 's')) +
    '</form>';
};

APP.views['e-talent'] = function () {
  const f = APP.state.talentFilters;
  const all = Object.values(APP.db.consultants);
  const results = APP.sortTalent(APP.applyTalentFilters(all), f);
  const active = APP.talentActiveFilters(f);
  const list = results.map(c => APP.talentCard(c)).join('');
  const sortSel = '<select name="sort" class="input rb-sort-sel" aria-label="Sort professionals">' + APP.TF_SORTS.map(s => '<option value="' + s[0] + '"' + ((f.sort || 'best') === s[0] ? ' selected' : '') + '>' + s[1] + '</option>').join('') + '</select>';
  const bar =
    '<form data-form="talent-q" class="results-bar">' +
    '<div class="rb-search"><span class="nav-search-ico">' + APP.icon('search') + '</span>' + active.filter(a => ['product', 'module', 'country'].indexOf(a[0]) !== -1).map(a => '<button type="button" class="chip chip-on rb-chip" data-action="tf-remove" data-key="' + a[0] + '" data-value="' + APP.h(a[1]) + '" aria-label="Remove filter ' + APP.h(a[2]) + '">' + APP.h(a[2].split(a[0] === 'product' ? ' / ' : ' (')[0]) + ' <span aria-hidden="true">✕</span></button>').join('') + '<input name="q" value="' + APP.h(f.q) + '" placeholder="Search name, headline or skill…" aria-label="Search professionals"><button type="submit" class="btn btn-primary btn-sm">Search</button></div>' +
    '<div class="rb-row"><button type="button" class="btn btn-outline btn-sm tf-mobile-btn" data-action="tf-toggle" aria-controls="tf-panel" aria-expanded="' + (APP.state.tfMobile ? 'true' : 'false') + '">Filters' + (active.length ? ' (' + active.length + ')' : '') + '</button>' +
    '<span class="rb-count" role="status" aria-live="polite">Showing <strong>' + results.length + '</strong>' + (results.length !== all.length ? ' of ' + all.length : '') + ' SAP professional' + (results.length === 1 ? '' : 's') + '</span>' +
    '<span class="grow"></span><label class="rb-sort"><span>Sort</span>' + sortSel + '</label></div>' +
    '</form>';
  return '<div class="search-layout">' +
    APP.talentFilterPanelHtml(f, active, results.length) +
    '<section>' + bar + APP.activeFilterBarHtml(active) +
    '<div id="tf-results">' + (list || APP.emptyStateHtml({ icon: 'filter', title: 'No SAP professionals match these criteria', text: 'Try removing module filters or widening your location search.', action: 'reset-filters', actionLabel: 'Reset all filters' })) + '</div>' +
    '</section></div>';
};

/* the admin's Talent search: the same page companies use, over the people list as other users see it (private professionals stay anonymous) */
APP.views['a-talent'] = function () {
  if (APP.backend && APP.backend.loadAdminDirectory && APP.backend.loadAdminDirectory() === 'loading') return '<div class="live-splash"><p class="muted">Loading professionals…</p></div>';
  return APP.views['e-talent'].apply(this, arguments);
};

/* ------------------------------ talent detail ------------------------------ */

APP.views['e-talent-detail'] = function (ctx) {
  const c0 = APP.consultant(ctx.p[0]);
  if (!c0) return '<div class="empty">Professional not found.</div>';
  const pv = !!ctx.preview;
  const c = APP.cv(c0, pv);
  const name = APP.consultantFullName(c);
  const E = APP.h;
  const sess = APP.db.session;

  /* ---- community footprint ---- */
  const tcs = APP.communityStats(c.id);
  const tbits = [];
  if (tcs.questions) tbits.push(tcs.questions + ' question' + (tcs.questions > 1 ? 's' : ''));
  if (tcs.answers) tbits.push(tcs.answers + ' answer' + (tcs.answers > 1 ? 's' : ''));
  if (tcs.articles) tbits.push(tcs.articles + ' article' + (tcs.articles > 1 ? 's' : ''));
  if (tcs.acceptedAnswers) tbits.push(tcs.acceptedAnswers + ' marked accepted');
  { const rp = APP.reputation(c.id); if (rp.level) tbits.unshift(rp.levelName + ' · ' + rp.points + ' pts'); }
  const commSec = tbits.length
    ? '<section class="jd-sec"><h2>' + APP.icon('spark', 16) + ' In the community</h2><p class="muted">' + E(tbits.join(' · ')) + ' — an active community footprint is a strong delivery signal.</p></section>' : '';

  /* ---- SAP experience: one block per product ---- */
  const byProd = {};
  (c.skills || []).forEach(k => { (byProd[k.productId] = byProd[k.productId] || []).push(k); });
  const prodHtml = Object.keys(byProd).map(pid => {
    const list = byProd[pid].slice().sort((a, b) => (Number(b.projects) || 0) - (Number(a.projects) || 0));
    const tot = list.reduce((n, k) => n + (Number(k.projects) || 0), 0);
    return '<div class="td-prod"><div class="td-prod-h"><strong>' + E(APP.productShort(pid)) + '</strong><span class="muted small">' + tot + ' project' + (tot === 1 ? '' : 's') + '</span></div>' +
      '<ul class="td-mods">' + list.map(k => '<li><span>' + E(APP.skillName(k.productId, k.moduleId)) + (k.certified ? ' <span class="td-cert" title="Certified">' + APP.icon('check', 12) + ' Certified</span>' : '') + '</span><b>' + (Number(k.projects) || 0) + '</b></li>').join('') + '</ul></div>';
  }).join('');
  const expSec = '<section class="jd-sec"><h2>SAP experience</h2>' +
    (prodHtml ? '<p class="muted small td-hint">Projects delivered per module</p><div class="td-prods">' + prodHtml + '</div>' : '<p class="muted">No skills tagged.</p>') + '</section>';

  const chips = (arr) => arr.map(x => '<span class="chip">' + E(x) + '</span>').join('');
  const specs = (c.specialties || []).map(id => '<span class="chip" title="' + E(APP.specialtyLabel(id)) + '">' + E(APP.specialtyName(id)) + '</span>').join('') + chips(c.otherSkills || []);
  const detail = (title, body) => body ? '<div class="td-det"><h3>' + title + '</h3><div class="chip-wrap">' + body + '</div></div>' : '';
  const detSec = (c.industries || []).length || specs || (c.otherTools || []).length || (c.languages || []).length
    ? '<section class="jd-sec"><h2>Profile details</h2>' +
      detail('Industries', chips(c.industries || [])) + detail('Specialties', specs) + detail('Other tools &amp; third-party solutions', chips(c.otherTools || [])) + detail('Languages', chips(c.languages || [])) + '</section>' : '';

  const aboutSec = c.summary ? '<section class="jd-sec"><h2>About</h2><div class="job-desc-full">' + E(c.summary) + '</div></section>' : '';

  /* ---- side panel: actions + fit with this company's open roles ---- */
  const myJobs = sess && sess.companyId ? APP.companyJobs(sess.companyId).filter(j => j.status === 'open') : [];
  const fits = myJobs
    .filter(j => (j.applicants || []).indexOf(c.id) !== -1 || (APP.certOkForJob(c, j) && APP.langOkForJob(c, j)))
    .map(j => ({ j: j, score: APP.matchScore(c, j) }))
    .sort((a, b) => b.score - a.score).slice(0, 5);
  const fitRows = fits.map(x => {
    const b = APP.matchBand(x.score);
    const applied = (x.j.applicants || []).indexOf(c.id) !== -1;
    const invited = (x.j.invited || []).indexOf(c.id) !== -1;
    const why = APP.fitReasons(c, x.j).slice(0, 3);
    const act = applied ? '<span class="pill inv">' + APP.icon('check', 12) + ' Applied</span>'
      : invited ? '<span class="pill inv">' + APP.icon('check', 12) + ' Invited</span>'
      : '<button class="btn btn-outline btn-sm" data-action="invite" data-cid="' + c.id + '" data-jid="' + x.j.id + '">Invite to apply</button>';
    return '<li class="td-fit"><div class="td-fit-top"><a class="td-fit-t" href="#/e/jobs/' + x.j.id + '">' + E(x.j.title) + '</a><span class="match ' + b.cls + '">' + x.score + '%</span></div>' +
      (why.length ? '<p class="muted small">' + E(why.join(' · ')) + '</p>' : '') + '<div class="td-fit-a">' + act + '</div></li>';
  }).join('');

  const side = pv
    ? '<aside class="jd-side"><div class="card jd-act"><button class="btn btn-primary jd-apply" disabled>' + APP.icon('lock', 15) + ' Request introduction</button><p class="muted small td-cvnote">Companies see this button. If you accept, they get your name, photo and CV (your choice).</p></div></aside>'
    : '<aside class="jd-side"><div class="card jd-act">' +
    (c._anon
      ? APP.talentContactHtml(c) + '<p class="muted small td-cvnote">' + APP.icon('lock', 12) + ' This professional is anonymous. Name, photo and CV are shared if they accept your introduction.</p></div>'
      : '<button class="btn btn-primary jd-apply" data-action="start-chat" data-cid="' + c.id + '">' + APP.icon('clip', 15) + ' Message ' + E(c.firstName || name) + '</button>' +
        '<button class="btn btn-outline btn-sm td-cv" data-action="start-chat" data-cid="' + c.id + '">' + APP.icon('file', 13) + ' Request CV</button>' +
        '<p class="muted small td-cvnote">CVs are shared in the inbox when the professional chooses to.</p></div>') +
    (fitRows ? '<div class="card jd-match"><h2>Fit with your open jobs</h2><ul class="td-fits">' + fitRows + '</ul></div>' : '') +
    '</aside>';

  const similar = pv ? [] : Object.values(APP.db.consultants)
    .filter(x => x.id !== c.id && (x.skills || []).some(k => c.skills.some(s => s.productId === k.productId)))
    .slice(0, 3);

  const facts = [
    ['pin', APP.locText(c)],
    ['users', [c.nationality, c.level, c.yearsExp ? c.yearsExp + ' yrs exp' : ''].filter(Boolean).join(' · ')],
    ['briefcase', c.roleType ? APP.roleTypeLine(c) : ''],
    ['check', c.availability],
    ['home', c.workPrefs && c.workPrefs.length ? 'Open to ' + c.workPrefs.join(' / ') : '']
  ].filter(f => f[1]).map(f => '<span>' + APP.icon(f[0], 14) + ' ' + E(f[1]) + '</span>').join('');

  return '<div class="jd">' +
    (pv ? '<div class="crumb"><a class="link" href="#/c/profile">← Back to my profile</a></div><div class="card preview-banner">' + APP.icon('lock', 16) + '<div><b>This is how companies see you in anonymous mode</b><div class="muted small">' + (c0.anon ? 'Anonymous mode is on.' : 'Anonymous mode is currently off — companies see your full profile. Turn it on from your profile.') + '</div></div></div>' : APP.crumbHtml('#/e/talent', 'Talent search')) +
    '<header class="jd-head card td-head">' + APP.avatarHtml(name, 'xl', c._anon, c.photo) +
    '<div class="grow"><h1 class="jd-title">' + E(name) + APP.samplePill(c) + (c._anon ? ' <span class="pill anon-pill">' + APP.icon('lock', 12) + ' Anonymous</span>' : '') + '</h1>' +
    (APP.LIVE && c.sample ? '<p class="sample-note">Sample profile, for illustration. Messages to sample profiles are not answered.</p>' : '') +
    (c.headline ? '<p class="muted td-headline">' + E(c.headline) + '</p>' : '') +
    '<div class="job-meta">' + facts + '</div>' +
    '<div class="td-keys">' + (APP.SHOW_RATES ? '<span class="td-key"><small>Rate</small><b>' + APP.rateHtml(c) + '</b></span>' : '') +
    (c.linkedin ? '<a class="ext-link" href="' + E(APP.normUrl(c.linkedin)) + '" target="_blank" rel="noopener">' + APP.icon('ext', 14) + ' LinkedIn</a>' : '') +
    '</div></div></header>' +
    '<div class="jd-grid"><div class="jd-main card">' + aboutSec + (APP.isLeadRole(c) ? detSec + expSec : expSec + detSec) + (APP.certsSectionHtml ? APP.certsSectionHtml(c) : '') + commSec + '</div>' + side + '</div>' +
    (similar.length ? '<div class="feed-head mt16"><h3>Similar talent</h3></div><div>' + similar.map(x => APP.talentCard(x)).join('') + '</div>' : '') +
    '</div>';
};

/* ------------------------------ jobs list / post / detail ------------------------------ */

APP.views['e-jobs'] = function () {
  const co = APP.company(APP.db.session.companyId);
  if (!co) return '<div class="empty">Company not found.</div>';
  const allJobs = APP.companyJobs(co.id).sort((a, b) => b.postedTs - a.postedTs);
  const liveJobs = allJobs.filter(j => j.status === 'open');
  const draftJobs = allJobs.filter(j => j.status === 'draft').sort((a, b) => (b.editedTs || b.postedTs || 0) - (a.editedTs || a.postedTs || 0));
  const closedJobs = allJobs.filter(j => j.status !== 'open' && j.status !== 'draft');
  const tab = location.hash === '#/e/intros' ? 'intros'
    : (['live', 'drafts', 'closed'].indexOf(APP.state.rolesTab) !== -1 ? APP.state.rolesTab : (liveJobs.length || !draftJobs.length ? 'live' : 'drafts'));
  const q = String(APP.state.rolesQ || '').toLowerCase().trim();
  const hit = j => !q || (String(j.title || '') + ' ' + APP.locText(j)).toLowerCase().indexOf(q) !== -1;
  const qAttr = j => ' data-q="' + APP.h((String(j.title || '') + ' ' + APP.locText(j)).toLowerCase()) + '"' + (hit(j) ? '' : ' hidden');
  /* one badge per role: Live (green), Draft (amber), Closed (grey) */
  const badge = j => j.status === 'open' ? '<span class="pill inv role-st">Live</span>' : j.status === 'draft' ? '<span class="pill warn-pill role-st">Draft</span>' : '<span class="pill muted-pill role-st">Closed</span>';

  const metaHtml = (j, extra) => '<p class="rc-meta">' + APP.icon('pin', 13) + ' ' + APP.h(APP.locText(j) || 'No location yet') + (j.remote ? '<span class="rc-dot">·</span>Remote-friendly' : '') + extra + '</p>';
  const draftCard = j =>
    '<div class="card job-card draft-card" data-action="go" data-href="#/e/jobs/' + j.id + '" style="cursor:pointer"' + qAttr(j) + '>' +
    '<div class="job-top"><div class="job-tt"><h3>' + APP.h(j.title || 'Untitled') + ' ' + badge(j) + '</h3>' +
    metaHtml(j, '<span class="rc-dot">·</span>Saved ' + APP.timeAgo(j.editedTs || j.postedTs)) + '</div></div>' +
    '<div class="rc-bottom"><div class="rc-acts draft-acts"><button type="button" class="btn btn-primary btn-sm" data-action="go" data-href="#/e/jobs/' + j.id + '/edit">Continue editing</button>' +
    '<button type="button" class="btn btn-outline btn-sm" data-action="job-publish" data-id="' + j.id + '">Publish</button>' +
    '<button type="button" class="btn btn-ghost btn-sm" data-action="job-delete" data-id="' + j.id + '">Delete</button></div></div></div>';
  const roleCard = j => {
    const nA = (j.applicants || []).length, nNew = APP.newApplicants1(co, j);
    return '<div class="card job-card role-card ' + (j.status === 'open' ? 'is-live' : 'is-closed') + '" data-action="go" data-href="#/e/jobs/' + j.id + '" style="cursor:pointer"' + qAttr(j) + '>' +
    '<div class="job-top"><div class="job-tt"><h3>' + APP.h(j.title) + ' ' + badge(j) + '</h3>' +
    metaHtml(j, '<span class="rc-dot">·</span>Posted ' + APP.timeAgo(j.postedTs) + (j.editedTs ? '<span class="rc-dot">·</span>Edited ' + APP.timeAgo(j.editedTs) : '')) + '</div>' +
    '<div class="rc-stats"><span class="rc-ap' + (nA ? '' : ' none') + '">' + APP.icon('users', 14) + ' ' + nA + ' applicant' + (nA === 1 ? '' : 's') + '</span>' + (nNew ? '<span class="pill new-pill">' + nNew + ' new</span>' : '') + (APP.safeApplyUrl(j) ? '<span class="pill ext-pill" title="Candidates apply on your career portal">' + APP.icon('ext', 12) + ' Applies on your site</span>' : '') + '</div></div>' +
    '<div class="rc-bottom">' +
    '<div class="job-reqs">' + APP.pillsHtml(APP.reqPillLabels(j), 4, '#/e/jobs/' + j.id) + (APP.jobIndustries(j).length ? '<span class="chip" title="' + APP.h(APP.jobIndustries(j).join(', ')) + '">' + APP.h(APP.jobIndustryLabel(j, 2)) + '</span>' : '') + (j.certification ? '<span class="chip">' + APP.h('Cert: ' + (j.certification === 'required' ? 'required' : 'preferred')) + '</span>' : '') + (j.preferredLangs && j.preferredLangs.length ? '<span class="chip">' + APP.h('Preferred: ' + j.preferredLangs.join(', ')) + '</span>' : '') + (j.preferredSpecialties && j.preferredSpecialties.length ? '<span class="chip">' + APP.h('Preferred: ' + j.preferredSpecialties.map(id => APP.specialtyName(id)).join(', ')) + '</span>' : '') + '</div>' +
    '<div class="rc-acts">' + (j.status === 'open' ? '' : '<button type="button" class="btn btn-outline btn-sm" data-action="reopen-job" data-id="' + j.id + '">Reopen</button>') +
    '<button class="btn btn-outline btn-sm" data-action="go" data-href="#/e/jobs/' + j.id + '/edit">Edit</button></div></div>' +
    '</div>';
  };

  const tabBtn = (id, label, n) => '<button type="button" role="tab" aria-selected="' + (tab === id) + '" class="seg-tab st-' + id + (tab === id ? ' on' : '') + '" data-action="roles-tab" data-tab="' + id + '">' + label + ' <span class="seg-n">' + n + '</span></button>';
  const nIntro = APP.pendingIntrosFor();
  const tabs = '<div class="seg-tabs jd-tabs roles-tabs" role="tablist" aria-label="My jobs">' +
    tabBtn('live', 'Live', liveJobs.length) + tabBtn('drafts', 'Drafts', draftJobs.length) + tabBtn('closed', 'Closed', closedJobs.length) +
    '<a role="tab" aria-selected="' + (tab === 'intros') + '" class="seg-tab' + (tab === 'intros' ? ' on' : '') + '" href="#/e/intros">Introductions' + (nIntro ? ' <span class="seg-n seg-alert">' + nIntro + '</span>' : '') + '</a></div>';
  const nNewA = APP.newApplicants(co);
  const attn = APP.attnLineHtml([
    nNewA ? '<strong>' + nNewA + ' new applicant' + (nNewA > 1 ? 's' : '') + '</strong> — marked “new” on the jobs below' : '',
    nIntro ? '<a class="link" href="#/e/intros">' + nIntro + ' introduction request' + (nIntro > 1 ? 's' : '') + ' waiting for your answer</a>' : ''
  ]);

  const EMPTY = {
    live: 'No live jobs right now. Post a job, or publish a draft.',
    drafts: 'No drafts. Jobs you save as a draft appear here, and only you can see them.',
    closed: 'No closed jobs yet.'
  };
  const LEAD = {
    live: 'Professionals can see and apply to these now.',
    drafts: 'Only you can see these. Publish a draft when it is ready.',
    closed: 'No longer visible to professionals. Reopen a job to bring it back.'
  };
  const cur = tab === 'live' ? liveJobs : tab === 'drafts' ? draftJobs : closedJobs;
  const list = tab === 'intros' ? '' : cur.map(tab === 'drafts' ? draftCard : roleCard).join('');
  const pane = tab === 'intros' ? APP.introsPageHtml(true)
    : (allJobs.length ? '<div class="roles-tools"><div class="roles-sw">' + APP.icon('search', 16) + '<input type="search" class="input roles-q" data-roles-q placeholder="Search your jobs" aria-label="Search your jobs" autocomplete="off" value="' + APP.h(APP.state.rolesQ || '') + '"></div><p class="muted small roles-lead">' + LEAD[tab] + '</p></div>' : '') +
      '<div class="roles-list">' + (list || '<div class="card empty">' + (allJobs.length ? EMPTY[tab] : 'No jobs posted yet — your first job takes about a minute.') + '</div>') +
      (cur.length ? '<div class="card empty roles-nomatch"' + (cur.some(hit) ? ' hidden' : '') + '>No jobs match your search.</div>' : '') + '</div>';
  return '<div class="narrow">' +
    '<div class="page-head"><h2>My jobs</h2>' +
    '<button class="btn btn-primary" data-action="go" data-href="#/e/jobs/new">' + APP.icon('plus', 15) + ' Post a job</button></div>' + tabs + (tab === 'live' ? attn : '') + pane +
    '</div>';
};

/* search box on My roles: hides the cards that do not match, no page reload */
if (typeof document !== 'undefined' && document.addEventListener) document.addEventListener('input', function (e) {
  const t = e.target;
  if (!t || !t.matches || !t.matches('input[data-roles-q]')) return;
  const q = t.value.toLowerCase().trim();
  APP.state.rolesQ = t.value;
  const cards = document.querySelectorAll('.roles-list .job-card[data-q]');
  let n = 0;
  cards.forEach(c => { const ok = !q || c.getAttribute('data-q').indexOf(q) !== -1; c.hidden = !ok; if (ok) n++; });
  const none = document.querySelector('.roles-nomatch'); if (none) none.hidden = n > 0 || !cards.length;
});

APP.jobNewDefaults = function () {
  return {
    title: '', roleType: '', city: '', country: '', remote: false, employmentType: 'Contract',
    duration: '6 months', currency: 'USD', ratePeriod: 'day', rateMin: '', rateMax: '',
    minExp: '', level: '', mustLevel: false, mustExp: false, industries: [], industry: '', certification: '',
    languages: [], preferredLangs: [], preferredSpecialties: [], requires: [{ productId: 's4onprem', moduleId: '', minProjects: 0, orPrev: false }], description: ''
  };
};

/* One form for posting and editing a role. mode 'edit' pre-fills from the saved role (draft.editId). */
APP.jobFormView = function (mode) {
  const co = APP.company(APP.db.session.companyId);
  if (!co) return '<div class="empty">Company not found.</div>';
  const editing = mode === 'edit';
  if (!editing && (!APP.jobNewDraft || APP.jobNewDraft.editId)) { APP.jobNewDraft = Object.assign(APP.jobNewDefaults(), { country: co.country, city: co.city, confidential: co.confidentialDefault === true }); APP.state.jobStep = 1; APP.state.jobErr = null; APP.state.reqShut = {}; }
  const d = APP.jobNewDraft;
  /* field messages show on Post a role, and when a saved draft is published from its edit page */
  const showErr = !editing || !!(d.editId && APP.db.jobs[d.editId] && APP.db.jobs[d.editId].status === 'draft');

  const st = APP.state.jobDet || {};
  const nSpec = (d.preferredSpecialties || []).length;
  const nMore = (d.industries || []).length;
  const openSpec = st.spec !== undefined ? st.spec : nSpec > 0;
  const openMore = st.more !== undefined ? st.more : editing;
  const sec = (n, title, sub, body, cls) =>
    '<section class="card form-sec' + (cls ? ' ' + cls : '') + '"><div class="sec-h"><span class="sec-n">' + n + '</span><div><h3>' + title + (sub ? APP.hintHtml(sub) : '') + '</h3></div></div>' + body + '</section>';

  const err = (k) => (showErr && APP.state.jobErr && APP.state.jobErr[k]) ? '<p class="field-error" role="alert" data-for="' + k + '">' + APP.h(APP.state.jobErr[k]) + '</p>' : '';
  const basics =
    '<label class="field"><span class="label">Job title *</span><input name="title" class="input" value="' + APP.h(d.title) + '" placeholder="S/4HANA FICO Consultant"' + (showErr && APP.state.jobErr && APP.state.jobErr.title ? ' aria-invalid="true"' : '') + '>' + err('title') + '</label>' +
    '<label class="field"><span class="label">Role type *' + APP.hintHtml((d.roleType && APP.roleTypeById[d.roleType] ? APP.h(APP.roleTypeById[d.roleType].sub) + ' ' : '') + 'It decides how professionals are ranked — for example, project managers are matched on delivery experience, not on every SAP module.') + '</span><select name="roleType" class="input"' + (showErr && APP.state.jobErr && APP.state.jobErr.roleType ? ' aria-invalid="true"' : '') + '>' +
    APP.opt([['', 'Select the type of role…']].concat(APP.roleTypes.map(t => [t.id, t.name])), d.roleType) + '</select>' +
    err('roleType') + '</label>' +
    '<div class="form-grid">' +
    '<label class="field"><span class="label">Country *</span><select name="country" class="input">' + APP.countryOptions(d.country) + '</select></label>' +
    APP.cityInputHtml(d.country, d.city) +
    '<label class="field"><span class="label">Type *</span><select name="employmentType" class="input"' + (showErr && APP.state.jobErr && APP.state.jobErr.employmentType ? ' aria-invalid="true"' : '') + '>' + APP.opt((d.employmentType ? [] : [['', 'Choose…']]).concat(APP.jobTypes.map(t => [t, t])), d.employmentType || '') + '</select>' + err('employmentType') + '</label>' +
    '<label class="field"><span class="label">Duration</span><select name="duration" class="input">' + APP.opt(((d.employmentType === 'Full-time') ? ['Permanent'] : APP.durations.filter(x => x !== 'Permanent')).map(x => [x, x]), d.duration) + '</select></label>' +
    '</div>' +
    '<div class="apply-wrap' + (APP.coHidden(co, d) ? ' conf-on' : '') + '">' +
    '<p class="muted small conf-apply-note">' + APP.icon('lock', 13) + ' Confidential jobs take applications on Arnour, so the link to your career portal is not used: it would show your company\'s name.</p>' +
    '<label class="field apply-url-field"><span class="label">Apply on your own career portal <span class="muted">(optional)</span>' + APP.hintHtml('Add a link and candidates apply on your site instead of on Arnour. Leave it empty to receive applications here.') + '</span><input name="applyUrl" type="url" inputmode="url" class="input" value="' + APP.h(d.applyUrl || '') + '" placeholder="https://careers.yourcompany.com/job/123"' + (showErr && APP.state.jobErr && APP.state.jobErr.applyUrl ? ' aria-invalid="true"' : '') + '>' + err('applyUrl') +
      '</label></div>' +
    '<label class="field checkbox-field"><input type="checkbox" name="remote" ' + (d.remote ? 'checked' : '') + '> Remote-friendly</label>' +
    '<label class="field checkbox-field chk-line"><input type="checkbox" name="confidential" ' + (APP.coHidden(co, d) ? 'checked' : '') + '> <span>Keep my company confidential for this job<small class="muted"> — professionals see “Confidential company” on this job until an introduction about it is accepted. Your other jobs and company page are not affected.</small></span></label>';

  const reqPart =
    '<div class="skill-rows req-list' + ((showErr && APP.state.jobErr && APP.state.jobErr.req) ? ' has-err' : '') + '">' + APP.jobReqRowsHtml(d.requires, 'must') + '</div>' +
    err('req') +
    '<button type="button" class="add-row" data-action="add-req">' + APP.icon('plus', 14) + ' Add requirement</button>' +
    '<div id="req-summary">' + APP.jobReqSummary(d) + '</div>';
  const specPart =
    '<details class="opt-box" data-det="spec"' + (openSpec ? ' open' : '') + '><summary>Preferred specialties <span class="muted">(optional)</span>' + (nSpec ? ' <span class="count-pill">' + nSpec + ' selected</span>' : '') + '</summary>' +
    '<p class="field-hint">Ranks the job higher for professionals with these — never hides it.</p>' +
    '<div class="spec-panel">' + APP.specialtyChipsHtml('jobNew', d.preferredSpecialties || [], 'preferredSpecialties', { roles: d.roleType ? [d.roleType] : [], sugLabel: 'Common for this role type' }) + '</div></details>';
  const leadJ = APP.LEAD_RTS.includes(d.roleType);
  const progLbl = leadJ ? ((APP.ROLE_PROFILE[d.roleType] || {}).prog || 'Programs delivered') : '';
  const expertise =
    '<p class="field-hint">' + APP.icon('spark', 14) + ' For this job, expertise matters most. Pick the specialties in the table below (Nice or Must). Industries rank the job higher for professionals who have them — they never hide it.</p>' +
    '<div class="field"><span class="label">Industries <span class="muted">(optional)</span></span><div class="chip-wrap">' + APP.chipGroup('jobNew', 'industries', APP.industries, d.industries) + '</div></div>';
  const skills = '<p class="field-hint">' + APP.icon('spark', 14) + ' These drive matching — professionals whose product + module fits rank at the top of their feed.</p>' + reqPart + (leadJ ? '' : specPart);

  /* Products: two boxes ("Must have" / "Nice to have"). Everything about the person is one compact table with a Nice | Must switch per row. */
  const sw = (key, isMust) => '<span class="mn-sw" role="group" aria-label="How strict">' +
    '<button type="button" class="seg' + (isMust ? '' : ' on') + '" data-action="job-must" data-key="' + key + '" data-val="nice" aria-pressed="' + (isMust ? 'false' : 'true') + '">Nice</button>' +
    '<button type="button" class="seg' + (isMust ? ' on' : '') + '" data-action="job-must" data-key="' + key + '" data-val="must" aria-pressed="' + (isMust ? 'true' : 'false') + '">Must</button></span>';
  const row = (label, input, ctl, hint) => '<div class="crit-row"><div class="crit-l"><span class="label">' + label + (hint ? APP.hintHtml(hint) : '') + '</span>' + (ctl || '') + '</div><div class="crit-in">' + input + '</div></div>';
  const langMust = (d.languages || []).length > 0 || !!d.langMust;
  const specSel = (d.preferredSpecialties || []).length;
  const lvlIn = '<select name="level" class="input">' + APP.opt([['', 'Any level']].concat(APP.levels.map(l => [l, l])), d.level) + '</select>';
  const expIn = '<input name="minExp" type="number" inputmode="numeric" min="0" max="40" class="input narrow-in" value="' + APP.h(d.minExp) + '" placeholder="e.g. 5">';
  const certIn = '<select name="certification" class="input">' + APP.opt([['', 'Not needed'], ['preferred', 'Nice to have'], ['required', 'Must have']], d.certification) + '</select>';
  const langIn = '<div class="chip-wrap">' + (langMust
    ? APP.chipGroup('jobNew', 'languages', APP.withSelected(APP.languages, d.languages), d.languages)
    : APP.chipGroup('jobNew', 'preferredLangs', APP.languages, d.preferredLangs)) + '</div>';
  const specIn = '<details class="opt-box" data-det="spec"' + (openSpec || leadJ ? ' open' : '') + '><summary>' + (specSel ? specSel + ' selected' : 'Choose specialties') + '</summary>' +
    '<div class="spec-panel">' + APP.specialtyChipsHtml('jobNew', d.preferredSpecialties || [], 'preferredSpecialties', { roles: d.roleType ? [d.roleType] : [], sugLabel: 'Common for this role type' }) + '</div></details>';
  const indIn = '<details class="opt-box" data-det="more"' + (openMore ? ' open' : '') + '><summary>' + (nMore ? nMore + ' selected' : 'Industries Knowledge') + '</summary><div class="chip-wrap">' + APP.chipGroup('jobNew', 'industries', APP.industries, d.industries) + '</div></details>';
  const progIn = '<input name="minPrograms" type="number" inputmode="numeric" min="0" max="100" class="input narrow-in" value="' + (d.minPrograms ? Number(d.minPrograms) : '') + '" placeholder="e.g. 3">';
  const crit =
    '<div class="crit-table">' +
    row('Seniority', lvlIn, sw('level', !!d.mustLevel)) +
    row('Minimum experience (years)', expIn, sw('exp', !!d.mustExp)) +
    row('SAP certification', certIn, '', 'Must have: professionals without a certification in these modules are flagged and rank lower.') +
    row('Languages', langIn, sw('lang', langMust)) +
    row('Specialties', specIn, sw('spec', !!d.mustSpec), 'If you make specialties a must, a professional needs at least one of the selected ones.') +
    (leadJ ? row('Minimum ' + APP.h(progLbl.toLowerCase()), progIn, '') : '') +
    (leadJ ? '' : row('Industries', indIn, sw('ind', !!d.mustInd), 'Must: a professional needs at least one of the selected industries, otherwise the job is flagged and ranks lower. Nice: ranks higher.')) +
    '</div>';
  const mustBox = reqPart;
  const hasNice = (d.requires || []).some(r => r.nice);
  const addNice = '<button type="button" class="add-row" data-action="add-req" data-nice="1">' + APP.icon('plus', 14) + ' Add a nice-to-have product</button>';
  const niceBox = hasNice ? '<div class="skill-rows req-list nice-list">' + APP.jobReqRowsHtml(d.requires, 'nice') + '</div>' + addNice : '';
  const tag = (k) => '<span class="box-tag ' + k + '">' + (k === 'must' ? 'MUST' : 'NICE') + '</span>';
  const MUST_HINT = 'Professionals who miss a must-have are flagged and cannot rank as a strong match. Keep this list short. The first product is the most important part: it decides who sees your job.';
  const NICE_HINT = 'Never hides the job. Having these adds points; missing them costs nothing.';
  const CRIT_HINT = 'For each item choose Nice (ranks higher) or Must (flagged if missing). Skip what you are unsure about.';

  const pay =
    '<div class="pay-row">' +
    '<select name="currency" class="input" aria-label="Currency">' + APP.opt(APP.currencies.map(c => [c.id, c.id]), d.currency) + '</select>' +
    '<input name="rateMin" type="number" inputmode="numeric" min="0" class="input" value="' + APP.h(d.rateMin) + '" placeholder="Min" aria-label="Pay minimum">' +
    '<input name="rateMax" type="number" inputmode="numeric" min="0" class="input" value="' + APP.h(d.rateMax) + '" placeholder="Max" aria-label="Pay maximum">' +
    '<select name="ratePeriod" class="input" aria-label="Pay period">' + APP.opt(APP.ratePeriods, d.ratePeriod) + '</select>' +
    '</div><p class="field-hint">Leave both blank and the job shows “Pay not disclosed”. One figure alone shows as “From” or “Up to”.</p>' + err('pay');

  const desc =
    '<label class="field"><textarea name="description" class="input" rows="12" maxlength="8000" aria-label="Description" placeholder="Scope, team, duration, what success looks like… Paste a full job ad if you have one — line breaks are kept.">' + APP.h(d.description) + '</textarea></label>';

  const crumb = '<div class="crumb"><a class="link" href="' + (editing ? '#/e/jobs/' + d.editId : '#/e/jobs') + '">' + (editing ? '← Back to the job' : '← Your jobs') + '</a></div>';

  if (editing) {
    const origE = APP.db.jobs[d.editId];
    const isDraftE = !!(origE && origE.status === 'draft');
    const draftBar = '<div class="edit-bar"><h2 class="page-title">' + APP.h('Editing draft: ' + (d.title || 'Untitled')) + '</h2><div class="edit-bar-acts">' +
      '<button type="button" class="btn btn-outline btn-sm" data-action="edit-cancel">Cancel</button>' +
      '<button type="button" class="btn btn-outline btn-sm" data-action="job-draft">Save draft</button>' +
      '<button type="submit" form="f-job-post" class="btn btn-primary btn-sm">' + APP.icon('check', 14) + ' Publish</button></div></div>';
    const draftFoot = '<div class="publish-bar edit-foot"><button type="button" class="btn btn-outline" data-action="edit-cancel">Cancel</button><span class="bar-acts">' +
      '<button type="button" class="btn btn-outline" data-action="job-draft">Save draft</button>' +
      '<button type="submit" class="btn btn-primary">' + APP.icon('check', 15) + ' Publish job</button></span></div>';
    /* Edit role: same layout as the company profile editor. A side menu, one section at a time; every section stays in the form so Save always sends all fields. */
    const hasMust = (d.requires || []).some(r => !r.nice && r.productId && r.moduleId);
    const secs = [{ id: 'role', label: 'The job', sub: 'Title, type and place', ok: !!(d.title && APP.roleTypeById[d.roleType] && d.country) }]
      .concat(leadJ ? [{ id: 'expertise', label: 'Expertise', sub: 'Specialties and industries', ok: !!((d.preferredSpecialties || []).length || (d.industries || []).length), opt: true }] : [])
      .concat([
        { id: 'must', label: 'Must have', sub: 'SAP products', ok: hasMust },
        { id: 'nice', label: 'Nice to have', sub: 'Extra SAP products', ok: hasNice, opt: true },
        { id: 'candidate', label: 'About the candidate', sub: 'Seniority, years, languages', ok: !!(d.level || d.minExp || (d.languages || []).length || d.certification), opt: true }
      ])
      .concat(APP.SHOW_RATES ? [{ id: 'pay', label: 'Pay', sub: 'Optional', ok: !!(d.rateMin || d.rateMax), opt: true }] : [])
      .concat([
        { id: 'desc', label: 'Description', sub: 'Scope and team', ok: !!(d.description && String(d.description).trim()), opt: true },
        { id: 'preview', label: 'Preview', sub: 'How professionals see it', ok: false, view: true }
      ]);
    /* a message from a failed publish opens the section it belongs to */
    const errSec = (showErr && APP.state.jobErr) ? (APP.state.jobErr.title || APP.state.jobErr.roleType || APP.state.jobErr.country || APP.state.jobErr.employmentType || APP.state.jobErr.applyUrl ? 'role' : APP.state.jobErr.req || APP.state.jobErr.rows ? 'must' : APP.state.jobErr.pay ? 'pay' : '') : '';
    /* each failed publish opens its section once; after that the menu works as usual */
    if (errSec && APP.state.jobErrShown !== APP.state.jobErr) { APP.state.jobEditSec = errSec; APP.state.jobErrShown = APP.state.jobErr; }
    const cur = (secs.find(x => x.id === APP.state.jobEditSec) || secs[0]).id;
    const ci = secs.findIndex(x => x.id === cur);
    const H = (t, hint) => '<h3 class="pe-h">' + t + (hint ? APP.hintHtml(hint) : '') + '</h3>';
    const PHE = {
      role: H('The job', 'What it is and where.') + basics,
      expertise: leadJ ? H('Expertise', 'Specialties and industries rank the job higher for professionals who have them.') + expertise : '',
      must: H('Must have: SAP products ' + tag('must') + ' <span class="req-star">*</span>', MUST_HINT) + mustBox,
      nice: H('Nice to have: SAP products ' + tag('nice'), NICE_HINT) + (hasNice ? niceBox : '<p class="muted small">Optional. Products that rank a professional higher, but never hide the job.</p>' + addNice),
      candidate: H('About the candidate', CRIT_HINT) + crit,
      pay: APP.SHOW_RATES ? H('Pay <span class="muted">(optional)</span>') + pay : '',
      desc: H('Description <span class="muted">(optional)</span>', 'Scope, team and what success looks like.') + desc,
      preview: cur === 'preview' ? H('This is how professionals will see your job') + '<div class="job-preview" aria-label="Job preview" tabindex="-1">' + APP.asPublicHtml(() => APP.jobCard(APP.jobPreviewObj(d, co), null, '', '')) + '</div>' : ''
    };
    const mark = x => x.view ? '<span class="pe-mark opt" aria-hidden="true">👁</span>' : '<span class="pe-mark ' + (x.ok ? 'ok' : x.opt ? 'opt' : 'todo') + '" aria-hidden="true">' + (x.ok ? '✓' : x.opt ? '+' : '!') + '</span>';
    return '<div class="narrow pe-wide job-form">' + crumb +
      (isDraftE ? draftBar : APP.editBarHtml('Editing job: ' + (d.title || 'Untitled'), 'f-job-post')) +
      '<p class="muted">' + (isDraftE ? 'This is a draft: only you can see it. Save it to keep working later, or publish when it is ready.' : 'Changes are visible to professionals right away. Applicants stay on the job.') + '</p>' +
      '<div class="card pe-card"><form data-form="job-post" id="f-job-post" novalidate>' +
      '<div class="pe-layout"><nav class="pe-nav" aria-label="Job sections">' +
      secs.map(x => '<button type="button" class="pe-tab' + (x.id === cur ? ' on' : '') + '" data-action="jobedit-sec" data-s="' + x.id + '"' + (x.id === cur ? ' aria-current="true"' : '') + '>' + mark(x) + '<span class="pe-tab-t">' + APP.h(x.label) + '<small>' + APP.h(x.sub) + '</small></span></button>').join('') +
      '</nav><div class="pe-main">' +
      secs.map(x => '<section class="pe-pane" data-pane="' + x.id + '"' + (cur === x.id ? '' : ' hidden') + '>' + PHE[x.id] + '</section>').join('') +
      '<div class="pe-step">' + (ci > 0 ? '<button type="button" class="btn btn-ghost btn-sm" data-action="jobedit-sec" data-s="' + secs[ci - 1].id + '">← Back</button>' : '<span></span>') +
        (ci < secs.length - 1 ? '<button type="button" class="btn btn-outline btn-sm" data-action="jobedit-sec" data-s="' + secs[ci + 1].id + '">Next: ' + APP.h(secs[ci + 1].label) + ' →</button>' : '<span></span>') + '</div>' +
      '</div></div>' +
      (isDraftE ? draftFoot : APP.editFootHtml()) +
      '</form></div></div>';
  }

  /* ---- posting: 3-step wizard. All steps stay in the DOM (hidden) so every field is always submitted and drafts never lose data. ---- */
  const step = Math.min(3, Math.max(1, APP.state.jobStep || 1));
  const labels = [APP.SHOW_RATES ? 'Job & pay' : 'The job', leadJ ? 'Expertise & SAP' : 'SAP skills', 'Review & publish'];
  const stepper = '<ol class="wiz-steps" aria-label="Progress">' + labels.map((l, i) => {
    const n = i + 1;
    return '<li class="' + (n === step ? 'cur' : n < step ? 'done' : '') + '"' + (n === step ? ' aria-current="step"' : '') + '>' +
      '<button type="button" data-action="job-step" data-step="' + n + '"><span class="wn">' + (n < step ? APP.icon('check', 13) : n) + '</span><span class="wl">' + l + '</span></button></li>';
  }).join('') + '</ol>';
  const card = (title, sub, body, cls) => '<section class="card form-sec' + (cls ? ' ' + cls : '') + '"><div class="sec-h"><div><h3>' + title + (sub ? APP.hintHtml(sub) : '') + '</h3></div></div>' + body + '</section>';
  const pl = APP.rtProductFirst(d.roleType), pa = APP.rtProductLevel(d.roleType) && !pl;
  const pv = APP.jobPreviewObj(d, co);
  const s1 = card('The job', '', basics) + (!APP.SHOW_RATES ? '' : card('Pay <span class="muted">(optional)</span>', 'Jobs with a pay range get noticeably more applications.', pay));
  const s2 = (leadJ ? card('What expertise do you need?', 'Specialties and industries rank the job higher for professionals who have them — they never hide it.', expertise) : '') +
    card((pl ? 'Must have: which SAP products?' : 'Must have: what SAP experience?') + ' ' + tag('must'), MUST_HINT + (pl ? ' For this job the product matters more than individual modules: pick modules only if they are essential.' : pa ? ' For this role type a product alone is fine (tick “Product only”). Name modules when the job really needs them.' : ''), mustBox, 'box-must') +
    (hasNice ? card('Nice to have: SAP products ' + tag('nice'), NICE_HINT, niceBox, 'box-nice') : '<div class="add-nice-wrap">' + addNice + '</div>') +
    card('About the candidate', CRIT_HINT, crit);
  const s3 = card('Description <span class="muted">(optional)</span>', 'Scope, team and what success looks like.', desc) +
    '<div class="preview-h"><h3>This is how professionals will see your job</h3><div id="req-summary-2">' + APP.jobReqSummary(d, true) + '</div></div>' +
    '<div class="job-preview" aria-label="Job preview" tabindex="-1">' + APP.asPublicHtml(() => APP.jobCard(pv, null, '', '')) + '</div>' +
    '<p class="muted small preview-edit">Something off? <button type="button" class="link" data-action="job-step" data-step="1">Edit job' + (APP.SHOW_RATES ? ' &amp; pay' : '') + '</button> · <button type="button" class="link" data-action="job-step" data-step="2">Edit skills</button></p>';
  const steps = [s1, s2, s3].map((h, i) => '<div class="jw-step" data-step="' + (i + 1) + '"' + (i + 1 === step ? '' : ' hidden') + '>' + h + '</div>').join('');
  const bar = '<div class="publish-bar">' +
    (step === 1 ? '<button type="button" class="btn btn-outline" data-action="edit-cancel">Cancel</button>' : '<button type="button" class="btn btn-ghost" data-action="job-step" data-step="' + (step - 1) + '">← Back</button>') +
    '<span class="muted small wiz-count">Step ' + step + ' of 3</span>' +
    '<span class="bar-acts"><button type="button" class="btn btn-outline" data-action="job-draft">Save as draft</button>' +
    (step < 3 ? '<button type="submit" class="btn btn-primary">Continue →</button>' : '<button type="submit" class="btn btn-primary">' + APP.icon('check', 15) + ' Publish job</button>') + '</span></div>';

  return '<div class="narrow job-form job-wizard">' + crumb + APP.coTypePromptHtml() +
    APP.editBarHtml('Post a new job', null) +
    '<p class="muted">' + APP.h(co.name) + ' is hiring — three quick steps. Only the title, country and one SAP skill are required.</p>' +
    stepper + (step === 1 ? APP.jdSlotHtml('post') : '') + APP.jdBannerHtml(step) + '<form data-form="job-post" novalidate>' + steps + bar + '</form></div>';
};

/* the option lists the job reader (jd-parse, job feed) may choose from: one source of truth, taken from the page's own catalog */
APP.jobReaderLists = function () {
  var specs = [];
  Object.keys(APP.SPECIAL_IDX || {}).forEach(function (id) { var s = APP.SPECIAL_IDX[id]; if (s && !s.hidden) specs.push({ id: id, name: s.name }); });
  return {
    products: CATALOG.products.map(function (p) { return { id: p.id, name: p.name, modules: p.modules.map(function (m) { return { id: m.id, name: m.name }; }) }; }),
    specialties: specs,
    roleTypes: APP.roleTypes.map(function (r) { return { id: r.id, name: r.name }; }),
    countries: APP.countries.map(function (c) { return { id: c.id, name: c.name }; }),
    industries: APP.industries.slice(), languages: APP.languages.slice(),
    jobTypes: APP.jobTypes.slice(), durations: APP.durations.slice(), levels: APP.levels.slice()
  };
};

/* "Start from a job description": the code (js/jd-import.js) is fetched only when Post a role (or Admin → Import jobs) opens on the live site.
   Until it has loaded, and whenever the feature is switched off, nothing shows. */
APP.jdSlotHtml = function (kind) {
  if (!APP.LIVE) return '';
  const id = kind === 'admin' ? 'jd-slot-admin' : 'jd-slot';
  if (!APP.jdImpLoaded) {
    if (!APP.jdImpLoading) {
      APP.jdImpLoading = true;
      const s = document.createElement('script');
      s.src = '/js/jd-import.js' + APP.vq();
      s.onload = () => { APP.jdImpLoaded = true; APP.jdImpInit(); };
      s.onerror = () => { /* the form works without it */ };
      document.head.appendChild(s);
    }
    return '<div id="' + id + '"></div>';
  }
  return '<div id="' + id + '">' + APP.jdCardHtml(kind) + '</div>';
};
APP.jdBannerHtml = function () { return ''; }; /* replaced by js/jd-import.js once it has loaded */

APP.views['e-job-new'] = function () { return APP.jobFormView('new'); };

APP.views['e-job-edit'] = function (ctx) {
  const job = APP.job(ctx.p[0]);
  const co = APP.company(APP.db.session.companyId);
  if (!job || !co || job.companyId !== co.id) return '<div class="empty">Job not found.</div>';
  if (!APP.jobNewDraft || APP.jobNewDraft.editId !== job.id) {
    const copy = JSON.parse(JSON.stringify(job));
    delete copy.maxExp;
    copy.editId = job.id;
    copy.roleType = APP.jobRoleType(job);
    copy.requires = (copy.requires || []).map(r => Object.assign({ minProjects: 0, orPrev: false }, r));
    if (!copy.requires.length) copy.requires = [{ productId: 's4onprem', moduleId: '', minProjects: 0, orPrev: false }];
    copy.industries = copy.industries && copy.industries.length ? copy.industries : (copy.industry ? [copy.industry] : []);
    copy.languages = copy.languages || []; copy.preferredLangs = copy.preferredLangs || []; copy.preferredSpecialties = copy.preferredSpecialties || [];
    copy.rateMin = copy.rateMin || ''; copy.rateMax = copy.rateMax || ''; copy.minExp = copy.minExp || '';
    copy.ratePeriod = copy.ratePeriod || 'day'; copy.currency = copy.currency || 'USD';
    APP.jobNewDraft = copy;
    APP.state.jobDet = undefined;
    APP.state.jobEditSec = '';
  }
  return APP.jobFormView('edit');
};

APP.views['e-job-detail'] = function (ctx) {
  const job = APP.job(ctx.p[0]);
  if (!job) return '<div class="empty">Job not found.</div>';
  const co = APP.company(job.companyId);
  const E = APP.h;
  const open = job.status === 'open';
  const isDraft = job.status === 'draft';
  const applicants = (job.applicants || []).map(id => APP.consultant(id)).filter(Boolean);
  const unmet = (c) => !(APP.jobVisibleToConsultant(c, job) && APP.langOkForJob(c, job) && APP.certOkForJob(c, job));
  const scored = applicants.map(c => ({ c: c, score: APP.matchScore(c, job), unmet: unmet(c) })).sort((a, b) => b.score - a.score);

  /* ---- recommendations ---- */
  const showWeak = !!(APP.state.showWeak && APP.state.showWeak[job.id]);
  const strongRecs = APP.consultantsForJob(job, 5, 50);
  const allRecs = APP.consultantsForJob(job, 8, 0);
  const recs = showWeak ? allRecs : strongRecs;
  const nWeakExtra = allRecs.filter(x => x.score < 50).length;
  const invited = job.invited || [];
  const nStrong = strongRecs.filter(x => x.score >= 75).length;
  const recList = recs.length
    ? recs.map(x => {
      const isInv = invited.indexOf(x.c.id) !== -1;
      return APP.talentCard(x.c, { score: x.score, job: job, extra: isInv
        ? '<span class="pill inv">' + APP.icon('check', 12) + ' Invited</span>'
        : '<button class="btn btn-outline btn-sm" data-action="invite" data-cid="' + x.c.id + '" data-jid="' + job.id + '">Invite to apply</button>' });
    }).join('')
    : '<div class="empty small">' + (job.certification === 'required' ? 'No certified professionals match 50%+ beyond the current applicants. Try setting certification to "Preferred" to widen the pool.' : 'No other professionals reach a 50% match yet. We\'ll notify you when a new profile fits — or search all talent.') + '</div>';
  const weakToggle = nWeakExtra
    ? '<button class="link" type="button" data-action="toggle-weak" data-jid="' + job.id + '">' + (showWeak ? 'Hide weaker matches' : 'Show ' + nWeakExtra + ' weaker match' + (nWeakExtra > 1 ? 'es' : '') + ' (under 50%)') + '</button>' : '';

  /* ---- tabs ---- */
  APP.state.jobTab = APP.state.jobTab || {};
  APP.state.appFilter = APP.state.appFilter || {};
  const tab = isDraft ? 'details' : (APP.state.jobTab[job.id] || 'applicants');
  const flt = APP.state.appFilter[job.id] || 'all';
  const tabBtn = (id, label, n) => '<button type="button" role="tab" aria-selected="' + (tab === id) + '" class="seg-tab' + (tab === id ? ' on' : '') + '" data-action="job-tab" data-jid="' + job.id + '" data-tab="' + id + '">' + label + (n != null ? ' <span class="seg-n">' + n + '</span>' : '') + '</button>';
  const tabs = '<div class="seg-tabs jd-tabs" role="tablist" aria-label="Job sections">' +
    tabBtn('applicants', 'Applicants', applicants.length) + tabBtn('talent', 'Recommended', strongRecs.length) + tabBtn('details', 'Job details') + '</div>';

  let body;
  if (tab === 'applicants') {
    const stg = (x) => APP.appStage(job, x.c.id);
    const nS = scored.filter(x => x.score >= 75).length, nU = scored.filter(x => x.unmet).length;
    const nNew = scored.filter(x => stg(x) === 'new').length, nSh = scored.filter(x => stg(x) === 'shortlisted').length, nDe = scored.filter(x => stg(x) === 'declined').length;
    const shown = scored.filter(x => flt === 'strong' ? x.score >= 75 : flt === 'unmet' ? x.unmet : flt === 'new' || flt === 'shortlisted' || flt === 'declined' ? stg(x) === flt : true);
    const fbtn = (id, label) => '<button type="button" class="chip' + (flt === id ? ' chip-on' : '') + '" aria-pressed="' + (flt === id) + '" data-action="app-filter" data-jid="' + job.id + '" data-f="' + id + '">' + label + '</button>';
    const filters = applicants.length
      ? '<div class="jd-filters"><span class="muted small">Ranked by match</span><span class="grow"></span>' + fbtn('all', 'All (' + scored.length + ')') + fbtn('new', 'New (' + nNew + ')') + fbtn('shortlisted', 'Shortlisted (' + nSh + ')') + fbtn('declined', 'Not selected (' + nDe + ')') +
        (applicants.length > 1 ? fbtn('strong', 'Strong 75%+ (' + nS + ')') : '') + (nU ? fbtn('unmet', 'Doesn’t meet a requirement (' + nU + ')') : '') + '</div>' : '';
    /* opening the applicant list marks applications as viewed (the professional sees "Viewed") */
    if (applicants.some(c => !(job.appViewed || {})[c.id])) {
      job.appViewed = job.appViewed || {}; applicants.forEach(c => { if (!job.appViewed[c.id]) job.appViewed[c.id] = Date.now(); });
      if (APP.LIVE && APP.backend) APP.backend.rpc('mark_applications_viewed', { p_job: job.id }).then(null, function () { /* best effort */ }); else APP.save();
    }
    body = filters + (shown.length ? shown.map(x => APP.talentCard(x.c, {
      score: x.score, job: job, quote: APP.applyQuoteHtml(job, x.c.id), extra: open ? APP.appStageHtml(job, x.c.id) : (job.hiredId === x.c.id ? '<span class="pill inv">Hired through Arnour</span>' : ''),
      note: x.unmet ? ' <span class="pill warn-pill" title="Since the job was edited, this applicant no longer meets a required language or certification">Doesn’t meet a requirement</span>' : ''
    })).join('') : applicants.length ? '<div class="card empty small">No applicants in this filter.</div>'
      : '<div class="card empty">No applications yet — it can take a day or two. Meanwhile, <button type="button" class="link" data-action="job-tab" data-jid="' + job.id + '" data-tab="talent">invite recommended professionals</button>.</div>');
  } else if (tab === 'talent') {
    body = (strongRecs.length ? '<p class="muted small jd-note">' + nStrong + ' strong (75%+) · ' + (strongRecs.length - nStrong) + ' good (50–74%). Ranked by skills, experience, location, availability and more. <a class="link" href="#/e/talent">Search all talent →</a></p>' : '') +
      recList + (weakToggle ? '<p class="mt8">' + weakToggle + '</p>' : '');
  } else {
    const secs = APP.jobSections(job, null);
    body = '<div class="card jd-main">' + (secs.desc || '') + (secs.req || '') + (secs.facts ? '<section class="jd-sec"><h2>Job details</h2><dl class="jd-facts">' + secs.facts + '</dl></section>' : '') +
      ((secs.desc || secs.req || secs.facts) ? '' : '<p class="muted">No details yet.</p>') +
      '</div>';
  }

  /* ---- side panel ---- */
  const days = job.postedTs ? Math.max(1, Math.ceil((Date.now() - job.postedTs) / 864e5)) : null;
  const stat = (n, l) => '<div class="jd-stat"><b>' + n + '</b><span>' + l + '</span></div>';
  const side = '<aside class="jd-side"><div class="card jd-act">' +
    (isDraft ? '<button type="button" class="btn btn-primary jd-apply" data-action="job-publish" data-id="' + job.id + '">' + APP.icon('check', 14) + ' Publish job</button>' : '') +
    '<a class="btn ' + (isDraft ? 'btn-outline btn-sm' : 'btn-primary jd-apply') + '" href="#/e/jobs/' + job.id + '/edit">' + APP.icon('plus', 14) + ' ' + (isDraft ? 'Continue editing' : 'Edit job') + '</a>' +
    '<a class="btn btn-outline btn-sm" href="#/job/' + job.id + '" data-action="preview-public" data-href="#/job/' + job.id + '" data-back="#/e/jobs/' + job.id + '">' + APP.icon('ext', 14) + ' Preview as professional</a>' +
    (isDraft || !job.external ? '' : open ? '<button type="button" class="btn btn-outline btn-sm jd-close" data-action="close-job" data-id="' + job.id + '">Close job</button>'
      : '<button type="button" class="btn btn-outline btn-sm" data-action="reopen-job" data-id="' + job.id + '">Reopen job</button>') +
    (job.external ? '' : '<button type="button" class="btn btn-ghost btn-sm jd-del" data-action="job-delete" data-id="' + job.id + '">' + APP.icon('x', 14) + ' Delete</button>') +
    '</div>' +
    (job.external ? '' : (() => {
      const cur = open ? 'open' : isDraft ? 'draft' : 'closed';
      const opt = (id, cls, label, off, tip) => '<button type="button" class="st-opt ' + cls + (cur === id ? ' on' : '') + '" data-action="job-status" data-id="' + job.id + '" data-to="' + id + '" aria-pressed="' + (cur === id) + '"' + (off ? ' disabled title="' + tip + '"' : '') + '>' + label + '</button>';
      const note = 'Current Status: ' + (open ? '<b>Live</b>: professionals can see it and apply.' : isDraft ? '<b>Draft</b>: only you can see it.' : '<b>Closed</b>: no longer visible to professionals.');
      return '<div class="card jd-status"><h2 class="jd-side-h">Change Status</h2><div class="st-switch" role="group" aria-label="Job status">' +
        opt('open', 'live', 'Live', false, '') + opt('draft', 'draft', 'Draft', false, '') + opt('closed', 'closed', 'Closed', isDraft, 'A draft was never live. Publish it first, or delete it.') +
        '</div><p class="muted small st-note">' + note + '</p></div>' +
        '<div class="card jd-reuse"><h2 class="jd-side-h">Reuse this job</h2><p class="muted small">Start a new job with the same details. Nothing is saved until you click Save as draft or Publish.</p>' +
        '<button type="button" class="btn btn-outline btn-sm" data-action="job-duplicate" data-id="' + job.id + '">' + APP.icon('plus', 14) + ' Duplicate as new job</button></div>';
    })()) +
    '<div class="card"><h2 class="jd-side-h">At a glance</h2><div class="jd-stats">' +
    stat(applicants.length, 'Applicants') + stat(scored.filter(x => APP.appStage(job, x.c.id) === 'shortlisted').length, 'Shortlisted') + stat(nStrongApp(scored), 'Strong matches') + stat(invited.length, 'Invited') + (isDraft ? '' : stat(days != null ? days : '–', open ? 'Days open' : 'Days since posted')) + '</div></div>' + /* a draft has no posted date yet */
    '<div class="card"><h2 class="jd-side-h">Share this job</h2>' + APP.shareHtml({
      title: job.title + (co ? ' — ' + co.name : ''),
      text: job.title + (co ? ' at ' + co.name : '') + ' · ' + APP.locText(job, job.remote ? 'Remote' : '') + (job.remote && (job.city || job.country) ? ' (remote ok)' : '') + ' — now hiring on Arnour, the SAP talent network.',
      tags: '#SAP #SAPJobs #Hiring',
      url: APP.shareUrl('#/job/' + job.id)
    }) + '</div></aside>';
  function nStrongApp(list) { return list.filter(x => x.score >= 75).length; }

  return '<div class="jd">' +
    APP.crumbHtml('#/e/jobs', 'Your jobs') +
    '<header class="jd-head card"><h1 class="jd-title">' + E(job.title) + ' <span class="pill ' + (open ? 'inv' : 'muted-pill') + '">' + (open ? 'Open' : isDraft ? 'Draft' : 'Closed') + '</span>' + (APP.coHidden(co, job) ? ' <span class="pill anon-pill">' + APP.icon('lock', 12) + ' Confidential</span>' : '') + '</h1>' +
    '<div class="job-meta">' +
    '<span>' + APP.icon('briefcase') + E(job.employmentType) + '</span>' +
    '<span>' + APP.icon('pin') + E(APP.locText(job)) + (job.remote ? ' · Remote-friendly' : '') + '</span>' +
    (APP.SHOW_RATES ? '<span>' + APP.icon('file') + E(APP.fmtRange(job)) + '</span>' : '') +
    (job.duration ? '<span>' + APP.icon('check') + E(job.duration) + '</span>' : '') +
    '</div>' +
    (isDraft ? '<p class="draft-note">' + APP.icon('lock', 14) + ' <span><b>Draft.</b> Only you can see this job. Professionals see it after you publish.</span></p>' : '') +
    '<p class="muted small jd-posted">' + (isDraft ? 'Saved ' : 'Posted ') + APP.timeAgo(isDraft ? (job.editedTs || job.postedTs) : job.postedTs) + (job.editedTs ? ' · Edited ' + APP.timeAgo(job.editedTs) : '') + '</p>' +
    (APP.safeApplyUrl(job) ? '<p class="ext-note-e">' + APP.icon('ext', 14) + '<span>Candidates apply on <a class="ext-link" href="' + E(APP.safeApplyUrl(job)) + '" target="_blank" rel="noopener noreferrer">' + E(new URL(APP.safeApplyUrl(job)).hostname.replace(/^www\./, '')) + '</a>. Professionals who tell us they applied there appear below as applicants.</span></p>' : '') + '</header>' +
    '<div class="jd-grid"><div class="jd-left">' + (isDraft ? '' : tabs) + body + '</div>' + side + '</div></div>';
};

/* ------------------------------ messaging ------------------------------ */

APP.views['e-msgs'] = function () { return APP.msgLayout(null); };
APP.views['e-msg'] = function (ctx) {
  const cv = APP.conv(ctx.p[0]);
  if (!cv) return '<div class="empty">Conversation not found.</div>';
  APP.openConversation(cv.id);
  return APP.msgLayout(cv.id);
};

/* ------------------------------ introductions ------------------------------ */

APP.views['c-preview'] = function () {
  const s = APP.db.session;
  return APP.views['e-talent-detail']({ p: [s.consultantId], preview: true });
};

/* ---- "preview as professional": the company sees its own role / page exactly as professionals do ---- */
APP.asPublicHtml = function (fn) { const was = APP.asPublic; APP.asPublic = true; try { return fn(); } finally { APP.asPublic = was; } };
['job-detail', 'company-public'].forEach(function (v) {
  const orig = APP.views[v];
  if (!orig) return;
  APP.views[v] = function (ctx) {
    const pp = APP.state.previewPublic, s = APP.db.session;
    if (!pp || !s || s.role !== 'employer' || pp.href !== location.hash) return orig(ctx);
    const banner = '<div class="card preview-banner">' + APP.icon('lock', 16) + '<div><b>Preview: this is how professionals see it</b>' +
      '<div class="muted small">On confidential jobs your company stays hidden until an introduction about that job is accepted.</div></div>' +
      '<a class="btn btn-outline btn-sm" href="' + APP.h(pp.back) + '" style="margin-left:auto">Back</a></div>';
    return APP.asPublicHtml(() => banner + orig(ctx));
  };
});
window.addEventListener('hashchange', function () { const pp = APP.state.previewPublic; if (pp && pp.href !== location.hash) APP.state.previewPublic = null; });
(function () {
  const prev = APP.onClick;
  APP.onClick = function (el, e) {
    if (el.dataset && el.dataset.action === 'preview-public') {
      if (e && e.preventDefault) e.preventDefault();
      APP.state.previewPublic = { href: el.dataset.href, back: el.dataset.back || '#/e/dashboard' };
      if (location.hash === el.dataset.href) APP.render(); else location.hash = el.dataset.href;
      return;
    }
    return prev.apply(this, arguments);
  };
})();
