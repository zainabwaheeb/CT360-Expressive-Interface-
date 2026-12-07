// ELEMENTS 
const computer = document.getElementById('computer');
const monitor = document.getElementById('monitor');
const screen = document.getElementById('screen');
const bootText = document.getElementById('boot-text');
const bootFill = document.getElementById('boot-fill');
const desk = document.getElementById('desk');
const form = document.getElementById('search-form');
const input = document.getElementById('search-input');
const randomBtn = document.getElementById('random-btn');
const historyList = document.getElementById('history-list');
const winCountBox = document.getElementById('wincount');
const stabilityBox = document.getElementById('stability');
const clockBox = document.getElementById('clock');
const pathBox = document.getElementById('path');
const statusBox = document.getElementById('status');
const escapeBtn = document.getElementById('escape-btn');
const restartBtn = document.getElementById('restart-btn');
const glitchCanvas = document.getElementById('glitch');
const g = glitchCanvas.getContext('2d');
const hackLog = document.getElementById('hack-log');

const API = 'https://en.wikipedia.org/w/api.php';

// VARIABLES
let state = 'off';        // off, boot, desktop, browsing, chaos, crash
let visited = [];         // every article title the user opened
let firstSearch = '';     // what they type first
let zTop = 10;            
let closingAll = false;   // true while the ESCAPE button is closing everything
let fakeMinutes = 21 * 60; // fake clock starts at 9:00P
let chaosClicks = 0;      // how many times they clicked while in chaos (5 = meltdown)
let melting = false;      // true once the meltdown starts, freezes everything else
let popupTick = 0;        // popup timer
let shakeTimer = null;   
let causeOfDeath = 'you got hacked'; // displayed on crash screen

//  STATES 
function setState(name) {
  state = name;
  screen.dataset.state = name;
}

//  SCREEN SHAKE 
function shake(ms, big) {
  monitor.classList.remove('jolt', 'quake');
  void monitor.offsetWidth;           // restarts the animation
  monitor.classList.add(big ? 'quake' : 'jolt');
  clearTimeout(shakeTimer);
  shakeTimer = setTimeout(function () {
    monitor.classList.remove('jolt', 'quake');
  }, ms);
}

//  STATE 1 -> 2: TURN THE COMPUTER ON 
computer.addEventListener('click', function () {
  if (state !== 'off') return;
  startAudio();   // browsers need a click before sound is allowed
  sfxOn();
  computer.classList.add('on');   // CSS makes the monitor grow
  setState('boot');
  runBoot();
});

//  STATE 2: BOOT SCREEN
function runBoot() {
  const lines = [
    'RABBIT HOLE 99  (c) 1999',
    'checking memory...... OK',
    'loading curiosity.dll......',
    'connecting to the web......',
    'no plan found. continuing anyway.'
  ];
  let i = 0;
  const timer = setInterval(function () {
    if (i < lines.length) {
      bootText.innerHTML += lines[i] + '<br>';
      sfxBoot(i);
      i++;
      bootFill.style.width = (i / lines.length * 100) + '%';
    } else {
      clearInterval(timer);
      setTimeout(function () {
        setState('desktop');
        input.focus();
      }, 600);
    }
  }, 500);
}

//  SEARCH 
form.addEventListener('submit', function (e) {
  e.preventDefault();
  const q = input.value.trim();
  if (q === '') return;
  openWindow(q, false, null);
  input.value = '';
});

// the ? button gets a random article from wikipedia
randomBtn.addEventListener('click', async function () {
  try {
    const res = await fetch(API + '?action=query&list=random&rnnamespace=0&rnlimit=1&format=json&origin=*');
    const data = await res.json();
    openWindow(data.query.random[0].title, true, null);
  } catch (err) {
    spawnPopup('NO INTERNET. TRY AGAIN.');
  }
});

// menu bar + back/forward/refresh buttons just make a joke popup
document.querySelectorAll('.menu-item, .nav-btn').forEach(function (b) {
  b.addEventListener('click', function () { spawnPopup(b.dataset.msg); });
});

//  OPEN A WINDOW 
// query = what to look up, exactTitle = true if it is already a real article title
function openWindow(query, exactTitle, parentWin) {
  if (closingAll || melting) return;
  if (countWindows() >= 25) {
    spawnPopup('MEMORY FULL. PLEASE PRESS ESCAPE.');
    return;
  }
  const win = document.createElement('div');
  win.className = 'frame win';
  win.innerHTML =
    '<div class="titlebar"><span class="win-title">loading...</span><button class="x">X</button></div>' +
    '<div class="win-body"><p class="loading">loading from the internet...</p></div>';
  desk.appendChild(win);
  sfxOpen();
  placeWindow(win, parentWin);
  bringToFront(win);
  makeDraggable(win, win.querySelector('.titlebar'));
  win.addEventListener('pointerdown', function () { bringToFront(win); });
  win.querySelector('.x').addEventListener('click', function () { closeWindow(win); });
  updateDesk();
  loadArticle(query, exactTitle, win);
}

function closeWindow(win) {
  win.classList.add('closing');
  setTimeout(function () {
    win.remove();
    updateDesk();
  }, 150);
}

// new windows appear near the one you clicked from (or randomly if you searched)
function placeWindow(win, parentWin) {
  const maxLeft = Math.max(0, desk.clientWidth - win.offsetWidth);
  const maxTop = Math.max(0, desk.clientHeight - win.offsetHeight);
  let left, top;
  if (parentWin) {
    left = parentWin.offsetLeft + Math.random() * 100 - 30;
    top = parentWin.offsetTop + 30 + Math.random() * 50;
  } else {
    left = maxLeft * (0.1 + Math.random() * 0.6);
    top = maxTop * Math.random();
  }
  win.style.left = Math.min(Math.max(0, left), maxLeft) + 'px';
  win.style.top = Math.min(Math.max(0, top), maxTop) + 'px';
}

function bringToFront(el) {
  zTop++;
  el.style.zIndex = zTop;
}

function countWindows() {
  return desk.querySelectorAll('.win:not(.closing)').length;
}

//  WIKIPEDIA API 
async function loadArticle(query, exactTitle, win) {
  const body = win.querySelector('.win-body');
  const titleEl = win.querySelector('.win-title');
  try {
    let title = query;

    // step 1: if the user typed a topic, search for the closest article
    if (!exactTitle) {
      const sRes = await fetch(API + '?action=query&list=search&srsearch=' + encodeURIComponent(query) + '&srlimit=1&format=json&origin=*');
      const sData = await sRes.json();
      if (sData.query.search.length === 0) {
        titleEl.textContent = 'ERROR 404';
        body.textContent = 'the internet has nothing on that. try a weirder word.';
        return;
      }
      title = sData.query.search[0].title;
    }

    // step 2: get the first section of the article (comes back as html)
    const res = await fetch(API + '?action=parse&page=' + encodeURIComponent(title) + '&prop=text&section=0&redirects=1&disableeditsection=1&format=json&formatversion=2&origin=*');
    const data = await res.json();
    if (data.error) {
      titleEl.textContent = 'ERROR 404';
      body.textContent = 'this page does not exist anymore.';
      return;
    }
    const realTitle = data.parse.title;
    titleEl.textContent = realTitle;

    // step 3: keep only the first 2 paragraphs and turn the links into clickable words
    const doc = new DOMParser().parseFromString(data.parse.text, 'text/html');
    const paragraphs = doc.querySelectorAll('.mw-parser-output > p');
    let html = '';
    let count = 0;
    paragraphs.forEach(function (p) {
      if (count >= 2 || p.textContent.trim().length < 40) return;
      p.querySelectorAll('sup, style').forEach(function (el) { el.remove() });
      p.querySelectorAll('a').forEach(function (a) {
        const href = a.getAttribute('href') || '';
        // only normal article links, no files / categories / sections
        if (href.startsWith('/wiki/') && !href.includes(':') && !href.includes('#')) {
          a.className = 'wlink';
          a.dataset.title = decodeURIComponent(href.replace('/wiki/', '')).replace(/_/g, ' ');
          a.setAttribute('href', '#');
          a.removeAttribute('title');
        } else {
          a.replaceWith(a.textContent);
        }
      });
      html += '<p>' + p.innerHTML + '</p>';
      count++;
    });
    if (html === '') html = '<p>this page is just a list or a picture. click something else.</p>';

    // step 4: try to get a small picture (it is ok if there is none)
    let imgHtml = '';
    try {
      const iRes = await fetch(API + '?action=query&prop=pageimages&piprop=thumbnail&pithumbsize=150&titles=' + encodeURIComponent(realTitle) + '&format=json&formatversion=2&origin=*');
      const iData = await iRes.json();
      const page = iData.query.pages[0];
      if (page.thumbnail) imgHtml = '<img class="thumb" src="' + page.thumbnail.source + '" alt="">';
    } catch (err) { /* no picture, no problem */ }

    body.innerHTML = imgHtml + html + '<p class="source">text from wikipedia.org (CC BY-SA)</p>';
    addHistory(realTitle);
    if (firstSearch === '') firstSearch = query;

  } catch (err) {
    titleEl.textContent = 'ERROR';
    body.textContent = 'could not reach the internet. check your wifi and close this window.';
  }
}

//  CLICKS ON THE DESK 
// clicking a blue word opens a NEW window (this is the main navigation)
// every click on the desk also counts toward the meltdown if we are in chaos
desk.addEventListener('click', function (e) {
  const link = e.target.closest('.wlink');
  if (link) {
    e.preventDefault();
    openWindow(link.dataset.title, true, link.closest('.win'));
  }
  countChaosClick(e);
});

//  HISTORY SIDEBAR 
function addHistory(title) {
  visited.push(title);
  const li = document.createElement('li');
  li.textContent = title;
  li.addEventListener('click', function () { openWindow(title, true, null); }); // clicking history opens it again
  historyList.prepend(li);
}

//  DRAG WINDOWS
function makeDraggable(el, handle) {
  handle.addEventListener('pointerdown', function (e) {
    if (e.target.closest('button')) return;
    const startX = e.clientX;
    const startY = e.clientY;
    const startLeft = el.offsetLeft;
    const startTop = el.offsetTop;
    handle.setPointerCapture(e.pointerId);
    function move(ev) {
      el.style.left = (startLeft + ev.clientX - startX) + 'px';
      el.style.top = (startTop + ev.clientY - startY) + 'px';
    }
    function up() {
      handle.removeEventListener('pointermove', move);
      handle.removeEventListener('pointerup', up);
    }
    handle.addEventListener('pointermove', move);
    handle.addEventListener('pointerup', up);
  });
}

//  THE DESKTOP GETS MORE CLUTTERED 
// this runs every time a window opens or closes
function updateDesk() {
  if (closingAll || melting || state === 'off' || state === 'boot' || state === 'crash') return;
  const n = countWindows();
  const wasChaos = (state === 'chaos');

  // level 0 = empty, 1 = a few, 2 = busy, 3 = chaos (css uses this)
  let level = 0;
  if (n >= 1) level = 1;
  if (n >= 4) level = 2;
  if (n >= 8) level = 3;
  screen.dataset.level = level;
  setDrone(level);   // the hum gets louder with the clutter

  winCountBox.textContent = 'WIN: ' + n;
  if (n === 0) {
    setState('desktop');
    pathBox.textContent = '>> RABBIT HOLE >> HOME';
    statusBox.textContent = 'FRESH START. SAME INTERNET.';
  } else if (n >= 8) {
    setState('chaos');
    pathBox.textContent = '>> RABBIT HOLE >> WHERE AM I';
    statusBox.textContent = 'ERROR: TOO MANY TABS. DO NOT CLICK.';
    if (!wasChaos) chaosBurst();   // first time chaos starts: alerts everywhere
  } else {
    setState('browsing');
    pathBox.textContent = '>> RABBIT HOLE >> BROWSING';
    statusBox.textContent = n + ' TAB(S) OPEN. JUST ONE MORE.';
  }
}

// fake clock: time moves faster when more windows are open
setInterval(function () {
  fakeMinutes += 1 + countWindows() * 2;
  const h = Math.floor(fakeMinutes / 60) % 24;
  const m = fakeMinutes % 60;
  const h12 = h % 12 === 0 ? 12 : h % 12;
  clockBox.textContent = '1999.11.05 ' + h12 + ':' + String(m).padStart(2, '0') + (h >= 12 ? 'P' : 'A');
}, 1000);

//  POPUPS RANDOM
function randomPopupText() {
  const last = visited[visited.length - 1] || 'this';
  const options = [
    'CONGRATULATIONS! YOU ARE READER #1,000,000 OF ' + last.toUpperCase() + '!!',
    'YOU CAME HERE TO LOOK UP "' + firstSearch.toUpperCase() + '". REMEMBER?',
    'HAVE YOU TRIED CLOSING SOME WINDOWS? (YOU WONT)',
    'YOU HAVE ' + countWindows() + ' WINDOWS OPEN. WHY?',
    'JUST ONE MORE LINK. THEN YOU STOP.',
    'YOUR CURIOSITY.EXE IS 98% FULL'
  ];
  // extra scary ones only in chaos
  if (state === 'chaos') {
    options.push(
      'WARNING: VIRUS DETECTED',
      'TOO MANY TABS. TOO MANY TABS.',
      'THIS PC HAS PERFORMED AN ILLEGAL OPERATION',
      'PLEASE STOP CLICKING.',
      'SYSTEM STABILITY LOW',
      'RABBIT HOLE HAS STOPPED RESPONDING'
    );
  }
  return options[Math.floor(Math.random() * options.length)];
}

function spawnPopup(text) {
  if (melting || closingAll) return;
  const p = document.createElement('div');
  p.className = 'frame popup';
  if (state === 'chaos' && Math.random() < 0.5) p.classList.add('red');
  p.innerHTML = '<div class="titlebar"><span class="win-title">!!! NEW MESSAGE !!!</span><button class="x">X</button></div><div class="win-body"></div>';
  p.querySelector('.win-body').textContent = text;
  desk.appendChild(p);
  sfxPopup();
  placeWindow(p, null);
  bringToFront(p);
  makeDraggable(p, p.querySelector('.titlebar'));
  if (state === 'chaos') shake(250);   // every alert in chaos jolts the screen

  // some popups have a fake close button: it only works the second time
  const tricky = Math.random() < (state === 'chaos' ? 0.6 : 0.4);
  p.querySelector('.x').addEventListener('click', function () {
    if (tricky && !p.dataset.tried) {
      p.dataset.tried = 'yes';
      p.querySelector('.win-body').textContent = 'NICE TRY. CLICK AGAIN.';
      placeWindow(p, null);
    } else {
      p.remove();
    }
  });
}

// when chaos starts a bunch of alerts come out of nowhere at once
function chaosBurst() {
  shake(900, true);
  for (let i = 0; i < 5; i++) {
    setTimeout(function () { spawnPopup(randomPopupText()); }, i * 220);
  }
}

// popup timer: a few in browsing, more in the chaotic part 
setInterval(function () {
  if (closingAll || melting) return;
  popupTick++;
  const popups = desk.querySelectorAll('.popup').length;
  if (state === 'chaos') {
    if (popups < 14) {
      spawnPopup(randomPopupText());
      if (Math.random() < 0.5) spawnPopup(randomPopupText());
    }
  } else if (state === 'browsing' && countWindows() >= 4 && popupTick % 4 === 0 && popups < 5) {
    spawnPopup(randomPopupText());
  }
}, 1000);

//  CHAOS CLICK COUNTER 
// 5 clicks while in chaos and the computer dies
function countChaosClick(e) {
  if (state !== 'chaos' || melting) return;
  chaosClicks++;
  updateStability();
  shake(300);
  sfxClick();
  if (chaosClicks >= 5) startMeltdown();
}

function updateStability() {
  const left = Math.max(0, 100 - chaosClicks * 20);
  stabilityBox.textContent = chaosClicks === 0 ? 'SYS: OK' : 'SYS: ' + left + '%';
  stabilityBox.classList.toggle('danger', chaosClicks >= 3);
}

//  THE MELTDOWN
// 5 clicks in chaos = the hacked screen, then shutdown
function startMeltdown() {
  melting = true;
  screen.dataset.meltdown = 'hack';   
  shake(4000, true);
  runHack();
}

// the hacked screen: red "you've been hacked" with a fake log
function runHack() {
  const lines = ['!!! UNAUTHORIZED ACCESS !!!', 'copying your browsing history...'];
  visited.slice(-6).forEach(function (t) { lines.push('uploading: ' + t + ' ... done'); });
  lines.push('you opened ' + visited.length + ' pages. we know.');
  lines.push('deleting curiosity.dll ...');
  hackLog.textContent = '';
  let i = 0;
  const timer = setInterval(function () {
    if (i < lines.length) {
      hackLog.textContent += lines[i] + '\n';   
      sfxAlarm();
      i++;
    } else {
      clearInterval(timer);
      setTimeout(shutDown, 1200);
    }
  }, 450);
}

// the hacked screen ends here: the screen squishes to a line, then the crash screen
function shutDown() {
  sfxShutdown();
  screen.classList.add('shutdown');
  setTimeout(function () { showCrashScreen(causeOfDeath); }, 900);
}

//  STATE 6: CRASH SCREEN 
function showCrashScreen(cause) {
  desk.querySelectorAll('.frame').forEach(function (w) { w.remove(); });
  document.getElementById('crash-first').textContent = firstSearch || '...';
  document.getElementById('crash-count').textContent = visited.length;
  document.getElementById('crash-cause').textContent = cause;
  document.getElementById('crash-path').textContent = visited.join(' > ');
  screen.dataset.meltdown = '';
  screen.dataset.level = 0;
  screen.classList.remove('shutdown');
  monitor.classList.remove('jolt', 'quake');
  setState('crash');
}

//  ESCAPE BUTTON: CLOSE EVERYTHINg
escapeBtn.addEventListener('click', function () {
  if (melting) return;
  closingAll = true;
  const all = desk.querySelectorAll('.frame');
  // close the windows one by one
  all.forEach(function (w, i) {
    setTimeout(function () {
      w.classList.add('closing');
      setTimeout(function () { w.remove(); }, 150);
    }, i * 90);
  });
  // then show the crash screen
  setTimeout(function () {
    showCrashScreen('you escaped (barely)');
  }, all.length * 90 + 400);
});

//  STATE 6 -> 3: RESTART 
restartBtn.addEventListener('click', function () {
  sfxOn();
  visited = [];
  firstSearch = '';
  chaosClicks = 0;
  melting = false;
  historyList.innerHTML = '';
  desk.querySelectorAll('.frame').forEach(function (w) { w.remove(); });
  closingAll = false;
  updateStability();
  winCountBox.textContent = 'WIN: 0';
  setState('desktop');
  updateDesk();
  input.focus();
});

//  PIXEL GLITCH BLOCKS 
// more windows leads to more glitch boxes
const glitchColors = ['#ff9f43', '#f45db0', '#7c3fd0', '#ffd86b', '#2a1a5e', '#5fe0d0', '#ffffff'];
let blocks = [];

function randomColor() {
  return glitchColors[Math.floor(Math.random() * glitchColors.length)];
}

function makeBlock() {
  const cells = [];
  for (let i = 0; i < 16; i++) cells.push(randomColor());   // 4x4 mini pixels
  return {
    x: Math.random() * glitchCanvas.width,
    y: Math.random() * glitchCanvas.height,
    size: 5 + Math.floor(Math.random() * 4) * 3,
    angle: (Math.random() - 0.5) * 0.4,
    cells: cells
  };
}

function glitchLoop() {
  // keep the canvas the same size as the screen
  if (glitchCanvas.width !== glitchCanvas.clientWidth || glitchCanvas.height !== glitchCanvas.clientHeight) {
    glitchCanvas.width = glitchCanvas.clientWidth;
    glitchCanvas.height = glitchCanvas.clientHeight;
  }
  g.clearRect(0, 0, glitchCanvas.width, glitchCanvas.height);

  const level = Number(screen.dataset.level);
  let target = 0;
  if (level === 2) target = 6;
  if (level === 3) target = 34;
  while (blocks.length < target) blocks.push(makeBlock());
  while (blocks.length > target) blocks.pop();

  blocks.forEach(function (b) {
    if (Math.random() < 0.03) { b.x += Math.random() * 40 - 20; b.y += Math.random() * 40 - 20; } 
    if (Math.random() < 0.1) b.cells[Math.floor(Math.random() * 16)] = randomColor();           
    if (Math.random() < 0.05) return;                                                              

    g.save();
    g.translate(b.x, b.y);
    g.rotate(b.angle);
    for (let i = 0; i < 16; i++) {
      g.fillStyle = b.cells[i];
      g.fillRect((i % 4) * b.size, Math.floor(i / 4) * b.size, b.size, b.size);
    }
    g.restore();
  });
  requestAnimationFrame(glitchLoop);
}
glitchLoop();

//  AUDIO 
let audioCtx = null;   
let muted = false;
let drone = null;      // the low humming sound that gets scarier
let droneGain = null;

function startAudio() {
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  if (audioCtx.state === 'suspended') audioCtx.resume();
}

function beep(freq, dur, type, vol, slideTo) {
  if (!audioCtx || muted) return;
  const t = audioCtx.currentTime;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = type || 'square';
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.linearRampToValueAtTime(slideTo, t + dur);
  gain.gain.setValueAtTime(vol || 0.06, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + dur);   // fades out
  osc.connect(gain);
  gain.connect(audioCtx.destination);
  osc.start();
  osc.stop(t + dur);
}

// static / crunch sound (random numbers = noise)
function noise(dur, vol) {
  if (!audioCtx || muted) return;
  const len = audioCtx.sampleRate * dur;
  const buf = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = audioCtx.createBufferSource();
  const gain = audioCtx.createGain();
  gain.gain.value = vol;
  src.buffer = buf;
  src.connect(gain);
  gain.connect(audioCtx.destination);
  src.start();
}

// the hum: louder and lower the more cluttered it gets
function setDrone(level) {
  if (!audioCtx || muted) return;
  if (!drone) {
    drone = audioCtx.createOscillator();
    droneGain = audioCtx.createGain();
    drone.type = 'sawtooth';
    droneGain.gain.value = 0;
    drone.connect(droneGain);
    droneGain.connect(audioCtx.destination);
    drone.start();
  }
  drone.frequency.setTargetAtTime(50 + level * 25, audioCtx.currentTime, 0.3);
  droneGain.gain.setTargetAtTime(level * 0.02, audioCtx.currentTime, 0.3);
}

// the sound effects
function sfxOn()       { beep(110, 0.5, 'sawtooth', 0.1, 440); }
function sfxBoot(i)    { beep(500 + i * 120, 0.08, 'square', 0.05); }
function sfxOpen()     { beep(500, 0.1, 'square', 0.05, 900); }
function sfxPopup()    { beep(300, 0.18, 'square', 0.08, 150); }
function sfxClick()    { noise(0.15, 0.15); beep(90, 0.15, 'sawtooth', 0.1); }
function sfxAlarm()    { beep(880, 0.15, 'square', 0.08); setTimeout(function () { beep(660, 0.15, 'square', 0.08); }, 160); }
function sfxShutdown() { setDrone(0); beep(400, 0.9, 'sawtooth', 0.1, 40); }

// mute button
document.getElementById('mute-btn').addEventListener('click', function () {
  muted = !muted;
  this.textContent = muted ? 'SND: OFF' : 'SND: ON';
  if (droneGain) droneGain.gain.value = 0;   // silence the hum right away
});