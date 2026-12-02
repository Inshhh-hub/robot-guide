/* Lessons: list, detail view, interactive widgets, quizzes and saved progress. */
(function () {
  const D = window.DATA;
  const KEY = 'inspection-robot-progress-v1';
  let done = new Set();
  try { done = new Set(JSON.parse(localStorage.getItem(KEY) || '[]')); } catch (e) { /* storage unavailable */ }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify([...done])); } catch (e) { /* ignore */ } };

  let current = 1, cleanups = [], onChange = () => {};
  const $ = s => document.querySelector(s);
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');

  function cardHtml(l) {
    return `<button class="lcard ${done.has(l.id) ? 'done' : ''}" data-open="${l.id}"><span class="lnum">${l.id}</span><span><strong>${esc(l.title)}</strong><small>${esc(l.sub)}</small></span></button>`;
  }
  function renderHome() {
    const el = $('#homeLessons');
    el.innerHTML = D.lessons.map(cardHtml).join('');
    el.querySelectorAll('[data-open]').forEach(b => b.onclick = () => { location.hash = 'lesson-' + b.dataset.open; });
  }
  function renderList() {
    let html = '', g = -1;
    D.lessons.forEach(l => {
      if (l.group !== g) { g = l.group; html += `<div class="group-h">${D.groups[g]}</div>`; }
      html += `<button data-open="${l.id}" class="${l.id === current ? 'cur' : ''} ${done.has(l.id) ? 'done' : ''}"><span class="lnum">${l.id}</span><span>${esc(l.title)}</span></button>`;
    });
    const el = $('#lessonList');
    el.innerHTML = html;
    el.querySelectorAll('[data-open]').forEach(b => b.onclick = () => { location.hash = 'lesson-' + b.dataset.open; });
  }
  function progress() {
    const n = D.lessons.length;
    $('#progText').textContent = `${done.size}/${n}`;
    $('#progBar').style.width = (done.size / n * 100) + '%';
  }

  /* ---------- widgets ---------- */
  const W = {};
  const row = (id, label, min, max, step, val) => `<label>${label}<input type="range" id="${id}" min="${min}" max="${max}" step="${step}" value="${val}"></label>`;
  const ro = (k, v, s) => `<div><small>${k}</small><b>${v}</b>${s ? `<small>${s}</small>` : ''}</div>`;

  W.skid = box => {
    box.innerHTML = `<h4>Try it: side speeds</h4>${row('wl', 'Left side (m/s): <span id="wlv"></span>', -0.5, 0.5, 0.05, 0.3)}${row('wr', 'Right side (m/s): <span id="wrv"></span>', -0.5, 0.5, 0.05, 0.3)}<div class="readout" id="skOut"></div><p id="skTxt" class="muted"></p>`;
    const upd = () => {
      const l = +box.querySelector('#wl').value, r = +box.querySelector('#wr').value, track = 0.35;
      box.querySelector('#wlv').textContent = l.toFixed(2); box.querySelector('#wrv').textContent = r.toFixed(2);
      const v = (l + r) / 2, w = (r - l) / track, deg = w * 180 / Math.PI;
      box.querySelector('#skOut').innerHTML = ro('Forward speed', v.toFixed(2) + ' m/s') + ro('Turn rate', deg.toFixed(0) + ' deg/s') + ro('Turn radius', Math.abs(w) < 0.01 ? 'straight' : (Math.abs(v / w) < 0.01 ? '0 m' : Math.abs(v / w).toFixed(2) + ' m'));
      let t = 'Driving straight.';
      if (Math.abs(w) > 0.01) t = Math.abs(v) < 0.01 ? 'Spinning on the spot.' : (w > 0 ? 'Curving left.' : 'Curving right.');
      if (Math.abs(l) < 0.01 && Math.abs(r) < 0.01) t = 'Stopped.';
      box.querySelector('#skTxt').textContent = t;
    };
    box.querySelectorAll('input').forEach(i => i.oninput = upd); upd();
  };

  W.power = box => {
    box.innerHTML = `<h4>Try it: pack voltage</h4>${row('pv', 'Pack voltage: <span id="pvv"></span> V', 6.0, 8.4, 0.1, 8.4)}<div class="readout" id="pwOut"></div><p id="pwTxt" class="muted"></p>`;
    const upd = () => {
      const v = +box.querySelector('#pv').value; box.querySelector('#pvv').textContent = v.toFixed(1);
      const duty = Math.min(100, 6 / v * 100);
      box.querySelector('#pwOut').innerHTML = ro('Motor rating', '6.0 V') + ro('Max PWM duty', duty.toFixed(0) + ' %') + ro('Motor sees at cap', Math.min(6, v).toFixed(1) + ' V');
      box.querySelector('#pwTxt').textContent = v >= 8.3 ? 'Fully charged. Cap the duty near 71 %.' : v >= 7.3 ? 'Nominal 7.4 V. The cap is about 81 %.' : v > 6 ? 'Battery is getting low. The cap rises as the voltage falls.' : 'Pack is empty. Recharge before running.';
    };
    box.querySelector('#pv').oninput = upd; upd();
  };

  W.adc = box => {
    box.innerHTML = `<h4>Try it: the voltage divider</h4>${row('av', 'Sensor board output: <span id="avv"></span> V', 0, 5, 0.05, 5)}<div class="readout" id="adOut"></div><p id="adTxt" class="muted"></p>`;
    const upd = () => {
      const v = +box.querySelector('#av').value; box.querySelector('#avv').textContent = v.toFixed(2);
      const pin = v * 20 / 30, counts = Math.round(pin / 3.3 * 4095);
      box.querySelector('#adOut').innerHTML = ro('At ESP32 pin', pin.toFixed(2) + ' V', 'with 10 k / 20 k divider') + ro('ADC reading', counts, 'of 4095') + ro('Without divider', v.toFixed(2) + ' V', v > 3.3 ? 'over the 3.3 V limit' : 'safe');
      box.querySelector('#adTxt').textContent = v > 3.3 ? 'Without the divider this pin would be over-driven.' : 'Within range either way.';
    };
    box.querySelector('#av').oninput = upd; upd();
  };

  W.telemetry = box => {
    box.innerHTML = '<h4>Live example: telemetry from the ESP32</h4><pre class="serial" id="tlPre" style="height:150px"></pre>';
    const pre = box.querySelector('#tlPre'); let n = 0; const lines = [];
    const tick = () => {
      n++;
      lines.push(JSON.stringify({ t: +(n * 0.1).toFixed(1), gas: Math.round(120 + Math.random() * 40), temp: +(24 + Math.random() * 0.4).toFixed(1), hum: +(45 + Math.random() * 0.6).toFixed(1), wet: 0, v: 0.0, wd: 0 }));
      if (lines.length > 8) lines.shift(); pre.textContent = lines.join('\n');
    };
    const id = setInterval(tick, 400); cleanups.push(() => clearInterval(id)); tick();
  };

  W.lidar = box => {
    box.innerHTML = '<h4>Live example: one LiDAR sweep</h4><canvas id="ldc" width="420" height="300"></canvas>';
    const c = box.querySelector('#ldc'), g = c.getContext('2d');
    const room = { w: 4, h: 3 }, ob = { x0: 2.3, y0: 1.0, x1: 3.0, y1: 1.6 }, o = { x: 1.0, y: 1.5 };
    const S = 90;
    const cast = a => {
      const dx = Math.cos(a), dy = Math.sin(a); let d = 1e9;
      if (dx > 1e-9) d = Math.min(d, (room.w - o.x) / dx); else if (dx < -1e-9) d = Math.min(d, -o.x / dx);
      if (dy > 1e-9) d = Math.min(d, (room.h - o.y) / dy); else if (dy < -1e-9) d = Math.min(d, -o.y / dy);
      let t0 = -1e9, t1 = 1e9, ok = true;
      [[o.x, dx, ob.x0, ob.x1], [o.y, dy, ob.y0, ob.y1]].forEach(([p, dd, lo, hi]) => { if (Math.abs(dd) < 1e-9) { if (p < lo || p > hi) ok = false; } else { const a1 = (lo - p) / dd, a2 = (hi - p) / dd; t0 = Math.max(t0, Math.min(a1, a2)); t1 = Math.min(t1, Math.max(a1, a2)); } });
      if (ok && t1 >= t0 && t0 > 0) d = Math.min(d, t0);
      return d;
    };
    let ang = 0, raf; const pts = [];
    const P = (x, y) => [20 + x * 95, 280 - y * 85];
    const loop = () => {
      const css = getComputedStyle(document.documentElement);
      const ink = css.getPropertyValue('--ink').trim(), ora = css.getPropertyValue('--accent2').trim();
      for (let k = 0; k < 3; k++) { ang += 2 * Math.PI / S; const d = cast(ang); pts.push({ a: ang, d, age: 0 }); }
      g.clearRect(0, 0, 420, 300);
      g.strokeStyle = ink; g.lineWidth = 2; const a = P(0, 0), b = P(room.w, room.h); g.strokeRect(a[0], b[1], b[0] - a[0], a[1] - b[1]);
      const q0 = P(ob.x0, ob.y1), q1 = P(ob.x1, ob.y0); g.fillStyle = ink; g.globalAlpha = 0.7; g.fillRect(q0[0], q0[1], q1[0] - q0[0], q1[1] - q0[1]); g.globalAlpha = 1;
      g.fillStyle = ora;
      for (let i = pts.length - 1; i >= 0; i--) { const p = pts[i]; p.age++; if (p.age > S) { pts.splice(i, 1); continue; } const [x, y] = P(o.x + Math.cos(p.a) * p.d, o.y + Math.sin(p.a) * p.d); g.globalAlpha = 1 - p.age / S; g.fillRect(x - 2, y - 2, 4, 4); }
      g.globalAlpha = 1; const [sx, sy] = P(o.x, o.y), d = cast(ang), [ex, ey] = P(o.x + Math.cos(ang) * d, o.y + Math.sin(ang) * d);
      g.strokeStyle = ora; g.lineWidth = 1.5; g.beginPath(); g.moveTo(sx, sy); g.lineTo(ex, ey); g.stroke();
      g.fillStyle = ink; g.beginPath(); g.arc(sx, sy, 7, 0, 7); g.fill();
      raf = requestAnimationFrame(loop);
    };
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) { loop(); } else { for (let i = 0; i < S; i++) { ang += 2 * Math.PI / S; pts.push({ a: ang, d: cast(ang), age: 0 }); } loop(); cancelAnimationFrame(raf); }
    cleanups.push(() => cancelAnimationFrame(raf));
  };

  W.loss = box => {
    box.innerHTML = `<h4>Try it: gas loss estimate</h4>
      <label>Normal reading (ppm) <input type="number" id="ln" value="120" min="0"></label>
      <label>Average reading above limit (ppm) <input type="number" id="lm" value="1500" min="0"></label>
      <label>Peak reading (ppm) <input type="number" id="lp" value="3300" min="0"></label>
      <label>Path driven above the limit (m) <input type="number" id="ll" value="2.0" min="0" step="0.1"></label>
      <div class="readout" id="lsOut"></div><p class="muted" id="lsTxt"></p>`;
    const upd = () => {
      const n = +box.querySelector('#ln').value, m = +box.querySelector('#lm').value, p = +box.querySelector('#lp').value, L = +box.querySelector('#ll').value;
      const area = Math.PI * (L / 2) ** 2, cloud = area * 1, litres = Math.max(0, m - n) * 1e-6 * cloud * 1000, lel = p / 21000 * 100;
      const sev = lel >= 20 ? 'High' : lel >= 10 ? 'Medium' : 'Low';
      box.querySelector('#lsOut').innerHTML = ro('Affected area', area.toFixed(2) + ' m2') + ro('Cloud volume', cloud.toFixed(2) + ' m3', '1 m deep') + ro('Leaked gas', litres.toFixed(2) + ' L') + ro('Peak', lel.toFixed(1) + ' % LEL') + ro('Severity', sev);
      box.querySelector('#lsTxt').textContent = 'Area = pi x (path / 2)^2. Leaked gas = (average - normal) x cloud volume.';
    };
    box.querySelectorAll('input').forEach(i => i.oninput = upd); upd();
  };

  /* ---------- lesson view ---------- */
  function open(id) {
    current = Math.min(D.lessons.length, Math.max(1, id));
    cleanups.forEach(f => f()); cleanups = [];
    const l = D.lessons[current - 1];
    const el = $('#lessonBody');
    el.innerHTML = `<p class="eyebrow">Lesson ${l.id} of ${D.lessons.length} &middot; ${D.groups[l.group]}</p><h1>${esc(l.title)}</h1><p class="sub">${esc(l.sub)}</p>` +
      l.body.map(p => `<p>${esc(p)}</p>`).join('') +
      (l.widget ? '<div class="widget" id="wslot"></div>' : '') +
      '<h3>Key facts</h3><ul class="facts">' + l.facts.map(f => `<li>${esc(f)}</li>`).join('') + '</ul>' +
      `<div class="quiz"><h3>Check yourself</h3><p>${esc(l.quiz.q)}</p><div class="opts">${l.quiz.opts.map((o, i) => `<button class="opt" data-i="${i}">${esc(o)}</button>`).join('')}</div><div class="why" id="why" aria-live="polite"></div></div>` +
      `<div class="lnav"><button class="btn" id="prevL" ${current === 1 ? 'disabled' : ''}>Previous</button>${current === D.lessons.length ? '<a class="btn primary" href="#simulator">Open the simulator</a>' : '<button class="btn primary" id="nextL">Next lesson</button>'}</div>`;
    if (l.widget) W[l.widget](el.querySelector('#wslot'));
    el.querySelectorAll('.opt').forEach(b => b.onclick = () => {
      const i = +b.dataset.i, ok = i === l.quiz.a;
      b.classList.add(ok ? 'right' : 'wrong');
      const why = el.querySelector('#why');
      if (ok) { el.querySelectorAll('.opt').forEach(x => x.disabled = true); done.add(l.id); save(); progress(); renderList(); renderHome(); onChange(); why.textContent = 'Correct. ' + l.quiz.why; }
      else why.textContent = 'Not quite. Try another answer.';
    });
    const p = el.querySelector('#prevL'), n = el.querySelector('#nextL');
    if (p) p.onclick = () => { location.hash = 'lesson-' + (current - 1); };
    if (n) n.onclick = () => { location.hash = 'lesson-' + (current + 1); };
    renderList();
    window.scrollTo({ top: 0 });
  }

  function reset() { done = new Set(); save(); progress(); renderList(); renderHome(); }
  function stop() { cleanups.forEach(f => f()); cleanups = []; }

  renderHome(); renderList(); progress();
  window.Lessons = { open, reset, stop, current: () => current, onChange: f => { onChange = f; } };
})();
