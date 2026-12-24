// Four original circuits.
// ctrl = centre line [x, height, z]. loops = vertical loop (where round the lap 0..1, radius).
// twists = corkscrew: the road rolls right over between two points of the lap.
const CIRCUITS = [
  { id: 'coral', name: 'Coral Cove', blurb: 'Cliff climb, sea jumps and a wave corkscrew', laps: 3,
    ctrl: [[0,0,-150],[90,0,-150],[165,4,-128],[190,14,-60],[150,24,-5],[88,26,8],[70,26,52],[125,26,88],[150,26,140],[95,36,178],[20,42,160],[-30,34,108],[-85,20,120],[-130,8,170],[-188,4,140],[-180,12,70],[-125,22,35],[-145,16,-20],[-195,8,-70],[-165,2,-135],[-80,0,-150]],
    twists: [[0.30,0.40]], loops: [],
    sky: [0x2f6fe0,0xbfe3ff], sunDir: [0.45,0.75,0.3], sun: [0xfff0d0,2.6], hemi: [0xbfdcff,0x8a7350,1.1], fog: [0xbfdcf5,260,1100],
    road: '#5b606b', style: 'asphalt', curb: [0xe63946,0xffffff], shoulder: '#e3c384', ground: '#6fae52', wall: [0x2a9d8f,0xf4a261], liquid: 'water', clouds: 0.55, bloom: 0.55,
    ramps: [[0.55,0],[0.71,3]], pads: [[0.16,0],[0.28,0],[0.47,-5],[0.9,4]], tunnels: [[0.62,0.68]], scenery: 'beach', weather: null },
  { id: 'frost', name: 'Frostbite Pass', blurb: 'Mountain climb, steep plunge, ice tunnel', laps: 3,
    ctrl: [[0,0,-170],[110,2,-168],[175,12,-120],[150,24,-55],[75,34,-55],[40,42,0],[90,50,45],[175,52,50],[190,52,125],[130,46,180],[40,30,165],[0,14,100],[-60,6,75],[-110,6,120],[-185,14,125],[-195,30,45],[-130,42,10],[-100,34,-45],[-175,18,-85],[-170,6,-150],[-95,0,-172]],
    twists: [], loops: [[0.055,22]],
    sky: [0x6f8fb8,0xe6eef7], sunDir: [-0.5,0.55,0.35], sun: [0xeaf1ff,2.0], hemi: [0xdde9ff,0x7d8aa0,1.3], fog: [0xdbe6f2,190,900],
    road: '#6f7a8e', style: 'ice', curb: [0x3a86ff,0xffffff], shoulder: '#eef4fb', ground: '#dfe9f4', wall: [0x8ecae6,0xffffff], liquid: null, clouds: 0.8, bloom: 0.45,
    ramps: [[0.46,0],[0.8,0]], pads: [[0.035,0],[0.3,0],[0.66,0]], ice: [[0.33,0.4],[0.72,0.77]], tunnels: [[0.56,0.63]], scenery: 'snow', weather: 'snow' },
  { id: 'ember', name: 'Ember Caldera', blurb: 'Lava loop, geysers and a sky-high ridge', laps: 3,
    ctrl: [[0,2,-160],[100,2,-175],[180,8,-135],[185,22,-55],[115,30,-20],[110,30,45],[180,22,95],[160,12,165],[75,22,180],[25,34,120],[-35,40,70],[-20,40,5],[-80,30,-35],[-130,22,15],[-115,22,90],[-160,30,150],[-215,34,110],[-210,26,20],[-200,14,-70],[-160,6,-140],[-80,2,-135]],
    twists: [[0.49,0.58]], loops: [[0.06,24]],
    sky: [0x1d0f2e,0xd9582b], sunDir: [0.6,0.3,-0.4], sun: [0xffc090,2.8], hemi: [0xffc4a0,0x6a3a34,1.7], fog: [0x6a2a24,210,900],
    road: '#5a4e52', style: 'stone', curb: [0xffb703,0x1b1b1b], shoulder: '#7a5c56', ground: '#3c2c30', wall: [0x8d6c61,0x3e2c28], liquid: 'lava', clouds: 0.7, bloom: 0.85,
    ramps: [[0.2,0],[0.45,-3],[0.82,2]], pads: [[0.04,0],[0.47,0],[0.6,0]], geysers: [[0.25,-5],[0.27,5],[0.4,0],[0.68,-4],[0.7,4],[0.9,0]], tunnels: [[0.72,0.77]], scenery: 'volcano', weather: 'ember' },
  { id: 'neon', name: 'Neon Harbor', blurb: 'Figure-eight skyway, double loop and twists', laps: 3,
    ctrl: [[180,4,30],[180,4,-40],[158,6,-102],[98,8,-122],[48,6,-92],[0,3,0],[-45,8,88],[-95,18,120],[-155,22,100],[-182,22,35],[-182,18,-40],[-155,16,-100],[-95,22,-122],[-45,30,-88],[0,34,0],[45,30,88],[98,18,122],[158,8,100]],
    twists: [[0.42,0.53]], loops: [[0.03,22],[0.9,20]],
    sky: [0x050519,0x3b1d6e], sunDir: [-0.3,0.8,-0.3], sun: [0xdbe4ff,2.8], hemi: [0xd0c8ff,0x8a70c0,3.0], fog: [0x1c1140,220,950],
    road: '#474a6a', style: 'neon', curb: [0xff2bd6,0x22f0ff], shoulder: '#20223a', ground: '#12142a', wall: [0x22f0ff,0xff2bd6], liquid: 'water', clouds: 0.15, night: true, bloom: 1.0,
    ramps: [[0.62,0],[0.2,0]], pads: [[0.015,0],[0.34,0],[0.55,0],[0.875,0]], movers: [0.24,0.72,0.8], tunnels: [[0.28,0.33]], scenery: 'city', weather: null },
];

// stretched out so a lap takes much longer and has room for districts
const SIZE = 1.7, TALL = 1.2;
const more = [[0.2, -4], [0.37, 4], [0.52, 0], [0.64, -5], [0.78, 5], [0.96, 0]];
export const TRACKS = CIRCUITS.map((t) => ({
  ...t,
  ctrl: t.ctrl.map(([x, y, z]) => [x * SIZE, y * TALL, z * SIZE]),
  pads: [...t.pads, ...more],
  ramps: [...t.ramps, [0.34, 0], [0.68, 0]],
}));
