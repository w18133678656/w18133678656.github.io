import {
  t,
  getLang,
  setLang,
  onLangChange,
  starsText,
  localNumber,
} from './i18n.js';

const $ = (sel) => document.querySelector(sel);

export class UI {
  constructor() {
    this.loader = $('#loading');
    this.title = $('#title');
    this.hud = $('#hud');
    this.end = $('#end');
    this.scoreEl = $('#score');
    this.comboEl = $('#combo');
    this.timerEl = $('#timer');
    this.timerFill = $('#timerFill');
    this.petsCountEl = $('#petsCount');
    this.dotsEl = $('#dots');
    this.hintEl = $('#hint');
    this.floatLayer = $('#floatLayer');
    this.bestTitle = $('#bestTitle');
    this.muteBtn = $('#muteBtn');
    this.wishBtn = $('#wishBtn');
    this.wishPips = $('#wishPips');
    this.wishLabel = $('#wishLabel');
    this.toastEl = $('#toast');
    this.auroraEl = $('#aurora');
    this.flashEl = $('#flash');
    this.milestoneEl = $('#milestone');
    this.endStarsEl = $('#endStars');
    this.shareBtn = $('#shareBtn');
    this.langBtns = [...document.querySelectorAll('.lang-switch [data-lang]')];
    this._flashTimer = null;
    this._milestoneTimer = null;

    this.endOverline = $('#endOverline');
    this.endTitle = $('#endTitle');
    this.endSub = $('#endSub');
    this.endScore = $('#endScore');
    this.endPets = $('#endPets');
    this.endCombo = $('#endCombo');
    this.bestLine = $('#bestLine');

    this._best = 0;
    this._bestStars = 0;
    this._wish = { count: 0, ready: false, live: false };
    this._hintKey = null;
    this._endData = null;

    this.dots = [];
    for (let i = 0; i < 14; i++) {
      const d = document.createElement('span');
      d.className = 'dot';
      this.dotsEl.appendChild(d);
      this.dots.push(d);
    }

    this.pips = [];
    for (let i = 0; i < 5; i++) {
      const p = document.createElement('span');
      p.className = 'pip';
      this.wishPips.appendChild(p);
      this.pips.push(p);
    }

    this._lastTimerText = '';
    this._comboTimer = null;
    this._hintTimer = null;
    this._toastTimer = null;

    for (const btn of this.langBtns) {
      btn.addEventListener('click', () => setLang(btn.dataset.lang));
    }
    onLangChange(() => this.applyDynamic());
    this.applyDynamic();
  }

  /* ---------------- language ---------------- */

  applyDynamic() {
    const lang = getLang();
    for (const btn of this.langBtns) {
      btn.setAttribute('aria-pressed', String(btn.dataset.lang === lang));
    }
    this.renderBest();
    this.renderWish();
    if (this._endData) this.renderEnd(this._endData);
    if (this._hintKey) this.hintEl.textContent = t(this._hintKey);
  }

  renderBest() {
    const best = this._best;
    const stars = this._bestStars;
    this.bestTitle.textContent = best > 0
      ? t('best', { score: localNumber(best), stars: starsText(stars) })
      : t('bestNone');
  }

  renderWish() {
    const { count, ready, live } = this._wish;
    if (live) this.wishLabel.textContent = t('wishLive');
    else if (ready) this.wishLabel.textContent = t('wishReady');
    else this.wishLabel.textContent = `${count}/5`;
  }

  /* ---------------- loader / title ---------------- */

  hideLoader() {
    this.loader.classList.add('done');
  }

  showTitle(best = 0, stars = 0) {
    this._best = best;
    this._bestStars = stars;
    this.renderBest();
    this.title.classList.remove('hidden');
    this.hud.classList.add('hidden');
    this.end.classList.add('hidden');
    this.setAurora(false);
  }

  hideTitle() {
    this.title.classList.add('hidden');
  }

  showHud() {
    this.hud.classList.remove('hidden');
  }

  hideHud() {
    this.hud.classList.add('hidden');
  }

  /* ---------------- HUD ---------------- */

  setScore(value) {
    this.scoreEl.textContent = String(value);
  }

  setCombo(multiplier) {
    if (multiplier > 1) {
      this.comboEl.textContent = `×${multiplier}`;
      this.comboEl.classList.remove('hidden');
      this.comboEl.classList.remove('pop');
      void this.comboEl.offsetWidth;
      this.comboEl.classList.add('pop');
    } else {
      this.comboEl.classList.add('hidden');
    }
  }

  setTimer(seconds, total = 90) {
    const s = Math.max(0, Math.ceil(seconds));
    const text = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
    if (text !== this._lastTimerText) {
      this.timerEl.textContent = text;
      this._lastTimerText = text;
    }
    const low = s <= 15;
    this.timerEl.classList.toggle('low', low);
    this.timerFill.classList.toggle('low', low);
    const ratio = Math.min(1, Math.max(0, seconds / total));
    this.timerFill.style.transform = `scaleX(${ratio})`;
  }

  setPets(count, total = 14) {
    this.petsCountEl.textContent = String(count);
    this.dots.forEach((d, i) => d.classList.toggle('on', i < count));
  }

  showHint(text, key = null) {
    if (key) this._hintKey = key;
    if (text) this.hintEl.textContent = text;
    this.hintEl.classList.remove('hide');
    clearTimeout(this._hintTimer);
    this._hintTimer = setTimeout(() => this.hintEl.classList.add('hide'), 9000);
  }

  hideHint() {
    clearTimeout(this._hintTimer);
    this.hintEl.classList.add('hide');
  }

  floatLabel(x, y, html, cls = '') {
    const el = document.createElement('div');
    el.className = `float-label ${cls}`;
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    el.innerHTML = html;
    this.floatLayer.appendChild(el);
    setTimeout(() => el.remove(), 1350);
  }

  setMuted(muted) {
    this.muteBtn.classList.toggle('muted', muted);
  }

  setWish(count, ready = false, live = false) {
    this._wish = { count, ready, live };
    this.pips.forEach((p, i) => p.classList.toggle('on', i < count));
    this.wishBtn.classList.toggle('ready', ready && !live);
    this.wishBtn.classList.toggle('aurora-live', live);
    this.wishBtn.disabled = !ready || live;
    this.renderWish();
  }

  setAurora(active) {
    this.auroraEl.classList.toggle('on', active);
  }

  flash() {
    this.flashEl.classList.remove('on');
    void this.flashEl.offsetWidth;
    this.flashEl.classList.add('on');
    clearTimeout(this._flashTimer);
    this._flashTimer = setTimeout(() => this.flashEl.classList.remove('on'), 900);
  }

  milestone(html) {
    this.milestoneEl.innerHTML = html;
    this.milestoneEl.classList.remove('show');
    void this.milestoneEl.offsetWidth;
    this.milestoneEl.classList.add('show');
    clearTimeout(this._milestoneTimer);
    this._milestoneTimer = setTimeout(() => this.milestoneEl.classList.remove('show'), 1700);
  }

  toast(text, duration = 3000) {
    this.toastEl.textContent = text;
    this.toastEl.classList.add('show');
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => this.toastEl.classList.remove('show'), duration);
  }

  hideToast() {
    clearTimeout(this._toastTimer);
    this.toastEl.classList.remove('show');
  }

  /* ---------------- end screen ---------------- */

  renderEnd(data) {
    const { success, score, pets, bestCombo, best, isNewBest, stars = 0, bestStars = 0 } = data;
    this.endOverline.textContent = success ? t('endOverlineSuccess') : t('endOverlineFail');
    this.endTitle.textContent = success ? t('endTitleSuccess') : t('endTitleFail');
    const missing = 14 - pets;
    this.endSub.textContent = success
      ? t('endSubSuccess')
      : t(missing === 1 ? 'endSubFailOne' : 'endSubFailMany', { n: missing });
    this.endScore.textContent = localNumber(score);
    this.endPets.textContent = `${pets}/14`;
    this.endCombo.textContent = `×${bestCombo}`;
    [...this.endStarsEl.children].forEach((el, i) => el.classList.toggle('on', i < stars));
    const shownBestStars = Math.max(stars, bestStars);
    this.bestLine.textContent = isNewBest
      ? t('bestNew', { stars: starsText(shownBestStars) })
      : best > 0
        ? t('best', { score: localNumber(best), stars: starsText(shownBestStars) })
        : '';
  }

  showEnd(data) {
    this._endData = data;
    this.renderEnd(data);
    this.end.classList.remove('hidden');
  }

  hideEnd() {
    this.end.classList.add('hidden');
  }

  /* ---------------- events ---------------- */

  onWish(fn) {
    this.wishBtn.addEventListener('click', fn);
  }

  onStart(fn) {
    $('#startBtn').addEventListener('click', fn);
  }

  onRestart(fn) {
    $('#restartBtn').addEventListener('click', fn);
  }

  onShare(fn) {
    this.shareBtn.addEventListener('click', fn);
  }

  onMute(fn) {
    this.muteBtn.addEventListener('click', fn);
  }
}
