import { World } from './world.js';
import { UI } from './ui.js';
import { AudioEngine } from './audio.js';
import {
  t,
  getLang,
  starsText,
  groupNumber,
  GAME_URL,
} from './i18n.js';

const ROUND_TIME = 90;
const TOTAL_PETS = 14;
const WISH_MAX = 5;
const AURORA_TIME = 8;
const COMBO_WINDOW = 2600;
const BEST_KEY = 'xmas-wish-best-v2';
const BEST_STARS_KEY = 'xmas-wish-best-stars-v2';

const PET_BASE = { normal: 100, gold: 200, frost: 150 };

const canvas = document.getElementById('scene');
const ui = new UI();
const audio = new AudioEngine();

const state = {
  mode: 'title', // title | playing | finale | end
  score: 0,
  bestCombo: 1,
  combo: 1,
  lastCollect: 0,
  collected: 0,
  timeLeft: ROUND_TIME,
  playTime: 0,
  pendingSpawns: [],
  wish: 0,
  wishReadyAnnounced: false,
  auroraActive: false,
  auroraUntil: 0,
  usedAurora: false,
  comboCelebrated: false,
};

let world;
let last = performance.now();
let lastResult = null;
let fatal = false;

function readBest() {
  const v = parseInt(localStorage.getItem(BEST_KEY) || '0', 10);
  return Number.isFinite(v) ? v : 0;
}

function readBestStars() {
  const v = parseInt(localStorage.getItem(BEST_STARS_KEY) || '0', 10);
  return Number.isFinite(v) ? Math.min(3, Math.max(0, v)) : 0;
}

function writeBest(v) {
  localStorage.setItem(BEST_KEY, String(v));
}

function writeBestStars(v) {
  localStorage.setItem(BEST_STARS_KEY, String(v));
}

function pointToNdc(e) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((e.clientX - rect.left) / rect.width) * 2 - 1,
    y: -((e.clientY - rect.top) / rect.height) * 2 + 1,
  };
}

function isAurora() {
  return state.auroraActive;
}

/* ---------------- fatal fallback ---------------- */

function showFatal(detail) {
  if (fatal) return;
  fatal = true;
  const panel = document.getElementById('fatal');
  const pre = document.getElementById('fatalDetail');
  if (pre) pre.textContent = detail || '';
  if (panel) panel.classList.remove('hidden');
  ui.hideLoader();
}

document.getElementById('fatalRestart').addEventListener('click', () => {
  window.location.reload();
});

canvas.addEventListener('webglcontextlost', (e) => {
  e.preventDefault();
  showFatal(t('contextLostDetail'));
});

/* ---------------- share ---------------- */

function wrapLines(ctx, text, maxWidth) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(next).width > maxWidth) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function drawShareCard(result) {
  const W = 1080;
  const H = 1350;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');
  if (!ctx) return Promise.resolve(null);

  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#0a1425');
  bg.addColorStop(0.55, '#05070f');
  bg.addColorStop(1, '#101b2f');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // deterministic star field from this round's real numbers
  let seed = (result.score + result.pets * 97 + result.stars * 311 + 13) % 2147483647;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (let i = 0; i < 190; i++) {
    const x = rnd() * W;
    const y = rnd() * H;
    const r = 0.7 + rnd() * 2.2;
    ctx.fillStyle = `rgba(246,238,218,${0.16 + rnd() * 0.6})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const glow = ctx.createRadialGradient(W / 2, 430, 40, W / 2, 430, 620);
  glow.addColorStop(0, 'rgba(243,209,138,0.16)');
  glow.addColorStop(0.55, 'rgba(121,224,192,0.05)');
  glow.addColorStop(1, 'rgba(5,7,15,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#f3d18a';
  ctx.font = '500 30px "Cormorant Garamond", Georgia, serif';
  ctx.fillText(t('shareCardTop'), W / 2, 150);

  ctx.fillStyle = '#f6eeda';
  ctx.font = '600 96px "Cormorant Garamond", Georgia, serif';
  const title = t('shareCardTitle', { n: result.pets });
  const titleLines = wrapLines(ctx, title, 920);
  let baseline = 410;
  for (const line of titleLines) {
    ctx.fillText(line, W / 2, baseline);
    baseline += 108;
  }
  const titleBottom = baseline - 108;

  ctx.fillStyle = '#f3d18a';
  ctx.font = '500 84px Georgia, serif';
  const starsBaseline = titleBottom + 106;
  ctx.fillText(starsText(result.stars), W / 2, starsBaseline);

  ctx.fillStyle = 'rgba(246,238,218,0.82)';
  ctx.font = '400 42px "Cormorant Garamond", Georgia, serif';
  const data = t('shareCardData', {
    score: groupNumber(result.score),
    stars: starsText(result.stars),
  });
  let dataBaseline = starsBaseline + 92;
  for (const line of wrapLines(ctx, data, 900)) {
    ctx.fillText(line, W / 2, dataBaseline);
    dataBaseline += 66;
  }

  // little tree motif, kept below the copy so nothing overlaps
  const treeTop = Math.max(dataBaseline + 20, 900);
  ctx.strokeStyle = 'rgba(243,209,138,0.28)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 3; i++) {
    const baseY = treeTop + 48 + i * 54;
    const half = 64 + i * 42;
    ctx.beginPath();
    ctx.moveTo(W / 2, baseY - 52);
    ctx.lineTo(W / 2 - half, baseY);
    ctx.lineTo(W / 2 + half, baseY);
    ctx.closePath();
    ctx.stroke();
  }

  ctx.strokeStyle = 'rgba(246,238,218,0.16)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(W / 2 - 300, H - 280);
  ctx.lineTo(W / 2 + 300, H - 280);
  ctx.stroke();

  ctx.fillStyle = '#ffe6b0';
  ctx.font = '500 38px "Cormorant Garamond", Georgia, serif';
  ctx.fillText(t('shareCardFooter'), W / 2, H - 210);

  ctx.fillStyle = 'rgba(246,238,218,0.64)';
  ctx.font = '400 30px "Cormorant Garamond", Georgia, serif';
  ctx.fillText(GAME_URL, W / 2, H - 140);

  ctx.fillStyle = 'rgba(246,238,218,0.44)';
  ctx.font = 'italic 400 28px "Cormorant Garamond", Georgia, serif';
  ctx.fillText('HealthPet Buddy', W / 2, H - 76);

  return new Promise((resolve) => {
    c.toBlob((blob) => {
      resolve(blob ? new File([blob], 'a-christmas-wish.png', { type: 'image/png' }) : null);
    }, 'image/png');
  });
}

function downloadFile(file) {
  try {
    const url = URL.createObjectURL(file);
    const a = document.createElement('a');
    a.href = url;
    a.download = file.name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    return true;
  } catch {
    return false;
  }
}

function copyText(text) {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    return navigator.clipboard.writeText(text).then(
      () => true,
      () => copyTextFallback(text)
    );
  }
  return Promise.resolve(copyTextFallback(text));
}

function copyTextFallback(text) {
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  } catch {
    return false;
  }
}

async function shareResult() {
  if (!lastResult) return;
  const text = t('shareText', {
    n: lastResult.pets,
    score: groupNumber(lastResult.score),
    stars: starsText(lastResult.stars),
    url: GAME_URL,
  });
  const file = await drawShareCard(lastResult);

  if (navigator.share) {
    try {
      const payload = { title: t('titleEn'), text };
      if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
        payload.files = [file];
      }
      await navigator.share(payload);
      ui.hideToast();
      return;
    } catch (err) {
      if (err && err.name === 'AbortError') return;
    }
  }

  // Fallback: save the card and copy the text + link.
  if (file) downloadFile(file);
  try {
    await copyText(text);
  } catch {
    /* clipboard is best-effort */
  }
  ui.toast(t('shareFail'), 4200);
}

/* ---------------- boot ---------------- */

async function boot() {
  world = new World(canvas);
  await world.init();
  window.__world = world;
  window.__game = state;
  window.__audio = audio;

  world.onPetPlaced = () => {
    if (state.mode === 'playing' && state.collected >= TOTAL_PETS) {
      setTimeout(() => {
        if (state.mode === 'playing') startFinale();
      }, 550);
    }
  };

  world.onCollectibleDone = (obj) => {
    if (state.mode !== 'playing') return;
    const delay = obj.kind === 'gift' ? 2.4 + Math.random() * 2.0 : 6.0 + Math.random() * 3.0;
    state.pendingSpawns.push({ kind: obj.kind, at: state.playTime + delay });
  };

  ui.hideLoader();
  ui.showTitle(readBest(), readBestStars());
  ui.setPets(0);
  ui.setTimer(ROUND_TIME, ROUND_TIME);

  state.mode = 'title';
  world.setMode('title');

  ui.onStart(() => {
    if (state.mode !== 'title') return;
    audio.init();
    ui.hideTitle();
    beginRound(false);
  });

  ui.onRestart(() => {
    if (state.mode !== 'end') return;
    audio.init();
    ui.hideEnd();
    beginRound(true);
  });

  ui.onShare(() => shareResult());

  ui.onWish(() => activateWish());

  const savedMuted = localStorage.getItem('xmas-wish-muted') === '1';
  audio.muted = savedMuted;
  ui.setMuted(savedMuted);
  ui.onMute(() => {
    audio.setMuted(!audio.muted);
    ui.setMuted(audio.muted);
    localStorage.setItem('xmas-wish-muted', audio.muted ? '1' : '0');
    if (!audio.ctx && !audio.muted) audio.init();
  });

  window.addEventListener('pointermove', (e) => {
    const n = pointToNdc(e);
    world.setPointer(n.x, n.y);
    if (state.mode === 'playing') {
      const hover = world.pick(n.x, n.y);
      world.setHover(hover);
      canvas.style.cursor = hover ? 'pointer' : 'default';
    } else {
      world.setHover(null);
    }
  });

  window.addEventListener('pointerdown', (e) => {
    if (state.mode !== 'playing') return;
    if (e.target !== canvas) return;
    const n = pointToNdc(e);
    const hit = world.pick(n.x, n.y);
    if (!hit) return;
    if (hit.kind === 'pet') collectPet(hit.ref);
    else collectTreat(hit.ref);
  });

  window.addEventListener('keydown', (e) => {
    if (e.key === ' ' && state.mode === 'playing') {
      e.preventDefault();
      activateWish();
      return;
    }
    if (e.key === 'Enter' || e.key === ' ') {
      if (e.target && e.target.closest && e.target.closest('button, a')) return;
      if (state.mode === 'title') {
        e.preventDefault();
        audio.init();
        ui.hideTitle();
        beginRound(false);
      } else if (state.mode === 'end') {
        e.preventDefault();
        audio.init();
        ui.hideEnd();
        beginRound(true);
      }
    }
  });

  requestAnimationFrame(loop);
}

/* ---------------- round flow ---------------- */

function beginRound(isReset) {
  state.mode = 'playing';
  state.score = 0;
  state.bestCombo = 1;
  state.combo = 1;
  state.lastCollect = 0;
  state.collected = 0;
  state.timeLeft = ROUND_TIME;
  state.playTime = 0;
  state.pendingSpawns.length = 0;
  state.wish = 0;
  state.wishReadyAnnounced = false;
  state.auroraActive = false;
  state.auroraUntil = 0;
  state.usedAurora = false;
  state.comboCelebrated = false;

  ui.setScore(0);
  ui.setCombo(1);
  ui.setPets(0);
  ui.setTimer(ROUND_TIME, ROUND_TIME);
  ui.setWish(0, false, false);
  ui.setAurora(false);
  ui.hideToast();
  ui.showHint(
    isReset ? t('hintRound') : t('hintFirst'),
    isReset ? 'hintRound' : 'hintFirst'
  );
  ui.showHud();

  world.setAurora(false);
  if (isReset) world.resetRound();
  else world.startRound();

  setTimeout(() => {
    if (state.mode === 'playing') ui.toast(t('toastGift'), 3800);
  }, 5200);
}

function addWish(n) {
  if (state.mode !== 'playing') return;
  state.wish = Math.min(WISH_MAX, state.wish + n);
  ui.setWish(state.wish, state.wish >= WISH_MAX && !state.auroraActive, state.auroraActive);
  if (state.wish >= WISH_MAX && !state.wishReadyAnnounced && !state.auroraActive) {
    state.wishReadyAnnounced = true;
    ui.toast(t('toastWishFull'), 3200);
    audio.tick();
  }
}

function collectPet(pet) {
  if (state.mode !== 'playing') return;

  // frozen pets take one click to break the ice
  if (pet.type === 'frost' && !pet.cracked) {
    if (!world.crackPet(pet)) return;
    state.lastCollect = performance.now();
    state.score += 25;
    ui.setScore(state.score);
    const p = world.getScreenPos(pet.pivot.position);
    if (p.visible) {
      ui.floatLabel(
        p.x,
        p.y - 18,
        getLang() === 'zh' ? '<span class="zh">破冰</span>+25' : t('floatCrack'),
        'frost'
      );
    }
    audio.crack();
    ui.toast(t('toastFrost'), 1800);
    return;
  }

  if (!world.collectPet(pet)) return;

  const now = performance.now();
  const inWindow = now - state.lastCollect < COMBO_WINDOW && state.collected > 0;
  if (inWindow) {
    state.combo = Math.min(5, state.combo + (isAurora() ? 2 : 1));
  } else {
    state.combo = isAurora() ? 2 : 1;
  }
  state.lastCollect = now;
  state.bestCombo = Math.max(state.bestCombo, state.combo);
  state.collected += 1;

  const base = PET_BASE[pet.type || 'normal'] || 100;
  const gain = base * state.combo + (isAurora() ? 100 : 0);
  state.score += gain;

  ui.setScore(state.score);
  ui.setCombo(state.combo);
  ui.setPets(state.collected);
  ui.hideHint();

  const p = world.getScreenPos(pet.pivot.position);
  if (p.visible) {
    if (getLang() === 'zh') {
      const suffix = pet.type === 'gold' ? ' ✦' : pet.type === 'frost' ? ' ❄' : '';
      ui.floatLabel(
        p.x,
        p.y - 18,
        `<span class="zh">${pet.def.name}${suffix}</span>+${gain}${pet.type === 'gold' ? '<span class="wish-tag">✦+1</span>' : ''}`,
        pet.type === 'gold' ? 'gold' : pet.type === 'frost' ? 'frost' : ''
      );
    } else {
      ui.floatLabel(
        p.x,
        p.y - 18,
        `+${gain}${pet.type === 'gold' ? ' <span class="wish-tag">✦+1</span>' : ''}`,
        pet.type === 'gold' ? 'gold' : pet.type === 'frost' ? 'frost' : ''
      );
    }
  }

  // the moment of maximum combo: a real gameplay reward plus a visible scatter
  if (state.combo >= 5 && !state.comboCelebrated) {
    state.comboCelebrated = true;
    state.score += 150;
    ui.setScore(state.score);
    addWish(1);
    const wp = pet.pivot.position.clone();
    world.burst(wp, [0xffd27a, 0xfff1d0, 0x9ff0d0, 0xff9d9d, 0xffffff], 120, {
      speed: 3.6,
      up: 1.4,
      gravity: 1.5,
      drag: 1.1,
      life: 1.7,
      size: 0.095,
    });
    world.ringScatter(wp, {
      radius: 0.3,
      thickness: 0.55,
      count: 150,
      speed: 4.4,
      up: 1.7,
      gravity: 1.0,
      drag: 1.2,
      life: 1.6,
      size: 0.085,
      colors: [0xffd27a, 0xfff1d0, 0x9ff0d0, 0xff9d9d, 0xffffff],
    });
    ui.milestone(
      getLang() === 'zh'
        ? '<span class="zh">MAX 连击 · 星屑散开</span>+150<span class="wish-tag">✦+1</span>'
        : 'MAX COMBO · stardust +150 <span class="wish-tag">✦ +1</span>'
    );
    ui.flash();
    audio.maxCombo();
  }

  if (pet.type === 'gold') {
    addWish(1);
    audio.gold();
  } else {
    audio.collect(state.collected);
  }

  if (state.collected >= TOTAL_PETS) {
    state.timeLeft = Math.max(state.timeLeft, 3);
  }
}

function collectTreat(obj) {
  if (state.mode !== 'playing') return;
  const p = world.getScreenPos(obj.group.position);
  state.lastCollect = performance.now();
  if (obj.kind === 'gift') {
    const gain = 50 * state.combo;
    state.score += gain;
    ui.setScore(state.score);
    if (p.visible) {
      ui.floatLabel(
        p.x,
        p.y - 10,
        getLang() === 'zh'
          ? `+${gain}<span class="wish-tag">✦+1</span>`
          : `+${gain} <span class="wish-tag">✦+1</span>`,
        'gift'
      );
    }
    audio.gift();
    addWish(1);
  } else {
    const gain = 30 * state.combo;
    state.score += gain;
    state.timeLeft = Math.min(130, state.timeLeft + 5);
    ui.setScore(state.score);
    ui.setTimer(state.timeLeft, ROUND_TIME);
    if (p.visible) {
      ui.floatLabel(
        p.x,
        p.y - 10,
        getLang() === 'zh'
          ? '+5s<span class="wish-tag">✦+2</span>'
          : '+5s <span class="wish-tag">✦+2</span>',
        'time'
      );
    }
    audio.stocking();
    addWish(2);
  }
  world.collectCollectible(obj);
}

function activateWish() {
  if (state.mode !== 'playing' || state.wish < WISH_MAX || state.auroraActive) return;
  state.wish = 0;
  state.auroraActive = true;
  state.usedAurora = true;
  state.auroraUntil = state.playTime + AURORA_TIME;
  state.wishReadyAnnounced = false;
  world.setAurora(true);
  ui.setAurora(true);
  ui.setWish(0, false, true);
  audio.aurora();
  ui.toast(t('toastAurora'), 3200);
}

function endAurora() {
  if (!state.auroraActive) return;
  state.auroraActive = false;
  world.setAurora(false);
  ui.setAurora(false);
  ui.setWish(state.wish, state.wish >= WISH_MAX, false);
  ui.toast(t('toastAuroraEnd'), 1800);
}

function startFinale() {
  state.mode = 'finale';
  endAurora();
  ui.hideToast();
  ui.setWish(0, false, false);
  const bonus = 500 + Math.round(state.timeLeft) * 15;
  state.score += bonus;
  ui.setScore(state.score);
  ui.floatLabel(
    window.innerWidth / 2,
    window.innerHeight * 0.42,
    getLang() === 'zh' ? `<span class="zh">星光加成</span>+${bonus}` : `+${bonus}`,
    'gift'
  );
  ui.hideHint();
  audio.finale();
  world.finale();

  setTimeout(() => {
    if (state.mode === 'finale') finishRound(true);
  }, 6800);
}

function timeoutRound() {
  state.mode = 'end';
  endAurora();
  ui.hideToast();
  ui.hideHint();
  ui.hideHud();
  world.setMode('title');
  finishRound(false);
}

function finishRound(success) {
  const best = readBest();
  const bestStars = readBestStars();

  let stars = 0;
  if (state.collected >= 10) stars = 1;
  if (state.collected >= TOTAL_PETS) stars = 2;
  if (state.collected >= TOTAL_PETS && success && state.score >= 9000) stars = 3;

  const isNewBest = state.score > best || stars > bestStars;
  if (state.score > best) writeBest(state.score);
  if (stars > bestStars) writeBestStars(stars);
  const finalBest = Math.max(best, state.score);
  const finalBestStars = Math.max(bestStars, stars);

  lastResult = { success, score: state.score, pets: state.collected, stars };

  ui.setAurora(false);
  ui.showEnd({
    success,
    score: state.score,
    pets: state.collected,
    bestCombo: state.bestCombo,
    best: finalBest,
    isNewBest,
    stars,
    bestStars: finalBestStars,
  });
  state.mode = 'end';
  ui.hideHud();
  canvas.style.cursor = 'default';
}

function updatePlaying(dt) {
  state.playTime += dt;
  if (state.auroraActive && state.playTime >= state.auroraUntil) {
    endAurora();
  }

  const drain = state.auroraActive ? 0.35 : 1;
  state.timeLeft -= dt * drain;

  if (state.timeLeft <= 0) {
    state.timeLeft = 0;
    ui.setTimer(0, ROUND_TIME);
    timeoutRound();
    return;
  }

  ui.setTimer(state.timeLeft, ROUND_TIME);

  if (!state.auroraActive && state.combo > 1 && performance.now() - state.lastCollect > COMBO_WINDOW) {
    state.combo = 1;
    state.comboCelebrated = false;
    ui.setCombo(1);
  }

  for (let i = state.pendingSpawns.length - 1; i >= 0; i--) {
    const item = state.pendingSpawns[i];
    if (state.playTime >= item.at) {
      state.pendingSpawns.splice(i, 1);
      respawn(item.kind);
    }
  }
}

function respawn(kind) {
  const pool = world.collectibles.filter((c) => c.kind === kind && !c.active && !c.collecting);
  if (!pool.length) return;
  const obj = pool[Math.floor(Math.random() * pool.length)];
  const spot = obj.spots[Math.floor(Math.random() * obj.spots.length)];
  obj.base.copy(spot);
  world.setCollectibleActive(obj, true, 0.1);
}

function loop(now) {
  if (fatal) return;
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;

  if (state.mode === 'playing') updatePlaying(dt);
  world.update(dt, now / 1000);
  requestAnimationFrame(loop);
}

boot().catch((err) => {
  console.error(err);
  showFatal(err && err.message ? err.message : String(err));
});
