// KeyForge — password generator. Plain JavaScript; randomness from crypto.getRandomValues().
(() => {
  'use strict';
  const $ = (s) => document.querySelector(s);

  const SETS = {
    upper: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
    lower: 'abcdefghijklmnopqrstuvwxyz',
    numbers: '0123456789',
    symbols: '!@#$%^&*()-_=+[]{};:,.?/~'
  };
  const LOOK_ALIKES = /[Il1O0o|]/g;

  const el = {
    pw: $('#password'), box: $('#pwBox'), copy: $('#copyBtn'), regen: $('#regen'), show: $('#toggleShow'),
    slider: $('#length'), num: $('#lengthNum'), forge: $('#forge'),
    strength: $('#strength'), label: $('#strengthLabel'), entropy: $('#entropy'), crack: $('#crack'),
    history: $('#history'), histEmpty: $('#histEmpty'), toast: $('#toast')
  };
  const boxes = ['upper', 'lower', 'numbers', 'symbols', 'similar'].reduce((o, id) => ((o[id] = $(`#${id}`)), o), {});

  let current = '';
  let hidden = false;
  const history = [];

  // ---------- secure random helpers ----------
  /** unbiased random integer in [0, max) using rejection sampling */
  function randInt(max) {
    const limit = Math.floor(0x100000000 / max) * max;
    const buf = new Uint32Array(1);
    let x;
    do {
      crypto.getRandomValues(buf);
      x = buf[0];
    } while (x >= limit);
    return x % max;
  }
  const pick = (str) => str[randInt(str.length)];
  function shuffle(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = randInt(i + 1);
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  function activeSets() {
    const strip = boxes.similar.checked;
    return ['upper', 'lower', 'numbers', 'symbols']
      .filter((k) => boxes[k].checked)
      .map((k) => (strip ? SETS[k].replace(LOOK_ALIKES, '') : SETS[k]));
  }

  /** builds a password that contains at least one character from every chosen set */
  function generate(length) {
    const sets = activeSets();
    if (!sets.length) return '';
    const pool = sets.join('');
    const chars = sets.map(pick); // one of each kind first
    while (chars.length < length) chars.push(pick(pool));
    return shuffle(chars.slice(0, length)).join('');
  }

  // ---------- strength ----------
  function strengthOf(length) {
    const pool = activeSets().join('').length;
    const bits = pool ? length * Math.log2(pool) : 0;
    let level = 0;
    if (bits >= 40) level = 1;
    if (bits >= 60) level = 2;
    if (bits >= 80) level = 3;
    if (bits >= 100) level = 4;
    // average time for an offline attack at 10 billion guesses per second
    const seconds = Math.pow(2, bits - 1) / 1e10;
    return { bits, level, seconds };
  }
  function humanTime(s) {
    if (!isFinite(s) || s > 1e18) return 'billions of years to crack';
    const units = [['year', 31557600], ['day', 86400], ['hour', 3600], ['minute', 60], ['second', 1]];
    if (s < 1) return 'cracked instantly';
    for (const [name, size] of units) {
      if (s >= size) {
        const v = s / size;
        if (name === 'year' && v >= 1e6) {
          const big = [['trillion', 1e12], ['billion', 1e9], ['million', 1e6]].find(([, n]) => v >= n);
          return `~${Math.round(v / big[1]).toLocaleString('en-IN')} ${big[0]} years to crack`;
        }
        const r = Math.round(v);
        return `~${r.toLocaleString('en-IN')} ${name}${r === 1 ? '' : 's'} to crack`;
      }
    }
    return 'cracked instantly';
  }
  const LEVELS = ['Very weak', 'Weak', 'Fair', 'Strong', 'Very strong'];

  function renderStrength() {
    const len = Number(el.slider.value);
    const s = strengthOf(len);
    el.strength.dataset.level = s.level;
    el.label.textContent = LEVELS[s.level];
    el.entropy.textContent = `${Math.round(s.bits)} bits`;
    el.crack.textContent = s.bits ? humanTime(s.seconds) : 'pick at least one option';
  }

  // ---------- rendering the password ----------
  function colorize(pw) {
    return [...pw].map((c) => {
      const type = /[A-Z]/.test(c) ? 'u' : /[a-z]/.test(c) ? 'l' : /\d/.test(c) ? 'n' : 's';
      const safe = c.replace(/[&<>"]/g, (x) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[x]));
      return `<span class="c-${type}">${safe}</span>`;
    }).join('');
  }
  function paint(text) {
    el.pw.innerHTML = hidden ? '•'.repeat(text.length) : colorize(text);
    el.pw.classList.toggle('long', text.length > 28);
    el.pw.classList.toggle('xlong', text.length > 44);
  }

  let scrambleTimer = 0;
  function forge(addToHistory = true) {
    const len = Number(el.slider.value);
    const pw = generate(len);
    if (!pw) {
      el.pw.innerHTML = '<span class="none">Turn on at least one option</span>';
      el.copy.disabled = true;
      current = '';
      renderStrength();
      return;
    }
    el.copy.disabled = false;
    current = pw;
    // short "decoding" animation: random characters settle into the real password
    clearInterval(scrambleTimer);
    const pool = activeSets().join('');
    let frame = 0;
    const frames = 9;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce || hidden) {
      paint(pw);
    } else {
      scrambleTimer = setInterval(() => {
        frame++;
        const settled = Math.floor((frame / frames) * pw.length);
        const mix = pw.slice(0, settled) + [...pw.slice(settled)].map(() => pool[Math.floor(Math.random() * pool.length)]).join('');
        paint(mix);
        if (frame >= frames) { clearInterval(scrambleTimer); paint(pw); }
      }, 28);
    }
    el.box.classList.remove('pulse');
    void el.box.offsetWidth;
    el.box.classList.add('pulse');
    renderStrength();
    resetCopyBtn();
    if (addToHistory) pushHistory(pw);
  }

  // ---------- copy ----------
  async function copyText(text, msg = 'Password copied') {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // older browsers / file:// fallback
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    toast(msg);
  }
  function resetCopyBtn() {
    el.copy.classList.remove('done');
    el.copy.innerHTML = '<svg class="i"><use href="#i-copy"/></svg><span>Copy</span>';
  }
  function copyCurrent() {
    if (!current) return;
    copyText(current);
    el.copy.classList.add('done');
    el.copy.innerHTML = '<svg class="i"><use href="#i-check"/></svg><span>Copied</span>';
    clearTimeout(copyCurrent.t);
    copyCurrent.t = setTimeout(resetCopyBtn, 1800);
  }

  // ---------- history (memory only) ----------
  function pushHistory(pw) {
    history.unshift({ pw, at: new Date(), shown: false });
    history.splice(8);
    renderHistory();
  }
  function renderHistory() {
    el.histEmpty.hidden = history.length > 0;
    el.history.innerHTML = history.map((h, i) => `
      <li style="--i:${i}">
        <code>${h.shown ? colorize(h.pw) : '•'.repeat(Math.min(h.pw.length, 24))}</code>
        <span class="time">${h.at.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</span>
        <button class="icon-btn sm" data-act="show" data-i="${i}" aria-label="${h.shown ? 'Hide' : 'Show'}"><svg class="i"><use href="#${h.shown ? 'i-eye-off' : 'i-eye'}"/></svg></button>
        <button class="icon-btn sm" data-act="copy" data-i="${i}" aria-label="Copy"><svg class="i"><use href="#i-copy"/></svg></button>
      </li>`).join('');
  }
  el.history.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const h = history[Number(b.dataset.i)];
    if (b.dataset.act === 'copy') copyText(h.pw);
    else { h.shown = !h.shown; renderHistory(); }
  });
  $('#clearHist').addEventListener('click', () => { history.length = 0; renderHistory(); toast('History cleared'); });

  let toastT = 0;
  function toast(text) {
    el.toast.textContent = text;
    el.toast.classList.add('show');
    clearTimeout(toastT);
    toastT = setTimeout(() => el.toast.classList.remove('show'), 1800);
  }

  // ---------- controls ----------
  function setLength(v) {
    const n = Math.max(4, Math.min(64, Math.round(Number(v) || 16)));
    el.slider.value = n;
    el.num.value = n;
    el.slider.style.setProperty('--fill', `${((n - 4) / 60) * 100}%`);
    return n;
  }
  let lenTimer = 0;
  el.slider.addEventListener('input', () => {
    setLength(el.slider.value);
    renderStrength();
    clearTimeout(lenTimer);
    lenTimer = setTimeout(() => forge(false), 60); // live preview while sliding
  });
  el.slider.addEventListener('change', () => pushHistory(current));
  el.num.addEventListener('change', () => { setLength(el.num.value); forge(); });
  document.querySelectorAll('.step').forEach((b) => b.addEventListener('click', () => {
    setLength(Number(el.slider.value) + Number(b.dataset.step));
    forge();
  }));
  Object.values(boxes).forEach((b) => b.addEventListener('change', () => forge()));
  el.forge.addEventListener('click', () => forge());
  el.regen.addEventListener('click', () => {
    el.regen.classList.remove('spin');
    void el.regen.offsetWidth;
    el.regen.classList.add('spin');
    forge();
  });
  el.copy.addEventListener('click', (e) => { e.stopPropagation(); copyCurrent(); });
  el.pw.addEventListener('click', copyCurrent);
  el.show.addEventListener('click', () => {
    hidden = !hidden;
    el.show.innerHTML = `<svg class="i"><use href="#${hidden ? 'i-eye-off' : 'i-eye'}"/></svg>`;
    el.show.setAttribute('aria-label', hidden ? 'Show password' : 'Hide password');
    paint(current);
  });
  document.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT' && e.target.type !== 'checkbox' && e.target.type !== 'range') return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key.toLowerCase();
    if (k === 'g') forge();
    if (k === 'c') copyCurrent();
  });

  setLength(16);
  forge();
})();
