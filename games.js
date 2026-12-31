// The catalogue. `max` is how many phones a game can use at once.
window.GAMES = [
  { id: 'golf', name: 'Golf', max: 4, blurb: 'Three holes. Tempo, plane and club face decide every shot.', move: 'Grip it like a club, swing through the ball', pad: 'pad.html' },
  { id: 'bowl', name: 'Bowling', max: 4, blurb: 'Swing underhand and straight, roll your wrist to hook.', move: 'Tap, then swing underhand', pad: 'pad.html' },
  { id: 'fish', name: 'Fly fishing', max: 4, blurb: 'Everyone fishes one river at once. Steal the big one.', move: 'Hold, swing back, flick forward', pad: 'pad.html' },
  { id: 'flip', name: 'Bottle flip', max: 4, blurb: 'Sixty seconds. Flip it, land it, build a streak.', move: 'Flip the phone', pad: 'pad.html' },
  { id: 'pool', name: 'Pool', max: 2, blurb: '8-ball. Turn to aim, pull back to shoot.', move: 'Your phone is the cue', pad: 'phone.html' },
  { id: 'pong', name: 'Ping pong', max: 2, blurb: 'Head to head, or against the computer.', move: 'Your phone is the bat', pad: 'phone.html' },
  { id: 'race', name: 'Racing', max: 4, blurb: 'Four tracks, items and drifting, up to four karts.', move: 'Your phone is the wheel', pad: 'controller.html' },
  { id: 'cook', name: 'Kitchen', max: 4, blurb: 'Co-op cooking. Each phone is one hand, and burnt or oversalted food goes back.', move: 'Point to move, hold to grip, twist to pour', pad: 'pad.html' },
  { id: 'jenga', name: 'Jenga', max: 4, blurb: 'Poke, pinch and pull real blocks. Steady hands, or it all comes down.', move: 'Point to move, slide to reach, hold to grab', pad: 'pad.html' },
  { id: 'connect4', name: 'Connect 4', max: 2, blurb: 'Pick up the counters and drop four in a row. Alone, beat the computer.', move: 'Point to move, hold to pinch, let go to drop', pad: 'pad.html' },
  { id: 'archery', name: 'Archery duel', max: 4, blurb: 'Draw, hold steady, let go. Wind and a tiring arm push you off.', move: 'Point to aim, hold to draw, let go to shoot', pad: 'pad.html' },
  { id: 'darts', name: 'Darts', max: 4, blurb: '501. Settle on your spot and flick.', move: 'Point to aim, hold, flick forward', pad: 'pad.html' },
  { id: 'sword', name: 'Sword clash', max: 2, blurb: '3D duel. Cut, block and step around. Alone, fight the black knight.', move: 'Your phone is the sword', pad: 'pad.html' },
  { id: 'glow', name: 'Glowblade', max: 4, blurb: 'Neon rhythm swords. Swipe the way each arrow points, on the beat.', move: 'Your phone is a light sword: swipe with the arrows', pad: 'pad.html' },
  { id: 'derby', name: 'Home run derby', max: 4, blurb: 'A friend picks the spot and pitches. Swing, and field what gets hit.', move: 'Your phone is the bat, or the pitching arm', pad: 'pad.html' },
  { id: 'bomb', name: 'Bomb Squad', max: 4, blurb: 'Co-op. One has the cutters, the others have the manual. Talk fast.', move: 'Point to move, hold to cut, twist the dial', pad: 'pad.html' },
  { id: 'surgery', name: 'Surgery Panic', max: 4, blurb: 'Co-op. Stitch, clamp and yank out rubber ducks before they twitch.', move: 'Point to move, hold to use your tool', pad: 'pad.html' },
];
window.SEAT_COLORS = ['#ff5a36', '#2f7bff', '#ffc21a', '#19b56b'];
