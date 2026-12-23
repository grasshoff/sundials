import { Stone } from './viewer.js';
const $ = (s) => document.querySelector(s), el = (t, a = {}, ...c) => { const e = document.createElement(t); for (const [k, v] of Object.entries(a)) if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k in e && k !== 'list') e[k] = v; else e.setAttribute(k, v); e.append(...c.filter((x) => x != null)); return e; };
const FORMS = [['all', 'all'], ['cone', 'conical'], ['sphere', 'spherical'], ['cylinder', 'cylindrical'], ['plane', 'flat'], ['other', 'no hollow found']], FORM = { cone: 'conical hollow', sphere: 'spherical hollow', cylinder: 'cylindrical hollow', plane: 'flat', other: 'no hollow found on the model' };
const MADE = [['all', 'all'], ['scan', '3-D scan'], ['photographs', 'from photographs'], ['unknown', 'method not known']];
const VIEWS = { face: 'Into the hollow', hollow: 'Hollow laid flat', top: 'Top', left: 'Left', right: 'Right', bottom: 'Bottom', back: 'Back' };
const MODES = [[1, 'Relit', 'The colour of the stone under your lamp. A shadow that lay on the stone when it was photographed can remain in the colour; Plain stone is free of it.'], [2, 'Plain stone', 'The form alone, one colour, under your lamp. Best for faint lines.'], [3, 'Polished', 'As if the stone were polished: slight unevenness shows in the gloss.'], [0, 'Colour', 'The colour without any lamp. Shadows that lay on the stone when it was photographed remain in it.'], [4, 'Fine relief', 'Height over the surface smoothed by 3 mm: engraved lines are blue, what stands out is red.'], [5, 'Height', 'Height towards the viewer, dark to light.'], [6, 'Mesh detail', 'Size of the measured triangles. Nothing finer than a triangle is measured.']];
const COL = { S: '#ff9d3c', E: '#7fe0a3', W: '#7ab8ff', hour: '#f6e27a' }, dayCol = (n) => n.startsWith('summer') ? COL.S : n.startsWith('equinox') ? COL.E : n.startsWith('winter') ? COL.W : '#e7b7ff';
let dials = [], dial = null, vid = 'face', stone = null, form = 'all', made = 'all', madeOpen = false, show = { day: false, hour: false }, measure = null, turning = false, sweep = 0;

// gallery
const where = (d) => d.holder || (d.place ? `${d.place}, holder not recorded` : 'holder not recorded'), title = (d) => d.name || `Dial ${d.id}`;
const chips = (box, list, now, set) => $(box).replaceChildren(...list.map(([k, n]) => el('button', { className: 'chip' + (k === now ? ' on' : ''), ariaPressed: String(k === now), onclick: () => { set(k); gallery(); } }, n)));
function hits() { const q = $('#q').value.trim().toLowerCase().split(/\s+/).filter(Boolean); return dials.filter((d) => (form === 'all' || d.form === form) && (made === 'all' || d.made === made || (d.made === 'both' && made !== 'unknown')) && q.every((w) => /^\d+$/.test(w) ? d.id.replace(/^0+/, '') === w.replace(/^0+/, '') || (d.inventory || '').includes(w) : `${d.name || d.id} ${where(d)} ${d.inventory || ''}`.toLowerCase().includes(w))); }
function gallery() {
  const h = hits(); $('#count').textContent = `${h.length} of ${dials.length} dials`;
  chips('#kinds', FORMS, form, (k) => { form = k; }); chips('#made', MADE, made, (k) => { made = k; });
  $('#grid').replaceChildren(...h.map((d) => el('a', { className: 'card', href: '#' + d.id }, el('div', { className: 'im' }, el('img', { loading: 'lazy', alt: title(d), src: `web/${d.id}/face/thumb.jpg?v=${d.version}` })), el('div', { className: 't' }, el('b', {}, d.name || d.id), ' ', where(d), el('div', { className: 'm' }, d.inventory ? `inv. ${d.inventory}` : 'no inventory number'), el('div', { className: 'how ' + d.made }, d.short)))));
  if (!h.length) $('#grid').append(el('p', {}, 'No dial matches. Clear the search or choose another form or method.'));
}

// lamp
const ball = el('canvas', { className: 'ball', width: 336, height: 336, tabIndex: 0, title: 'Drag: move the lamp' });
function lamp(x, y) { const r = Math.hypot(x, y), m = 0.985; if (r > m) { x *= m / r; y *= m / r; } stone.set({ L: [x, y, Math.sqrt(1 - x * x - y * y)] }); drawBall(); remember(); }
function drawBall() {
  const c = ball.getContext('2d'), w = 336, r = 164, L = stone.look.L, n = Math.hypot(...L), l = L.map((v) => v / n), g = c.createRadialGradient(168 + l[0] * r * .8, 168 - l[1] * r * .8, 4, 168, 168, r * 1.5); g.addColorStop(0, '#fff6df'); g.addColorStop(.45, '#a99d86'); g.addColorStop(1, '#1a1d22');
  c.clearRect(0, 0, w, w); c.fillStyle = g; c.beginPath(); c.arc(168, 168, r, 0, 7); c.fill(); c.fillStyle = '#f2c14e'; c.strokeStyle = '#002147'; c.lineWidth = 4; c.beginPath(); c.arc(168 + l[0] * r, 168 - l[1] * r, 11, 0, 7); c.fill(); c.stroke();
  const e = $('#lampText'); if (e) { const up = Math.round(Math.asin(l[2]) * 180 / Math.PI); e.textContent = `Lamp ${up}° above the surface${up < 25 ? ' (raking)' : ''}`; }
}
{ let on = false; const at = (e) => { const b = ball.getBoundingClientRect(); stop(); lamp((e.clientX - b.left) / b.width * 2.05 - 1.025, 1.025 - (e.clientY - b.top) / b.height * 2.05); };
  ball.addEventListener('pointerdown', (e) => { on = true; ball.setPointerCapture(e.pointerId); at(e); }); ball.addEventListener('pointermove', (e) => on && at(e)); ball.addEventListener('pointerup', () => { on = false; });
  ball.addEventListener('keydown', (e) => { const k = { ArrowLeft: [-.05, 0], ArrowRight: [.05, 0], ArrowUp: [0, .05], ArrowDown: [0, -.05] }[e.key]; if (k) { e.preventDefault(); stop(); lamp(stone.look.L[0] + k[0], stone.look.L[1] + k[1]); } }); }
function stop() { if (sweep) { cancelAnimationFrame(sweep); sweep = 0; const b = $('#sweep'); if (b) b.textContent = 'Move the lamp around'; } }
function start() { let a = Math.atan2(stone.look.L[1], stone.look.L[0]), t0 = performance.now(); const go = (t) => { a += (t - t0) / 1000 * 0.7; t0 = t; const r = Math.cos(22 * Math.PI / 180); stone.set({ L: [r * Math.cos(a), r * Math.sin(a), Math.sqrt(1 - r * r)] }); drawBall(); sweep = requestAnimationFrame(go); }; sweep = requestAnimationFrame(go); $('#sweep').textContent = 'Stop the lamp'; }

const slider = (n, k, a, b, s, f = (v) => v) => { const v = el('span', { className: 'val' }, String(f(stone.look[k]))); return el('label', { className: 'row' }, n, el('input', { type: 'range', min: a, max: b, step: s, value: stone.look[k], ariaLabel: n, oninput: (e) => { stone.set({ [k]: +e.target.value }); v.textContent = f(+e.target.value); remember(); } }), v); };
const DEED = { 'Creative Commons CC-BY-NC 3.0': 'https://creativecommons.org/licenses/by-nc/3.0/', 'Creative Commons BY-NC-SA 3.0 DE': 'https://creativecommons.org/licenses/by-nc-sa/3.0/de/deed.en' }, deed = (r) => DEED[r] ? el('a', { href: DEED[r], target: '_blank', rel: 'noopener' }, r) : r;
const V = () => dial.views.find((v) => v.id === vid);

function panel() {
  const v = V(), mode = stone.look.mode, lines = v.lines, has = (k) => lines.some((l) => l.kind === k), d = dial, all = d.views.flatMap((q) => q.lines);
  const kv = (k, x) => x == null || x === '' || x === false ? [] : [el('dt', {}, k), el('dd', {}, ...[x].flat().map((q) => q instanceof Node ? q : String(q)))];
  const src = v.from_photographs > 0.02 ? `${Math.round(v.from_photographs * 100)} % of this view from ${d.photos.length} photographs` : v.from_mesh_colour > 0.3 ? (d.made.kind === 'photographs' ? 'from the photographs the model was computed from' : 'from the 3-D model') : 'not recorded: shown as plain stone';
  $('#panel').replaceChildren(...[
    el('h2', {}, title(d)), el('p', { className: 'small' }, [where(d), d.inventory && `inv. ${d.inventory}`].filter(Boolean).join(', ')),
    el('details', { className: 'made ' + d.made.kind, open: madeOpen, ontoggle: (e) => { madeOpen = e.target.open; } }, el('summary', {}, el('b', {}, d.made.short), el('span', {}, 'How reliable?')), el('dl', {}, ...d.made.facts.flatMap(([k, x]) => kv(k, x)))), d.note ? el('p', { className: 'note' }, d.note) : null,
    el('h3', {}, 'Light'), ball, el('p', { className: 'small', id: 'lampText', style: 'text-align:center' }),
    el('div', { className: 'btns', style: 'justify-content:center' }, el('button', { className: 'btn', id: 'sweep', onclick: () => sweep ? (stop(), remember()) : start() }, 'Move the lamp around')),
    slider('Brightness', 'gain', .3, 2.5, .05, (x) => (+x).toFixed(1)), slider('Relief', 'relief', 1, 6, .1, (x) => '×' + (+x).toFixed(1)), slider('Room light', 'amb', 0, 1, .02, (x) => Math.round(x * 100) + ' %'),
    el('label', { className: 'check' }, el('input', { type: 'checkbox', checked: stone.look.shadow, onchange: (e) => { stone.set({ shadow: e.target.checked }); remember(); } }), 'Cast shadows'),
    el('h3', {}, 'Show'), el('div', { className: 'seg' }, ...MODES.map(([m, n]) => el('button', { className: 'segbtn' + (m === mode ? ' on' : ''), ariaPressed: String(m === mode), disabled: m === 0 && !v.coloured, onclick: () => { stone.set({ mode: m }); panel(); remember(); } }, n))),
    el('p', { className: 'small' }, MODES.find((m) => m[0] === mode)[2] + (mode === 1 && !v.coloured ? ' No colour is recorded for this side.' : '')),
    mode === 4 ? el('div', {}, el('div', { className: 'scale', style: 'background:linear-gradient(90deg,#144594,#ede8db,#b32e1a)' }), el('div', { className: 'ends' }, ...(d.size_known ? [`−${stone.look.fine} mm`, '0', `+${stone.look.fine} mm`] : ['lower', 'higher']).map((q) => el('span', {}, q))), el('label', { className: 'row' }, 'Range', el('input', { type: 'range', min: .1, max: 2, step: .1, value: stone.look.fine, oninput: (e) => { stone.set({ fine: +e.target.value }); }, onchange: panel }), el('span'))) : null,
    mode === 5 ? el('div', {}, el('div', { className: 'scale', style: 'background:linear-gradient(90deg,#082154,#528cad,#faedbd)' }), el('div', { className: 'ends' }, el('span', {}, d.size_known ? '0 mm' : 'low'), el('span', {}, d.size_known ? `${Math.round(v.height_mm[1] - v.height_mm[0])} mm` : 'high'))) : null,
    mode === 6 ? el('div', {}, el('div', { className: 'scale', style: 'background:linear-gradient(90deg,#edf2f7,#f2c24f,#9e1f1a)' }), el('div', { className: 'ends' }, ...(d.size_known ? ['fine', '1.5 mm', `${v.detail_mm} mm and more`] : ['fine', 'coarse']).map((q) => el('span', {}, q)))) : null,
    all.length ? el('h3', {}, 'Measured lines') : null,
    ...[['day', 'Day curves'], ['hour', 'Hour lines']].filter(([k]) => all.some((l) => l.kind === k)).map(([k, n]) => el('label', { className: 'check' }, el('input', { type: 'checkbox', checked: show[k], onchange: (e) => { show[k] = e.target.checked; overlay(); panel(); remember(); } }), n + (has(k) ? '' : ' (not on this side)'))),
    show.day && has('day') ? el('div', {}, ...[...new Map(lines.filter((l) => l.kind === 'day').map((l) => [l.name + l.by, l])).values()].map((l) => el('div', { className: 'check', style: 'cursor:default' }, el('span', { className: 'sw', style: `background:${dayCol(l.name)};opacity:${l.by === 'found' ? .55 : 1}` }), `${l.name}, ${l.by === 'found' ? 'found by raking-light search' : 'selected on the model'}`))) : null,
    el('h3', {}, 'About this record'), el('dl', {}, ...kv('Form', FORM[d.form] + (d.form_basis ? ` (${d.form_basis})` : '')), ...kv('Dialface', d.dialface), ...kv('Size', !d.size_known ? 'not known' : d.box_mm && `${d.box_mm.join(' × ')} mm`), ...kv('Model', d.faces >= 95000 ? `${(d.faces / 1e6).toFixed(1)} million triangles` : `${d.faces.toLocaleString('en')} triangles`), ...kv('Detail', d.size_known && `triangles ${v.triangle_mm.toFixed(2)} mm, picture ${v.pixel.toFixed(2)} mm per pixel`), ...kv('Colour', src), ...kv('Photographs', d.photo_text), ...kv('Model by', d.creator), ...kv('Photographs by', (d.photographers || []).join(', ')), ...kv('Rights', d.rights ? ['3-D model: ', deed(d.rights), ...(d.photo_rights ? ['; photographs: ', deed(d.photo_rights)] : []), '. The pictures here are computed from them.'] : 'not recorded with the 3-D model'), ...kv('Gaps', d.gaps.join('; ')))].filter(Boolean));
  drawBall();
}
function tabs() { $('#views').replaceChildren(...dial.views.map((v) => el('button', { className: 'tab' + (v.id === vid ? ' on' : ''), role: 'tab', ariaSelected: String(v.id === vid), onclick: () => { vid = v.id; view(); } }, v.id === 'face' && !dial.views.some((q) => q.id === 'hollow') && ['other', 'plane'].includes(dial.form) ? 'Front' : VIEWS[v.id])), el('button', { className: 'tab', id: 'turn', title: 'Drag then turns the stone; without this button, hold Shift while dragging', onclick: () => { turning = !turning; if (turning) measure = null; ui(); overlay(); } }, 'Turn'), el('button', { className: 'tab', id: 'measure', onclick: () => { measure = measure ? null : []; if (measure) { turning = false; stone.turn = [0, 0]; stone.draw(); } ui(); overlay(); } }, 'Measure'), el('button', { className: 'tab', id: 'straight', hidden: true, onclick: () => { stone.turn = [0, 0]; stone.draw(); } }, 'Look straight on')); ui(); }
function ui() { $('#measure').classList.toggle('on', !!measure); $('#turn').classList.toggle('on', turning); $('#stage').classList.toggle('measure', !!measure); if (!measure) $('#readout').textContent = turning ? 'Drag to turn the stone.' : 'Drag to move, scroll to zoom.'; else if (!measure.length) $('#readout').textContent = 'Click two points on the stone.'; }
function view(keep) { stone.show(`${dial.stones || 'web/'}${dial.id}/${vid}`, V(), dial.version, keep); if (measure) measure = []; tabs(); panel(); remember(); }

// a length: in millimetres, or as a share of the longest side where the size of the stone is not known
const far = (mm) => dial.size_known ? `${mm.toFixed(1)} mm` : `${(100 * mm / Math.max(...dial.box_mm)).toFixed(1)} % of the longest side`;

// overlay: lines, scale bar, measured distance
function overlay() {
  const c = $('#ov'), dpr = Math.min(devicePixelRatio || 1, 2), w = c.clientWidth, h = c.clientHeight; if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
  const x = c.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, w, h); if (!dial || !stone.m) return; x.lineJoin = x.lineCap = 'round';
  for (const l of V().lines) if (show[l.kind]) for (const r of l.runs) { x.beginPath(); r.forEach((p, i) => { const s = stone.screen(...p); i ? x.lineTo(s[0], s[1]) : x.moveTo(s[0], s[1]); }); x.strokeStyle = 'rgba(0,20,45,.65)'; x.lineWidth = 4; x.setLineDash(l.by === 'found' ? [7, 6] : []); x.stroke(); x.strokeStyle = l.kind === 'day' ? dayCol(l.name) : COL.hour; x.lineWidth = 1.8; x.stroke(); }
  x.setLineDash([]);
  if (dial.size_known) { const mm = stone.view.s * 130, p = 10 ** Math.floor(Math.log10(mm)), b = [5, 2, 1].map((q) => q * p).find((q) => q <= mm), px = b / stone.view.s, y = h - 18, r = w - 16;
    x.strokeStyle = '#fff'; x.fillStyle = '#fff'; x.lineWidth = 2; x.beginPath(); x.moveTo(r - px, y - 5); x.lineTo(r - px, y); x.lineTo(r, y); x.lineTo(r, y - 5); x.stroke(); x.font = '12.5px system-ui'; x.textAlign = 'center'; x.fillText(b >= 10 ? `${b / 10} cm` : `${b} mm`, r - px / 2, y - 8); }
  if (measure && measure.length) { const s = measure.map((q) => stone.screen(...q)); x.strokeStyle = '#f2c14e'; x.fillStyle = '#f2c14e'; x.lineWidth = 2; if (s[1]) { x.beginPath(); x.moveTo(s[0][0], s[0][1]); x.lineTo(s[1][0], s[1][1]); x.stroke(); } for (const q of s) { x.beginPath(); x.arc(q[0], q[1], 4, 0, 7); x.fill(); } }
  const st = $('#straight'); if (st) st.hidden = !stone.turned();
}

// address of the view
let timer; function hash() { const v = stone.view, k = stone.look, f = (a, n = 2) => a.map((q) => +q.toFixed(n)).join(','); return `#${dial.id}/${vid}?m=${k.mode}&l=${f(k.L.slice(0, 2), 3)}&g=${f([k.gain, k.relief, k.amb])}&s=${k.shadow ? 1 : 0}&o=${(show.day ? 'd' : '') + (show.hour ? 'h' : '')}` + (stone.auto ? '' : `&v=${f([v.x, v.y], 1)},${v.s.toFixed(4)}`) + (stone.turned() ? `&t=${f(stone.turn, 3)}` : ''); }
function remember() { clearTimeout(timer); timer = setTimeout(() => { if (dial && !sweep) history.replaceState(null, '', hash()); }, 250); }
async function route() {
  clearTimeout(timer); stop(); const m = location.hash.match(/^#([^/?]+)(?:\/(\w+))?(?:\?(.*))?$/); if (!m) { dial = null; $('#dial').hidden = true; $('#gallery').hidden = false; $('#copy').hidden = true; $('#sub').textContent = '· in raking light'; gallery(); return; }
  const e = dials.find((d) => d.id === m[1]); if (!e) { $('#count').textContent = `There is no dial ${m[1]}.`; return; }
  dial = await fetch(`web/${e.id}/dial.json`, { cache: 'no-cache' }).then((r) => r.json()); $('#gallery').hidden = true; $('#dial').hidden = false; $('#copy').hidden = false; $('#sub').textContent = `· ${dial.name || dial.id}, ${where(dial)}`; vid = dial.views.some((v) => v.id === m[2]) ? m[2] : 'face'; measure = null; turning = false;
  if (!stone) { stone = new Stone($('#gl')); stone.onDraw = overlay; } const q = new URLSearchParams(m[3] || ''), n = (k) => (q.get(k) || '').split(',').map(Number);
  if (q.has('m')) { const l = n('l'), g = n('g'); show = { day: (q.get('o') || '').includes('d'), hour: (q.get('o') || '').includes('h') }; stone.set({ mode: +q.get('m'), L: [l[0], l[1], Math.sqrt(Math.max(.02, 1 - l[0] ** 2 - l[1] ** 2))], gain: g[0], relief: g[1], amb: g[2], shadow: q.get('s') === '1' }); } if (stone.look.mode === 0 && !V().coloured) stone.look.mode = 1;
  view(); if (q.has('v')) { const v = n('v'); stone.auto = false; stone.view = { x: v[0], y: v[1], s: v[2] }; } if (q.has('t')) stone.turn = n('t'); stone.draw();
}

// pointer: drag moves, Shift or right button turns, wheel and pinch zoom
{ const s = $('#stage'), P = new Map(); let turn = false, moved = 0;
  const pos = (e) => { const b = s.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
  s.addEventListener('contextmenu', (e) => e.preventDefault());
  s.addEventListener('pointerdown', (e) => { if (e.target.closest('button')) return; P.set(e.pointerId, pos(e)); s.setPointerCapture(e.pointerId); turn = turning || e.shiftKey || e.button === 2; moved = 0; s.classList.add('drag'); });
  s.addEventListener('pointermove', (e) => { const q = pos(e), o = P.get(e.pointerId); if (!o) { read(q); return; } const dx = q[0] - o[0], dy = q[1] - o[1]; moved += Math.abs(dx) + Math.abs(dy); if (P.size === 2) { const r = [...P].find((x) => x[0] !== e.pointerId)[1], a = Math.hypot(o[0] - r[0], o[1] - r[1]), b = Math.hypot(q[0] - r[0], q[1] - r[1]); stone.zoom((q[0] + r[0]) / 2, (q[1] + r[1]) / 2, a / b); } else if (turn) { stone.turn = [Math.max(-1.35, Math.min(1.35, stone.turn[0] + dx * .006)), Math.max(-1.35, Math.min(1.35, stone.turn[1] + dy * .006))]; stone.draw(); } else stone.pan(dx, dy); P.set(e.pointerId, q); remember(); });
  const up = (e) => { if (P.delete(e.pointerId) && moved < 4 && measure && !stone.turned()) { const [x, y] = stone.world(...pos(e)), h = stone.heightAt(x, y); if (h != null) { if (measure.length === 2) measure = []; measure.push([x, y, h]); overlay(); if (measure.length === 2) { const d = Math.hypot(...measure[0].map((q, i) => q - measure[1][i])); $('#readout').textContent = `${far(d)} ${vid === 'hollow' ? 'on the flat picture' : 'straight through space'}`; } } } if (!P.size) s.classList.remove('drag'); };
  s.addEventListener('pointerup', up); s.addEventListener('pointercancel', up); s.addEventListener('wheel', (e) => { e.preventDefault(); stone.zoom(...pos(e), Math.exp(e.deltaY * (e.ctrlKey ? .01 : .0016))); remember(); }, { passive: false });
  s.addEventListener('dblclick', (e) => { if (!e.target.closest('button')) { stone.zoom(...pos(e), .5); remember(); } });
  function read([px, py]) { if (!stone || measure || !dial) return; if (turning || stone.turned()) { $('#readout').textContent = turning ? 'Drag to turn the stone.' : 'Heights and distances are read looking straight on.'; return; } const [x, y] = stone.world(px, py), h = stone.heightAt(x, y); $('#readout').textContent = h == null || !dial.size_known ? 'Drag to move, scroll to zoom.' : `${x.toFixed(1)} mm from the left, ${(-y).toFixed(1)} mm from the top, height ${(h - V().height_mm[0]).toFixed(1)} mm`; }
  const mid = () => stone.size().map((q) => q / 2); $('#zoomIn').onclick = () => { stone.zoom(...mid(), .6); remember(); }; $('#zoomOut').onclick = () => { stone.zoom(...mid(), 1.6); remember(); }; $('#zoomAll').onclick = () => { stone.turn = [0, 0]; stone.fit(); remember(); };
  const step = (n) => { const l = hits().length > 1 ? hits() : dials, i = l.findIndex((d) => d.id === dial.id); location.hash = '#' + l[(i + n + l.length) % l.length].id + '/face' + (hash().match(/\?m=[^v]*?o=\w*/) || [''])[0]; }; $('#prev').onclick = () => step(-1); $('#next').onclick = () => step(1);
  $('#copy').onclick = async () => { history.replaceState(null, '', hash()); try { await navigator.clipboard.writeText(location.href); $('#copy').textContent = 'Link copied'; } catch { $('#copy').textContent = 'Copy it from the address bar'; } setTimeout(() => { $('#copy').textContent = 'Link to this view'; }, 1800); };
  $('#q').oninput = gallery; $('#home').onclick = (e) => { e.preventDefault(); history.pushState(null, '', location.pathname); route(); }; }
addEventListener('hashchange', route); addEventListener('popstate', () => { if (!location.hash) route(); });
fetch('web/dials.json', { cache: 'no-cache' }).then((r) => r.ok ? r.json() : Promise.reject(new Error('the list of dials is missing'))).then((d) => { dials = d; return route(); }).catch((e) => { document.body.append(el('div', { className: 'fatal' }, `The page cannot start: ${e.message}`)); throw e; });
window.stoneViewer = () => stone;
