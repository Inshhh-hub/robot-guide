/* Top-down simulator. World units are metres. Arena is 8 x 5 m. */
(function () {
  const cv = document.getElementById('simCanvas');
  if (!cv) return;
  const ctx = cv.getContext('2d');
  const W = 8, Hh = 5, PX = cv.width / W;

  /* ---- world ---- */
  const OBST = [{ x0: 4.25, y0: 2.05, x1: 4.95, y1: 2.75 }, { x0: 2.4, y0: 0.0, x1: 2.55, y1: 0.4 }];
  const GAS = { x: 6.2, y: 1.4, amp: 3300, sig: 0.75, base: 120 };
  const HEAT = { x: 3.6, y: 3.8, amp: 26, sig: 0.6, base: 24 };
  const WATER = { x: 1.8, y: 1.5, rx: 0.65, ry: 0.5 };
  const LIM = { gas: 500, temp: 32 };
  const LEL = 21000;                       /* LPG, ppm */
  const ROUTE = [[1.8, 0.6], [1.8, 2.5], [3.6, 2.6], [3.6, 4.4], [5.2, 4.4], [5.2, 3.6], [6.2, 3.6], [6.2, 0.7], [0.7, 0.7]];
  const START = { x: 0.7, y: 0.7, th: 0 };
  const LEN = 0.61, WID = 0.37, VMAX = 0.7, WMAX = 1.9, WD = 0.5;

  let R, keys, hold, auto, linkCut, lastCmd, cmd, trail, events, hazards, serialLines, tSer, tLog, wp, t;

  function reset() {
    R = { x: START.x, y: START.y, th: START.th };
    keys = {}; hold = {}; auto = false; linkCut = false; lastCmd = 0; cmd = { v: 0, w: 0 };
    trail = []; events = {}; hazards = []; serialLines = []; tSer = 0; tLog = 0; wp = 0; t = 0;
    const b = document.getElementById('btnAuto'); if (b) { b.classList.remove('on'); b.textContent = 'Run patrol route'; }
    const l = document.getElementById('btnLink'); if (l) { l.classList.remove('on'); l.textContent = 'Cut link (test watchdog)'; }
    renderReports(); updateSerial(true);
  }

  /* ---- sensors (what the robot can know) ---- */
  const noise = s => (Math.random() - 0.5) * 2 * s;
  const g2 = (x, y, o) => Math.exp(-((x - o.x) ** 2 + (y - o.y) ** 2) / (2 * o.sig ** 2));
  function probePos() { return { x: R.x + Math.cos(R.th) * (LEN / 2 - 0.02), y: R.y + Math.sin(R.th) * (LEN / 2 - 0.02) }; }
  function readSensors() {
    const gas = GAS.base + GAS.amp * g2(R.x, R.y, GAS) + noise(25);
    const temp = HEAT.base + HEAT.amp * g2(R.x, R.y, HEAT) + noise(0.15);
    const pp = probePos();
    const wet = ((pp.x - WATER.x) / WATER.rx) ** 2 + ((pp.y - WATER.y) / WATER.ry) ** 2 < 1 ? 1 : 0;
    const dw = Math.exp(-(((R.x - WATER.x) / 1.1) ** 2 + ((R.y - WATER.y) / 1.0) ** 2));
    const hum = 45 + 3 * dw + 4 * g2(R.x, R.y, HEAT) + noise(0.2);
    return { gas: Math.max(0, gas), temp, hum, wet };
  }

  /* ---- LiDAR ---- */
  function ray(ox, oy, a, max) {
    const dx = Math.cos(a), dy = Math.sin(a);
    let best = max;
    const slab = (x0, y0, x1, y1) => {
      let tmin = -1e9, tmax = 1e9;
      if (Math.abs(dx) < 1e-9) { if (ox < x0 || ox > x1) return; } else { let a1 = (x0 - ox) / dx, a2 = (x1 - ox) / dx; tmin = Math.max(tmin, Math.min(a1, a2)); tmax = Math.min(tmax, Math.max(a1, a2)); }
      if (Math.abs(dy) < 1e-9) { if (oy < y0 || oy > y1) return; } else { let b1 = (y0 - oy) / dy, b2 = (y1 - oy) / dy; tmin = Math.max(tmin, Math.min(b1, b2)); tmax = Math.min(tmax, Math.max(b1, b2)); }
      if (tmax >= Math.max(tmin, 0)) { const hit = tmin > 0 ? tmin : tmax; if (hit > 0 && hit < best) best = hit; }
    };
    OBST.forEach(o => slab(o.x0, o.y0, o.x1, o.y1));
    /* arena walls: ray leaves the box */
    let tw = 1e9;
    if (dx > 1e-9) tw = Math.min(tw, (W - ox) / dx); else if (dx < -1e-9) tw = Math.min(tw, (0 - ox) / dx);
    if (dy > 1e-9) tw = Math.min(tw, (Hh - oy) / dy); else if (dy < -1e-9) tw = Math.min(tw, (0 - oy) / dy);
    return Math.min(best, tw, max);
  }

  /* ---- hazard events ---- */
  const T = {
    G: { name: 'Gas leak', unit: 'ppm' },
    T: { name: 'Overheating', unit: 'C' },
    W: { name: 'Wet floor', unit: '' }
  };
  function trackEvent(kind, active, value, dt, step) {
    let e = events[kind];
    if (active) {
      if (!e) e = events[kind] = { kind, vals: [], peak: -1e9, px: 0, py: 0, len: 0, off: 0, t0: t };
      e.off = 0; e.vals.push(value); e.len += step;
      if (kind === 'W') { e.sx = (e.sx || 0) + R.x; e.sy = (e.sy || 0) + R.y; e.px = e.sx / e.vals.length; e.py = e.sy / e.vals.length; e.peak = 1; }
      else if (value > e.peak) { e.peak = value; e.px = R.x; e.py = R.y; }
    } else if (e) {
      e.off += dt;
      if (e.off > 1.0) { finalize(e); delete events[kind]; }
    }
  }
  function finalize(e) {
    if (e.len < 0.25) return;
    const n = hazards.filter(h => h.kind === e.kind).length + 1;
    const id = `${e.kind}-${String(n).padStart(3, '0')}`;
    const mean = e.vals.reduce((a, b) => a + b, 0) / e.vals.length;
    const area = Math.PI * (e.len / 2) ** 2;
    const h = { id, kind: e.kind, x: e.px, y: e.py, len: e.len, area, peak: e.peak, mean, dur: e.vals.length / 10 };
    const cost = parseFloat((document.getElementById('costIn') || {}).value) || 0;
    if (e.kind === 'G') {
      const cloud = area * 1.0;
      h.litres = Math.max(0, (mean - GAS.base)) * 1e-6 * cloud * 1000;
      h.massG = h.litres * 2.0;
      h.lel = e.peak / LEL * 100;
      h.sev = h.lel >= 20 ? 'High' : h.lel >= 10 ? 'Medium' : 'Low';
      h.cost = h.litres * cost;
    } else if (e.kind === 'T') {
      h.rise = e.peak - HEAT.base;
      h.age = Math.pow(2, h.rise / 10);
      h.sev = (e.peak >= 60 || h.rise >= 30) ? 'High' : (e.peak >= 50 || h.rise >= 15) ? 'Medium' : 'Low';
    } else {
      h.litres = area * 2;               /* 1 m2 x 2 mm = 2 L */
      h.sev = area >= 2 ? 'High' : area >= 0.5 ? 'Medium' : 'Low';
      h.cost = h.litres * cost;
    }
    hazards.push(h);
    renderReports();
  }

  const PREC = {
    G: { before: ['Keep people out and remove ignition sources', 'Ventilate; no switches, phones or sparks nearby', 'Shut the gas supply if it can be reached safely'], during: ['Use a calibrated gas detector at the work point', 'Use non-sparking tools'], after: ['Leak-test the repaired joint', 'Clear the area only when the detector reads clean'], ppe: 'Gas detector, antistatic clothing, gloves' },
    T: { before: ['Switch off and lock out power to the equipment', 'Let it cool before touching', 'Check for burnt insulation or loose terminals'], during: ['Test that the circuit is dead before work', 'Keep a fire extinguisher at hand'], after: ['Measure load and temperature on restart', 'Log the cause'], ppe: 'Insulated gloves, safety glasses, thermal gloves' },
    W: { before: ['Mark and cordon the wet area', 'Check for live cables and sockets near the water', 'Find the source: pipe, roof, condensation'], during: ['Isolate the water supply if a pipe is the cause', 'Mop up and dry the floor'], after: ['Check the source is fixed and the floor stays dry', 'Remove the signs'], ppe: 'Non-slip boots, gloves' }
  };

  function renderReports() {
    const box = document.getElementById('reports'), empty = document.getElementById('reportEmpty');
    if (!box) return;
    empty.hidden = hazards.length > 0;
    box.innerHTML = hazards.map(h => {
      const p = PREC[h.kind], sev = h.sev.toLowerCase();
      let rows = `<li>Location: x ${h.x.toFixed(1)} m, y ${h.y.toFixed(1)} m</li><li>Path above limit: ${h.len.toFixed(2)} m, affected area ${h.area.toFixed(2)} m&sup2;</li>`;
      if (h.kind === 'G') rows += `<li>Peak ${Math.round(h.peak)} ppm, average ${Math.round(h.mean)} ppm (${h.lel.toFixed(1)} % of LEL)</li><li>Leaked gas about ${h.litres.toFixed(2)} L (${h.massG.toFixed(1)} g)${h.cost ? ', cost about INR ' + h.cost.toFixed(2) : ''}</li>`;
      if (h.kind === 'T') rows += `<li>Peak ${h.peak.toFixed(1)} C, rise ${h.rise.toFixed(1)} C above normal</li><li>Ageing factor about ${h.age.toFixed(1)} times faster</li>`;
      if (h.kind === 'W') rows += `<li>Water about ${h.litres.toFixed(1)} L (2 mm film)${h.cost ? ', cost about INR ' + h.cost.toFixed(2) : ''}</li>`;
      return `<article class="report ${sev}"><h3><span>${h.id} ${T[h.kind].name}</span><span class="pill ${sev}">${h.sev}</span></h3><ul>${rows}</ul>` +
        `<div class="k">Before the repair</div><ul>${p.before.map(s => `<li>${s}</li>`).join('')}</ul>` +
        `<div class="k">During</div><ul>${p.during.map(s => `<li>${s}</li>`).join('')}</ul>` +
        `<div class="k">After</div><ul>${p.after.map(s => `<li>${s}</li>`).join('')}</ul>` +
        `<div class="k">Protective equipment</div><ul><li>${p.ppe}</li></ul></article>`;
    }).join('');
  }

  /* ---- gauges + serial ---- */
  const gaugeBox = document.getElementById('gauges');
  gaugeBox.innerHTML = ['gas|Gas (ppm)', 'temp|Temp (C)', 'hum|Humidity (%)', 'wet|Floor'].map(s => { const [k, n] = s.split('|'); return `<div class="gauge" id="g_${k}"><small>${n}</small><b>--</b></div>`; }).join('');
  function setGauge(k, text, alert) { const g = document.getElementById('g_' + k); g.querySelector('b').textContent = text; g.classList.toggle('alert', !!alert); }
  const serialEl = document.getElementById('serial'), wdPill = document.getElementById('wdPill');
  function updateSerial(clear) { if (clear) { serialEl.textContent = '// waiting for telemetry\n'; return; } serialEl.textContent = serialLines.join('\n'); serialEl.scrollTop = serialEl.scrollHeight; }

  /* ---- loop ---- */
  let last = performance.now(), ctl = { v: 0, w: 0 };
  function control() {
    let v = 0, w = 0;
    const k = keys, h = hold;
    if (k.w || k.arrowup || h.fwd) v += 1;
    if (k.s || k.arrowdown || h.back) v -= 1;
    if (k.a || k.arrowleft || h.left) w += 1;
    if (k.d || k.arrowright || h.right) w -= 1;
    if (auto) {
      const tg = ROUTE[wp];
      const dx = tg[0] - R.x, dy = tg[1] - R.y, dist = Math.hypot(dx, dy);
      let err = Math.atan2(dy, dx) - R.th; err = Math.atan2(Math.sin(err), Math.cos(err));
      if (dist < 0.15) { wp++; if (wp >= ROUTE.length) { auto = false; wp = 0; setAutoBtn(); } }
      w = Math.max(-1, Math.min(1, err * 2.2));
      v = Math.abs(err) > 0.6 ? 0 : 0.8;
    }
    if (v || w || auto) { ctl = { v: v * VMAX, w: w * WMAX }; if (!linkCut) { lastCmd = t; cmd = ctl; } }
    else if (!linkCut) { cmd = { v: 0, w: 0 }; lastCmd = t; }
  }
  function collide(nx, ny) {
    const r = 0.22;
    if (nx < r || nx > W - r || ny < r || ny > Hh - r) return true;
    return OBST.some(o => nx > o.x0 - r && nx < o.x1 + r && ny > o.y0 - r && ny < o.y1 + r);
  }
  function step(dt) {
    t += dt;
    control();
    const watchdog = (t - lastCmd) > WD;
    const v = watchdog ? 0 : cmd.v, w = watchdog ? 0 : cmd.w;
    wdPill.textContent = watchdog ? 'Watchdog stop' : (linkCut ? 'Link cut' : 'Link OK');
    wdPill.className = 'pill' + (watchdog ? ' bad' : '');
    R.th += w * dt;
    const nx = R.x + Math.cos(R.th) * v * dt, ny = R.y + Math.sin(R.th) * v * dt;
    let moved = 0;
    if (!collide(nx, ny)) { moved = Math.hypot(nx - R.x, ny - R.y); R.x = nx; R.y = ny; }
    if (moved > 0 && (!trail.length || Math.hypot(trail[trail.length - 1][0] - R.x, trail[trail.length - 1][1] - R.y) > 0.04)) trail.push([R.x, R.y]);
    if (trail.length > 1500) trail.shift();
    const s = readSensors();
    trackEvent('G', s.gas > LIM.gas, s.gas, dt, moved);
    trackEvent('T', s.temp > LIM.temp, s.temp, dt, moved);
    trackEvent('W', !!s.wet, s.wet, dt, moved);
    setGauge('gas', Math.round(s.gas), s.gas > LIM.gas);
    setGauge('temp', s.temp.toFixed(1), s.temp > LIM.temp);
    setGauge('hum', s.hum.toFixed(1), false);
    setGauge('wet', s.wet ? 'WET' : 'dry', !!s.wet);
    tSer += dt;
    if (tSer > 0.5) {
      tSer = 0;
      serialLines.push(JSON.stringify({ t: +t.toFixed(1), gas: Math.round(s.gas), temp: +s.temp.toFixed(1), hum: +s.hum.toFixed(1), wet: s.wet, v: +v.toFixed(2), wd: watchdog ? 1 : 0 }));
      if (serialLines.length > 14) serialLines.shift();
      updateSerial(false);
    }
  }

  function draw() {
    ctx.clearRect(0, 0, cv.width, cv.height);
    const css = getComputedStyle(document.documentElement);
    const ink = css.getPropertyValue('--ink').trim(), line = css.getPropertyValue('--line').trim(), acc = css.getPropertyValue('--accent').trim(), ora = css.getPropertyValue('--accent2').trim(), panel = css.getPropertyValue('--panel').trim(), canvas = css.getPropertyValue('--canvas').trim();
    ctx.fillStyle = canvas; ctx.fillRect(0, 0, cv.width, cv.height);
    ctx.strokeStyle = line; ctx.lineWidth = 1;
    for (let i = 1; i < W; i++) { ctx.beginPath(); ctx.moveTo(i * PX, 0); ctx.lineTo(i * PX, cv.height); ctx.stroke(); }
    for (let j = 1; j < Hh; j++) { ctx.beginPath(); ctx.moveTo(0, j * PX); ctx.lineTo(cv.width, j * PX); ctx.stroke(); }
    const P = (x, y) => [x * PX, cv.height - y * PX];
    if (document.getElementById('tTruth').checked) {
      const blob = (o, rgb, rad, a) => { const [cx, cy] = P(o.x, o.y); const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, rad * PX); g.addColorStop(0, `rgba(${rgb},${a})`); g.addColorStop(1, `rgba(${rgb},0)`); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, rad * PX, 0, 7); ctx.fill(); };
      blob(GAS, '224,86,31', 1.7, 0.45); blob(HEAT, '200,40,40', 1.5, 0.45);
      const [wx, wy] = P(WATER.x, WATER.y); ctx.fillStyle = 'rgba(40,120,220,.35)'; ctx.beginPath(); ctx.ellipse(wx, wy, WATER.rx * PX, WATER.ry * PX, 0, 0, 7); ctx.fill();
    }
    ctx.fillStyle = ink; ctx.globalAlpha = 0.8;
    OBST.forEach(o => { const [a, b] = P(o.x0, o.y1); ctx.fillRect(a, b, (o.x1 - o.x0) * PX, (o.y1 - o.y0) * PX); });
    ctx.globalAlpha = 1;
    ctx.strokeStyle = ink; ctx.lineWidth = 4; ctx.strokeRect(2, 2, cv.width - 4, cv.height - 4);
    /* dock */
    const [dx, dy] = P(START.x, START.y); ctx.strokeStyle = acc; ctx.setLineDash([5, 4]); ctx.lineWidth = 2; ctx.strokeRect(dx - 0.4 * PX, dy - 0.3 * PX, 0.8 * PX, 0.6 * PX); ctx.setLineDash([]);
    if (document.getElementById('tTrail').checked && trail.length > 1) {
      ctx.strokeStyle = acc; ctx.globalAlpha = 0.5; ctx.lineWidth = 2; ctx.beginPath();
      trail.forEach((p, i) => { const [x, y] = P(p[0], p[1]); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }); ctx.stroke(); ctx.globalAlpha = 1;
    }
    if (document.getElementById('tLidar').checked) {
      ctx.strokeStyle = ora; ctx.fillStyle = ora; ctx.globalAlpha = 0.18; ctx.lineWidth = 1;
      const [rx, ry] = P(R.x, R.y);
      for (let i = 0; i < 120; i++) {
        const a = R.th + i / 120 * Math.PI * 2, d = ray(R.x, R.y, a, 6);
        const [hx, hy] = P(R.x + Math.cos(a) * d, R.y + Math.sin(a) * d);
        ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(hx, hy); ctx.stroke();
      }
      ctx.globalAlpha = 0.95;
      for (let i = 0; i < 240; i++) { const a = R.th + i / 240 * Math.PI * 2, d = ray(R.x, R.y, a, 6); if (d < 6) { const [hx, hy] = P(R.x + Math.cos(a) * d, R.y + Math.sin(a) * d); ctx.fillRect(hx - 1.2, hy - 1.2, 2.4, 2.4); } }
      ctx.globalAlpha = 1;
    }
    /* hazards found */
    hazards.forEach(h => {
      const [x, y] = P(h.x, h.y); const c = h.sev === 'High' ? '#c0392b' : h.sev === 'Medium' ? '#d98e04' : '#2f7d3a';
      ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, 9, 0, 7); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(h.kind, x, y + 4);
      ctx.fillStyle = ink; ctx.font = '12px monospace'; ctx.fillText(h.id, x, y - 14);
    });
    /* robot */
    const [px, py] = P(R.x, R.y);
    ctx.save(); ctx.translate(px, py); ctx.rotate(-R.th);
    const L = LEN * PX, Wd = WID * PX;
    ctx.fillStyle = ink; [[-1, -1], [-1, 1], [1, -1], [1, 1]].forEach(([a, b]) => ctx.fillRect(a * 0.287 * L - 0.055 * L, b > 0 ? Wd / 2 - 1 : -Wd / 2 - 5, 0.11 * L, 6));
    ctx.fillStyle = acc; ctx.fillRect(-L / 2, -Wd / 2, L, Wd);
    ctx.fillStyle = panel; ctx.fillRect(-L / 2 + 6, -Wd / 2 + 6, L * 0.55, Wd - 12);
    ctx.fillStyle = ora; ctx.beginPath(); ctx.moveTo(L / 2 + 6, 0); ctx.lineTo(L / 2 - 10, -9); ctx.lineTo(L / 2 - 10, 9); ctx.fill();
    ctx.restore();
  }

  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (cv.offsetParent !== null) { step(dt); draw(); }
    requestAnimationFrame(frame);
  }

  /* ---- input ---- */
  window.addEventListener('keydown', e => {
    const k = e.key.toLowerCase();
    if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k) && cv.offsetParent !== null && !/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) { keys[k] = true; if (auto) { auto = false; setAutoBtn(); } e.preventDefault(); }
  });
  window.addEventListener('keyup', e => { delete keys[e.key.toLowerCase()]; });
  window.addEventListener('blur', () => { keys = {}; hold = {}; });
  document.querySelectorAll('[data-hold]').forEach(b => {
    const on = e => { hold[b.dataset.hold] = true; b.classList.add('held'); if (auto) { auto = false; setAutoBtn(); } e.preventDefault(); };
    const off = () => { delete hold[b.dataset.hold]; b.classList.remove('held'); };
    b.addEventListener('pointerdown', on); b.addEventListener('pointerup', off); b.addEventListener('pointerleave', off); b.addEventListener('pointercancel', off);
  });
  function setAutoBtn() { const b = document.getElementById('btnAuto'); b.classList.toggle('on', auto); b.textContent = auto ? 'Stop patrol' : 'Run patrol route'; }
  document.getElementById('btnAuto').onclick = () => { auto = !auto; if (auto) { wp = 0; linkCut = false; document.getElementById('btnLink').classList.remove('on'); } setAutoBtn(); };
  document.getElementById('btnLink').onclick = e => { linkCut = !linkCut; e.currentTarget.classList.toggle('on', linkCut); e.currentTarget.textContent = linkCut ? 'Restore link' : 'Cut link (test watchdog)';
    if (linkCut) { cmd = (ctl.v || ctl.w) ? ctl : { v: 0.5 * VMAX, w: 0 }; lastCmd = t; } else lastCmd = t; };
  document.getElementById('btnReset').onclick = reset;

  reset();
  requestAnimationFrame(frame);
  window.Sim = { reset };
})();
