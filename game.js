// JavaScript: game logic, HUD, shop, power-ups and input for Brain Dash.
// Reads the question list (QS) from questions.js. The 3D world is drawn by world3d.js.
(() => {
'use strict';
const ZMAX = 140, TRAIN_LEN = 9;
// CW/CH are the effects overlay size in CSS pixels; GROUND is the runner's feet on screen.
let CW = 360, CH = 640, GROUND = 500;
const cv = document.getElementById('c');
const fxc = document.getElementById('fx'), ctx = fxc.getContext('2d');
const $ = id => document.getElementById(id);
const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const pick = a => a[Math.floor(Math.random() * a.length)];
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const xOf = lane => W3D.project(lane, 0).x;
const MAPS = [
  { name: 'Neon City', scene: 'city', sky: ['#150d38', '#5a2a6e', '#ff8a4d'], sun: '#ffb35a', horizon: '#1b1033', ground: '#0f0b1f', road: '#2a2442', edge: '#6f63a8', stripe: 'rgba(241,236,255,.55)' },
  { name: 'Deep Forest', scene: 'forest', sky: ['#102b38', '#24634d', '#91b76c'], sun: '#e8e89b', horizon: '#183d32', ground: '#152c26', road: '#234036', edge: '#7aac63', stripe: 'rgba(218,245,177,.6)' },
  { name: 'Golden Dunes', scene: 'desert', sky: ['#271844', '#a6534b', '#f4ba67'], sun: '#fff2bd', horizon: '#633c46', ground: '#473027', road: '#61402d', edge: '#d58a48', stripe: 'rgba(255,230,177,.65)' },
  { name: 'Frost Ridge', scene: 'winter', sky: ['#0b1d3c', '#3c6b92', '#c9e6ef'], sun: '#effaff', horizon: '#213b58', ground: '#1c344d', road: '#334f68', edge: '#8bb9cf', stripe: 'rgba(235,249,255,.7)' }
];

const SUBJECTS = [
  { id:'mathematics', name:'Mathematics', icon:'∑', description:'Numbers, patterns, geometry, and problem solving.', topics:['Addition and Subtraction','Multiplication and Division','Fractions','Decimals','Percentages','Algebra','Geometry','Basic Statistics','Number Sense','Measurement and Time'] },
  { id:'science', name:'Science', icon:'⚗', description:'Biology, chemistry, physics, and Earth science.', topics:['Biology','Chemistry','Physics','Human Body','Plants and Animals','Earth Science','Solar System'] },
  { id:'english', name:'English', icon:'Aa', description:'Grammar, vocabulary, reading, and writing.', topics:['Grammar','Vocabulary','Reading Comprehension','Parts of Speech','Sentence Construction','Spelling'] },
  { id:'history', name:'History', icon:'⌛', description:'Civilizations and important people and events.', topics:['Ancient Civilizations','World History','Philippine History','Important Historical Events','Historical Figures'] },
  { id:'geography', name:'Geography', icon:'◎', description:'Countries, landscapes, climate, and maps.', topics:['Countries and Capitals','Continents','Oceans','Landforms','Climate','Maps'] },
  { id:'computer', name:'Computer Studies', icon:'<>', description:'Hardware, software, code, and networks.', topics:['Computer Fundamentals','Hardware and Software','Programming','HTML and CSS','JavaScript','Database Management','Computer Networking'] },
  { id:'general', name:'General Knowledge', icon:'?', description:'Culture, sport, nature, and everyday facts.', topics:['Culture','Sports','Arts','Nature','Books','General Facts'] },
  { id:'filipino', name:'Filipino', icon:'PH', description:'Wika, gramatika, panitikan, at pagbasa.', topics:['Gramatika','Wika at Panitikan','Pagbasa at Pag-unawa','Talasalitaan','Tayutay'] },
  { id:'technology', name:'Technology', icon:'⌁', description:'Digital tools, devices, and inventions.', topics:['Computer Technology','Inventions','Internet','Digital Safety'] },
  { id:'literature', name:'Literature', icon:'📖', description:'Stories, authors, poems, and literary ideas.', topics:['Poetry','Novels','Drama','Literary Devices','Authors'] }
];

/* ---------- characters and power-ups ---------- */
const CHARS = [
  { id: 'oztein', name: 'Oztein', price: 0, perk: 'No special perk. A reliable runner.',
    pal: { style: 'cap', hair: '#4a2f1e', hat: '#ff7a3d', hatDark: '#c75a1f', skin: '#f0c9a0', shirt: '#3fd0c0', shirt2: '#2a9c90', vest: '#e0732f', pants: '#2b2f5c' } },
  { id: 'divine', name: 'Divine', price: 120, coin: 2, perk: 'Lucky: every coin you grab is worth 2.',
    pal: { style: 'beanie', hair: '#2a1a3a', hat: '#7a4bd6', hatDark: '#5430a6', skin: '#d9a27a', shirt: '#ff7ab8', shirt2: '#d4558f', vest: '#fff0f6', pants: '#3a2a66' } },
  { id: 'gab', name: 'Gab', price: 260, quiz: 1.5, perk: 'Scholar: right answers score 50% more.',
    pal: { style: 'glasses', hair: '#1b1330', hat: '#1b1330', hatDark: '#1b1330', skin: '#f0c9a0', shirt: '#6aa0ff', shirt2: '#4a78d0', vest: '#f2c14e', pants: '#23305f' } },
  { id: 'jelou', name: 'Jelou', price: 420, shield: true, perk: 'Armored: every run starts with a shield.',
    pal: { style: 'helmet', hair: '#1b1330', hat: '#ff5d73', hatDark: '#b23a4c', skin: '#8a5a3c', shirt: '#f2c14e', shirt2: '#c9962a', vest: '#1b1330', pants: '#1b1330' } },
  { id: 'francis mabigat', name: 'Francis Mabigat', price: 650, lives: 4, perk: 'Royal: you start with four lives, not three.',
    pal: { style: 'crown', hair: '#e8e0ff', hat: '#f2c14e', hatDark: '#c9962a', skin: '#f0c9a0', shirt: '#b79cff', shirt2: '#8a68e0', vest: '#3fd0c0', pants: '#1f1a3d' } },
  { id: 'kate', name: 'Kate', price: 780, magnetBoost: 1.35, perk: 'Magnet runner: magnet power-ups last 35% longer.',
    pal: { style: 'headphones', hair: '#312449', hat: '#3fd0c0', hatDark: '#238c83', skin: '#c98762', shirt: '#536de8', shirt2: '#3446a5', vest: '#ff7ab8', pants: '#242747' } },
  { id: 'nina', name: 'Nina', price: 920, scoreBoost: 1.3, perk: 'Hot streak: double-score power-ups last 30% longer.',
    pal: { style: 'bandana', hair: '#291c24', hat: '#ff5d73', hatDark: '#bd334c', skin: '#e5a078', shirt: '#ff8a4d', shirt2: '#c75139', vest: '#f2c14e', pants: '#4a2636' } },
  { id: 'forbs', name: 'Forbs', price: 1100, clue: true, perk: 'Quick study: start each run with a clue power-up.',
    pal: { style: 'antenna', hair: '#273048', hat: '#b79cff', hatDark: '#7656bf', skin: '#efc39c', shirt: '#f2c14e', shirt2: '#c9962a', vest: '#3fd0c0', pants: '#293253' } },
  { id: 'arnel ', name: 'Arnel', price: 1350, slowBoost: 1.3, perk: 'Cool head: slow-motion power-ups last 30% longer.',
    pal: { style: 'visor', hair: '#1c2a43', hat: '#8bd8ff', hatDark: '#4285ad', skin: '#c99070', shirt: '#6aa0ff', shirt2: '#3f67b5', vest: '#e6f4f4', pants: '#233652' } }
];
const UPGRADE_DEFS = [
  { id: 'magnet', name: 'Magnet', desc: '+2 seconds per level; pulls coins from farther away.', color: '#ff5d73' },
  { id: 'shield', name: 'Shield', desc: '+1 shield charge at run start and on pickup per level.', color: '#3fd0c0' },
  { id: 'x2', name: 'Double score', desc: '+2 seconds per level.', color: '#f2c14e' },
  { id: 'slow', name: 'Slow-mo', desc: '+2 seconds and stronger slowdown per level.', color: '#5aa8ff' },
  { id: 'clue', name: 'Clue', desc: 'Reveal one extra wrong answer per level, up to three.', color: '#b79cff' }
];
const MAX_UPGRADE = 3;
const ACHIEVEMENTS = [
  { id: 'first-run', name: 'First Run', desc: 'Complete your first run.', goal: 1, reward: 10, value: s => s.runs },
  { id: 'coin-collector', name: 'Coin Collector', desc: 'Collect 100 coins across runs.', goal: 100, reward: 25, value: s => s.coins },
  { id: 'quiz-master', name: 'Quiz Master', desc: 'Answer 25 quiz questions correctly.', goal: 25, reward: 40, value: s => s.correct },
  { id: 'perfect-streak', name: 'Perfect Streak', desc: 'Get 10 correct answers in one streak.', goal: 10, reward: 50, value: s => s.streak },
  { id: 'long-distance', name: 'Long Distance Runner', desc: 'Travel 5,000 distance units.', goal: 5000, reward: 50, value: s => s.distance },
  { id: 'obstacle-dodger', name: 'Obstacle Dodger', desc: 'Pass 100 obstacles without a hit.', goal: 100, reward: 35, value: s => s.dodged },
  { id: 'million-points', name: 'Million Point Challenge', desc: 'Score 1,000,000 points in one run.', goal: 1000000, reward: 250, value: s => s.score }
];
const PU = {
  magnet: { name: 'Magnet', chip: 'Magnet', color: '#ff5d73', dur: 9, desc: 'Pulls coins toward you for 9 seconds.' },
  shield: { name: 'Shield', chip: 'Shield', color: '#3fd0c0', desc: 'Absorbs crashes and wrong answers. Upgrades add charges.' },
  x2: { name: 'Double score', chip: '2x score', color: '#f2c14e', dur: 10, desc: 'Every point counts twice for 10 seconds.' },
  slow: { name: 'Slow-mo', chip: 'Slow-mo', color: '#5aa8ff', dur: 7, desc: 'The world slows down for 7 seconds.' },
  clue: { name: 'Clue', chip: 'Clue ready', color: '#b79cff', desc: 'Crosses out wrong answers at the next quiz gate. Upgrades can reveal both.' }
};
const PUTYPES = Object.keys(PU);
const DIFFICULTY = {
  easy: { speed: 19, ramp: 0.1, gateGap: 22, spawnGap: 1.18, gateSpeed: 0.48 },
  normal: { speed: 22, ramp: 0.14, gateGap: 18, spawnGap: 1, gateSpeed: 0.55 },
  hard: { speed: 24, ramp: 0.16, gateGap: 16, spawnGap: 0.92, gateSpeed: 0.62 },
  expert: { speed: 26, ramp: 0.18, gateGap: 14, spawnGap: 0.86, gateSpeed: 0.68 }
};

/* ---------- save ---------- */
const SAVE_KEY = 'quizdash-save';
function loadSave() {
  let s = null; try { s = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); } catch (e) { /* ignore */ }
  if (!s || typeof s !== 'object' || Array.isArray(s)) s = {};
  let best = 0; try { const o = JSON.parse(localStorage.getItem('quizdash-best') || 'null'); if (o && o.score) best = o.score; } catch (e) { /* ignore */ }
  const owned = Array.isArray(s.owned) ? s.owned.filter(id => CHARS.some(c => c.id === id)) : [];
  if (!owned.includes('rex')) owned.unshift('rex');
  const settings = s.settings && typeof s.settings === 'object' ? s.settings : {};
  const bounded = (v, fallback) => Number.isFinite(Number(v)) ? Math.max(0, Math.min(1, Number(v))) : fallback;
  return {
    coins: Math.max(0, Number(s.coins) | 0), owned, sel: owned.includes(s.sel) ? s.sel : 'rex', best: Math.max(0, Number(s.best) | 0, Number(best) | 0),
    difficulty: ['easy', 'normal', 'hard', 'expert'].includes(s.difficulty) ? s.difficulty : 'normal',
    subject: typeof s.subject === 'string' ? s.subject : 'geography',
    topic: typeof s.topic === 'string' ? s.topic : 'All topics',
    mode: s.mode === 'learning' ? 'learning' : 'challenge',
    tutorialSeen: s.tutorialSeen === true,
    customSubjects: Array.isArray(s.customSubjects) ? s.customSubjects.filter(x => x && typeof x.name === 'string' && Array.isArray(x.questions)).slice(0, 100) : [],
    learningStats: s.learningStats && typeof s.learningStats === 'object' ? s.learningStats : {},
    settings: { music: settings.music !== false, sfx: settings.sfx !== false, shake: settings.shake !== false, reducedMotion: settings.reducedMotion === true, musicVolume: bounded(settings.musicVolume, 0.18), sfxVolume: bounded(settings.sfxVolume, 0.35) },
    upgrades: Object.fromEntries(UPGRADE_DEFS.map(u => [u.id, Math.max(0, Math.min(MAX_UPGRADE, Number(s.upgrades && s.upgrades[u.id]) | 0))])),
    stats: { runs: Math.max(0, Number(s.stats && s.stats.runs) | 0), coins: Math.max(0, Number(s.stats && s.stats.coins) | 0), correct: Math.max(0, Number(s.stats && s.stats.correct) | 0), streak: Math.max(0, Number(s.stats && s.stats.streak) | 0), distance: Math.max(0, Number(s.stats && s.stats.distance) | 0), dodged: Math.max(0, Number(s.stats && s.stats.dodged) | 0) },
    achievements: Array.isArray(s.achievements) ? s.achievements.filter(id => ACHIEVEMENTS.some(a => a.id === id)) : []
  };
}
let SAVE = loadSave();
function persist() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(SAVE)); } catch (e) { /* ignore */ } }
const curChar = () => CHARS.find(c => c.id === SAVE.sel) || CHARS[0];

/* ---------- generated audio (starts only after a user gesture) ---------- */
let audio = null, musicTimer = 0, musicStep = 0;
const melody = [392, 523.25, 587.33, 659.25, 523.25, 440, 392, 329.63];
function tone(freq, duration, wave, volume) {
  if (!audio || !SAVE.settings.sfx && wave !== 'music') return;
  const osc = audio.createOscillator(), gain = audio.createGain(), now = audio.currentTime;
  osc.type = wave === 'music' ? 'triangle' : wave;
  osc.frequency.setValueAtTime(freq, now);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, volume), now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(gain); gain.connect(audio.destination); osc.start(now); osc.stop(now + duration + 0.02);
}
function sfx(name) {
  if (!audio || !SAVE.settings.sfx) return;
  const v = SAVE.settings.sfxVolume;
  const seq = { jump: [440, 0.09], slide: [220, 0.1], coin: [880, 0.08], correct: [660, 0.22], wrong: [150, 0.25], power: [740, 0.2], buy: [520, 0.18], achievement: [990, 0.3], gameover: [110, 0.45] };
  const n = seq[name]; if (n) tone(n[0], n[1], name === 'wrong' || name === 'gameover' ? 'sawtooth' : 'square', v * 0.12);
  if (name === 'correct' || name === 'achievement') setTimeout(() => tone(n[0] * 1.25, 0.18, 'square', v * 0.1), 90);
}
function stopMusic() { clearTimeout(musicTimer); musicTimer = 0; }
function musicTick() {
  if (!audio || !SAVE.settings.music || document.hidden) { stopMusic(); return; }
  tone(melody[musicStep % melody.length], 0.2, 'music', SAVE.settings.musicVolume * 0.055);
  if (musicStep % 4 === 0) tone(melody[musicStep % melody.length] / 2, 0.35, 'music', SAVE.settings.musicVolume * 0.035);
  musicStep++; musicTimer = setTimeout(musicTick, 260);
}
function activateAudio() {
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (!Audio) return;
  if (!audio) audio = new Audio();
  if (audio.state === 'suspended') audio.resume();
  if (SAVE.settings.music && !musicTimer) musicTick();
}

/* ---------- icons shared by HUD, guide and 3D pickups ---------- */
function drawOrb(g, x, y, r, type) {
  const c = PU[type].color, u = r;
  const gl = g.createRadialGradient(x, y, r * 0.3, x, y, r * 1.9); gl.addColorStop(0, c + '88'); gl.addColorStop(1, c + '00');
  g.fillStyle = gl; g.fillRect(x - r * 2, y - r * 2, r * 4, r * 4);
  g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
  g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = Math.max(1, r * 0.12); g.stroke();
  g.save(); g.translate(x, y); g.fillStyle = '#120f24'; g.strokeStyle = '#120f24';
  if (type === 'magnet') {
    g.lineWidth = u * 0.3; g.beginPath(); g.arc(0, u * 0.05, u * 0.42, 0, Math.PI);
    g.moveTo(u * 0.42, u * 0.05); g.lineTo(u * 0.42, -u * 0.5); g.moveTo(-u * 0.42, u * 0.05); g.lineTo(-u * 0.42, -u * 0.5); g.stroke();
    g.fillStyle = '#fff'; g.fillRect(-u * 0.57, -u * 0.52, u * 0.3, u * 0.17); g.fillRect(u * 0.27, -u * 0.52, u * 0.3, u * 0.17);
  } else if (type === 'shield') {
    g.beginPath(); g.moveTo(-u * 0.5, -u * 0.5); g.lineTo(u * 0.5, -u * 0.5); g.lineTo(u * 0.5, u * 0.1);
    g.quadraticCurveTo(u * 0.5, u * 0.6, 0, u * 0.8); g.quadraticCurveTo(-u * 0.5, u * 0.6, -u * 0.5, u * 0.1); g.closePath(); g.fill();
  } else if (type === 'x2') {
    g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? u * 0.32 : u * 0.7; g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } g.closePath(); g.fill();
  } else if (type === 'slow') {
    g.lineWidth = u * 0.15; g.lineCap = 'round'; g.beginPath(); g.arc(0, 0, u * 0.58, 0, 7); g.stroke();
    g.beginPath(); g.moveTo(0, -u * 0.38); g.lineTo(0, 0); g.lineTo(u * 0.28, u * 0.16); g.stroke();
  } else {
    g.beginPath(); g.arc(0, -u * 0.12, u * 0.42, 0, 7); g.fill();
    g.fillRect(-u * 0.2, u * 0.28, u * 0.4, u * 0.14); g.fillRect(-u * 0.14, u * 0.46, u * 0.28, u * 0.1);
  }
  g.restore();
}
const ICON = {};
function iconURL(t) {
  if (!ICON[t]) { const c = document.createElement('canvas'); c.width = c.height = 48; drawOrb(c.getContext('2d'), 24, 24, 17, t); ICON[t] = c.toDataURL(); }
  return ICON[t];
}
const COIN_SVG = '<svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><circle cx="7" cy="7" r="6.5" fill="#f2c14e"/><circle cx="6" cy="6" r="2.6" fill="#ffe28a"/></svg>';

/* ---------- run state ---------- */
let G = null, lastLives = '', chipSig = '', view = 'run', fullscreenNoteTimer = 0;
let tutorialStep = 0, tutorialStartsRun = false;
const TUTORIAL_STEPS = [
  { icon: '↔', title: 'Move between lanes', copy: 'Swipe left or right to switch lanes. On a keyboard, use the arrow keys or A and D. Answer lanes are A on the left, B in the middle, and C on the right.', control: 'MOVE  ←  →  ·  A / D' },
  { icon: '↕', title: 'Jump and slide', copy: 'Barriers are coming! Swipe up to jump over low obstacles and down to slide under high ones. You can also use Up / W / Space to jump and Down / S to slide.', control: 'JUMP  ↑  ·  SLIDE  ↓' },
  { icon: 'A  B  C', title: 'Choose the right answer', copy: 'Read the question, then run through the lane marked with the correct answer before the quiz gate reaches you. Correct answers earn points and coins; a wrong lane costs a life.', control: 'READ  ·  PICK A LANE  ·  SCORE' },
  { icon: '✦', title: 'Collect and keep going', copy: 'Run through glowing orbs to activate power-ups. Need a breather? Tap Pause or press P / Escape. Choose a subject and difficulty on the dashboard before each run.', control: 'POWER-UPS  ·  PAUSE  ·  DASH!' }
];
function reset(pool) {
  const ch = curChar(), lives = ch.lives || 3, difficulty = SAVE.difficulty, tuning = DIFFICULTY[difficulty];
  G = { state: 'play', t: 0, dist: 0, speed: tuning.speed, difficulty, mode: SAVE.mode, score: 0, coins: 0, lives, maxLives: lives, streak: 0, bestStreak: 0, correct: 0, asked: 0, dodged: 0, ch, result: null, map: pick(MAPS),
    p: { x: 1, lane: 1, jy: 0, vy: 0, slide: 0, landT: 0, inv: 0 }, obs: [], cn: [], pk: [], gate: null, nextSpawn: 30, nextPU: 55, sinceGate: 0,
    shake: 0, flash: 0, goodFlash: 0, challengeT: 0, challengeAsked: 0, fx: [], cardT: 0, pool: shuffle(pool), pc: 0, pu: { magnet: 0, x2: 0, slow: 0 }, shield: ch.shield ? shieldCapacity() : 0, clue: ch.clue ? clueCharges() : 0 };
  lastLives = ''; chipSig = '\u0000';
  W3D.startRun(ch, MAPS.indexOf(G.map), G.map.scene);
  $('mapName').textContent = G.map.name;
  $('card').hidden = true; $('pause').hidden = true; $('tutorial').hidden = true;
}
function subjectForCategory(category) {
  const c = String(category || '').toLowerCase();
  if (c.includes('geograph') || c === 'oceans' || c === 'landforms') return 'geography';
  if (c === 'space') return 'science';
  if (c.includes('math')) return 'mathematics';
  if (c.includes('science') || c === 'nature' || c === 'biology' || c === 'chemistry' || c === 'physics') return 'science';
  if (c.includes('history')) return 'history';
  if (c.includes('computer')) return 'computer';
  if (c.includes('filipino') || c === 'gramatika' || c === 'tayutay' || c.includes('talasalitaan')) return 'filipino';
  if (c.includes('literature') || c === 'poetry' || c === 'drama' || c.includes('literary') || c === 'authors') return 'literature';
  if (c.includes('tech') || c === 'technology' || c === 'inventions' || c === 'internet') return 'technology';
  if (c.includes('english') || c === 'grammar' || c === 'vocabulary') return 'english';
  if (c === 'arts' || c === 'culture' || c === 'books') return 'general';
  if (c === 'sports') return 'general';
  return 'general';
}
function builtInQuestions() {
  return QS.map((q, index) => {
    let topic = q[6] || q[0];
    if (!q[6]) {
      const text = q[1].toLowerCase();
      switch (q[0]) {
        case 'Geography':
          topic = /ocean/.test(text) ? 'Oceans' : /continent/.test(text) ? 'Continents' :
            /river|rainforest|reef|desert|mountain|islands/.test(text) ? 'Landforms' : 'Countries and Capitals';
          break;
        case 'Space': topic = 'Solar System'; break;
        case 'Science':
          topic = /symbol|chemical formula|metal|hardest natural/.test(text) ? 'Chemistry' :
            /bones|organ|blood cells|vitamin/.test(text) ? 'Human Body' :
            /cell/.test(text) ? 'Biology' : 'Physics';
          break;
        case 'Nature': topic = 'Plants and Animals'; break;
        case 'Math':
          topic = /pi|hexagon/.test(text) ? 'Geometry' :
            /minutes|days/.test(text) ? 'Measurement and Time' : 'Number Sense';
          break;
        case 'History':
          topic = /titanic/.test(text) ? 'Important Historical Events' : 'World History';
          break;
        case 'Arts': topic = 'Arts'; break;
        case 'Books': topic = 'Books'; break;
        case 'Sports': topic = 'Sports'; break;
        case 'Tech':
          topic = /telephone/.test(text) ? 'Inventions' : 'Computer Technology';
          break;
        case 'Culture': topic = 'Culture'; break;
      }
    }
    return {
      cat: q[0], question: q[1], answer: q[2], wrong1: q[3], wrong2: q[4],
      subject: subjectForCategory(q[0]), topic,
      difficulty: q[5] || ['easy','easy','normal','normal','hard','expert'][index % 6]
    };
  });
}
function availableTopics(subject, difficulty = SAVE.difficulty) {
  const builtIn = builtInQuestions().filter(q => q.subject === subject && q.difficulty === difficulty).map(q => q.topic);
  const custom = SAVE.customSubjects.find(s => s.id === subject);
  const customTopics = custom ? (custom.questions || []).filter(q => (q.difficulty || 'normal') === difficulty).map(q => q.topic).filter(topic => topic && topic !== 'All topics') : [];
  const configured = SUBJECTS.find(s => s.id === subject);
  const topics = configured ? configured.topics.filter(topic => builtIn.includes(topic)) : customTopics;
  return [...new Set(topics)];
}
function questionPool() {
  const selected = SAVE.subject;
  const topic = SAVE.topic;
  const difficulty = SAVE.difficulty;
  const builtIn = builtInQuestions();
  const custom = [];
  for (const subject of SAVE.customSubjects) {
    if (subject.id !== selected) continue;
    for (const q of subject.questions || []) {
      const wrong = q.answers.map((answer, index) => ({ answer, index })).filter(x => x.index !== q.correct).map(x => x.answer);
      custom.push({
      cat: subject.name, question: q.question, answer: q.answers[q.correct], wrong1: wrong[0],
      wrong2: wrong[1],
      subject: subject.id, topic: q.topic || 'All topics', difficulty: q.difficulty || 'normal'
      });
    }
  }
  const subjectPool = selected.startsWith('custom-') ? custom : builtIn.filter(q => q.subject === selected);
  const topicPool = topic && topic !== 'All topics' ? subjectPool.filter(q => q.topic === topic) : subjectPool;
  const pool = topicPool.filter(q => q.difficulty === difficulty);
  return pool.map(q => [q.cat, q.question, q.answer, q.wrong1, q.wrong2, q.explanation || '', q.topic]);
}
function nextQuestion() {
  if (G.pc >= G.pool.length) { G.pool = shuffle(questionPool()); G.pc = 0; }
  return G.pool[G.pc++];
}
const addScore = n => { const v = n * (G.pu.x2 > 0 ? 2 : 1); G.score += v; return v; };
const upgradeLevel = type => SAVE.upgrades[type] || 0;
const shieldCapacity = () => 1 + upgradeLevel('shield');
const clueCharges = () => 1 + upgradeLevel('clue');
function powerDuration(type) {
  const duration = PU[type].dur + upgradeLevel(type) * 2;
  const perk = type === 'magnet' ? G.ch.magnetBoost || 1 : type === 'x2' ? G.ch.scoreBoost || 1 : type === 'slow' ? G.ch.slowBoost || 1 : 1;
  return duration * perk;
}

/* ---------- spawning ---------- */
const addObs = (t, lane, z) => G.obs.push({ t, lane, z, len: t === 'block' ? TRAIN_LEN : 0, hit: false, hue: rnd(0, 99) });
const occupies = (o, z, pad) => z > o.z - pad && z < o.z + o.len + pad;
const addCoins = (lane, z, n) => { for (let i = 0; i < n; i++) G.cn.push({ lane, z: z + i * 4, got: false }); };
function spawnPattern() {
  const z = ZMAX, early = G.t < 10, r = Math.random();
  if (G.asked > 0 && G.asked % 4 === 0 && G.challengeAsked !== G.asked) {
    addObs('block', 0, z); addObs('block', 2, z); addCoins(1, z + 2, 5);
    G.challengeAsked = G.asked; G.challengeT = 6.5;
    pop(CW / 2, CH * 0.42, 'CHALLENGE SECTION!', '#f2c14e');
    return;
  }
  if (early ? r < 0.5 : r < 0.3) {
    const lane = rnd(0, 2); addObs(pick(early ? ['barrier', 'overhead'] : ['barrier', 'overhead', 'block']), lane, z);
    addCoins((lane + rnd(1, 2)) % 3, z + 2, 4);
  } else if (!early && r < 0.5) {
    const gap = rnd(0, 2); for (let l = 0; l < 3; l++) if (l !== gap) addObs('block', l, z);
    addCoins(gap, z - 2, 6);
  } else if (!early && r < 0.65) {
    for (let l = 0; l < 3; l++) addObs('barrier', l, z);
    addCoins(1, z + 10, 4);
  } else if (!early && r < 0.8) {
    for (let l = 0; l < 3; l++) addObs('overhead', l, z);
    addCoins(1, z + 10, 4);
  } else addCoins(rnd(0, 2), z, 7);
  G.pk = G.pk.filter(k => !G.obs.some(o => o.lane === k.lane && occupies(o, k.z, 8)));
}
function spawnPU() {
  const lanes = [0, 1, 2].filter(l => !G.obs.some(o => o.lane === l && occupies(o, ZMAX, 10)) && !G.cn.some(c => Math.round(c.lane) === l && Math.abs(c.z - ZMAX) < 8));
  if (!lanes.length) { G.nextPU = G.dist + 15; return; }
  let t = pick(PUTYPES);
  if (t === 'shield' && G.shield >= shieldCapacity()) t = pick(['magnet', 'x2', 'slow', 'clue']);
  if (t === 'clue' && G.clue >= clueCharges() * 2) t = pick(['magnet', 'x2', 'slow']);
  G.pk.push({ type: t, lane: pick(lanes), z: ZMAX, got: false });
}
function applyClue(gate) {
  const remaining = [0, 1, 2].filter(i => i !== gate.correct && !gate.out.includes(i));
  if (!remaining.length) return;
  const removeCount = Math.min(remaining.length, 1 + upgradeLevel('clue'));
  gate.out.push(...shuffle(remaining).slice(0, removeCount));
  gate.out.forEach(i => document.querySelectorAll('.opt')[i].classList.add('out'));
  pop(CW / 2, GROUND - 90, removeCount > 1 ? 'Two wrong answers removed' : 'One wrong answer removed', PU.clue.color);
}
function spawnGate() {
  const q = nextQuestion(), opts = shuffle([{ t: q[2], ok: true }, { t: q[3], ok: false }, { t: q[4], ok: false }]);
  const builtInSubject = SUBJECTS.find(subject => subject.id === SAVE.subject);
  const customSubject = SAVE.customSubjects.find(subject => subject.id === SAVE.subject);
  const gate = { z: ZMAX, cat: builtInSubject ? builtInSubject.name : customSubject ? customSubject.name : q[0], topic: q[6] || SAVE.topic,
    q: q[1], explanation: q[5] || '', opts: opts.map(o => o.t), correct: opts.findIndex(o => o.ok), done: false, out: [] };
  G.gate = gate; G.asked++;
  G.obs = G.obs.filter(o => o.z + o.len < ZMAX - 4); // keep the gate clear
  document.querySelectorAll('.opt').forEach((c, i) => { c.querySelector('span').textContent = gate.opts[i]; c.classList.remove('good', 'bad', 'out'); });
  $('cCat').textContent = gate.cat + ' · ' + gate.topic + ' · ' + G.difficulty.toUpperCase(); $('cQ').textContent = gate.q; $('cRes').textContent = ''; $('cRes').className = 'res';
  const questionLength = gate.q.length;
  $('card').className = 'card' + (questionLength >= 55 ? ' long' : questionLength >= 38 ? ' medium' : '');
  $('card').hidden = false; G.cardT = 0;
  if (G.clue > 0) { G.clue--; applyClue(gate); }
}

/* ---------- effects ---------- */
function pop(x, y, text, color) { G.fx.push({ k: 't', x, y, vy: -40, life: 1, text, color }); }
function spark(x, y, color, n) {
  if (SAVE.settings.reducedMotion) return;
  W3D.burst(G.p.x, Math.max(0.1, G.p.jy / 40 + (GROUND - y) / 60), color, n);
}

/* ---------- rules ---------- */
function applyPU(type) {
  const p = G.p, x = xOf(p.x, 1), c = PU[type].color;
  spark(x, GROUND - 40, c, 18); pop(x, GROUND - 80, PU[type].name, c);
  if (type === 'magnet' || type === 'x2' || type === 'slow') G.pu[type] = Math.max(G.pu[type], powerDuration(type));
  else if (type === 'shield') G.shield = shieldCapacity();
  else if (G.gate && !G.gate.done) applyClue(G.gate);
  else G.clue = Math.min(G.clue + clueCharges(), clueCharges() * 2);
}
function hurt(force) {
  if (G.state !== 'play') return;
  const p = G.p;
  if (!force && p.inv > 0) return;
  if (G.shield > 0) {
    G.shield--; p.inv = 1.2; G.shake = SAVE.settings.shake && !SAVE.settings.reducedMotion ? 6 : 0;
    spark(xOf(p.x, 1), GROUND - 40, '#3fd0c0', 22); pop(xOf(p.x, 1), GROUND - 80, G.shield ? 'Shield charge used' : 'Shield broke', '#3fd0c0');
    return;
  }
  G.lives--; p.inv = 1.6; G.shake = SAVE.settings.shake && !SAVE.settings.reducedMotion ? 12 : 0; G.flash = SAVE.settings.reducedMotion ? 0.12 : 0.35;
  pop(xOf(p.x, 1), GROUND - 70, '-1 life', '#ff5d73'); spark(xOf(p.x, 1), GROUND - 30, '#ff5d73', 14);
  if (G.lives <= 0) endRun();
}
function resolveGate() {
  const g = G.gate, p = G.p, lane = Math.max(0, Math.min(2, Math.round(p.x)));
  g.done = true; G.sinceGate = 0;
  const cells = document.querySelectorAll('.opt'), res = $('cRes');
  $('card').classList.add('done'); cells[g.correct].classList.add('good');
  if (lane === g.correct) {
    G.streak++; G.correct++; G.bestStreak = Math.max(G.bestStreak, G.streak);
    G.goodFlash = SAVE.settings.reducedMotion ? 0.08 : 0.2;
    const award = Math.round(addScore((100 + 25 * (G.streak - 1)) * (G.ch.quiz || 1))); G.coins += 10;
    res.textContent = 'Correct! +' + award + ' points, +10 coins'; res.className = 'res ok'; sfx('correct');
    pop(xOf(p.x, 1), GROUND - 80, '+' + award, '#5ee08a'); spark(xOf(p.x, 1), GROUND - 40, '#5ee08a', 24);
    addCoins(g.correct, 6, 8);
    if (G.streak % 5 === 0 && G.lives < G.maxLives) { G.lives++; res.textContent += ' · extra life!'; }
  } else {
    G.streak = 0; cells[lane].classList.add('bad');
    res.textContent = 'Not quite. The answer was ' + g.opts[g.correct] + '.' + (g.explanation ? ' ' + g.explanation : ''); res.className = 'res no'; sfx('wrong');
    hurt(true);
  }
  const key = SAVE.subject + '|' + SAVE.topic + '|' + SAVE.difficulty;
  const record = SAVE.learningStats[key] || { correct:0, incorrect:0, answered:0 };
  record.answered++;
  if (lane === g.correct) record.correct++; else record.incorrect++;
  SAVE.learningStats[key] = record;
  persist();
  G.cardT = G.mode === 'learning' ? 4.5 : 2.4;
}
function endRun() {
  if (G.state === 'over') return;
  G.state = 'over';
  const sc = Math.floor(G.score), isBest = sc > SAVE.best;
  if (isBest) SAVE.best = sc;
  SAVE.stats.runs++; SAVE.stats.coins += G.coins; SAVE.stats.correct += G.correct;
  SAVE.stats.streak = Math.max(SAVE.stats.streak, G.bestStreak);
  SAVE.stats.distance += Math.floor(G.dist); SAVE.stats.dodged += G.dodged;
  const progress = { runs: SAVE.stats.runs, coins: SAVE.stats.coins, correct: SAVE.stats.correct, streak: SAVE.stats.streak, distance: SAVE.stats.distance, dodged: SAVE.stats.dodged, score: sc };
  const earned = ACHIEVEMENTS.filter(a => !SAVE.achievements.includes(a.id) && a.value(progress) >= a.goal);
  for (const a of earned) { SAVE.achievements.push(a.id); SAVE.coins += a.reward; }
  SAVE.coins += G.coins; persist(); if (earned.length) sfx('achievement'); sfx('gameover');
  $('pause').hidden = true;
  G.result = { sc, isBest, coins: G.coins, correct: G.correct, asked: G.asked, streak: G.bestStreak, distance: Math.floor(G.dist), achievements: earned };
  const mine = G;
  setTimeout(() => { if (G === mine) showMenu(); }, 800);
}

/* ---------- update ---------- */
function update(dt) {
  const g = G, p = g.p;
  const tuning = DIFFICULTY[g.difficulty];
  g.t += dt;
  g.challengeT = Math.max(0, g.challengeT - dt);
  for (const k in g.pu) if (g.pu[k] > 0) g.pu[k] = Math.max(0, g.pu[k] - dt);
  const approaching = g.gate && !g.gate.done && g.gate.z > 30;
  g.speed = Math.min(36, tuning.speed + g.t * tuning.ramp);
  const slowFactor = Math.max(0.4, 0.6 - upgradeLevel('slow') * 0.06);
  const gateSpeed = g.mode === 'learning' ? Math.max(0.34, tuning.gateSpeed * 0.72) : tuning.gateSpeed;
  const v = g.speed * Math.min(approaching ? gateSpeed : 1, g.pu.slow > 0 ? slowFactor : 1) * dt;
  g.dist += v; addScore(v * 0.12); g.sinceGate += dt;

  p.x += (p.lane - p.x) * Math.min(1, dt * 20);
  p.landT = Math.max(0, p.landT - dt);
  if (p.jy > 0 || p.vy > 0) {
    const wasAirborne = p.jy > 1;
    p.vy -= 900 * dt; p.jy += p.vy * dt;
    if (p.jy <= 0) {
      p.jy = 0; p.vy = 0;
      if (wasAirborne) { p.landT = 0.22; spark(xOf(p.x, 1), GROUND - 3, '#c4f25e', 8); }
    }
  }
  if (p.slide > 0) p.slide -= dt;
  if (p.inv > 0) p.inv -= dt;

  for (const o of g.obs) o.z -= v;
  for (const c of g.cn) c.z -= v;
  for (const k of g.pk) k.z -= v;
  if (g.gate) g.gate.z -= v;
  g.obs = g.obs.filter(o => o.z + o.len > -12);
  g.cn = g.cn.filter(c => c.z > -8 && !c.got);
  if (G.pu.magnet > 0) {
    const magnetRange = 45 + upgradeLevel('magnet') * 12;
    for (const c of G.cn) if (c.z < magnetRange && c.z > -3) c.lane += (p.x - c.lane) * Math.min(1, dt * (7 + upgradeLevel('magnet')));
  }

  if (!g.gate) {
    if (g.sinceGate > (g.asked === 0 ? 9 : tuning.gateGap)) spawnGate();
    else if (g.dist >= g.nextSpawn) { spawnPattern(); g.nextSpawn = g.dist + (Math.max(15, 24 - (g.speed - 30) * 0.25) + rnd(0, 8)) * tuning.spawnGap; }
    if (g.dist >= g.nextPU) { spawnPU(); g.nextPU = g.dist + rnd(80, 130); }
  }

  for (const o of g.obs) {
    if (o.hit || o.z > 2 || o.z + o.len < -2 || Math.abs(p.x - o.lane) > 0.55) continue;
    if (o.t === 'block' || (o.t === 'barrier' && p.jy < 26) || (o.t === 'overhead' && p.slide <= 0)) {
      o.hit = true; hurt(false);
      if (g.state !== 'play') return;
    }
  }
  for (const o of g.obs) if (!o.hit && !o.counted && o.z + o.len <= -2) { o.counted = true; g.dodged++; }
  for (const c of g.cn) {
    if (!c.got && Math.abs(c.z) < 2 && Math.abs(p.x - c.lane) < 0.6) { c.got = true; g.coins += g.ch.coin || 1; addScore(5); sfx('coin'); pop(xOf(p.x, 1), GROUND - 42, '+' + (g.ch.coin || 1), '#f2c14e'); spark(xOf(p.x, 1), GROUND - 30, '#f2c14e', 4); }
  }
  for (const k of g.pk) if (!k.got && Math.abs(k.z) < 2.5 && Math.abs(p.x - k.lane) < 0.6) { k.got = true; sfx('power'); applyPU(k.type); }
  g.pk = g.pk.filter(k => k.z > -8 && !k.got);
  if (g.gate && !g.gate.done && g.gate.z <= 0.5) resolveGate();
  if (g.gate && g.gate.z < -10) { g.gate = null; g.nextSpawn = g.dist + 10; }
  if (g.cardT > 0) { g.cardT -= dt; if (g.cardT <= 0) $('card').hidden = true; }
}

/* ---------- 2D overlay: popups, weather, flashes ---------- */
function sizeOverlay() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  CW = fxc.clientWidth || window.innerWidth; CH = fxc.clientHeight || window.innerHeight;
  fxc.width = Math.round(CW * dpr); fxc.height = Math.round(CH * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  W3D.resize();
}
function drawFx(dt) {
  G.fx = G.fx.filter(f => f.life > 0);
  for (const f of G.fx) {
    f.life -= dt * 0.8; f.y += f.vy * dt; f.vy *= 0.96;
    ctx.globalAlpha = Math.max(0, Math.min(1, f.life * 1.6)); ctx.font = '400 22px "Lilita One", sans-serif'; ctx.textAlign = 'center';
    ctx.lineJoin = 'round'; ctx.lineWidth = 5; ctx.strokeStyle = '#171a36'; ctx.strokeText(f.text, f.x, f.y); ctx.fillStyle = f.color; ctx.fillText(f.text, f.x, f.y);
    ctx.globalAlpha = 1;
  }
}
function drawWeather(scene) {
  if (SAVE.settings.reducedMotion || scene === 'city') return;
  for (let i = 0; i < 34; i++) {
    const phase = (G.t * (scene === 'winter' ? 0.22 : 0.4) + i * 0.137) % 1;
    const y = phase * CH, x = (i * 83.7 + Math.sin(G.t * 0.7 + i * 2.1) * 22 + CW * 4) % CW;
    ctx.globalAlpha = 0.25 + (i % 4) * 0.13;
    ctx.fillStyle = scene === 'winter' ? '#ffffff' : scene === 'forest' ? (i % 2 ? '#d6f08f' : '#ffd36b') : '#ffe6b8';
    ctx.beginPath(); ctx.ellipse(x, y, scene === 'desert' ? 6 : 3, scene === 'winter' ? 3 : 1.6, scene === 'forest' ? G.t + i : 0, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
}
function render(dt) {
  const g = G, step = g.state === 'play' || g.state === 'over' ? dt : 0;
  W3D.render(g, dt, { PU, reduced: SAVE.settings.reducedMotion, shake: SAVE.settings.shake });
  g.shake = Math.max(0, g.shake - dt * 30);
  GROUND = W3D.project(g.p.x, 0).y;
  ctx.clearRect(0, 0, CW, CH);
  drawWeather(g.map.scene);
  drawFx(step);
  if (g.pu.slow > 0) { ctx.fillStyle = 'rgba(70,140,255,.12)'; ctx.fillRect(0, 0, CW, CH); }
  if (g.pu.x2 > 0) { ctx.strokeStyle = 'rgba(255,200,40,' + (0.55 + 0.3 * Math.sin(g.t * 6)) + ')'; ctx.lineWidth = 8; ctx.strokeRect(0, 0, CW, CH); }
  if (g.flash > 0) { ctx.fillStyle = 'rgba(255,40,70,' + g.flash + ')'; ctx.fillRect(0, 0, CW, CH); g.flash = Math.max(0, g.flash - step); }
  if (g.goodFlash > 0) { ctx.fillStyle = 'rgba(60,240,130,' + g.goodFlash + ')'; ctx.fillRect(0, 0, CW, CH); g.goodFlash = Math.max(0, g.goodFlash - step); }
}

/* ---------- hud ---------- */
function heart(on) { return '<svg width="24" height="22" viewBox="0 0 24 22"><path d="M12 21C5 15 1 11.5 1 7.2 1 3.9 3.5 1.5 6.6 1.5c2 0 3.9 1 5.4 3 1.5-2 3.4-3 5.4-3C20.5 1.5 23 3.9 23 7.2 23 11.5 19 15 12 21z" fill="' + (on ? '#ff4766' : '#3a3f66') + '" stroke="#171a36" stroke-width="2"/></svg>'; }
function chips() {
  const items = [];
  for (const k of ['magnet', 'x2', 'slow']) if (G.pu[k] > 0) items.push({ k, txt: PU[k].chip + ' ' + Math.ceil(G.pu[k]) + 's' });
  if (G.shield) items.push({ k: 'shield', txt: PU.shield.chip + (G.shield > 1 ? ' x' + G.shield : '') });
  if (G.clue) items.push({ k: 'clue', txt: PU.clue.chip + (G.clue > 1 ? ' x' + G.clue : '') });
  const sig = items.map(i => i.txt).join('|'); if (sig === chipSig) return; chipSig = sig;
  const box = $('chips'); box.innerHTML = '';
    for (const it of items) {
    const s = document.createElement('span'); s.className = 'chip'; s.style.setProperty('--c', PU[it.k].color);
    const im = document.createElement('img'); im.src = iconURL(it.k); im.alt = '';
    s.appendChild(im); s.appendChild(document.createTextNode(it.txt)); box.appendChild(s);
  }
}
function hud() {
  $('hScore').textContent = Math.floor(G.score); $('hCoins').textContent = G.coins; $('hStreak').textContent = 'x' + G.streak;
  const sig = G.lives + '/' + G.maxLives;
  if (lastLives !== sig) { lastLives = sig; let h = ''; for (let i = 0; i < G.maxLives; i++) h += heart(G.lives > i); $('hLives').innerHTML = h; }
  chips();
}

/* ---------- menu, shop, guide ---------- */
const MORE_VIEWS = ['custom', 'guide', 'settings', 'stats'];
function setView(v) {
  view = v;
  $('menu').dataset.view = v;
  $('moreSheet').hidden = true;
  $('tab-more').classList.toggle('active', MORE_VIEWS.includes(v));
  for (const n of ['run','learning','shop','custom','achievements','guide','settings','stats']) { if ($('view-' + n)) $('view-' + n).hidden = n !== v; if ($('tab-' + n)) $('tab-' + n).setAttribute('aria-selected', n === v ? 'true' : 'false'); }
  if (v === 'learning') renderLearning();
  if (v === 'custom') renderCustomSubjects();
  if (v === 'stats') renderStats();
  if (v === 'shop') renderShop();
  if (v === 'achievements') renderAchievements();
  if (v === 'settings') renderSettings();
}
function refreshHub() {
  const ch = curChar();
  const subject = $('subject');
  const topic = $('topic');
  if (subject) {
    subject.innerHTML = SUBJECTS.map(s => '<option value="' + s.id + '">' + s.icon + ' ' + s.name + '</option>').concat(SAVE.customSubjects.map(s => '<option value="' + s.id + '">' + escapeHtml(s.name) + '</option>')).join('');
  }
  if (subject) subject.value = SAVE.subject;
  if (topic) {
    const topics = ['All topics'].concat(availableTopics(SAVE.subject));
    topic.innerHTML = topics.map(t => '<option value="' + t + '">' + t + '</option>').join('');
    if (!topics.includes(SAVE.topic)) SAVE.topic = 'All topics';
    topic.value = SAVE.topic;
  }
  if ($('mode')) $('mode').value = SAVE.mode;
  $('wallet').textContent = SAVE.coins;
  $('heroName').textContent = ch.name; $('heroPerk').textContent = ch.perk;
  $('bestLine').textContent = SAVE.best ? 'Best score ' + SAVE.best : 'No runs yet. Your best score will show here.';
  $('difficulty').value = SAVE.difficulty;
  const r = G && G.result;
  $('result').hidden = !r; $('goBtn').textContent = r ? 'Play again' : 'Play';
  if (r) {
    $('rScore').textContent = r.sc; $('rCoins').textContent = '+' + r.coins; $('rCorrect').textContent = r.correct + '/' + r.asked; $('rStreak').textContent = r.streak;
    $('rDistance').textContent = r.distance + 'm';
    $('rBadge').hidden = !r.isBest;
    $('achievementMsg').textContent = r.achievements.length ? 'Achievement unlocked: ' + r.achievements.map(a => a.name + ' (+' + a.reward + ')').join(', ') : '';
  }
}
function showMenu() {
  $('game').hidden = true; $('menu').hidden = false; $('pause').hidden = true;
  ctx.clearRect(0, 0, CW, CH);
  document.body.classList.remove('game-active');
  refreshHub(); setView('run');
}
function shopMsg(t) { $('shopMsg').textContent = t; }
function renderShop() {
  const box = $('shopGrid'); box.innerHTML = '';
  for (const ch of CHARS) {
    const owned = SAVE.owned.includes(ch.id), sel = SAVE.sel === ch.id;
    const card = document.createElement('article'); card.className = 'char' + (sel ? ' sel' : '') + (owned ? '' : ' locked');
    const pv = document.createElement('div'); pv.className = 'pv'; const shot = document.createElement('img'); shot.src = W3D.portrait(ch); shot.alt = ch.name; pv.appendChild(shot);
    const tag = document.createElement('span'); tag.className = 'tag'; tag.textContent = sel ? 'Equipped' : owned ? 'Owned' : 'Locked';
    const nm = document.createElement('h3'); nm.textContent = ch.name;
    const pk = document.createElement('p'); pk.textContent = ch.perk;
    const btn = document.createElement('button'); btn.className = 'buy';
    if (sel) { btn.textContent = 'Equipped'; btn.disabled = true; btn.classList.add('equip'); }
    else if (owned) {
      btn.textContent = 'Equip'; btn.classList.add('equip');
      btn.addEventListener('click', () => { SAVE.sel = ch.id; persist(); renderShop(); refreshHub(); shopMsg(ch.name + ' is ready to run.'); });
    } else if (SAVE.coins >= ch.price) {
      btn.innerHTML = 'Buy ' + COIN_SVG + ch.price;
      btn.addEventListener('click', () => {
        if (SAVE.coins < ch.price || !window.confirm('Unlock ' + ch.name + ' for ' + ch.price + ' coins?')) return;
        SAVE.coins -= ch.price; SAVE.owned.push(ch.id); SAVE.sel = ch.id; persist(); renderShop(); refreshHub(); shopMsg(ch.name + ' unlocked and equipped.');
        activateAudio(); sfx('buy');
      });
    } else {
      btn.textContent = 'Need ' + (ch.price - SAVE.coins) + ' more';
      btn.addEventListener('click', () => shopMsg('You need ' + (ch.price - SAVE.coins) + ' more coins to unlock ' + ch.name + '.'));
    }
    const head = document.createElement('div'); head.className = 'chead'; head.appendChild(nm);
    if (!owned) { const pr = document.createElement('span'); pr.className = 'price'; pr.innerHTML = COIN_SVG + ch.price; head.appendChild(pr); }
    card.append(pv, tag, head, pk, btn); box.appendChild(card);
  }
  renderUpgrades();
}
function renderUpgrades() {
  const box = $('upgradeGrid'); box.innerHTML = '';
  for (const def of UPGRADE_DEFS) {
    const level = upgradeLevel(def.id), cost = 180 * (level + 1);
    const card = document.createElement('article'); card.className = 'upgrade';
    const top = document.createElement('div'); top.className = 'upgradeHead';
    const name = document.createElement('h3'); name.textContent = def.name;
    const rank = document.createElement('span'); rank.textContent = 'LV ' + level + ' / ' + MAX_UPGRADE; rank.style.color = def.color;
    top.append(name, rank);
    const desc = document.createElement('p'); desc.textContent = def.desc;
    const meter = document.createElement('div'); meter.className = 'upgradeMeter'; meter.setAttribute('aria-label', 'Upgrade level ' + level + ' of ' + MAX_UPGRADE);
    for (let i = 0; i < MAX_UPGRADE; i++) {
      const pip = document.createElement('i'); if (i < level) pip.style.background = def.color; meter.appendChild(pip);
    }
    const button = document.createElement('button'); button.className = 'buy';
    if (level >= MAX_UPGRADE) {
      button.textContent = 'Fully upgraded'; button.disabled = true;
    } else if (SAVE.coins < cost) {
      button.textContent = 'Need ' + (cost - SAVE.coins) + ' more'; button.disabled = true;
    } else {
      button.textContent = 'Upgrade · ' + cost + ' coins';
      button.addEventListener('click', () => {
        if (upgradeLevel(def.id) >= MAX_UPGRADE || SAVE.coins < cost) return;
        if (!window.confirm('Upgrade ' + def.name + ' to level ' + (level + 1) + ' for ' + cost + ' coins?')) return;
        SAVE.coins -= cost; SAVE.upgrades[def.id]++; persist(); refreshHub(); renderShop();
        shopMsg(def.name + ' upgraded to level ' + SAVE.upgrades[def.id] + '.');
        activateAudio(); sfx('buy');
      });
    }
    card.append(top, desc, meter, button); box.appendChild(card);
  }
}
function renderAchievements() {
  const box = $('achievementGrid'); box.innerHTML = '';
  const stats = { ...SAVE.stats, score: SAVE.best };
  for (const a of ACHIEVEMENTS) {
    const done = SAVE.achievements.includes(a.id), value = Math.min(a.goal, a.value(stats));
    const card = document.createElement('article'); card.className = 'achievement' + (done ? ' unlocked' : '');
    const name = document.createElement('h3'); name.textContent = a.name;
    const desc = document.createElement('p'); desc.textContent = a.desc;
    const progress = document.createElement('span'); progress.className = 'progress'; progress.textContent = done ? 'Completed' : Math.floor(value).toLocaleString() + ' / ' + a.goal.toLocaleString();
    const reward = document.createElement('span'); reward.className = 'reward'; reward.textContent = done ? 'Earned' : '+' + a.reward + ' coins';
    card.append(name, desc, progress, reward); box.appendChild(card);
  }
}
function renderSettings() {
  $('musicVolume').value = SAVE.settings.musicVolume; $('sfxVolume').value = SAVE.settings.sfxVolume;
  $('musicEnabled').checked = SAVE.settings.music; $('sfxEnabled').checked = SAVE.settings.sfx;
  $('shakeEnabled').checked = SAVE.settings.shake; $('reducedMotion').checked = SAVE.settings.reducedMotion;
}
function renderLearning() {
  const grid = $('subjectGrid'); grid.innerHTML = '';
  for (const subject of SUBJECTS) {
    const button = document.createElement('button'); button.className = 'subjectCard' + (SAVE.subject === subject.id ? ' selected' : '');
    button.innerHTML = '<strong>' + subject.icon + ' ' + subject.name + '</strong><span>' + subject.description + '</span>';
    button.addEventListener('click', () => { SAVE.subject = subject.id; SAVE.topic = 'All topics'; persist(); refreshHub(); renderLearning(); });
    grid.appendChild(button);
  }
  const subject = SUBJECTS.find(s => s.id === SAVE.subject);
  if (subject) {
    $('learningTitle').textContent = subject.name;
    $('learningDescription').textContent = subject.description;
    const pills = $('topicPills'); pills.innerHTML = '';
    for (const topic of ['All topics'].concat(availableTopics(subject.id))) {
      const button = document.createElement('button'); button.textContent = topic; button.className = topic === SAVE.topic ? 'selected' : '';
      button.addEventListener('click', () => { SAVE.topic = topic; persist(); refreshHub(); renderLearning(); });
      pills.appendChild(button);
    }
  }
}
function renderStats() {
  const total = SAVE.stats.correct + (Object.values(SAVE.learningStats).reduce((n,r) => n + (r.incorrect || 0),0));
  const correct = SAVE.stats.correct;
  const streak = SAVE.stats.streak;
  const accuracy = total ? Math.round(correct / total * 100) : 0;
  $('statGrid').innerHTML = '<article class="statCard"><small>Answered</small><b>' + total + '</b></article><article class="statCard"><small>Correct</small><b>' + correct + '</b></article><article class="statCard"><small>Accuracy</small><b>' + accuracy + '%</b></article><article class="statCard"><small>Runs</small><b>' + SAVE.stats.runs + '</b></article><article class="statCard"><small>Highest streak</small><b>' + streak + '</b></article><article class="statCard"><small>Distance</small><b>' + SAVE.stats.distance + '</b></article>';
  const box = $('subjectStats'); box.innerHTML = '';
  for (const subject of SUBJECTS) {
    const records = Object.entries(SAVE.learningStats).filter(([key]) => key.startsWith(subject.id + '|')).map(([,r]) => r);
    const answered = records.reduce((n,r) => n + (r.answered || 0),0);
    const right = records.reduce((n,r) => n + (r.correct || 0),0);
    const percent = answered ? Math.round(right / answered * 100) : 0;
    box.insertAdjacentHTML('beforeend','<div class="progressRow"><span><b>' + subject.name + '</b><em>' + percent + '%</em></span><div class="progressBar"><i style="width:' + percent + '%"></i></div></div>');
  }
}
let editingCustomSubject = null;
let editingCustomQuestion = null;
function renderCustomSubjects() {
  const box = $('customSubjectList'); box.innerHTML = '';
  if (!SAVE.customSubjects.length) box.innerHTML = '<p class="hint">No custom subjects yet. Create one to add questions.</p>';
  for (const subject of SAVE.customSubjects) {
    const card = document.createElement('article'); card.className = 'customCard';
    card.innerHTML = '<h3>' + escapeHtml(subject.name) + '</h3><p>' + escapeHtml(subject.description || 'No description') + '</p><p>' + subject.questions.length + ' questions</p>';
    const actions = document.createElement('div'); actions.className = 'customCardActions';
    const use = document.createElement('button'); use.textContent = 'Use'; use.addEventListener('click', () => { SAVE.subject = subject.id; SAVE.topic = 'All topics'; persist(); refreshHub(); setView('run'); });
    const add = document.createElement('button'); add.textContent = 'Add question'; add.addEventListener('click', () => openCustomEditor(subject));
    const remove = document.createElement('button'); remove.textContent = 'Delete'; tapTwice(remove, () => { SAVE.customSubjects = SAVE.customSubjects.filter(s => s.id !== subject.id); if (SAVE.subject === subject.id) { SAVE.subject = 'geography'; SAVE.topic = 'All topics'; } persist(); refreshHub(); renderCustomSubjects(); });
    actions.append(use, add, remove); card.appendChild(actions); box.appendChild(card);
    for (let i = 0; i < subject.questions.length; i++) {
      const row = document.createElement('div'); row.className = 'customQuestionRow';
      const text = document.createElement('span'); text.textContent = subject.questions[i].question;
      const edit = document.createElement('button'); edit.textContent = 'Edit'; edit.addEventListener('click', () => openCustomEditor(subject, i));
      const removeQuestion = document.createElement('button'); removeQuestion.textContent = 'Delete'; tapTwice(removeQuestion, () => { subject.questions.splice(i,1); persist(); refreshHub(); renderCustomSubjects(); });
      row.append(text, edit, removeQuestion); card.appendChild(row);
    }
  }
}
// Two taps to delete, so no browser confirm() popup is needed (some in-app browsers block it).
function tapTwice(button, action) {
  let armed = false, timer = 0;
  button.addEventListener('click', () => {
    if (!armed) {
      armed = true; button.textContent = 'Tap again'; button.style.background = 'var(--hot)';
      timer = setTimeout(() => { armed = false; button.textContent = 'Delete'; button.style.background = ''; }, 3000);
      return;
    }
    clearTimeout(timer); action();
  });
}
function escapeHtml(value) { const d = document.createElement('div'); d.textContent = String(value); return d.innerHTML; }
function openCustomEditor(subject, questionIndex) {
  editingCustomSubject = subject.id; editingCustomQuestion = Number.isInteger(questionIndex) ? questionIndex : null;
  const q = editingCustomQuestion !== null ? subject.questions[editingCustomQuestion] : null;
  $('customEditor').hidden = false; $('customEditorTitle').textContent = q ? 'Edit question' : 'New question';
  $('customQuestion').value = q ? q.question : ''; $('customAnswerA').value = q ? q.answers[0] : ''; $('customAnswerB').value = q ? q.answers[1] : ''; $('customAnswerC').value = q ? q.answers[2] : '';
  $('customCorrect').value = q ? String(q.correct) : '0'; $('customTopic').value = q ? q.topic : ''; $('customDifficulty').value = q ? q.difficulty : 'normal'; $('customExplanation').value = q ? q.explanation : '';
}
function renderGuide() {
  const ul = $('puList');
  for (const t of PUTYPES) {
    const li = document.createElement('li'), im = document.createElement('img'), sp = document.createElement('span'), b = document.createElement('b');
    im.src = iconURL(t); im.alt = ''; b.textContent = PU[t].name; sp.appendChild(b); sp.appendChild(document.createTextNode(PU[t].desc));
    li.append(im, sp); ul.appendChild(li);
  }
}

/* ---------- loop ---------- */
function showFullscreenFallback() {
  const note = $('fullscreenNote');
  note.textContent = 'Fullscreen is unavailable; continuing in windowed mode.';
  note.hidden = false;
  clearTimeout(fullscreenNoteTimer);
  fullscreenNoteTimer = setTimeout(() => { note.hidden = true; }, 6500);
}
function requestRunFullscreen() {
  $('fullscreenNote').hidden = true;
  if (document.fullscreenElement) return;
  try {
    if (!document.documentElement.requestFullscreen) throw new Error('Fullscreen is not supported');
    Promise.resolve(document.documentElement.requestFullscreen()).catch(showFullscreenFallback);
  } catch (error) {
    showFullscreenFallback();
  }
}
function start() {
  SAVE.difficulty = $('difficulty').value;
  const pool = questionPool();
  if (!pool.length) {
    alert('There are no questions for this subject, topic, and difficulty yet. Choose another topic or difficulty, or add questions in Custom Subjects.');
    return;
  }
  requestRunFullscreen();
  persist(); activateAudio();
  $('menu').hidden = true; $('game').hidden = false; document.body.classList.add('game-active'); sizeOverlay();
  reset(pool); hud();
  if (SAVE.stats.runs === 0 && !SAVE.tutorialSeen) {
    G.state = 'pause';
    showTutorial(true);
  }
}
function renderTutorialStep() {
  const step = TUTORIAL_STEPS[tutorialStep];
  $('tutorialKicker').textContent = 'RUN GUIDE · ' + String(tutorialStep + 1).padStart(2, '0') + ' / ' + String(TUTORIAL_STEPS.length).padStart(2, '0');
  $('tutorialIcon').textContent = step.icon;
  $('tutorialTitle').textContent = step.title;
  $('tutorialCopy').textContent = step.copy;
  $('tutorialControl').textContent = step.control;
  $('tutorialProgress').style.width = ((tutorialStep + 1) / TUTORIAL_STEPS.length * 100) + '%';
  document.querySelector('.tutorial-progress').setAttribute('aria-valuenow', String(tutorialStep + 1));
  $('tutorialBack').disabled = tutorialStep === 0;
  $('tutorialNext').textContent = tutorialStep === TUTORIAL_STEPS.length - 1 ? (tutorialStartsRun ? 'Start first run' : 'Got it') : 'Next';
  $('tutorialTitle').textContent = tutorialStartsRun && tutorialStep === 0 ? 'Your first run' : step.title;
}
function showTutorial(startsRun) {
  tutorialStartsRun = startsRun;
  tutorialStep = 0;
  renderTutorialStep();
  document.body.classList.add('tutorial-open');
  document.body.classList.toggle('tutorial-run', startsRun);
  $('tutorial').hidden = false;
  (startsRun ? $('tutorialNext') : $('tutorialSkip')).focus();
}
function finishTutorial() {
  if ($('tutorial').hidden) return;
  SAVE.tutorialSeen = true;
  persist();
  $('tutorial').hidden = true;
  document.body.classList.remove('tutorial-open', 'tutorial-run');
  if (tutorialStartsRun && G) G.state = 'play';
  (tutorialStartsRun ? $('pauseBtn') : $('tutorialBtn')).focus();
}
function advanceTutorial(direction) {
  const next = tutorialStep + direction;
  if (next < 0) return;
  if (next >= TUTORIAL_STEPS.length) { finishTutorial(); return; }
  tutorialStep = next;
  renderTutorialStep();
}
function pauseGame() { if (G && G.state === 'play' && !$('game').hidden) { G.state = 'pause'; $('pause').hidden = false; } }
function resumeGame() { if (G && G.state === 'pause') { G.state = 'play'; $('pause').hidden = true; } }
let last = 0, padsOk = true;
// Some browsers and embedded viewers block gamepad access; reading it then throws every frame.
function readGamepad(ts) {
  if (!padsOk || !G || G.state !== 'play' || !navigator.getGamepads) return;
  let pads = null;
  try { pads = navigator.getGamepads(); } catch (err) { padsOk = false; return; }
  const pad = pads && pads[0];
  if (!pad) return;
  if (!frame.pad || ts - frame.pad > 180) {
    if (pad.axes[0] < -0.5) goLeft(); else if (pad.axes[0] > 0.5) goRight();
    else if (pad.buttons[12] && pad.buttons[12].pressed) jump();
    else if (pad.buttons[13] && pad.buttons[13].pressed) slide();
    frame.pad = ts;
  }
}
function frame(ts) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (ts - last) / 1000 || 0); last = ts;
  try {
    readGamepad(ts);
    if (G && !$('game').hidden) { if (G.state === 'play') update(dt); render(dt); hud(); }
    else if (!$('menu').hidden) W3D.lobby(ts / 1000, curChar(), dt, SAVE.settings.reducedMotion);
  } catch (err) {
    console.error(err);
  }
}
requestAnimationFrame(frame);
const has3D = W3D.init(cv, drawOrb);
if (!has3D) $('noWebgl').hidden = false;
window.addEventListener('resize', sizeOverlay);
document.addEventListener('fullscreenchange', sizeOverlay);
sizeOverlay();
requestAnimationFrame(frame);

/* ---------- input ---------- */
const playing = () => G && G.state === 'play' && !$('game').hidden;
function goLeft() { if (playing()) G.p.lane = Math.max(0, G.p.lane - 1); }
function goRight() { if (playing()) G.p.lane = Math.min(2, G.p.lane + 1); }
function jump() { if (!playing()) return; const p = G.p; if (p.jy <= 0.01) { p.vy = 340; p.jy = 0.01; p.slide = 0; p.landT = 0; spark(xOf(p.x, 1), GROUND - 3, '#c4f25e', 8); sfx('jump'); } }
function slide() { if (!playing()) return; const p = G.p; if (p.jy > 0.5) { p.vy = -520; p.slide = 0.38; } else p.slide = 0.55; spark(xOf(p.x, 1), GROUND - 4, '#f2c14e', 5); sfx('slide'); }
$('goBtn').addEventListener('click', start);
$('tutorialBtn').addEventListener('click', () => showTutorial(false));
$('tutorialNext').addEventListener('click', () => advanceTutorial(1));
$('tutorialBack').addEventListener('click', () => advanceTutorial(-1));
$('tutorialSkip').addEventListener('click', finishTutorial);
$('changeBtn').addEventListener('click', () => setView('shop'));
$('tab-more').addEventListener('click', () => { $('moreSheet').hidden = !$('moreSheet').hidden; });
$('resultClose').addEventListener('click', () => { $('result').hidden = true; if (G) G.result = null; $('goBtn').textContent = 'Play'; });
$('pauseBtn').addEventListener('click', pauseGame);
$('resumeBtn').addEventListener('click', resumeGame);
$('quitBtn').addEventListener('click', () => { if (G && G.state === 'pause') endRun(); });
for (const n of ['run','learning','shop','custom','achievements','guide','settings','stats']) if ($('tab-' + n)) $('tab-' + n).addEventListener('click', () => setView(n));
$('difficulty').addEventListener('change', () => { SAVE.difficulty = $('difficulty').value; refreshHub(); persist(); });
$('subject').addEventListener('change', () => { SAVE.subject = $('subject').value; SAVE.topic = 'All topics'; persist(); refreshHub(); });
$('topic').addEventListener('change', () => { SAVE.topic = $('topic').value; persist(); });
$('mode').addEventListener('change', () => { SAVE.mode = $('mode').value; persist(); });
$('newSubjectBtn').addEventListener('click', () => {
  $('newSubjectForm').hidden = false; $('newSubjectName').value = ''; $('newSubjectDesc').value = ''; $('newSubjectMsg').textContent = '';
  $('newSubjectName').focus();
});
$('cancelSubject').addEventListener('click', () => { $('newSubjectForm').hidden = true; });
$('createSubject').addEventListener('click', () => {
  const name = $('newSubjectName').value.trim();
  if (!name) { $('newSubjectMsg').textContent = 'Give your subject a name first.'; return; }
  const id = 'custom-' + Date.now();
  SAVE.customSubjects.push({ id, name: name.slice(0, 40), description: $('newSubjectDesc').value.trim().slice(0, 120), topics: [], questions: [] });
  SAVE.subject = id; SAVE.topic = 'All topics';
  persist(); $('newSubjectForm').hidden = true; refreshHub(); renderCustomSubjects();
  openCustomEditor(SAVE.customSubjects[SAVE.customSubjects.length - 1]);
});
$('saveCustomQuestion').addEventListener('click', () => {
  const subject = SAVE.customSubjects.find(s => s.id === editingCustomSubject);
  const question = $('customQuestion').value.trim();
  const answers = [$('customAnswerA').value.trim(), $('customAnswerB').value.trim(), $('customAnswerC').value.trim()];
  if (!subject || !question || answers.some(a => !a)) { alert('Add a question and all three answers.'); return; }
  const record = { question, answers, correct: Number($('customCorrect').value), topic: $('customTopic').value.trim() || 'All topics', difficulty: $('customDifficulty').value, explanation: $('customExplanation').value.trim() };
  if (editingCustomQuestion !== null) subject.questions[editingCustomQuestion] = record; else subject.questions.push(record);
  persist(); $('customEditor').hidden = true; renderCustomSubjects(); refreshHub();
});
$('cancelCustomQuestion').addEventListener('click', () => { $('customEditor').hidden = true; });
$('exportSubjectsBtn').addEventListener('click', () => {
  const blob = new Blob([JSON.stringify(SAVE.customSubjects, null, 2)], { type:'application/json' });
  const url = URL.createObjectURL(blob), link = document.createElement('a'); link.href = url; link.download = 'quiz-dash-custom-subjects.json'; link.click(); URL.revokeObjectURL(url);
});
$('importSubjectsBtn').addEventListener('click', () => $('importSubjectsFile').click());
$('importSubjectsFile').addEventListener('change', async () => {
  const file = $('importSubjectsFile').files[0]; if (!file) return;
  try {
    const data = JSON.parse(await file.text());
    if (!Array.isArray(data)) throw new Error('Invalid backup');
    let imported = 0;
    for (const subject of data) {
      if (!subject || typeof subject.name !== 'string' || !Array.isArray(subject.questions)) continue;
      const questions = subject.questions.filter(q => q && typeof q.question === 'string' && Array.isArray(q.answers) && q.answers.length === 3 && Number.isInteger(q.correct));
      SAVE.customSubjects.push({ id: 'custom-' + Date.now() + '-' + imported, name: subject.name, description: subject.description || '', topics: Array.isArray(subject.topics) ? subject.topics : [], questions });
      imported++;
    }
    persist(); refreshHub(); renderCustomSubjects(); alert(imported + ' subject(s) imported.');
  } catch (error) { alert('Could not import: ' + error.message); }
});
$('musicVolume').addEventListener('input', () => { SAVE.settings.musicVolume = Number($('musicVolume').value); persist(); });
$('sfxVolume').addEventListener('input', () => { SAVE.settings.sfxVolume = Number($('sfxVolume').value); persist(); });
$('musicEnabled').addEventListener('change', () => {
  SAVE.settings.music = $('musicEnabled').checked; persist();
  if (SAVE.settings.music) activateAudio(); else stopMusic();
});
$('sfxEnabled').addEventListener('change', () => { SAVE.settings.sfx = $('sfxEnabled').checked; persist(); });
$('shakeEnabled').addEventListener('change', () => { SAVE.settings.shake = $('shakeEnabled').checked; persist(); });
$('reducedMotion').addEventListener('change', () => {
  SAVE.settings.reducedMotion = $('reducedMotion').checked; persist();
  document.documentElement.classList.toggle('reduced-motion', SAVE.settings.reducedMotion);
});
document.addEventListener('visibilitychange', () => { if (document.hidden) pauseGame(); });
window.addEventListener('keydown', e => {
  const k = e.key.toLowerCase();
  if (!$('tutorial').hidden) {
    if (k === 'tab') {
      const buttons = Array.from($('tutorial').querySelectorAll('button:not(:disabled)'));
      const first = buttons[0], last = buttons[buttons.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      return;
    }
    if (k === 'enter' || k === ' ' || k === 'arrowright') { e.preventDefault(); advanceTutorial(1); }
    else if (k === 'arrowleft') { e.preventDefault(); advanceTutorial(-1); }
    else if (k === 'escape') { e.preventDefault(); finishTutorial(); }
    return;
  }
  if (G && !$('game').hidden && (k === 'p' || k === 'escape')) { e.preventDefault(); if (G.state === 'pause') resumeGame(); else pauseGame(); return; }
  if (!playing()) return;
  if (k === 'arrowleft' || k === 'a') { e.preventDefault(); goLeft(); }
  else if (k === 'arrowright' || k === 'd') { e.preventDefault(); goRight(); }
  else if (k === 'arrowup' || k === 'w' || k === ' ') { e.preventDefault(); jump(); }
  else if (k === 'arrowdown' || k === 's') { e.preventDefault(); slide(); }
});
let sw = null;
cv.addEventListener('pointerdown', e => { sw = { x: e.clientX, y: e.clientY, used: false }; try { cv.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ } });
cv.addEventListener('pointermove', e => {
  if (!sw || sw.used) return;
  const dx = e.clientX - sw.x, dy = e.clientY - sw.y;
  if (Math.max(Math.abs(dx), Math.abs(dy)) < 26) return;
  sw.used = true;
  if (Math.abs(dx) > Math.abs(dy)) { if (dx > 0) goRight(); else goLeft(); } else { if (dy < 0) jump(); else slide(); }
});
['pointerup', 'pointercancel'].forEach(n => cv.addEventListener(n, () => { sw = null; }));

renderGuide();
document.documentElement.classList.toggle('reduced-motion', SAVE.settings.reducedMotion);
if ('serviceWorker' in navigator) window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
showMenu();
})();
