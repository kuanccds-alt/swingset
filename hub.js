// The big screen: menu, seats, and the frame that a game runs in.
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  const COL = window.SEAT_COLORS;
  const watching = (new URLSearchParams(location.search).get('watch') || '').toUpperCase();
  if (/^[A-Z]{5}$/.test(watching)) return window.Mirror.screen(watching);   // this device only copies another screen
  // Each tile is its playing surface seen from above.
  const ART = {
    golf: '<rect width="400" height="300" fill="#2f7d3b"/><path d="M-20 260C80 300 120 190 190 170S330 150 350 60" stroke="#5fb84f" stroke-width="92" fill="none" stroke-linecap="round"/><ellipse cx="322" cy="78" rx="62" ry="48" fill="#8fdc6a"/><path d="M215 85c-26-6-46 18-26 34s52 4 48-14-10-18-22-20z" fill="#f0dca0"/><path d="M400 190c-46-8-60 30-34 52s34 20 34 20z" fill="#3aa0d8"/><circle cx="318" cy="76" r="5" fill="#143d1b"/><path d="M318 76V22l34 13-34 13" fill="#ff5a36" stroke="#fff" stroke-width="3"/><circle cx="60" cy="238" r="6" fill="#fff"/>',
    bowl: '<rect width="400" height="300" fill="#3a2a5e"/><path d="M120 300 168 0h64l48 300z" fill="#e2ab66"/><path d="M148 300 178 0M176 300 190 0M200 300V0M224 300 210 0M252 300 222 0" stroke="#c98d49" stroke-width="2"/><path d="M96 300 158 0h10l-48 300zM304 300 242 0h-10l48 300z" fill="#1d1433"/><g fill="#fff" stroke="#e23b3b" stroke-width="3" transform="translate(0 34)"><circle cx="200" cy="74" r="7"/><circle cx="190" cy="56" r="6.5"/><circle cx="210" cy="56" r="6.5"/><circle cx="181" cy="40" r="6"/><circle cx="200" cy="40" r="6"/><circle cx="219" cy="40" r="6"/><circle cx="174" cy="25" r="5.5"/><circle cx="191" cy="25" r="5.5"/><circle cx="209" cy="25" r="5.5"/><circle cx="226" cy="25" r="5.5"/></g><path d="M246 190C262 160 240 136 210 118" stroke="#fff" stroke-width="3" stroke-dasharray="7 7" fill="none"/><circle cx="244" cy="200" r="24" fill="#2f7bff"/><g fill="#0d2f73"><circle cx="238" cy="192" r="3"/><circle cx="247" cy="190" r="3"/><circle cx="244" cy="201" r="3.6"/></g>',
    fish: '<rect width="820" height="300" fill="#1f8a86"/><path d="M0 0h820v52C640 92 520 24 380 52S120 84 0 46z" fill="#d9bd7d"/><path d="M0 0h820v30C640 66 520 4 380 30S120 60 0 24z" fill="#4d8a3f"/><path d="M0 300h820v-26c-150-34-300 14-450-6S120 252 0 276z" fill="#d9bd7d"/><g stroke="#7fd0c4" stroke-width="3" fill="none" stroke-linecap="round"><path d="M60 130q40-14 80 0M520 210q40-14 80 0M660 110q34-12 68 0M250 226q34-12 68 0"/></g><g fill="#0f5b5c"><path d="M470 140c30-24 74-20 96 0l22-15v32l-22-15c-22 20-66 22-96-2z"/><path d="M180 170c16-13 40-11 52 0l12-8v17l-12-8c-12 11-36 12-52-1z"/></g><path d="M790 292C690 120 560 30 420 122" stroke="#fff" stroke-width="3" fill="none"/><circle cx="420" cy="124" r="6" fill="#ff5a36"/><g fill="none" stroke="#fff" stroke-width="2.5" opacity=".8"><circle cx="420" cy="124" r="17"/><circle cx="420" cy="124" r="32" opacity=".5"/></g>',
    flip: '<rect width="400" height="300" fill="#ffc21a"/><rect x="40" y="196" width="320" height="104" fill="#f4e6c8"/><rect x="40" y="196" width="320" height="10" fill="#d6bd8b"/><path d="M96 176C96 40 296 10 300 150" stroke="#2a100b" stroke-width="3" stroke-dasharray="8 8" fill="none"/><g id="b"><path d="M82 196v-52q0-12 8-18v-10h14v10q8 6 8 18v52z" fill="#bfe8ff" stroke="#2a100b" stroke-width="3"/><path d="M84 194v-26h26v26z" fill="#2f7bff"/><rect x="89" y="108" width="16" height="9" fill="#ff5a36"/></g><g transform="translate(198 62) rotate(150) translate(-97 -154)"><path d="M82 196v-52q0-12 8-18v-10h14v10q8 6 8 18v52z" fill="#bfe8ff" stroke="#2a100b" stroke-width="3"/><path d="M84 150h26v24H84z" fill="#2f7bff"/><rect x="89" y="108" width="16" height="9" fill="#ff5a36"/></g><g transform="translate(206)"><path d="M82 196v-52q0-12 8-18v-10h14v10q8 6 8 18v52z" fill="#bfe8ff" stroke="#2a100b" stroke-width="3"/><path d="M84 194v-26h26v26z" fill="#2f7bff"/><rect x="89" y="108" width="16" height="9" fill="#ff5a36"/></g>',
    pool: '<rect width="400" height="300" fill="#4a2512"/><rect x="22" y="22" width="420" height="256" fill="#12804f"/><g fill="#0b0b0b"><circle cx="26" cy="26" r="15"/><circle cx="26" cy="274" r="15"/><circle cx="330" cy="20" r="14"/><circle cx="330" cy="280" r="14"/></g><g><circle cx="248" cy="150" r="13" fill="#f2c417"/><circle cx="271" cy="137" r="13" fill="#1d5fd1"/><circle cx="271" cy="163" r="13" fill="#d9342b"/><circle cx="294" cy="124" r="13" fill="#ee7a15"/><circle cx="294" cy="150" r="13" fill="#111"/><circle cx="294" cy="176" r="13" fill="#6b2fa0"/></g><circle cx="116" cy="112" r="13" fill="#fff"/><path d="M128 116 236 146" stroke="#fff" stroke-width="2" stroke-dasharray="6 6"/><path d="M-10 78 98 107" stroke="#e8c48a" stroke-width="8" stroke-linecap="round"/>',
    pong: '<rect width="400" height="300" fill="#e2683c"/><rect x="60" y="40" width="280" height="200" fill="#1767a6" stroke="#fff" stroke-width="5"/><path d="M60 140h280" stroke="#fff" stroke-width="2"/><path d="M200 26v228" stroke="#fff" stroke-width="5"/><g transform="translate(134 92) rotate(-28)"><rect x="-6" y="24" width="12" height="34" rx="4" fill="#c9925a"/><circle r="28" fill="#ef4b43"/></g><g transform="translate(272 196) rotate(32)"><rect x="-6" y="24" width="12" height="34" rx="4" fill="#c9925a"/><circle r="28" fill="#ffc22e"/></g><circle cx="232" cy="118" r="9" fill="#fff"/><path d="M166 92q34-8 58 18" stroke="#fff" stroke-width="3" stroke-dasharray="2 8" stroke-linecap="round" fill="none"/>',
    race: '<rect width="400" height="300" fill="#c9d64a"/><path d="M-20 90C90 60 120 210 220 190S290 40 430 70" stroke="#fff" stroke-width="112" fill="none"/><path d="M-20 90C90 60 120 210 220 190S290 40 430 70" stroke="#e23b3b" stroke-width="112" stroke-dasharray="20 20" fill="none"/><path d="M-20 90C90 60 120 210 220 190S290 40 430 70" stroke="#3b3f4c" stroke-width="96" fill="none"/><path d="M-20 90C90 60 120 210 220 190S290 40 430 70" stroke="#fff" stroke-width="3" stroke-dasharray="22 18" fill="none"/><g transform="translate(158 158) rotate(38)"><rect x="-24" y="-13" width="48" height="26" rx="8" fill="#ff5a36"/><rect x="-6" y="-9" width="16" height="18" rx="5" fill="#2a100b"/></g><g transform="translate(300 96) rotate(-50)"><rect x="-24" y="-13" width="48" height="26" rx="8" fill="#2f7bff"/><rect x="-6" y="-9" width="16" height="18" rx="5" fill="#0d2f73"/></g>',
    cook: '<rect width="400" height="300" fill="#d9c7a8"/><rect y="0" width="400" height="74" fill="#7fb8b0"/><circle cx="158" cy="150" r="74" fill="#35353c"/><circle cx="158" cy="150" r="60" fill="#4a4a52"/><rect x="224" y="140" width="110" height="20" rx="9" fill="#8a4a2a"/><ellipse cx="156" cy="152" rx="44" ry="36" fill="#fdfdf6"/><circle cx="166" cy="146" r="16" fill="#ffb014"/><circle cx="330" cy="236" r="46" fill="#fbf8f2" stroke="#2f7bff" stroke-width="5"/><g fill="#e2402f"><circle cx="318" cy="230" r="13"/><circle cx="342" cy="246" r="10"/></g><g fill="#3f9a3a"><circle cx="344" cy="222" r="9"/><circle cx="318" cy="252" r="7"/></g><g transform="translate(58 214) rotate(32)" fill="#ff5a36"><rect x="-24" y="-18" width="48" height="50" rx="14"/><rect x="-24" y="-52" width="13" height="44" rx="6"/><rect x="-6" y="-56" width="13" height="48" rx="6"/><rect x="12" y="-52" width="12" height="44" rx="6"/><rect x="-42" y="-12" width="24" height="14" rx="7"/></g><g transform="translate(284 62) rotate(128)"><rect x="-18" y="-24" width="36" height="52" rx="8" fill="#f4efe6" stroke="#2a100b" stroke-width="3"/><rect x="-18" y="-38" width="36" height="14" rx="4" fill="#9aa3aa"/></g><g fill="#fff"><circle cx="232" cy="88" r="3"/><circle cx="222" cy="100" r="3"/><circle cx="236" cy="108" r="2.5"/><circle cx="214" cy="114" r="2.5"/></g>',
    jenga: '<rect width="400" height="300" fill="#3f6b52"/><rect y="262" width="400" height="38" fill="#2f5340"/><rect x="140" y="238" width="40" height="22" rx="2" fill="#d9aa6a" stroke="#6b4522" stroke-width="2"/><rect x="182" y="238" width="40" height="22" rx="2" fill="#d9aa6a" stroke="#6b4522" stroke-width="2"/><rect x="224" y="238" width="40" height="22" rx="2" fill="#e9c48a" stroke="#6b4522" stroke-width="2"/><rect x="140" y="214" width="40" height="22" rx="2" fill="#d4a060" stroke="#6b4522" stroke-width="2"/><rect x="182" y="214" width="40" height="22" rx="2" fill="#e3b878" stroke="#6b4522" stroke-width="2"/><rect x="224" y="214" width="40" height="22" rx="2" fill="#e3b878" stroke="#6b4522" stroke-width="2"/><rect x="140" y="190" width="40" height="22" rx="2" fill="#d4a060" stroke="#6b4522" stroke-width="2"/><rect x="182" y="190" width="40" height="22" rx="2" fill="#e9c48a" stroke="#6b4522" stroke-width="2"/><rect x="224" y="190" width="40" height="22" rx="2" fill="#d9aa6a" stroke="#6b4522" stroke-width="2"/><rect x="140" y="166" width="40" height="22" rx="2" fill="#d9aa6a" stroke="#6b4522" stroke-width="2"/><rect x="182" y="166" width="40" height="22" rx="2" fill="#d4a060" stroke="#6b4522" stroke-width="2"/><rect x="224" y="166" width="40" height="22" rx="2" fill="#d4a060" stroke="#6b4522" stroke-width="2"/><rect x="140" y="142" width="40" height="22" rx="2" fill="#d4a060" stroke="#6b4522" stroke-width="2"/><rect x="182" y="142" width="40" height="22" rx="2" fill="#d9aa6a" stroke="#6b4522" stroke-width="2"/><rect x="282" y="142" width="40" height="22" rx="2" fill="#d9aa6a" stroke="#6b4522" stroke-width="2"/><rect x="140" y="118" width="40" height="22" rx="2" fill="#d9aa6a" stroke="#6b4522" stroke-width="2"/><rect x="182" y="118" width="40" height="22" rx="2" fill="#d4a060" stroke="#6b4522" stroke-width="2"/><rect x="224" y="118" width="40" height="22" rx="2" fill="#e3b878" stroke="#6b4522" stroke-width="2"/><rect x="140" y="94" width="40" height="22" rx="2" fill="#e3b878" stroke="#6b4522" stroke-width="2"/><rect x="182" y="94" width="40" height="22" rx="2" fill="#d9aa6a" stroke="#6b4522" stroke-width="2"/><rect x="224" y="94" width="40" height="22" rx="2" fill="#e3b878" stroke="#6b4522" stroke-width="2"/><rect x="140" y="70" width="40" height="22" rx="2" fill="#e9c48a" stroke="#6b4522" stroke-width="2"/><rect x="182" y="70" width="40" height="22" rx="2" fill="#e3b878" stroke="#6b4522" stroke-width="2"/><rect x="224" y="70" width="40" height="22" rx="2" fill="#e9c48a" stroke="#6b4522" stroke-width="2"/><rect x="140" y="46" width="40" height="22" rx="2" fill="#d4a060" stroke="#6b4522" stroke-width="2"/><rect x="182" y="46" width="40" height="22" rx="2" fill="#d4a060" stroke="#6b4522" stroke-width="2"/><rect x="224" y="46" width="40" height="22" rx="2" fill="#d4a060" stroke="#6b4522" stroke-width="2"/><g transform="translate(300 153)" fill="#e8b48f"><rect x="0" y="-8" width="62" height="16" rx="8"/><rect x="42" y="-12" width="56" height="44" rx="16"/><rect x="82" y="-8" width="60" height="38" fill="#ff5a36"/></g>',
    connect4: '<rect width="400" height="300" fill="#31476b"/><rect x="52" y="54" width="296" height="222" rx="12" fill="#1d52c4"/><circle cx="80" cy="248" r="15" fill="#e8382f"/><circle cx="80" cy="214" r="15" fill="#162036"/><circle cx="80" cy="180" r="15" fill="#162036"/><circle cx="80" cy="146" r="15" fill="#162036"/><circle cx="80" cy="112" r="15" fill="#162036"/><circle cx="80" cy="78" r="15" fill="#162036"/><circle cx="120" cy="248" r="15" fill="#ffc61a"/><circle cx="120" cy="214" r="15" fill="#e8382f"/><circle cx="120" cy="180" r="15" fill="#162036"/><circle cx="120" cy="146" r="15" fill="#162036"/><circle cx="120" cy="112" r="15" fill="#162036"/><circle cx="120" cy="78" r="15" fill="#162036"/><circle cx="160" cy="248" r="15" fill="#e8382f"/><circle cx="160" cy="214" r="15" fill="#ffc61a"/><circle cx="160" cy="180" r="15" fill="#e8382f"/><circle cx="160" cy="146" r="15" fill="#162036"/><circle cx="160" cy="112" r="15" fill="#162036"/><circle cx="160" cy="78" r="15" fill="#162036"/><circle cx="200" cy="248" r="15" fill="#ffc61a"/><circle cx="200" cy="214" r="15" fill="#e8382f"/><circle cx="200" cy="180" r="15" fill="#ffc61a"/><circle cx="200" cy="146" r="15" fill="#e8382f"/><circle cx="200" cy="112" r="15" fill="#162036"/><circle cx="200" cy="78" r="15" fill="#162036"/><circle cx="240" cy="248" r="15" fill="#e8382f"/><circle cx="240" cy="214" r="15" fill="#ffc61a"/><circle cx="240" cy="180" r="15" fill="#162036"/><circle cx="240" cy="146" r="15" fill="#162036"/><circle cx="240" cy="112" r="15" fill="#162036"/><circle cx="240" cy="78" r="15" fill="#162036"/><circle cx="280" cy="248" r="15" fill="#162036"/><circle cx="280" cy="214" r="15" fill="#162036"/><circle cx="280" cy="180" r="15" fill="#162036"/><circle cx="280" cy="146" r="15" fill="#162036"/><circle cx="280" cy="112" r="15" fill="#162036"/><circle cx="280" cy="78" r="15" fill="#162036"/><circle cx="320" cy="248" r="15" fill="#162036"/><circle cx="320" cy="214" r="15" fill="#162036"/><circle cx="320" cy="180" r="15" fill="#162036"/><circle cx="320" cy="146" r="15" fill="#162036"/><circle cx="320" cy="112" r="15" fill="#162036"/><circle cx="320" cy="78" r="15" fill="#162036"/><circle cx="240" cy="30" r="17" fill="#ffc61a"/><path d="M252 22c24-20 60-18 90-4v26c-34-8-58-6-80 2z" fill="#e8b48f"/>',
    archery: '<rect width="400" height="300" fill="#5aa7e0"/><rect y="200" width="400" height="100" fill="#4f8a3a"/><circle cx="232" cy="128" r="92" fill="#f7f4ec"/><circle cx="232" cy="128" r="72" fill="#23232a"/><circle cx="232" cy="128" r="54" fill="#2f7bff"/><circle cx="232" cy="128" r="36" fill="#e8382f"/><circle cx="232" cy="128" r="18" fill="#ffd21f"/><path d="M236 124 330 214" stroke="#5a3a20" stroke-width="7"/><path d="M330 214l-6-30 26 22z" fill="#ff5a36"/><path d="M40 320C30 170 80 90 150 70" stroke="#7a4a24" stroke-width="12" fill="none"/>',
    darts: '<rect width="400" height="300" fill="#233f36"/><circle cx="210" cy="130" r="120" fill="#141316"/><circle cx="210" cy="130" r="98" fill="#efe2c2" stroke="#d8342c" stroke-width="14"/><path d="M210 130 180 36A98 98 0 0 1 240 36zM210 130 304 160A98 98 0 0 1 268 209zM210 130 152 209A98 98 0 0 1 116 160z" fill="#1d1b1c"/><circle cx="210" cy="130" r="58" fill="none" stroke="#178a52" stroke-width="12"/><circle cx="210" cy="130" r="18" fill="#178a52"/><circle cx="210" cy="130" r="8" fill="#d8342c"/><path d="M222 108l38 38" stroke="#c9ced6" stroke-width="7"/><path d="M258 144l34 34" stroke="#ff5a36" stroke-width="16" stroke-linecap="round"/>',
    sword: '<rect width="400" height="300" fill="#2b2350"/><rect y="200" width="400" height="100" fill="#6d5a4a"/><path d="M70 270 290 50" stroke="#e8eef5" stroke-width="18" stroke-linecap="round"/><path d="M330 270 110 50" stroke="#c9d3df" stroke-width="18" stroke-linecap="round"/><path d="M82 216l42 42M318 216l-42 42" stroke="#ffc21a" stroke-width="14" stroke-linecap="round"/><path d="M200 120l10 28 30-8-20 24 22 22-32-4-10 30-10-30-32 4 22-22-20-24 30 8z" fill="#ffe28a"/>',
    glow: '<rect width="400" height="300" fill="#0b0524"/><circle cx="200" cy="120" r="62" fill="#ff4fa0"/><circle cx="200" cy="120" r="80" fill="none" stroke="#8a5bff" stroke-width="3"/><g stroke="#6a2cff" stroke-width="2" fill="none"><path d="M0 190h400M0 214h400M0 250h400M200 180V300M160 180 40 300M240 180 360 300M120 180-80 300M280 180 480 300"/></g><g stroke="#19e6ff" stroke-width="5" fill="#0e3550"><path d="M92 96l36 21v42l-36 21-36-21v-42z"/></g><path d="M92 114l18 20H99v24H85v-24H74z" fill="#fff"/><g stroke="#ff2fb4" stroke-width="5" fill="#4a0f38"><path d="M318 52l28 16v33l-28 16-28-16V68z"/></g><path d="M318 104l-15-16h9V70h12v18h9z" fill="#fff"/><path d="M120 290 330 126" stroke="#19e6ff" stroke-width="22" stroke-linecap="round" opacity=".45"/><path d="M120 290 330 126" stroke="#fff" stroke-width="8" stroke-linecap="round"/><path d="M104 262l40 50" stroke="#ffc21a" stroke-width="12" stroke-linecap="round"/>',
    derby: '<rect width="400" height="300" fill="#1d2f55"/><path d="M0 170q200-60 400 0v130H0z" fill="#2f7d3b"/><path d="M200 300 110 215q90-50 180 0z" fill="#c98d49"/><path d="M0 170q200-60 400 0" stroke="#ffc21a" stroke-width="7" fill="none"/><path d="M70 270 176 164" stroke="#e2ab66" stroke-width="20" stroke-linecap="round"/><path d="M200 150Q270 40 330 62" stroke="#fff" stroke-width="3" stroke-dasharray="7 7" fill="none"/><circle cx="336" cy="66" r="17" fill="#fff"/><path d="M327 55q8 11 0 22M345 55q-8 11 0 22" stroke="#d33" stroke-width="2.5" fill="none"/>',
    bomb: '<rect width="400" height="300" fill="#2a3145"/><rect x="52" y="66" width="296" height="190" rx="14" fill="#5d6b4a"/><g fill="none" stroke-width="13" stroke-linecap="round"><path d="M88 92c14 50-14 90 0 140" stroke="#e8382f"/><path d="M126 92c-14 50 14 90 0 140" stroke="#2f7bff"/><path d="M164 92c6 30 16 44 26 56M160 232c-6-30 2-50 8-62" stroke="#ffc61a"/></g><rect x="220" y="92" width="104" height="46" rx="6" fill="#14080a"/><text x="272" y="126" font-size="32" font-weight="900" fill="#ff5a36" text-anchor="middle" font-family="monospace">0:09</text><circle cx="272" cy="194" r="40" fill="#c9ced6"/><path d="M272 194 298 166" stroke="#e8382f" stroke-width="8"/><g transform="translate(192 156) rotate(-35)" stroke="#e9edf2" stroke-width="9" fill="none"><path d="M-8 0 40 24M-8 24 40 0"/><circle cx="54" cy="-6" r="13" stroke="#ff5a36"/><circle cx="54" cy="30" r="13" stroke="#ff5a36"/></g>',
    surgery: '<rect width="400" height="300" fill="#3f8f8a"/><rect x="96" y="56" width="250" height="196" rx="60" fill="#f0b996"/><circle cx="70" cy="130" r="54" fill="#f0b996"/><circle cx="56" cy="112" r="6" fill="#3a1d14"/><circle cx="56" cy="148" r="6" fill="#3a1d14"/><ellipse cx="92" cy="130" rx="7" ry="18" fill="#3a1d14"/><path d="M160 100l100 40" stroke="#a11d2b" stroke-width="10" stroke-linecap="round"/><g stroke="#14131a" stroke-width="5"><path d="M180 96l-10 28M204 106l-10 28M228 116l-10 28"/></g><circle cx="256" cy="200" r="30" fill="#b8574f"/><g fill="#ffd21a"><ellipse cx="256" cy="206" rx="22" ry="16"/><circle cx="268" cy="188" r="12"/></g><path d="M278 188h13v7h-13z" fill="#ff7a1a"/><path d="M20 262h80l20-40 20 60 18-20h220" stroke="#5fe08a" stroke-width="5" fill="none"/>',
  };
  const VB = { fish: '0 0 820 300' };
  const SHADE = '<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset=".35" stop-opacity="0"/><stop offset="1" stop-opacity=".72"/></linearGradient></defs>';

  const wins = [0, 0, 0, 0], lastPlayed = [0, 0, 0, 0];
  let run = null, runs = 0, net = null, clock = 1;       // run: { game, n, slots, api, ready }

  for (const g of window.GAMES) {
    const b = el('button', 'tile'); b.dataset.id = g.id;
    const art = document.createElement('div');
    art.innerHTML = `<svg viewBox="${VB[g.id] || '0 0 400 300'}" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${SHADE}${ART[g.id]}<rect width="100%" height="100%" fill="url(#g)"/></svg>`;
    const cap = el('span', 'cap'); cap.style.display = 'block';
    cap.append(el('h2', '', g.name), el('p', '', g.blurb));
    b.append(art.firstChild, cap, el('small', '', g.max === 4 ? '1–4 players' : g.id === 'pool' ? '2 players' : '1–2 players'));
    b.onclick = () => launch(g.id);
    $('games').append(b);
  }

  const online = () => (net ? net.seats.map((s, i) => (s && s.on ? i : -1)).filter((i) => i >= 0) : []);
  function toast(t) { const n = $('toast'); n.textContent = t; n.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => (n.hidden = true), 3200); }
  function draw() {
    $('lanes').replaceChildren(...[0, 1, 2, 3].map((i) => {
      const s = net && net.seats[i], on = !!(s && s.on), row = el('div', 'lane' + (on ? ' on' : ''));
      row.style.setProperty('--c', COL[i]);
      const slow = on && s.rtt > 150 ? ` · slow link, ${Math.round(s.rtt)} ms` : '';
      row.append(el('span', 'num', i + 1), el('b', '', s ? s.name + (on ? slow : ' (away)') : 'Open lane'));
      if (wins[i]) row.append(el('span', 'wins', wins[i] + (wins[i] === 1 ? ' win' : ' wins')));
      row.append(el('span', 'dot')); return row;
    }));
    if (run) $('who').replaceChildren(...online().map((i) => {
      const n = el('span', run.slots.includes(i) ? '' : 'out'), d = el('i'); d.style.setProperty('--c', COL[i]);
      n.append(d, net.seats[i].name + (run.slots.includes(i) ? '' : ' (next up)')); return n;
    }));
  }
  const lobbyMsg = () => ({ h: 'lobby', players: net.seats.map((s, i) => s && { name: s.name, on: s.on, wins: wins[i] }) });
  function tell(i) {
    if (!run) return net.send(i, lobbyMsg());
    const slot = run.slots.indexOf(i);
    net.send(i, slot < 0 ? { h: 'watch', id: run.game.id } : { h: 'game', id: run.game.id, n: run.n, slot });
  }
  const tellAll = () => online().forEach(tell);
  function seatIn(i) {                                     // give a phone a place in the running game if one is free
    if (!run || run.slots.includes(i)) return;
    let k = run.slots.findIndex((s) => s < 0 || !net.seats[s] || !net.seats[s].on);
    if (k < 0 && run.slots.length < run.game.max) k = run.slots.length;
    if (k >= 0) { run.slots[k] = i; lastPlayed[i] = clock++; }
  }
  function launch(id) {
    const game = window.GAMES.find((g) => g.id === id); if (!game) return;
    // Two-seat games go to whoever has waited longest.
    const who = online().sort((a, b) => lastPlayed[a] - lastPlayed[b] || a - b).slice(0, game.max).sort((a, b) => a - b);
    run = { game, n: ++runs, slots: who, api: null, ready: new Set() };
    who.forEach((i) => (lastPlayed[i] = clock)); clock++;
    $('title').textContent = game.name; $('move').textContent = game.move;
    $('lobby').hidden = $('toast').hidden = true; $('play').hidden = false;
    $('frame').src = `games/${id}/index.html`;
    $('frame').onload = () => $('frame').contentWindow.focus();
    draw(); tellAll();
  }
  function menu() {
    if (!run) return;
    run = null; $('frame').src = 'about:blank'; $('play').hidden = true; $('lobby').hidden = false;
    draw(); tellAll();
  }
  $('menu').onclick = menu;

  // What a game sees. Slots are 0..max-1; the game never deals with phones or seats.
  window.HUB = {
    color: (slot) => COL[run ? run.slots[slot] ?? slot : slot],
    name: (slot) => { const s = run && net && net.seats[run.slots[slot]]; return s ? s.name : 'Player ' + (slot + 1); },
    // Extra seconds between this screen showing something and a far-off player's answer arriving. 0 when they are near.
    delay: (slot) => {
      const s = run && net && net.seats[run.slots[slot]], trip = ((s && s.rtt) || 0) / 1000;
      if (!(trip > 0.15)) return 0;
      const far = mirror.far();                            // if they watch a copy of this screen, the picture is late too
      return Math.min(1.5, trip / 2 + (far ? far.rtt / 2000 + (far.relayed ? 0.2 : 0.12) : 0));
    },
    lefty: (slot) => { const s = run && net && net.seats[run.slots[slot]]; return !!(s && s.lefty); },
    attach(api) {
      const mine = run; mine.api = api;
      setTimeout(() => mine.ready.forEach((slot) => api.join(slot)));
      return {
        send: (slot, m) => { if (run === mine && mine.slots[slot] >= 0) net.send(mine.slots[slot], { g: m, n: mine.n }); },
        win: (slots) => { if (run !== mine) return; slots.forEach((s) => { if (mine.slots[s] >= 0) wins[mine.slots[s]]++; }); draw(); },
        menu,
      };
    },
  };

  const mirror = window.Mirror.source((n) => { $('screens').textContent = n ? `${n + 1} screens are showing this room.` : ''; });
  const watch = (code) => { const u = new URL(location.href); u.searchParams.set('watch', code); location.href = u.href; };
  const askCode = (input) => { const c = input.value.trim().toUpperCase(); if (/^[A-Z]{5}$/.test(c)) watch(c); else input.focus(); };
  $('other').onsubmit = (e) => { e.preventDefault(); askCode($('othercode')); };
  $('mirrorgo').onclick = () => askCode($('in'));

  net = window.SwingNet.host({
    screen: mirror.add,
    ready(code) {
      mirror.relay(code);
      const url = new URL(`play.html?r=${code}${window.SwingNet.test}`, location.href).href;
      const q = window.qrcode(0, 'M'); q.addData(url); q.make();
      const img = el('img'); img.src = q.createDataURL(8, 0); img.alt = 'QR code to join room ' + code;
      $('qr').replaceChildren(img);
      $('code').textContent = $('code2').textContent = code;
      $('url').textContent = location.host + location.pathname.replace(/\/(index\.html)?$/, '') + '/play.html'; $('url').href = url;
    },
    join(i) {
      seatIn(i); draw(); tell(i);
      if (!run) { online().forEach((k) => k !== i && tell(k)); toast(net.seats[i].name + ' is in'); }
    },
    leave(i) {
      if (run) { const k = run.slots.indexOf(i); if (k >= 0 && run.ready.delete(k) && run.api) run.api.leave(k); }
      draw(); if (!run) tellAll();
    },
    data(i, m) {
      if (m.h === 'pick' && !run) return launch(m.id);
      if (m.h === 'menu') return menu();
      if (!run || m.n !== run.n) return;
      const slot = run.slots.indexOf(i); if (slot < 0) return;
      if (m.h === 'ready') { run.ready.add(slot); if (run.api) run.api.join(slot); }
      else if (m.g && typeof m.g === 'object' && run.api && run.ready.has(slot)) run.api.data(slot, m.g);
    },
  });
  setTimeout(() => { if ($('code').textContent[0] === '·') $('qr').textContent = 'No connection. Check the internet, then reload.'; }, 14000);

  setInterval(() => { if (!run) draw(); }, 3000);   // keep the link speeds fresh

  // Browsers only allow sound after a click on this screen.
  const heard = () => { $('snd').hidden = true; };
  addEventListener('pointerdown', heard); addEventListener('keydown', heard);
  $('frame').addEventListener('load', () => { try { $('frame').contentWindow.addEventListener('pointerdown', heard); } catch (e) {} });

  if (matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 600) $('small').hidden = false;
  $('stay').onclick = () => ($('small').hidden = true);
  $('go').onclick = () => { const c = $('in').value.trim().toUpperCase(); if (/^[A-Z]{5}$/.test(c)) location.href = 'play.html?r=' + c; else $('in').focus(); };
  draw();
  window.hubTest = { launch, menu, get run() { return run; }, net, wins };
})();
