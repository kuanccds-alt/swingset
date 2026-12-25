import { $, onSample, send, live, sound, touch, pad, dragAim } from '../../shared/simplepad.js';
import { Pointer } from '../../shared/aim.js';
const aim = new Pointer(20, 16); let q = null, drawing = false;
const p = pad({ state: (m) => { if (!m.on) drawing = false; $('centre').hidden = touch || !m.on; } });
const where = () => ({ x: Math.round(aim.x * 10) / 10, y: Math.round(aim.y * 10) / 10 });
onSample((s) => { q = s; aim.read(s); live({ t: 'aim', ...where() }); });
$('centre').onclick = () => { if (q) aim.centre(q); };
if (touch) dragAim($('drag'), (d) => { aim.x = d.x; aim.y = d.y; live({ t: 'aim', ...where() }); }, 20, 16);
p.button(() => { drawing = true; send({ t: 'draw' }); }, (cancelled) => { if (!drawing) return; drawing = false; if (cancelled) return send({ t: 'ease' }); sound('whoosh', 0.8); send({ t: 'loose', ...where() }); });
