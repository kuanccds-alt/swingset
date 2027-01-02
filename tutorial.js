// A three-step "how to play", shown on the phone the first time each game is opened, and again from the ? button.
(function () {
  'use strict';
  const phone = (turn = 0) => `<g transform="rotate(${turn})"><rect x="-13" y="-25" width="26" height="50" rx="6" fill="#fff6ec"/><rect x="-9" y="-19" width="18" height="36" rx="2" fill="#1c0d0a"/></g>`;
  const arrow = (d, head) => `<path d="${d}"/><path d="${head}"/>`;
  // Each picture is a phone (or a thumb) doing the thing, moving on a loop.
  const ART = {
    down: `<g class="t-bob">${phone(180)}</g><path d="M-30 34H30"/>`,
    swing: `<g class="t-swing">${phone(180)}</g>${arrow('M-34 14Q0 44 34 14', 'M26 30L35 13L17 12')}`,
    back: `<g class="t-back">${phone()}</g>${arrow('M-16-34Q-40-26-42-2', 'M-50-10L-42-1L-35-12')}`,
    fwd: `<g class="t-fwd">${phone()}</g>${arrow('M16-34Q40-26 42-2', 'M35-12L42-1L50-10')}`,
    flip: `<g class="t-flip">${phone()}</g>${arrow('M-30 10A32 32 0 1 1 26 18', 'M16 10L26 20L34 8')}`,
    hold: `${phone()}<circle class="t-press" r="15"/>`,
    still: `${phone()}<path d="M-30-10v20M30-10v20"/>`,
    buzz: `<g class="t-shake">${phone()}</g><path d="M-26-16Q-34 0-26 16M26-16Q34 0 26 16"/>`,
    circle: `<circle r="30" stroke-dasharray="6 9"/><g class="t-spin"><circle cx="0" cy="-30" r="9" fill="#ffc21a"/></g>`,
    point: `<g class="t-side"><g transform="rotate(90)">${phone()}</g></g><path d="M34-22v44"/><path d="M27-22h14M27 22h14"/>`,
    turn: `<g class="t-turn">${phone()}</g>${arrow('M-32-14A36 36 0 0 1 32-14', 'M22-16L33-13L36-24')}`,
    pull: `<g class="t-pull">${phone(90)}</g>${arrow('M10 30H-30', 'M-20 20L-32 30L-20 40')}`,
    sideways: `<g class="t-turn">${phone(90)}</g>${arrow('M-36-22Q0-40 36-22', 'M27-34L37-22L22-19')}`,
    thumb: `<rect x="-26" y="-22" width="52" height="44" rx="10" fill="#ffc21a" stroke="none"/><circle class="t-press" r="12" style="stroke:#2a100b"/>`,
    swipe: `<g class="t-swipe"><circle r="11" fill="#ffc21a" stroke="none"/></g>${arrow('M-34 0H34M0-34V34', 'M24-10L35 0L24 10M-10-24L0-35L10-24')}`,
    slide: `<rect x="-14" y="-34" width="28" height="68" rx="10" fill="none"/><g class="t-slide"><rect x="-10" y="12" width="20" height="16" rx="5" fill="#ffc21a" stroke="none"/></g>`,
  };
  const STEPS = {
    golf: [['down', 'Tap "Set club down" and point your phone at the floor. Wait for the buzz.'], ['swing', 'Swing back, then through. A smooth, faster swing goes further.'], ['thumb', 'Aim and change club with the buttons before you swing.']],
    bowl: [['thumb', 'Tap the button, let your arm hang, and wait for the buzz.'], ['swing', 'Swing back, then forward, underhand. The ball lets go by itself.'], ['turn', 'Twist your wrist as you swing through to curve the ball.']],
    fish: [['back', 'Hold the button, swing the phone back, then flick forward.'], ['still', 'Keep still while a fish looks. Lift or tap on the big buzz.'], ['circle', 'Circle your thumb to reel. Stop and tip away when it runs. Watch the big screen.']],
    flip: [['hold', 'Hold the phone upright, like a bottle. Grip it well.'], ['flip', 'Flick your wrist so it turns right over.'], ['still', 'Stop with it upright to land it. Landings in a row score more.']],
    pool: [['thumb', 'Pick a ball, or just aim.'], ['turn', 'Turn the phone flat to aim, then lock it.'], ['pull', 'Hold the button, pull the phone back, stop, and let go.']],
    pong: [['hold', 'Hold the phone upright like a bat and tap "Set aim".'], ['sideways', 'Turn or lean the phone to move your bat.'], ['fwd', 'Swing once as the ball arrives. Do not shake it.']],
    race: [['sideways', 'Hold the phone sideways. Lower one side to steer.'], ['thumb', 'Hold GAS to go and BRAKE to slow.'], ['swing', 'Hold DRIFT in corners for a boost. ITEM fires what you picked up.']],
    cook: [['point', 'Point the phone like a TV remote to move your hand.'], ['hold', 'Hold the big button to grip. Let go to put down.'], ['turn', 'Twist to pour, or to turn the knife. Follow the recipe cards.']],
    jenga: [['point', 'Point like a remote to move your hand to a block.'], ['slide', 'Slide up to poke it through. Hold GRAB to pull it out.'], ['thumb', 'Put it on top, let go gently. Do not topple the tower.']],
    connect4: [['point', 'Point down at your pile of counters.'], ['hold', 'Hold GRAB to pick one up.'], ['point', 'Carry it over a slot and let go. Four in a row wins.']],
    glow: [['point', 'Point at the screen and tap to centre. Pick a song and level.'], ['swipe', 'Swipe your sword the way each arrow points.'], ['buzz', 'Hit on the beat, as the arrow reaches your ring.']],
  };
  const css = `#tut{position:fixed;inset:0;z-index:5;background:rgba(15,7,5,.975);display:flex;flex-direction:column;gap:14px;padding:max(20px,env(safe-area-inset-top)) 20px max(20px,env(safe-area-inset-bottom));overflow:auto;color:#fff6ec}
#tut[hidden]{display:none}#tut h2{font-size:38px;line-height:1}
#tut ol{list-style:none;display:grid;gap:12px;margin:auto 0;padding:0}
#tut li{display:grid;grid-template-columns:96px 1fr;gap:14px;align-items:center;background:rgba(255,255,255,.07);border:1.5px solid rgba(255,255,255,.12);border-radius:18px;padding:10px 14px 10px 8px;font-weight:700;font-size:17px;line-height:1.3}
#tut svg{width:96px;height:96px;fill:none;stroke:#ffc21a;stroke-width:4;stroke-linecap:round;stroke-linejoin:round}#tut svg rect,#tut svg .solid{stroke-width:0}#tut li:nth-child(n) svg>rect[fill="none"]{stroke-width:4}
#tut button{flex:none;background:#ffc21a;color:#2a100b;padding:18px;border-radius:18px;font-size:20px;font-weight:800}
.t-bob{animation:t-bob 1.4s ease-in-out infinite}@keyframes t-bob{50%{transform:translateY(8px)}}
.t-swing{animation:t-swing 1.6s ease-in-out infinite}@keyframes t-swing{0%,100%{transform:translate(-14px,-4px) rotate(45deg)}50%{transform:translate(14px,-4px) rotate(-45deg)}}
.t-back{animation:t-back 1.6s ease-in-out infinite}@keyframes t-back{60%,80%{transform:rotate(-50deg)}}
.t-fwd{animation:t-fwd 1.4s ease-in infinite}@keyframes t-fwd{0%,30%{transform:rotate(-35deg)}60%,100%{transform:rotate(45deg)}}
.t-flip{animation:t-flip 1.6s ease-in-out infinite}@keyframes t-flip{55%,100%{transform:rotate(360deg)}}
.t-press{transform-box:fill-box;transform-origin:center;animation:t-press 1.2s ease-in-out infinite}@keyframes t-press{50%{transform:scale(1.35);opacity:.35}}
.t-shake{animation:t-shake .35s linear infinite alternate}@keyframes t-shake{from{transform:translateX(-3px)}to{transform:translateX(3px)}}
.t-spin{animation:t-spin 1.2s linear infinite}@keyframes t-spin{to{transform:rotate(360deg)}}
.t-side{animation:t-side 1.8s ease-in-out infinite}@keyframes t-side{0%,100%{transform:translate(-12px,-10px)}50%{transform:translate(-12px,10px)}}
.t-turn{animation:t-turn 1.6s ease-in-out infinite}@keyframes t-turn{0%,100%{transform:rotate(-28deg)}50%{transform:rotate(28deg)}}
.t-pull{animation:t-pull 1.6s ease-in-out infinite}@keyframes t-pull{0%,20%{transform:translate(14px,-6px)}70%,100%{transform:translate(-16px,-6px)}}
.t-swipe{animation:t-swipe 1.6s ease-in-out infinite}@keyframes t-swipe{0%{transform:translateX(-30px)}25%{transform:translateX(30px)}50%{transform:translateY(30px)}75%,100%{transform:translateY(-30px)}}
.t-slide{animation:t-slide 1.5s ease-in-out infinite}@keyframes t-slide{60%,80%{transform:translateY(-42px)}}
@media (prefers-reduced-motion:reduce){#tut svg *{animation:none!important}}`;
  const seen = (id, mark) => { try { if (mark) localStorage.setItem('ss-tut-' + id, '1'); return localStorage.getItem('ss-tut-' + id) === '1'; } catch (e) { return false; } };
  let box = null;
  function show(id, name) {
    const steps = STEPS[id]; if (!steps) return;
    if (!box) { const s = document.createElement('style'); s.textContent = css; document.head.append(s); box = document.createElement('div'); box.id = 'tut'; box.setAttribute('role', 'dialog'); document.body.append(box); }
    const h = document.createElement('h2'), ol = document.createElement('ol'), ok = document.createElement('button');
    h.textContent = name;
    for (const [art, text] of steps) { const li = document.createElement('li'); li.innerHTML = `<svg viewBox="-55 -48 110 96" aria-hidden="true">${ART[art]}</svg><span></span>`; li.lastChild.textContent = text; ol.append(li); }
    ok.textContent = 'Got it, play'; ok.onclick = () => { seen(id, true); box.hidden = true; };
    box.replaceChildren(h, ol, ok); box.hidden = false;
  }
  window.Tutorial = {
    has: (id) => !!STEPS[id],
    open(id, name) { if (STEPS[id] && !seen(id)) show(id, name); else if (box) box.hidden = true; },
    show, hide() { if (box) box.hidden = true; },
  };
})();
