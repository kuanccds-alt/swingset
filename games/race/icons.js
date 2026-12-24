// Item icons, drawn in code. Shared by the big screen and the phones.
(function () {
  const ITEMS = {
    fizz: { name: 'FIZZ BOOST', color: '#ff7b00' }, fizz3: { name: 'TRIPLE FIZZ', color: '#ff7b00' },
    disc: { name: 'SPIN DISC', color: '#2ec4ff' }, seeker: { name: 'SEEKER', color: '#ff3b5c' },
    goo: { name: 'GOO PUDDLE', color: '#53d86a' }, bubble: { name: 'BUBBLE SHIELD', color: '#8fd3ff' },
    comet: { name: 'COMET', color: '#ffd23f' }, storm: { name: 'STORM', color: '#b45cff' },
  };
  function draw(x, type, size) {
    x.clearRect(0, 0, size, size);
    if (!type) return;
    x.save(); x.scale(size / 100, size / 100); x.lineJoin = 'round'; x.lineCap = 'round';
    const c = ITEMS[type].color;
    const ball = (cx, cy, r, col) => { const g = x.createRadialGradient(cx - r / 3, cy - r / 3, r / 8, cx, cy, r); g.addColorStop(0, '#fff'); g.addColorStop(0.35, col); g.addColorStop(1, '#14142a'); x.fillStyle = g; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill(); };
    const can = (cx, cy, s) => { x.save(); x.translate(cx, cy); x.rotate(0.25); x.scale(s, s); x.fillStyle = c; x.fillRect(-17, -28, 34, 56); x.fillStyle = '#fff'; x.fillRect(-17, -7, 34, 14); x.fillStyle = '#cfd6e4'; x.fillRect(-15, -34, 30, 8); x.fillRect(-15, 26, 30, 8); x.fillStyle = 'rgba(255,255,255,.45)'; x.fillRect(-12, -26, 7, 50); x.restore(); };
    if (type === 'fizz') { can(50, 52, 1.2); ball(76, 20, 7, c); ball(24, 16, 5, c); }
    if (type === 'fizz3') { can(27, 58, 0.78); can(73, 58, 0.78); can(50, 42, 0.95); }
    if (type === 'disc' || type === 'seeker') {
      x.fillStyle = '#22243a'; x.beginPath(); x.ellipse(50, 58, 44, 22, 0, 0, 7); x.fill();
      x.fillStyle = c; x.beginPath(); x.ellipse(50, 48, 42, 22, 0, 0, 7); x.fill();
      ball(50, 42, 16, type === 'disc' ? '#bfefff' : '#ffd1d9');
      if (type === 'seeker') { x.strokeStyle = '#fff'; x.lineWidth = 5; x.beginPath(); x.arc(50, 42, 27, 0, 7); x.moveTo(50, 6); x.lineTo(50, 24); x.moveTo(50, 60); x.lineTo(50, 78); x.moveTo(14, 42); x.lineTo(32, 42); x.moveTo(68, 42); x.lineTo(86, 42); x.stroke(); }
    }
    if (type === 'goo') { x.fillStyle = c; x.beginPath(); x.ellipse(50, 74, 42, 14, 0, 0, 7); x.fill(); ball(48, 54, 27, c); ball(74, 66, 11, c); x.fillStyle = '#10301a'; for (const e of [40, 57]) { x.beginPath(); x.arc(e, 52, 4, 0, 7); x.fill(); } }
    if (type === 'bubble') { ball(50, 50, 40, 'rgba(120,200,255,.8)'); x.strokeStyle = '#fff'; x.lineWidth = 6; x.beginPath(); x.arc(50, 50, 30, 3.5, 4.5); x.stroke(); }
    if (type === 'comet') { x.strokeStyle = '#ff9f1c'; x.lineWidth = 9; for (const [a, b] of [[10, 70], [14, 90], [36, 90]]) { x.beginPath(); x.moveTo(a, b); x.lineTo(52, 48); x.stroke(); } ball(62, 38, 26, c); }
    if (type === 'storm') { ball(34, 34, 20, '#7a6a9a'); ball(58, 28, 24, '#8d7cb0'); ball(72, 40, 16, '#6c5d8c'); x.fillStyle = '#ffe14d'; x.beginPath(); x.moveTo(52, 46); x.lineTo(32, 74); x.lineTo(47, 72); x.lineTo(40, 96); x.lineTo(70, 62); x.lineTo(54, 63); x.lineTo(66, 46); x.fill(); }
    x.restore();
  }
  window.TTItems = { ITEMS, draw };
})();
