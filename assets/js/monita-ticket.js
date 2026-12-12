/* Monita: the ticket of a report (build_monita.py, facts/monita.py tickets).
   A ticket opens the block of its report in monita.json (PBKDF2-SHA256 of the 12-character core -> AES-256-GCM, the
   same steps as famulus_proof.issues.ticket). The block holds the salutation and the reporter's own words; everything
   else of the overview (state, correction, try-it link) is public in monita.json already.

   Ways in: the form (#ticket), a link from the mail (#ticket=EULER-…, read once and removed from the address bar),
   the ticket remembered on this computer (localStorage, only when asked). The decrypted block is kept for the
   session (sessionStorage) so a case page shows "Der Hinweis" without deriving the key again.
   On the list page the overview is drawn into #mein; on a case page (data-mon-fall) only the reporter's note. */
(function () {
  'use strict';
  const root = document.querySelector('[data-mon-ticket]');
  if (!root || !window.crypto || !crypto.subtle) return;
  const DATA = root.dataset.monTicket;            // relative URL of monita.json
  const KEY = 'famulus.monita.' + (root.dataset.monCollection || 'x');
  const FALL = root.dataset.monFall || null;      // set on a case page
  const ALPH = /[^0-9A-Z]/g;

  const speicher = {
    get(s, k) { try { return window[s].getItem(k); } catch (e) { return null; } },
    set(s, k, v) { try { window[s].setItem(k, v); } catch (e) { /* private window: works without */ } },
    del(s, k) { try { window[s].removeItem(k); } catch (e) { /* nothing stored */ } },
  };

  function kern(text) {
    const t = (text || '').toUpperCase().replace(ALPH, '').slice(-12);
    return t.replace(/O/g, '0').replace(/[IL]/g, '1').replace(/U/g, 'V');
  }
  const b64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const tag = iso => { if (!iso) return '–'; const [j, m, t] = iso.slice(0, 10).split('-'); return `${+t}. ${+m}. ${j}`; };

  async function oeffnen(ticket, block) {
    const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(kern(ticket)), 'PBKDF2', false, ['deriveKey']);
    const key = await crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: b64(block.salt), iterations: block.runden },
      base, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
    const klar = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64(block.iv) }, key, b64(block.ct));
    return JSON.parse(new TextDecoder().decode(klar));
  }

  let daten = null;
  async function laden() {
    if (!daten) daten = await (await fetch(DATA, { cache: 'no-cache' })).json();
    return daten;
  }

  async function finden(ticket) {
    if (kern(ticket).length !== 12) return null;
    const d = await laden();
    for (const block of d.tickets || []) {
      try { return await oeffnen(ticket, block); } catch (e) { /* not this one */ }
    }
    return null;
  }

  /* ------------------------------------------------------------------ the overview (list page) */
  const STUFE = { geloest: ['gelöst', 'erledigt'], behoben: ['behoben', 'behoben'], korrigiert: ['korrigiert', 'in_arbeit'],
                  wunsch: ['Wunsch, eingeplant', 'geplant'], offen: ['offen', 'gemeldet'] };
  const chip = st => `<span class="iss-st iss-st-${STUFE[st][1]}">${STUFE[st][0]}</span>`;

  function ring(teil, ganz) {
    const r = 52, u = 2 * Math.PI * r, f = ganz ? teil / ganz : 0;
    return `<svg class="mon-ring" viewBox="0 0 128 128" role="img" aria-label="${teil} von ${ganz} behoben">
      <circle cx="64" cy="64" r="${r}" class="mon-ring-bg"/>
      <circle cx="64" cy="64" r="${r}" class="mon-ring-v" stroke-dasharray="${(u * f).toFixed(1)} ${u.toFixed(1)}" transform="rotate(-90 64 64)"/>
      <text x="64" y="62" class="mon-ring-z">${teil}/${ganz}</text><text x="64" y="84" class="mon-ring-k">behoben</text></svg>`;
  }

  function karte(m, wort, rel) {
    const fertig = (m.korrekturen || []).filter(k => k.stand !== 'offen');
    const offen = (m.korrekturen || []).filter(k => k.stand === 'offen');
    const jetzt = fertig.length ? fertig[0].was : null;
    const z = m.zahlen || {};
    const tests = z.instanzen ? `${z.nachher_bestanden} von ${z.instanzen} Tests bestehen` : 'noch ohne Test';
    const p = m.probe;
    const knopf = p ? `<a class="mon-probe" href="${esc(p.url)}" target="_blank" rel="noopener">In der Edition ausprobieren →</a>
        ${p.art === 'frage' && p.was ? `<p class="mon-probe-frage">Die Frage ist schon eingetragen: „${esc(p.was)}“${p.vorfrage ? ` – mit der vorigen Frage „${esc(p.vorfrage)}“ angehängt, wie im Hinweis; die Antwort gilt nur der ersten.` : ''}</p>` :
          p.art === 'stelle' ? '<p class="mon-probe-frage">Öffnet die Stelle in der Edition.</p>' : ''}` : '';
    const nach = (m.stand === 'geloest' || m.stand === 'behoben') ? '' :
      (offen.length ? `<p class="mon-k-offen"><b>Noch in Arbeit:</b> ${esc(offen[0].was)}</p>` : '');
    return `<article class="mon-karte mon-karte-${m.stand}">
      <div class="mon-k-kopf"><span class="iss-id">${esc(m.id)}</span>${chip(m.stand)}<span class="mon-k-tests">${tests}</span></div>
      <h3><a href="${rel}${esc(m.id)}/">${esc(m.titel)}</a></h3>
      ${wort ? `<blockquote class="mon-k-wort"><p class="mon-k-l">Der Hinweis</p><p>${esc(wort)}</p></blockquote>` : ''}
      ${jetzt ? `<div class="mon-k-jetzt"><p class="mon-k-l">Jetzt${fertig[0].am ? ', seit ' + tag(fertig[0].am) : ''}</p><p>${esc(jetzt)}</p></div>` : ''}
      ${nach}
      <div class="mon-k-fuss">${knopf}<a class="mon-k-fall" href="${rel}${esc(m.id)}/">Der ganze Fall: Ursache, Korrektur, Tests</a></div>
    </article>`;
  }

  async function zeigen(info, ticket, gemerkt) {
    const ziel = document.getElementById('mein');
    if (!ziel) return;
    const d = await laden();
    const by = Object.fromEntries(d.monita.map(m => [m.id, m]));
    const faelle = info.faelle.map(f => ({ m: by[f.id], wort: f.wortlaut })).filter(x => x.m);
    const beh = faelle.filter(x => x.m.stand === 'geloest' || x.m.stand === 'behoben').length;
    const korr = faelle.map(x => x.m.erste_korrektur).filter(Boolean).sort();
    const tests = faelle.reduce((a, x) => [a[0] + (x.m.zahlen.nachher_bestanden || 0), a[1] + (x.m.zahlen.instanzen || 0)], [0, 0]);
    const rang = { offen: 0, wunsch: 1, korrigiert: 2, behoben: 3, geloest: 4 };
    faelle.sort((a, b) => rang[a.m.stand] - rang[b.m.stand] || a.m.id.localeCompare(b.m.id, 'de', { numeric: true }));
    ziel.innerHTML = `
      <div class="mon-mein-kopf">
        <div>
          <p class="kicker">Ticket ${esc(ticket.toUpperCase())}</p>
          <h2>${esc(info.anrede || 'Guten Tag')},</h2>
          <p class="mon-mein-lead">das ist der Stand der Hinweise vom ${tag(info.am)}. Zu jedem steht, was jetzt gilt, und ein Link,
            mit dem es sich in der Edition gleich ausprobieren lässt.</p>
        </div>
        ${ring(beh, faelle.length)}
      </div>
      <ol class="mon-zeit">
        <li><b>Gemeldet</b><span>${tag(info.am)} · ${faelle.length} Hinweise</span></li>
        <li><b>Korrigiert</b><span>${korr.length ? (korr.length === faelle.length ? 'alle' : korr.length) + ' bis ' + tag(korr[korr.length - 1]) : 'noch nicht'}</span></li>
        <li><b>Geprüft</b><span>${tests[1] ? `${tests[0]} von ${tests[1]} Tests bestehen` : 'Tests folgen'}</span></li>
      </ol>
      <div class="mon-karten">${faelle.map(x => karte(x.m, x.wort, '')).join('')}</div>
      <p class="mon-mein-fuss">
        <span class="mon-gemerkt">${gemerkt ? 'Auf diesem Rechner gemerkt.' : 'Nicht gemerkt: beim nächsten Besuch die Nummer erneut eingeben.'}</span>
        <button type="button" class="mon-link" data-mon-merken="${gemerkt ? 'nein' : 'ja'}">${gemerkt ? 'Vergessen' : 'Auf diesem Rechner merken'}</button>
        <a class="mon-link" href="${esc(root.dataset.monMelden || '../luecken/')}">Einen neuen Hinweis melden</a>
        <a class="mon-link" href="#mon-liste-t">Alle Fälle der Edition ↓</a>
      </p>`;
    ziel.hidden = false;
    document.body.classList.add('mon-mit-ticket');
    ziel.querySelector('[data-mon-merken]').addEventListener('click', e => {
      if (e.currentTarget.dataset.monMerken === 'ja') speicher.set('localStorage', KEY, kern(ticket));
      else speicher.del('localStorage', KEY);
      zeigen(info, ticket, e.currentTarget.dataset.monMerken === 'ja');
    });
  }

  /* ------------------------------------------------------------------ a case page */
  function fallHinweis(info) {
    const f = info.faelle.find(x => x.id === FALL);
    const ziel = document.getElementById('mein');
    if (!f || !ziel) return;
    ziel.innerHTML = `<div class="mon-fall-mein"><p class="mon-k-l">Der Hinweis vom ${tag(info.am)}</p>
      ${f.wortlaut ? `<p>${esc(f.wortlaut)}</p>` : ''}<a class="mon-link" href="../#mein">← Zurück zur Übersicht der Hinweise</a></div>`;
    ziel.hidden = false;
  }

  /* ------------------------------------------------------------------ start */
  async function mit(ticket, merken) {
    const info = await finden(ticket);
    if (!info) return null;
    speicher.set('sessionStorage', KEY + '.offen', JSON.stringify({ t: kern(ticket), info }));
    if (merken) speicher.set('localStorage', KEY, kern(ticket));
    const gemerkt = !!speicher.get('localStorage', KEY);
    if (FALL) fallHinweis(info); else await zeigen(info, ticket, gemerkt);
    return info;
  }

  const form = document.getElementById('ticket');
  if (form) {
    const feld = form.querySelector('input[name=ticket]');
    const merk = form.querySelector('input[name=merken]');
    const fehler = form.querySelector('.mon-t-fehler');
    const knopf = form.querySelector('button');
    form.addEventListener('submit', async e => {
      e.preventDefault();
      fehler.hidden = true;
      if (kern(feld.value).length !== 12) {
        fehler.textContent = 'Die Ticket-Nr. hat zwölf Zeichen nach „EULER-“, etwa EULER-7K3F-9QX2-AB1C.';
        fehler.hidden = false; return;
      }
      knopf.disabled = true; knopf.textContent = 'Wird geöffnet …';
      const info = await mit(feld.value, merk.checked).catch(() => null);
      knopf.disabled = false; knopf.textContent = 'Meine Fälle zeigen';
      if (!info) { fehler.textContent = 'Zu dieser Nummer ist kein Ticket bekannt. Bitte die Nummer aus der Mail prüfen.'; fehler.hidden = false; return; }
      document.getElementById('mein').scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }

  // a link from the mail (#ticket=…): open, then take the ticket out of the address; also when the page is already open
  async function ausLink() {
    const m = location.hash.match(/ticket=([A-Za-z0-9-]+)/);
    if (!m) return false;
    history.replaceState(null, '', location.pathname + location.search + '#mein');
    if (form) form.querySelector('input[name=ticket]').value = m[1].toUpperCase();
    if (await mit(m[1], false)) document.getElementById('mein').scrollIntoView({ block: 'start' });
    return true;
  }
  window.addEventListener('hashchange', ausLink);

  (async () => {
    if (await ausLink()) return;
    const sitzung = speicher.get('sessionStorage', KEY + '.offen');
    const gemerkt = speicher.get('localStorage', KEY);
    if (sitzung) {
      try {
        const s = JSON.parse(sitzung);
        if (FALL) fallHinweis(s.info); else await zeigen(s.info, s.t, !!gemerkt);
        return;
      } catch (e) { /* stale: open again */ }
    }
    if (gemerkt) await mit(gemerkt, false);
  })();
})();
