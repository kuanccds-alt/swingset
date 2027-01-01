# Swingset

Seventeen motion games on a big screen, with your phone as the controller: golf, bowling, fly fishing, bottle flip, pool, ping pong, racing, a co-op kitchen, Jenga, Connect 4, archery, darts, sword fighting, a home run derby, two co-op games (Bomb Squad, Surgery Panic) and a sword rhythm game (Glowblade).

Open the page on a laptop or TV, then scan the code with up to four phones. There is no build step: every file is served as it is.

- `index.html`, `hub.js`: the big screen and game menu
- `play.html`, `pad.js`: the phone, which owns the motion sensors
- `net.js`: the link between them (WebRTC, with public MQTT relays as a fallback)
- `mirror.js`: extra big screens (`?watch=CODE`) that copy the first one, for every game
- `shared/swing.js`: reads swing, roll, cast and flip form from the sensors
- `shared/aim.js`: pointing and swing direction for archery, darts, sword clash and derby
- `games/`: one folder per game
