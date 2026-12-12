/* Arnour - the "Your match" card on the static SAP jobs pages (/sap-jobs/ and the listing pages under it).
   A small card that slides into the corner (bottom of the screen on a phone): it never covers the page and the page keeps
   scrolling. Once per visit, after 15 seconds or half way down, for visitors who are not signed in. It shares the dashboard's
   "seen" mark, so one visit sees the match card once across both. Preview: ?match=1 opens it at once, ?signedin=1 hides it. */
(function () {
  'use strict';
  var KEY = 'arnour_dash_match_seen', WAIT = 15000, QS = String(window.location.search || '');
  function signedIn() {
    try {
      if (/[?&]signedin=1/.test(QS)) return true;
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        if (/^sb-.+-auth-token$/.test(k)) { var v = JSON.parse(localStorage.getItem(k) || 'null'); if (v && (v.access_token || (v.currentSession && v.currentSession.access_token))) return true; }
      }
    } catch (e) { /* storage blocked: treat as a visitor */ }
    return false;
  }
  var CARD = '<button type="button" class="mp-x" aria-label="Close">&times;</button>' +
    '<h2 id="mp-t">How well do you fit these jobs?</h2>' +
    '<p>Add your SAP skills and see a match % on every job, what fits and what to check.</p>' +
    '<div class="sap-example" role="img" aria-label="Example of a job card with an 86 percent match and a list of what fits and what is missing">' +
      '<span class="sap-ex-tag">Example</span>' +
      '<div class="sap-ex-top"><div class="sap-ex-title"><b>SAP Finance Consultant</b><small>Confidential company</small></div><div class="sap-ring" style="--p:86"><span>86%</span><small>Match</small></div></div>' +
      '<ul class="sap-ex-list">' +
        '<li><span class="sap-tick">&#10003;</span><span><b>S/4HANA · FI</b> on your profile</span><em>Must</em></li>' +
        '<li class="gap"><span class="sap-tick">!</span><span><b>BTP</b> not on your profile</span><em>Nice</em></li>' +
      '</ul>' +
    '</div>' +
    '<a class="lp-btn" href="/#/register/c">Create my profile</a>' +
    '<p class="mp-alt">Already have an account? <a href="/#/login">Sign in</a></p>';
  var card = null;
  function close() { if (card) { card.remove(); card = null; document.removeEventListener('keydown', onKey); } }
  function onKey(e) { if (e.key === 'Escape') close(); }
  function open() {
    if (card) return;
    card = document.createElement('aside');
    card.className = 'mp'; card.id = 'match-card'; card.setAttribute('aria-labelledby', 'mp-t');
    card.innerHTML = CARD;
    card.querySelector('.mp-x').addEventListener('click', close);
    document.body.appendChild(card);
    document.addEventListener('keydown', onKey);
    try { sessionStorage.setItem(KEY, '1'); } catch (e) { /* ignore */ }
  }
  function arm() {
    if (/[?&]match=1/.test(QS)) { open(); return; }
    if (signedIn()) return;
    try { if (sessionStorage.getItem(KEY)) return; } catch (e) { /* ignore */ }
    var done = false, timer = null;
    function fire() { if (done) return; done = true; clearTimeout(timer); window.removeEventListener('scroll', onScroll); if (!signedIn()) open(); }
    function onScroll() { var d = document.documentElement; if (window.scrollY > 200 && (window.scrollY + window.innerHeight) / d.scrollHeight > 0.5) fire(); }
    timer = setTimeout(fire, WAIT);
    window.addEventListener('scroll', onScroll, { passive: true });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', arm); else arm();
})();
