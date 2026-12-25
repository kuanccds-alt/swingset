// The cutter gets a hand. Everyone else gets pages of the manual.
import { $, el, onMessage, send, live, buzz, say } from '../../shared/padkit.js';
import { handPad, gripButton, touch } from '../../shared/handpad.js';
let st = null, trail = 0, armed = false;
const cutting = () => st && (st.role === 'cut' || st.role === 'both');
const pose = () => ({ u: Math.round(h.x * 1000) / 1000, v: Math.round(h.y * 1000) / 1000, r: Math.round(h.r) });
function moved() { if (!cutting()) return; live({ t: 'h', ...pose() }); clearTimeout(trail); trail = setTimeout(() => send({ t: 'h', ...pose() }), 120); }
const h = handPad({ moved, halfYaw: 28, halfPitch: 22, drag: $('drag'), twist: $('twist'), centre: $('centre') });
const grab = gripButton($('main'), 'Hold to cut', (on) => { if (cutting()) send({ t: 'grip', on, ...pose() }); });
$('start').onclick = () => send({ t: 'start' });

const TITLES = { wires: 'Wires', symbols: 'Symbols', dial: 'Dial' };
function page(m) {
  const s = el('section'); s.append(el('h3', '', TITLES[m.kind]));
  if (m.kind === 'wires') { s.append(el('p', '', 'Ask: what colours are the wires, in order? Use the FIRST line that is true.')); const ol = el('ol'); ol.append(...m.rules.map((r) => el('li', '', r))); s.append(ol); }
  else if (m.kind === 'symbols') {
    s.append(el('p', '', 'Ask: which four symbols? Find the one column with all four. Tap them top to bottom.'));
    const c = el('div', 'cols'); c.append(...m.columns.map((col) => { const d = el('div'); d.append(...col.map((x) => el('span', '', x))); return d; })); s.append(c);
  } else {
    s.append(el('p', '', 'Ask: what word is on the dial? Turn it to that number, then let go.'));
    const w = el('div', 'words'); w.append(...m.table.map(([word, n]) => { const r = el('span'); r.append(el('span', '', word), el('b', '', n)); return r; })); s.append(w);
  }
  return s;
}
function draw() {
  const main = document.querySelector('main'); main.className = st.role;
  $('manual').replaceChildren(...(st.manual || []).map(page)); $('manual').hidden = !st.manual;
  $('cut').hidden = !cutting(); $('start').parentNode.hidden = st.phase === 'play';
  $('start').textContent = st.phase === 'over' ? (st.text.startsWith('Boom') ? 'Try again' : 'Next bomb') : 'Start the clock';
  if (st.phase !== 'play') { say(st.phase === 'over' ? (st.text.startsWith('Boom') ? 'Boom!' : 'Defused!') : 'Bomb Squad', st.phase === 'over' ? st.text : 'One cuts, the rest read the manual.'); grab.reset(); armed = false; }
  else if (st.role === 'cut') say('You cut', touch ? 'Drag to move, tap to cut or press. Say what you see.' : 'Point to move. HOLD to cut a wire. Say what you see.');
  else if (st.role === 'both') say('Cut and read', 'Read your manual, then point at the bomb and hold.');
  else say('You read', `Hide this from ${st.cutter}. Ask what they see and tell them what to do.`);
}
onMessage((m) => {
  if (m.t === 'state') { st = m; draw(); if (cutting() && !armed) { armed = true; $('centre').onclick(); } if (!cutting()) armed = false; }
  if (m.t === 'buzz') buzz(m.p, m.c || '#fff');
});
