// Copy only containers so undoing a change doesn't allocate another copy of every image.
function clone(value) {
  if (Array.isArray(value)) return value.map(clone);
  if (value && typeof value === 'object')
    return Object.fromEntries(Object.entries(value).map(([key, v]) => [key, clone(v)]));
  return value;
}
const kits = [
  ['Sumi', 'Brush & vermilion', '#b5271d', 'Impact', 500, 183, '#181215', '侍   /   CHAPTER  01'],
  [
    'Matchday',
    'Tournament broadcast',
    '#d3ff3c',
    'Arial Black',
    548,
    151,
    '#ffffff',
    '///   SYSTEM  ONLINE',
  ],
  [
    'Desktop 98',
    'Retro computing',
    '#ada4fb',
    'Consolas',
    938,
    175,
    '#fff1cf',
    '+   P L A Y E R   0 1   +',
  ],
  [
    'Field Notes',
    'Documentary',
    '#efb548',
    'Segoe UI',
    938,
    141,
    '#ffffff',
    '△     6 9 °  N     /     1 8 °  E',
  ],
  [
    'Folio',
    'Editorial interview',
    '#832d29',
    'Georgia',
    904,
    154,
    '#fff9ff',
    '✧    L U N A R   C L U B    ✧',
  ],
  [
    'Apex',
    'Race telemetry',
    '#ff5c17',
    'Impact',
    518,
    199,
    '#fffbef',
    '///   PIT  LANE    •    06',
  ],
  [
    'Orrery',
    'Celestial engraving',
    '#c9ab71',
    'Georgia',
    608,
    142,
    '#f7ddb1',
    '✦     A R C A N A     ✦',
  ],
  ['Bureau', 'News desk', '#0b52d6', 'Segoe UI', 796, 168, '#ffffff', '☀    S U M M E R   F M'],
  [
    'Duplex',
    'Podcast',
    '#fe6c43',
    'Arial Black',
    548,
    148,
    '#fffaff',
    '●    O R B I T    /    0 9',
  ],
  ['Workbench', 'Software demo', '#59d4ae', 'Consolas', 960, 144, '#ffffff', 'WORKBENCH'],
  ['Lectern', 'Workshop', '#2456c6', 'Segoe UI', 960, 144, '#ffffff', 'LECTERN'],
  ['Contact Sheet', 'Design critique', '#f15625', 'Arial', 960, 144, '#ffffff', 'CONTACT SHEET'],
  ['Side B', 'Solo music show', '#f5a637', 'Georgia', 960, 144, '#ffffff', 'SIDE B'],
  ['Roundtable', 'Three hosts', '#f9ce4b', 'Arial Black', 960, 144, '#ffffff', 'ROUNDTABLE'],
  ['Signal', 'Audio first', '#bdf1c4', 'Consolas', 960, 144, '#ffffff', 'SIGNAL'],
  ['Profile', 'Guest spotlight', '#aa2b3f', 'Georgia', 960, 144, '#ffffff', 'PROFILE'],
  ['Alpine', 'Winter holiday', '#ae3535', 'Georgia', 960, 144, '#ffffff', 'ALPINE'],
  ['Midnight', 'Halloween', '#ff943c', 'Georgia', 960, 144, '#ffffff', 'MIDNIGHT'],
  ['Countdown', 'New Year', '#ebca87', 'Georgia', 960, 144, '#ffffff', 'COUNTDOWN'],
  ['Harvest', 'Autumn gathering', '#923b21', 'Georgia', 960, 144, '#ffffff', 'HARVEST'],
  ['Silk', 'Pearlescent waves', '#81f5ed', 'Georgia', 960, 150, '#ffffff', 'Silk'],
  ['Split Time', 'Sports replay', '#ff4f25', 'Georgia', 960, 150, '#ffffff', 'Split Time'],
  ['Meridian', 'Celestial dial', '#e8c281', 'Georgia', 960, 150, '#ffffff', 'Meridian'],
  ['Isobar', 'Contour field', '#c2ef72', 'Georgia', 960, 150, '#ffffff', 'Isobar'],
  ['Hanami', 'Falling petals', '#b02549', 'Georgia', 960, 150, '#ffffff', 'Hanami'],
].map(([name, genre, c, font, x, size, ink, tag], id) => ({
  name,
  genre,
  c,
  font,
  x,
  size,
  ink,
  tag,
  id,
}));
const groups = ['Gaming', 'Podcast', 'Screen share', 'Interview', 'Holidays', 'Animated'];
const sections = [
  [0, 1, 5, 6],
  [8, 12, 13, 14],
  [2, 9, 10, 11],
  [3, 4, 7, 15],
  [16, 17, 18, 19],
  [20, 21, 22, 23, 24],
];
const group = (k) => groups[sections.findIndex((v) => v.includes(k))];
const baseColors = [
  '#f5e9d3',
  '#11151d',
  '#457a80',
  '#142321',
  '#f1ede3',
  '#181a1c',
  '#081c1d',
  '#e9eff8',
  '#221d37',
  '#121b22',
  '#f4f7fd',
  '#efece5',
  '#3f182f',
  '#183ab4',
  '#151c1d',
  '#f5ece2',
  '#f1ecde',
  '#211b2e',
  '#121623',
  '#ffebcc',
  '#091430',
  '#10131a',
  '#101926',
  '#112522',
  '#f6eddc',
];
const emptyScene = () => ({ name: 'Live', clear: true, layers: [] });
const layer = (name, txt, x, y, size, frame = 0, h = 0) => ({
  name,
  txt,
  x,
  y,
  size,
  frame,
  h,
  z: 100,
  fx: frame ? 'Pulse' : 'Still',
});
const scenes = ['Starting soon', 'Live', 'Be right back', 'Ending', 'Offline', 'Alerts'].map(
  (name, i) => ({ name, clear: i === 1 || i === 5, layers: [] })
);
const tau = Math.PI * 2;
function design(k) {
  let d = kits[k],
    ss = clone(scenes),
    compact = [2, 3, 4, 7].includes(k),
    style = [2, 4, 7].includes(k) ? 'Round' : [3, 6, 8].includes(k) ? 'Clean' : 'Notched';
  for (let [i, s] of ss.entries()) {
    if (s.clear) continue;
    let [a, b] = [
      ['STARTING', 'SOON'],
      [],
      ['BE RIGHT', 'BACK'],
      ['STREAM', 'ENDING'],
      ['OFFLINE', ''],
      [],
    ][i];
    let line = (name, txt, y, size, ink, font = d.font) => ({
      ...layer(name, txt, d.x, y, size),
      font,
      ink,
      stroke: [2, 4, 7].includes(k) ? 6 : 0,
      edge: k === 4 ? '#9664a2' : '#141229',
      glow: k === 0 ? 0 : 14,
      italic: [1, 4, 5].includes(k),
    });
    let low = k === 0 ? 420 : 510;
    s.layers = [
      line(
        'Headline',
        compact ? a + ' ' + b : a,
        compact || !b ? low : low - d.size * 0.43,
        d.size,
        d.ink
      ),
      ...(!compact && b
        ? [line('Accent title', b, low + d.size * 0.51, d.size, k === 0 ? '#a61910' : null)]
        : []),
      line(
        'Kicker',
        d.tag,
        low - (compact ? 145 : 231),
        34,
        k === 0 ? '#a61910' : null,
        'Consolas'
      ),
      line(
        'Channel',
        '@channel',
        low + (compact ? 148 : 239),
        41,
        k === 0 ? '#130d0d' : d.ink,
        'Segoe UI'
      ),
    ];
  }
  ss.push({ name: 'Just chatting', clear: true, layers: [] });
  let fr = (name, text, x, y, w, h, extra = {}) => ({
    ...layer(name, text, x, y, 39, w, h),
    font: d.font,
    style,
    stroke: 6,
    glow: 0,
    ...extra,
  });
  let flip = [1, 5, 7].includes(k),
    cx = flip ? 662 : 1258,
    wx = flip ? 1570 : 350;
  let bars = (y) =>
    ['FOLLOWER', 'SUBSCRIBER', 'DONATION'].map((label, j) =>
      fr(label, 'NEW ' + label, 337 + j * 623, y, 554, 84, { bar: true, icon: ['♥', '★', '◆'][j] })
    );
  const sourceFrame = (name, txt, x, y, w, h) =>
    fr(name, txt, x + w / 2, y + h / 2, w, h, { style: 'Signature' });
  const pill = (name, txt, x, y, w, h = 74) => ({
    ...sourceFrame(name, txt, x, y, w, h),
    bar: true,
  });
  const feed = (x, y, w, h) => sourceFrame('Webcam', '@channel', x, y, w, h);
  const chat = (x, y, w, h) => sourceFrame('Chat', 'LIVE CHAT', x, y, w, h);
  const game = (x, y, w, h) => sourceFrame('Gameplay', 'GAMEPLAY', x, y, w, h);
  const title = (txt, x, y, w, h) => pill('Channel', txt, x, y, w, h);
  const screen = (name, x, y, w, h) => ({
    ...sourceFrame('Screen', name, x, y, w, h),
    noPlate: true,
  });
  const guest = (name, x, y, w, h) => sourceFrame('Guest', name, x, y, w, h);
  const live = [
    [
      game(88, 198, 1200, 675),
      feed(1350, 199, 494, 278),
      chat(1350, 580, 494, 293),
      title('@channel', 80, 55, 546, 93),
      pill('Follower', 'LATEST FOLLOWER', 91, 939, 508),
      pill('Support', 'TOP SUPPORTER', 640, 939, 510),
    ],
    [
      game(66, 195, 1224, 689),
      feed(1346, 195, 508, 286),
      chat(1346, 566, 508, 318),
      pill('Home team', 'RAVENS', 431, 44, 420, 92),
      pill('Score', '2    :    1', 851, 44, 218, 92),
      pill('Away team', 'TITANS', 1069, 44, 420, 92),
      title('@channel', 66, 934, 450, 88),
      pill('Round', 'BEST OF FIVE    /    GAME 04', 516, 934, 1338, 88),
    ],
    [
      game(52, 145, 1152, 648),
      chat(1259, 523, 605, 398),
      feed(1300, 121, 524, 295),
      title('@channel', 52, 855, 660, 88),
      pill('Music', 'NOW PLAYING', 746, 855, 458, 88),
    ],
    [
      feed(108, 158, 1704, 762),
      title('@channel', 154, 784, 562, 90),
      pill('Location', 'FIELD RECORDING   /   01', 1180, 63, 630, 62),
    ],
    [
      feed(78, 204, 852, 639),
      sourceFrame('Guest', 'GUEST', 990, 204, 852, 639),
      title('In conversation', 74, 30, 1160, 119),
      pill('Edition', 'LIVE   /   Vol. 01', 1330, 66, 500, 70),
      pill('Topic', 'The interview series', 80, 938, 920, 87),
    ],
    [
      game(400, 96, 1456, 819),
      feed(52, 96, 310, 174),
      pill('Position', 'P 01', 52, 345, 310, 109),
      pill('Driver 1', '01   MORGAN', 52, 471, 310),
      pill('Driver 2', '02   SATO', 52, 551, 310),
      pill('Driver 3', '03   COSTA', 52, 631, 310),
      pill('Lap', 'LAP   12 / 42', 52, 777, 310, 109),
      title('@channel', 401, 951, 754, 83),
    ],
    [
      feed(97, 200, 1152, 648),
      chat(1338, 200, 487, 648),
      title('@channel', 587, 36, 746, 100),
      pill('Subscriber', 'LATEST SUBSCRIBER', 164, 932, 706),
      pill('Support', 'LATEST DONATION', 1050, 932, 706),
    ],
    [
      feed(49, 63, 1220, 686),
      sourceFrame('Guest', 'CORRESPONDENT', 1300, 63, 571, 686),
      pill('Live', 'LIVE', 49, 789, 225, 120),
      title('@channel', 274, 789, 1597, 120),
      pill(
        'Ticker',
        'TOP STORIES     /     COMMUNITY UPDATE     •     LIVE COVERAGE',
        49,
        909,
        1822,
        98
      ),
    ],
    [
      feed(64, 186, 872, 654),
      sourceFrame('Guest', 'GUEST', 984, 186, 872, 654),
      title('After Hours', 64, 38, 829, 110),
      pill('Show', 'ON AIR', 1498, 57, 358, 83),
      pill('Episode', 'EP.  028    /    THE CREATOR PODCAST', 64, 950, 1792, 78),
    ],
    [
      screen('Editor', 48, 136, 1424, 801),
      feed(1510, 135, 362, 204),
      chat(1510, 459, 362, 478),
      title('~/  build-session', 48, 36, 850, 72),
      pill('Chapter', '04    /    DEBUGGING', 48, 967, 850, 64),
      pill('Status', '●  LIVE', 1550, 40, 315, 63),
    ],
    [
      screen('Slides', 434, 127, 1440, 810),
      feed(44, 127, 342, 342),
      pill('Lecturer', 'Dr. Morgan', 45, 502, 340, 72),
      pill('Role', 'VISITING SPEAKER', 45, 590, 340, 52),
      pill('Lesson', '04  /  12', 45, 788, 340, 148),
      title('Modern architecture', 435, 964, 1370, 85),
    ],
    [
      screen('Reference', 50, 179, 882, 720),
      screen('Revision', 988, 179, 882, 720),
      title('Design review', 50, 35, 890, 113),
      pill('Number', 'FIG.  03', 1580, 42, 290, 82),
      pill('Caption A', '01     ORIGINAL', 50, 917, 882, 73),
      pill('Caption B', '02     REVISION', 988, 917, 882, 73),
    ],
    [
      feed(878, 100, 938, 852),
      title('Side B', 84, 95, 733, 165),
      pill('Program', 'LATE NIGHT RADIO', 93, 294, 670, 63),
      pill('Track', 'Vinyl sessions', 95, 834, 620, 90),
      pill('Channel ID', '@channel', 97, 953, 600, 54),
    ],
    [
      feed(62, 227, 564, 634),
      guest('CO-HOST', 678, 227, 564, 634),
      guest('GUEST', 1294, 227, 564, 634),
      title('THE ROUNDTABLE', 63, 39, 1427, 142),
      pill('Episode', 'S2 / 09', 1512, 57, 344, 96),
      pill('Topic', 'THIS WEEK    /    CREATOR CULTURE', 62, 947, 1660, 85),
    ],
    [
      feed(96, 204, 447, 447),
      guest('GUEST', 1377, 204, 447, 447),
      title('SIGNAL', 580, 268, 760, 169),
      pill('Program', 'PODCAST    /    106', 591, 456, 738, 75),
      pill('Now playing', '●   ON AIR', 765, 922, 390, 85),
    ],
    [
      guest('Alex Rivera', 57, 65, 1176, 882),
      feed(1303, 65, 559, 314),
      title('In profile', 1303, 478, 559, 120),
      pill('Role', 'DESIGNER & AUTHOR', 1303, 639, 559, 65),
      pill('Topic', 'Creative practice', 1303, 741, 559, 91),
      pill('Episode', 'Nº 008', 1303, 909, 559, 73),
    ],
    [
      feed(107, 186, 1152, 648),
      chat(1318, 186, 492, 648),
      title('Holiday special', 527, 33, 866, 114),
      pill('Event', 'WINTER FUNDRAISER', 115, 922, 811, 86),
      pill('Goal', 'GOAL     $ 2,500', 990, 922, 811, 86),
    ],
    [
      game(48, 164, 1312, 738),
      feed(1416, 164, 455, 256),
      chat(1416, 534, 455, 368),
      title('Midnight marathon', 47, 23, 1014, 113),
      pill('Date', 'OCT   /   31', 1416, 44, 455, 73),
      pill('Follower', 'LATEST FOLLOWER', 50, 962, 825, 80),
      pill('Subscriber', 'LATEST SUBSCRIBER', 1045, 962, 825, 80),
    ],
    [
      feed(98, 127, 1096, 822),
      title('New Year', 1228, 192, 637, 135),
      pill('Year', '2027', 1228, 349, 637, 242),
      pill('Countdown', '23  :  59  :  50', 1228, 662, 637, 91),
      pill('City', 'NEW YORK', 1228, 820, 637, 62),
    ],
    [
      feed(83, 222, 846, 634),
      guest('GUEST', 992, 222, 846, 634),
      title('Gather around', 210, 39, 1500, 128),
      pill('Event', 'A U T U M N    /    L I V E', 535, 936, 850, 79),
    ],
    [
      feed(98, 167, 1152, 648),
      chat(1312, 167, 510, 648),
      title('@channel', 97, 48, 1015, 82),
      pill('Status', '●   LIVE', 1512, 55, 310, 67),
      pill('Follower', 'NEW FOLLOWER', 103, 908, 520, 79),
      pill('Subscriber', 'SUBSCRIBER', 698, 908, 520, 79),
      pill('Support', 'TOP SUPPORTER', 1293, 908, 520, 79),
    ],
    [
      game(57, 148, 1280, 720),
      feed(1394, 148, 470, 264),
      chat(1394, 504, 470, 364),
      title('@channel', 62, 34, 665, 85),
      pill('Series', 'FINALS  /  03', 1365, 34, 495, 85),
      pill('Event', 'LIVE    /    GRAND PRIX', 57, 924, 1279, 98),
      pill('Lap', 'LAP   08', 1394, 924, 470, 98),
    ],
    [
      feed(113, 216, 1088, 612),
      chat(1290, 216, 517, 612),
      title('@channel', 473, 46, 974, 106),
      pill('Subscriber', 'NEW SUBSCRIBER', 123, 931, 686, 74),
      pill('Support', 'NEW DONATION', 1111, 931, 686, 74),
    ],
    [
      screen('Main feed', 72, 135, 1376, 774),
      feed(1500, 135, 349, 196),
      chat(1500, 424, 349, 485),
      title('@channel', 71, 35, 810, 70),
      pill('Status', '●   FIELD SIGNAL', 1425, 38, 424, 63),
      pill('Session', 'TRANSMISSION    /    024', 68, 959, 862, 77),
    ],
    [
      feed(102, 208, 820, 615),
      guest('GUEST', 999, 208, 820, 615),
      title('Spring sessions', 343, 30, 1234, 141),
      pill('Series', '花   /   @channel', 463, 944, 994, 75),
    ],
  ][k];
  ss[1] = { name: 'Live layout', clear: true, layers: live, matte: true };
  ss[5].layers = bars(540);
  ss[6].layers = [
    fr('Webcam', '@channel', 675, 535, 1160, 653),
    fr('Chat', 'LIVE CHAT', 1570, 535, 490, 653, { top: true }),
    ...bars(970),
  ];
  ss.push(
    {
      name: 'In game',
      clear: true,
      layers: [fr('Webcam', '@channel', flip ? 1620 : 300, 765, 488, 275), ...bars(75)],
    },
    {
      name: 'Panels',
      clear: true,
      layers: ['ABOUT ME', 'SCHEDULE', 'RULES', 'DISCORD', 'SOCIALS', 'SUPPORT'].map((txt, i) =>
        fr('Panel', txt, 510 + (i % 2) * 900, 305 + Math.floor(i / 2) * 235, 720, 140, {
          bar: true,
          icon: ['◈', '◷', '✦', '◆', '@', '♥'][i],
        })
      ),
    }
  );
  if (group(k) !== 'Gaming') {
    let name = group(k);
    ss[7] = {
      name: name === 'Screen share' ? 'Full screen' : 'Solo',
      clear: true,
      layers: [
        name === 'Screen share'
          ? screen('Presentation', 0, 0, 1920, 1080)
          : feed(76, 68, 1768, 924),
        title('@channel', 126, 826, 523, 94),
      ],
    };
    ss[6] = {
      name: 'Q&A',
      clear: true,
      matte: true,
      layers: [
        feed(78, 120, 1136, 639),
        chat(1280, 120, 568, 639),
        pill('Question', 'QUESTION    /    Ask us anything', 78, 865, 1770, 124),
      ],
    };
    ss[5] = {
      name: 'Lower thirds',
      clear: true,
      layers: [
        title('@channel', 110, 810, 795, 99),
        pill('Subtitle', d.genre.toUpperCase(), 110, 915, 795, 69),
      ],
    };
    ss[8] = {
      name: 'Split view',
      clear: true,
      matte: true,
      layers: [
        feed(68, 190, 864, 648),
        guest('GUEST', 986, 190, 864, 648),
        title(d.name, 542, 33, 836, 109),
      ],
    };
  }
  for (let s of ss) {
    if (!s.clear && k !== 0 && k !== 6) {
      let text = [4, 7, 10, 11, 15, 16, 19, 24].includes(k) ? '#212024' : '#ffffff';
      s.layers = [
        {
          ...layer('Headline', s.name, 960, 515, 145),
          font: d.font,
          ink: text,
          stroke: 0,
          glow: 0,
        },
        {
          ...layer('Channel', '@channel', 960, 696, 50),
          font: d.font,
          ink: text,
          glow: 0,
          stroke: 0,
        },
        {
          ...layer('Kicker', d.name.toUpperCase(), 960, 335, 46),
          font: 'Consolas',
          stroke: 0,
          glow: 0,
          ink: text,
        },
      ];
    }
    for (let l of s.layers)
      if (l.frame) {
        l.style = 'Signature';
        l.glow = 0;
        l.role = l.name;
        l.fx = s === ss[5] && group(k) === 'Animated' ? 'Float' : 'Still';
      }
  }
  return [ss[1], ss[7], ss[6], ss[5], ss[8], ss[0], ss[2], ss[3], ss[4]];
}
function bgFor(s, k) {
  return {
    mode: s.clear && !s.matte ? 'Transparent' : 'Kit',
    base: baseColors[k],
    second: kits[k].c,
    fit: 'Cover',
    zoom: 100,
    x: 50,
    y: 50,
    alpha: 100,
    speed: 1,
    amount: 100,
    ...s.bg,
  };
}
const templates = kits.map((d) => ({
  name: d.name,
  k: d.id,
  color: d.c,
  scenes: design(d.id),
  idx: 0,
  sel: -1,
  handle: '@NOVA',
  motion: d.id >= 20,
}));

export { clone, kits, groups, group, emptyScene, layer, tau, templates, bgFor };
