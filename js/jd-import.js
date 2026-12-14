/* ============================================================================
   ARNOUR — JOB-DESCRIPTION IMPORT ("Paste a job description" on Post a role, and on Admin → Import jobs)
   Loaded on demand by views-employer.js: only on the live site, only when one of those two pages opens.
   1. The person pastes the text of a job ad (this page removes email addresses, phone numbers and web links), OR gives the link to one job
      on their own careers page: jd-parse opens the link itself and sends the job's text back with the role.
   2. The text goes to /.netlify/functions/jd-parse, which asks Claude to fill in a role using Arnour's own
      product / module / specialty / country lists (so nothing outside the catalog can come back).
   3. Post a role: the answer fills the form (the ad stays as the description). The company checks every step and publishes as usual.
      Admin: the role is added to the JSON list on the page; Check and Import work as always.
   Nothing here saves a role, and the text of the ad is never stored by Arnour.
   ============================================================================ */
(function () {
  'use strict';
  var FN = '/.netlify/functions/jd-parse';
  var MAX_CHARS = 20000, MAX_DESC = 8000;
  var S = APP.jdImp = { ready: false, configured: false, state: 'idle', msg: '', text: '', mode: 'text', link: '', done: null, adminMsg: '', admin: { employer: '', url: '', source: 'Company career page' }, dismissed: false };
  var esc = function (s) { return APP.h(s == null ? '' : s); };

  APP.jdImpInit = function () {
    if (S.ready) { refresh(); return; }
    fetch(FN, { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) { S.configured = !!(j && j.configured); }, function () { S.configured = false; })
      .then(function () { S.ready = true; refresh(); });
  };
  function refresh() {
    var a = document.getElementById('jd-slot'), b = document.getElementById('jd-slot-admin');
    if (a) a.innerHTML = APP.jdCardHtml('post');
    if (b) b.innerHTML = APP.jdCardHtml('admin');
  }

  /* ---------- the card ---------- */
  APP.jdCardHtml = function (kind) {
    if (!S.ready || !S.configured) return '';
    var admin = kind === 'admin', busy = S.state === 'reading';
    if (!admin) {
      var d = APP.jobNewDraft;
      if (!d || d.editId || APP.jobCopyDraft === d || (APP.state.jobStep || 1) !== 1) return '';
      if (S.done && S.done.draft === d) return foundHtml(S.done);
      if (S.dismissed) return '';
    }
    var ph = 'Paste the job ad here (English)…', link = !admin && S.mode === 'link';
    var modes = admin || busy ? '' : '<div class="jd-mode" role="group" aria-label="How to add the job ad">' +
      '<button type="button" class="btn btn-sm ' + (link ? 'btn-outline' : 'btn-primary') + '" data-jd-act="mode-text" aria-pressed="' + (!link) + '">Paste the text</button>' +
      '<button type="button" class="btn btn-sm ' + (link ? 'btn-primary' : 'btn-outline') + '" data-jd-act="mode-link" aria-pressed="' + link + '">Use a link</button></div>';
    return '<section class="card form-sec cv-import jd-import" data-sec="jdimp">' +
      '<div class="sec-h"><div><h3>' + (admin ? 'Read a job ad' : 'Start from a job description or job link <span class="muted">(optional)</span>' + APP.hintHtml('Paste your job ad, or give us the link to it on your careers page, and we fill in this form for you, so you only check and correct it. It takes about 10 seconds.<br><br>With a link we open the page once to read the job. Email addresses, phone numbers and web links are removed, then the ad is read once by AI (Anthropic\'s Claude). Nothing is stored by Arnour or used to train AI. English ads only.')) + '</h3>' +
      (admin ? '<p class="muted small">Paste one posting, add the employer and the link, and the job is added to the list below. Check it, then import.</p>' : '') + '</div></div>' +
      modes +
      (busy ? '<p class="live-note cv-reading" role="status"><span class="cv-spin" aria-hidden="true"></span> ' + (S.src === 'link' ? 'Opening the link and reading the ad…' : 'Reading the ad…') + '</p>'
        : link ? '<label class="field"><span class="label">Link to the job' + APP.hintHtml('Use the link to one job on your own careers page or HR system. It must open without signing in.') + '</span><input class="input" type="url" inputmode="url" data-jd-link aria-label="Link to the job" value="' + esc(S.link) + '" placeholder="https://careers.yourcompany.com/job/123"></label>' +
          '<div class="cv-import-row"><button type="button" class="btn btn-primary btn-sm" data-jd-act="read-link">' + APP.icon('spark', 14) + ' Fill in the job from the link</button>' +
          '<button type="button" class="link-btn" data-jd-act="dismiss">No thanks, I will fill it in myself</button></div>'
        : '<textarea class="input" rows="6" data-jd-text aria-label="Job description" placeholder="' + ph + '">' + esc(S.text) + '</textarea>' +
          (admin ? '<div class="form-grid"><label class="field"><span class="label">Employer name</span><input class="input" data-jd-admin="employer" value="' + esc(S.admin.employer) + '" placeholder="Leave empty to use the name in the ad"></label>' +
            '<label class="field"><span class="label">Link to the posting *</span><input class="input" data-jd-admin="url" value="' + esc(S.admin.url) + '" placeholder="https://careers.example.com/job/123"></label>' +
            '<label class="field"><span class="label">Source</span><select class="input" data-jd-admin="source">' + ['Company career page', 'Recruiter / agency posting'].map(function (o) { return '<option' + (S.admin.source === o ? ' selected' : '') + '>' + esc(o) + '</option>'; }).join('') + '</select></label></div>' : '') +
          '<div class="cv-import-row"><button type="button" class="btn btn-primary btn-sm" data-jd-act="read">' + APP.icon('spark', 14) + ' ' + (admin ? 'Read the ad and add it' : 'Fill in the job') + '</button>' +
          (admin ? '' : '<button type="button" class="link-btn" data-jd-act="dismiss">No thanks, I will fill it in myself</button>') + '</div>') +
      (S.state === 'error' && S.msg ? '<p class="field-error" role="alert">' + esc(S.msg) + '</p>' : '') +
      (admin && S.adminMsg ? '<p class="live-note" role="status">' + esc(S.adminMsg) + '</p>' : '') +
      '<p class="muted small cv-consent">' + APP.icon('lock', 13) + (admin ? ' We read the ad once with AI (Anthropic\'s Claude) to fill in the form. Email addresses, phone numbers and web links are removed first. The text is not stored by Arnour and not used to train AI. English ads only.' : ' Read once by AI (Anthropic\'s Claude) to fill this form. Not stored, not used to train AI.') + '</p>' +
      '</section>';
  };
  function foundHtml(done) {
    return '<section class="card form-sec cv-import cv-found jd-import" data-sec="jdimp"><div class="sec-h"><div><h3>' + APP.icon('check', 16) + (done.src === 'link' ? ' We read the job from your link' : ' We read your job description') + '</h3></div></div>' +
      (done.parts.length ? '<p>We filled in ' + esc(done.parts.join(', ')) + '. <b>Please check every step</b> before you publish. Nothing is published until you press Publish job.</p>' : '<p>We could not find much to fill in. Please complete the form yourself.</p>') +
      (done.warn && done.warn.length ? done.warn.map(function (w) { return '<p class="jd-warn">' + APP.icon('spark', 14) + ' ' + esc(w) + '</p>'; }).join('') : '') +
      (done.short ? '<p class="muted small">The ad was longer than 8,000 characters, so the description was shortened. Please check the end of it.</p>' : '') +
      '</section>';
  }
  APP.jdBannerHtml = function (step) {
    var d = APP.jobNewDraft;
    if (!S.done || !d || S.done.draft !== d || d.editId || step > 2) return '';
    return '<p class="live-note cv-banner">' + APP.icon('check', 14) + (S.done.src === 'link' ? ' Filled in from your job link. Please check it.' : ' Filled in from your job description. Please check it.') + '</p>';
  };

  /* ---------- clicks and typing ---------- */
  document.addEventListener('input', function (e) {
    var t = e.target; if (!t || !t.matches) return;
    if (t.matches('textarea[data-jd-text]')) S.text = t.value;
    else if (t.matches('[data-jd-admin]')) S.admin[t.getAttribute('data-jd-admin')] = t.value;
    else if (t.matches('input[data-jd-link]')) S.link = t.value;
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && e.target && e.target.matches && e.target.matches('input[data-jd-link]')) { e.preventDefault(); runLink(); }
  });
  document.addEventListener('click', function (e) {
    var b = e.target && e.target.closest && e.target.closest('[data-jd-act]');
    if (!b) return;
    var a = b.getAttribute('data-jd-act'), admin = !!b.closest('#jd-slot-admin');
    if (a === 'dismiss') { S.dismissed = true; S.state = 'idle'; S.msg = ''; refresh(); }
    if (a === 'mode-text' || a === 'mode-link') { var ta = document.querySelector('textarea[data-jd-text]'), li = document.querySelector('input[data-jd-link]'); if (ta) S.text = ta.value; if (li) S.link = li.value; S.mode = a === 'mode-link' ? 'link' : 'text'; S.state = 'idle'; S.msg = ''; refresh(); }
    if (a === 'read') run(admin ? 'admin' : 'post');
    if (a === 'read-link') runLink();
  });

  var MSG = {
    no_text: 'That is too short to be a job ad. Paste the whole text of the posting.',
    not_a_job: 'We could not find a SAP job in this text. Check what you pasted, or fill in the form yourself.',
    limit: 'You have used all of today\'s job-description reads. Please fill in the form yourself, or try again tomorrow.',
    busy: 'Job reading is very busy right now. Please try again in a few minutes, or fill in the form yourself.',
    signin: 'Please sign in again, then try once more.',
    employers_only: 'Reading a job ad is available to companies.',
    not_allowed: 'Reading a job ad here is for the Arnour admin only.',
    network: 'Could not reach the server. Check your connection and try again.',
    bad_link: 'Enter the full link to one job, for example https://careers.yourcompany.com/job/123.',
    blocked_site: 'LinkedIn, Indeed and Glassdoor do not allow automatic reading. Use the job on your own careers page, or paste the text instead.',
    link_unreachable: 'We could not open that link. Check it, or paste the text of the job instead.',
    link_blocked: 'That site did not let us open the page. Paste the text of the job instead.',
    not_page: 'That link is not a web page we can read (for example a PDF or a file). Paste the text of the job instead.',
    unreadable: 'We could not find the job text on that page. It may need you to sign in, or load its text with scripts. Paste the text instead.',
    many_jobs: 'That page lists several jobs. Open one job and use its own link.'
  };
  function fail(code, text) { S.state = 'error'; S.msg = text || MSG[code] || 'We could not read this job ad. Please try again, or fill in the form yourself.'; refresh(); }

  /* ---------- 1. clean the text on this device ---------- */
  function clean(t) {
    t = String(t || '').replace(/\r/g, '\n').replace(/ /g, ' ');
    t = t.replace(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, ' ');
    t = t.replace(/\b(?:https?:\/\/|www\.)[^\s)>\]]+/gi, ' ');
    t = t.replace(/(?:\+|\b00)\d[\d\s().-]{7,}\d/g, ' ');
    t = t.replace(/\(\d{2,4}\)[\s.-]?\d{3,4}[\s.-]?\d{3,4}/g, ' ');
    t = t.replace(/\b\d{3}[\s.-]\d{3}[\s.-]\d{4}\b/g, ' ');
    t = t.replace(/[^\S\n]+/g, ' ').replace(/ ?\n ?/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
    return t.slice(0, MAX_CHARS);
  }
  APP.jdClean = clean;

  function lists() { return APP.jobReaderLists(); } /* the option lists the reader may use (defined in views-employer.js, also used by Admin > Job feeds) */
  function post(text, token, kind) {
    var ctl = typeof AbortController === 'function' ? new AbortController() : null, to = setTimeout(function () { if (ctl) ctl.abort(); }, 60000);
    return fetch(FN, { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + token }, body: JSON.stringify({ text: text, kind: kind, lists: lists() }), signal: ctl ? ctl.signal : undefined })
      .then(function (r) {
        clearTimeout(to);
        return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok || !j.job) throw { code: (j && j.error) || 'service' }; return j.job; });
      }, function () { clearTimeout(to); throw { code: 'network' }; });
  }

  function postLink(url, token) {
    var ctl = typeof AbortController === 'function' ? new AbortController() : null, to = setTimeout(function () { if (ctl) ctl.abort(); }, 70000);
    return fetch(FN, { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + token }, body: JSON.stringify({ url: url, kind: 'post', lists: lists() }), signal: ctl ? ctl.signal : undefined })
      .then(function (r) {
        clearTimeout(to);
        return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok || !j.job) throw { code: (j && j.error) || 'service' }; return j; });
      }, function () { clearTimeout(to); throw { code: 'network' }; });
  }
  /* Post a role, "Use a link": the server opens the link and sends back the role and the job's own text (for the description) */
  function runLink() {
    if (S.state === 'reading') return;
    var inp = document.querySelector('input[data-jd-link]'); if (inp) S.link = inp.value;
    if (!APP.jobNewDraft || APP.jobNewDraft.editId) return;
    var u = APP.normUrl(S.link).replace(/^http:\/\//i, 'https://');
    if (!/^https:\/\/[^\s\/]+\.[^\s\/]+/.test(u) || /\s/.test(u)) return fail('bad_link');
    S.state = 'reading'; S.msg = ''; S.src = 'link'; refresh();
    APP.backend.ensureSession().then(function (s) {
      if (!s || !s.access_token) throw { code: 'signin' };
      return postLink(u, s.access_token);
    }).then(function (r) {
      S.state = 'idle'; S.msg = '';
      applyToForm(r.job, shorten(clean(r.text || '')), 'link'); S.link = '';
    }).catch(function (e) { S.src = ''; fail(e && e.code); });
  }

  function run(kind) {
    if (S.state === 'reading') return;
    var ta = document.querySelector('textarea[data-jd-text]'); if (ta) S.text = ta.value;
    var admin = kind === 'admin';
    if (admin) {
      document.querySelectorAll('[data-jd-admin]').forEach(function (el) { S.admin[el.getAttribute('data-jd-admin')] = el.value; });
      var u = String(S.admin.url || '').trim();
      if (!/^https:\/\/[^ ]+\.[^ ]+$/.test(u)) return fail('', 'Add the full https link to the posting first (it is also how duplicates are found).');
    } else if (!APP.jobNewDraft || APP.jobNewDraft.editId) return;
    var text = clean(S.text);
    if (text.length < 150) return fail('no_text');
    S.state = 'reading'; S.msg = ''; S.adminMsg = ''; S.src = 'text'; refresh();
    APP.backend.ensureSession().then(function (s) {
      if (!s || !s.access_token) throw { code: 'signin' };
      return post(text, s.access_token, kind);
    }).then(function (job) {
      S.state = 'idle'; S.msg = '';
      var desc = shorten(text);
      if (admin) addToList(job, desc.text);
      else { applyToForm(job, desc); S.text = ''; }
    }).catch(function (e) { fail(e && e.code); });
  }

  /* the description is the ad itself, cleaned; if it is longer than the form allows it is cut at a paragraph or line end */
  function shorten(text) {
    if (text.length <= MAX_DESC) return { text: text, short: false };
    var cut = text.slice(0, MAX_DESC), i = Math.max(cut.lastIndexOf('\n\n'), cut.lastIndexOf('\n'));
    return { text: (i > MAX_DESC * 0.6 ? cut.slice(0, i) : cut).trim(), short: true };
  }
  function cityName(cid, city) {
    var c = APP.countriesById[cid], n = String(city || '').trim().toLowerCase(); if (!c || !n) return '';
    return (c.cities || []).filter(function (x) { return String(x).toLowerCase() === n; })[0] || '';
  }
  function plural(n, w, pl) { return n + ' ' + (n === 1 ? w : (pl || w + 's')); }

  /* ---------- 2a. Post a role: fill the form (the ad's own values replace the form's defaults; anything the company typed is kept) ---------- */
  function applyToForm(p, desc, src) {
    var d = APP.jobNewDraft; if (!d || d.editId) return;
    APP.syncFormsToDrafts(null); /* keep whatever was typed while the ad was being read */
    var parts = [], blank = function (v) { return v == null || v === '' || (Array.isArray(v) && !v.length); };
    if (blank(d.title) && p.title) { d.title = p.title; parts.push('the title'); }
    if (blank(d.roleType) && p.roleType) { d.roleType = p.roleType; parts.push('the role type'); }
    var warn = [];
    if (p.country) {
      d.country = p.country; d.city = cityName(p.country, p.city);
      parts.push('the location');
    } else warn.push('The job does not say where it is, so we kept your company\'s location. Please check the country and city.');
    if (p.remote) d.remote = true;
    if (p.employmentType) {
      d.employmentType = p.employmentType;
      if (p.employmentType === 'Full-time') d.duration = 'Permanent';
      else if (p.duration) d.duration = p.duration;
      else if (d.duration === 'Permanent') d.duration = '6 months';
      parts.push('the contract type');
    } else if (d.employmentType === 'Contract' && d.duration === '6 months') { /* the job did not say, and the form still holds its default: make the company choose */
      d.employmentType = ''; d.duration = '';
      warn.push('The job does not say whether it is full-time or a contract. Please choose the type.');
    }
    var have = (d.requires || []).filter(function (r) { return r.productId && r.moduleId; }).length;
    if (!have && p.requires.length) {
      var counts = APP.rtCounts(d.roleType);
      d.requires = p.requires.map(function (r, i) { var o = { productId: r.productId, moduleId: r.moduleId, minProjects: counts ? r.minProjects : 0, orPrev: i > 0 && r.orPrev }; if (r.nice) o.nice = true; return o; });
      /* "all of these": consecutive same-product rows that are each required (no "or") become one card set to "All of these" */
      var cid = 0;
      for (var a = 0; a < d.requires.length;) {
        var b = a + 1;
        while (b < d.requires.length && d.requires[b].productId === d.requires[a].productId && !!d.requires[b].nice === !!d.requires[a].nice && !d.requires[b].orPrev && !d.requires[a].orPrev) b++;
        cid++;
        if (b - a > 1) for (var z = a; z < b; z++) d.requires[z].cid = cid;
        a = b;
      }
      var nNice = p.requires.filter(function (r) { return r.nice; }).length;
      parts.push(plural(p.requires.length - nNice, 'required SAP skill') + (nNice ? ' and ' + plural(nNice, 'nice-to-have skill') : ''));
    }
    if (blank(d.level) && p.level) { d.level = p.level; if (p.mustLevel) d.mustLevel = true; parts.push('seniority' + (p.mustLevel ? ' (must)' : '')); }
    if (!(+d.minExp) && p.minExp) { d.minExp = p.minExp; if (p.mustExp) d.mustExp = true; parts.push('minimum experience' + (p.mustExp ? ' (must)' : '')); }
    if (blank(d.level) && +d.minExp) { d.level = APP.jobLevelFromYears(+d.minExp); parts.push('seniority (suggested: ' + d.level + ' from ' + plural(+d.minExp, 'year') + ')'); } /* a suggestion only, never a must */
    if (blank(d.certification) && p.certification) d.certification = p.certification;
    /* the form holds ONE language list: required languages make it a Must list, otherwise the advantages go in as Nice */
    if (p.languages.length) { d.languages = (d.languages || []).concat(p.languages.filter(function (x) { return (d.languages || []).indexOf(x) === -1; })); d.preferredLangs = []; d.langMust = true; parts.push('languages (must)'); }
    else if (p.preferredLangs.length && !(d.languages || []).length) { d.preferredLangs = (d.preferredLangs || []).concat(p.preferredLangs.filter(function (x) { return (d.preferredLangs || []).indexOf(x) === -1; })); parts.push('languages (nice)'); }
    if (p.industries.length && blank(d.industries)) { d.industries = p.industries.slice(); d.industry = d.industries[0]; if (p.mustInd) d.mustInd = true; }
    var sp = (d.preferredSpecialties || []).slice();
    p.specialties.forEach(function (id) { if (sp.length < 8 && sp.indexOf(id) === -1 && APP.SPECIAL_IDX[id] && !APP.SPECIAL_IDX[id].hidden) sp.push(id); });
    if (sp.length > (d.preferredSpecialties || []).length) { d.preferredSpecialties = sp; if (p.mustSpec) d.mustSpec = true; }
    if (p.minPrograms && !(+d.minPrograms) && APP.LEAD_RTS.indexOf(d.roleType) !== -1) d.minPrograms = p.minPrograms;
    if (blank(d.description) && desc.text) { d.description = desc.text; parts.push('the description'); }
    APP.jobRowsAnyModule(d);
    S.done = { draft: d, parts: parts, warn: warn, short: desc.short, src: src || 'text' };
    APP.state.jobErr = null;
    APP._formSyncSkip = ['job-post'];
    APP.render();
  }

  /* ---------- 2b. Admin: add the role to the JSON list on the Import jobs page ---------- */
  function addToList(p, description) {
    var u = String(S.admin.url || '').trim(), emp = String(S.admin.employer || '').trim() || p.employerName;
    if (!p.requires.length) return fail('', 'We found no SAP skills in this ad, so it was not added. Check the text, or map it by hand.');
    var notes = [];
    if (!emp) notes.push('the employer name (the list shows a fix hint)');
    var row = {
      title: p.title, extEmployer: emp || '', extSource: S.admin.source, applyUrl: u, roleType: p.roleType,
      requires: p.requires.map(function (r) { var o = { productId: r.productId, moduleId: r.moduleId }; if (r.minProjects) o.minProjects = r.minProjects; if (r.orPrev) o.orPrev = true; if (r.nice) o.nice = true; return o; }),
      country: p.country, remote: !!p.remote, description: description
    };
    var city = cityName(p.country, p.city); if (city) row.city = city;
    if (p.employmentType) { row.employmentType = p.employmentType; row.duration = p.employmentType === 'Full-time' ? 'Permanent' : p.duration; if (!row.duration) { delete row.duration; notes.push('the contract length'); } }
    else { row.employmentType = 'Full-time'; row.duration = 'Permanent'; notes.push('the contract type (set to Full-time)'); }
    if (p.minExp) row.minExp = p.minExp;
    if (p.level) row.level = p.level; else if (p.minExp) row.level = APP.jobLevelFromYears(p.minExp);
    if (p.industries.length) row.industries = p.industries;
    /* an imported role keeps both lists: required languages, and the "plus" languages the ad names (never one that is already required) */
    if (p.languages.length) row.languages = p.languages;
    var plus = (p.preferredLangs || []).filter(function (x) { return p.languages.indexOf(x) === -1; });
    if (plus.length) row.preferredLangs = plus;
    if (p.mustLevel) row.mustLevel = true;
    if (p.mustExp) row.mustExp = true;
    if (p.specialties.length) { row.preferredSpecialties = p.specialties; if (p.mustSpec) row.mustSpec = true; }
    if (p.mustInd && p.industries.length) row.mustInd = true;
    if (p.certification) row.certification = p.certification;
    var res = APP.adminImpAdd ? APP.adminImpAdd(row) : { ok: false, msg: 'The import page is not open.' };
    if (!res.ok) return fail('', res.msg);
    S.text = ''; S.admin.url = ''; S.admin.employer = '';
    S.adminMsg = 'Added “' + (row.title || 'job') + '” (' + plural(row.requires.length, 'skill') + ') to the list below.' + (notes.length ? ' Not stated in the ad: ' + notes.join(', ') + '.' : '') + ' Check it, then import.';
    refresh();
  }
})();
