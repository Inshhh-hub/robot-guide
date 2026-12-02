/* Tiny software 3D viewer for the robot. No libraries. Units are millimetres.
   Frame: +X forward, +Y left, +Z up, Z = 0 is the floor. */
(function () {
  const cv = document.getElementById('robotCanvas');
  if (!cv) return;
  const ctx = cv.getContext('2d');
  const side = document.getElementById('viewerSide');
  const exploder = document.getElementById('explode');

  const COL = { structure: '#8fc7c2', compute: '#1f7a5c', sensor: '#e0561f', drive: '#7d8a94', power: '#c9a227', rail: '#6aa9a4' };
  const DECKCOL = { 0: '#7d8a94', 1: '#e0561f', 2: '#0e8a82', 3: '#d1a21a' };

  const box = (x0, x1, y0, y1, z0, z1) => ({ t: 'box', x0, x1, y0, y1, z0, z1 });
  const cyl = (cx, cy, cz, axis, r, len) => ({ t: 'cyl', cx, cy, cz, axis, r, len });
  const mm = (x, y, z, w, d, h) => box(x - w / 2, x + w / 2, y - d / 2, y + d / 2, z, z + h);

  const PARTS = [
    { id: 'rails', name: 'Side rails', cat: 'structure', lvl: 0, deck: 0, info: 'Two 610 x 52 mm acrylic plates. Each rail is also the motor bracket for two motors.', prims: [box(-305, 305, 146.5, 150, 10, 62), box(-305, 305, -150, -146.5, 10, 62)] },
    { id: 'wheels', name: 'Wheels (4)', cat: 'drive', lvl: 0, deck: 0, info: '65 mm diameter, 26 mm wide, wheelbase 350 mm. Skid steering.', prims: [-175, 175].flatMap(x => [cyl(x, 164, 32.5, 'y', 32.5, 26), cyl(x, -164, 32.5, 'y', 32.5, 26)]) },
    { id: 'motors', name: 'JGB37-520 motors (4)', cat: 'drive', lvl: 0, deck: 0, info: '6 V, 200 rpm gear motors bolted straight onto the rails.', prims: [-175, 175].flatMap(x => [cyl(x, 118, 32.5, 'y', 18.5, 56), cyl(x, -118, 32.5, 'y', 18.5, 56)]) },
    { id: 'deck1', name: 'Deck 1: power and drive', cat: 'structure', lvl: 1, deck: 1, info: '610 x 300 mm at Z 56 to 62 mm. Holds the battery, motor driver and buck converter. The front 120 mm is an open sensor apron.', prims: [box(-305, 305, -150, 150, 56, 62)] },
    { id: 'battery', name: 'Battery pack', cat: 'power', lvl: 1, deck: 1, info: '6000 mAh 2-cell lithium pack, 7.4 V nominal, protected. Mounted so it can slide out sideways.', prims: [mm(-165, 0, 62, 120, 60, 40)] },
    { id: 'driver', name: 'Cytron MDD10A driver', cat: 'drive', lvl: 1, deck: 1, info: 'Dual channel 10 A driver. One channel per side. Needs air space around it.', prims: [mm(10, 0, 62, 55, 55, 28)] },
    { id: 'buck', name: '5 V buck converter', cat: 'power', lvl: 1, deck: 1, info: 'Steps the pack down to 5 V for the Pi and ESP32. 5 A required.', prims: [mm(95, 0, 62, 50, 30, 22)] },
    { id: 'mq', name: 'MQ gas sensor', cat: 'sensor', lvl: 1, deck: 1, info: 'Combustible gas sensor on the open front apron. Needs 10 to 15 minutes of warm-up.', prims: [mm(225, 70, 62, 32, 32, 30)] },
    { id: 'dht', name: 'DHT22', cat: 'sensor', lvl: 1, deck: 1, info: 'Temperature and humidity sensor, 76 mm from the MQ compartment.', prims: [mm(225, -70, 62, 22, 18, 32)] },
    { id: 'soil', name: 'Soil / wet-floor probe', cat: 'sensor', lvl: 1, deck: 1, info: 'Front probe that touches the floor to detect water.', prims: [mm(292, 0, 8, 10, 24, 54)] },
    { id: 'stand1', name: 'Standoffs, bay 1', cat: 'structure', lvl: 1.5, deck: 1, info: 'Six 80 mm standoffs between Deck 1 and Deck 2.', prims: [-295, -60, 140].flatMap(x => [mm(x, 140, 62, 8, 8, 80), mm(x, -140, 62, 8, 8, 80)]) },
    { id: 'deck2', name: 'Deck 2: compute and sensing', cat: 'structure', lvl: 2, deck: 2, info: '490 x 300 mm at Z 142 to 148 mm. Holds the Pi, ESP32, IMU and camera.', prims: [box(-305, 185, -150, 150, 142, 148)] },
    { id: 'pi', name: 'Raspberry Pi 4', cat: 'compute', lvl: 2, deck: 2, info: 'Runs Ubuntu, ROS 2, SLAM and Nav2.', prims: [mm(-250, 0, 148, 85, 56, 20)] },
    { id: 'esp', name: 'ESP32 DevKit', cat: 'compute', lvl: 2, deck: 2, info: 'Real-time brain: sensors, motors, watchdog, telemetry.', prims: [mm(-140, 0, 148, 55, 28, 12)] },
    { id: 'imu', name: 'MPU-6050', cat: 'sensor', lvl: 2, deck: 2, info: 'Accelerometer and gyroscope near the centre of the robot.', prims: [mm(-50, 0, 148, 20, 16, 4)] },
    { id: 'cam', name: 'ESP32-CAM', cat: 'sensor', lvl: 2, deck: 2, info: 'Camera board, upright at the front of Deck 2.', prims: [mm(165, 0, 148, 12, 30, 26)] },
    { id: 'stand2', name: 'Standoffs, bay 2', cat: 'structure', lvl: 2.5, deck: 2, info: 'Four 60 mm standoffs between Deck 2 and Deck 3.', prims: [-85, 85].flatMap(x => [mm(x, 75, 148, 8, 8, 60), mm(x, -75, 148, 8, 8, 60)]) },
    { id: 'deck3', name: 'Deck 3: LiDAR platform', cat: 'structure', lvl: 3, deck: 3, info: '200 x 180 mm at Z 208 to 214 mm. Nothing else is up here, so the LiDAR sees 360 degrees.', prims: [box(-100, 100, -90, 90, 208, 214)] },
    { id: 'lidar', name: 'RPLIDAR C1', cat: 'sensor', lvl: 3, deck: 3, info: '360 degree laser scanner. Scan plane is about 242 mm above the floor (assumed).', prims: [cyl(0, 0, 214, 'z', 28, 28)] }
  ];
  const byId = Object.fromEntries(PARTS.map(p => [p.id, p]));

  /* ---- build polygons in local coords ---- */
  const N = 14;
  function polysOf(p) {
    const out = [];
    for (const q of p.prims) {
      if (q.t === 'box') {
        const { x0, x1, y0, y1, z0, z1 } = q;
        const dx = x1 - x0, dy = y1 - y0, dz = z1 - z0;
        /* Large faces are split into tiles so the painter's sort stays correct for parts sitting on decks. */
        const face = (n, o, u, v) => {
          const lu = Math.hypot(u[0], u[1], u[2]), lv = Math.hypot(v[0], v[1], v[2]);
          const nu = Math.max(1, Math.ceil(lu / 80)), nv = Math.max(1, Math.ceil(lv / 80));
          const P = (i, j) => [o[0] + u[0] * i / nu + v[0] * j / nv, o[1] + u[1] * i / nu + v[1] * j / nv, o[2] + u[2] * i / nu + v[2] * j / nv];
          for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) out.push({ n, sub: nu * nv > 1, pts: [P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)] });
        };
        face([0, 0, 1], [x0, y0, z1], [dx, 0, 0], [0, dy, 0]);
        face([0, 0, -1], [x0, y0, z0], [dx, 0, 0], [0, dy, 0]);
        face([1, 0, 0], [x1, y0, z0], [0, dy, 0], [0, 0, dz]);
        face([-1, 0, 0], [x0, y0, z0], [0, dy, 0], [0, 0, dz]);
        face([0, 1, 0], [x0, y1, z0], [dx, 0, 0], [0, 0, dz]);
        face([0, -1, 0], [x0, y0, z0], [dx, 0, 0], [0, 0, dz]);
      } else {
        const { cx, cy, cz, axis, r, len } = q;
        const ring = [];
        for (let i = 0; i < N; i++) ring.push([Math.cos(i / N * 2 * Math.PI) * r, Math.sin(i / N * 2 * Math.PI) * r]);
        const at = (a, b, c) => axis === 'y' ? [cx + a, cy + c, cz + b] : axis === 'z' ? [cx + a, cy + b, cz + c] : [cx + c, cy + a, cz + b];
        const nrm = (a, b, c) => axis === 'y' ? [a, c, b] : axis === 'z' ? [a, b, c] : [c, a, b];
        const h0 = axis === 'z' ? 0 : -len / 2, h1 = axis === 'z' ? len : len / 2;
        for (let i = 0; i < N; i++) {
          const j = (i + 1) % N, a = ring[i], b = ring[j];
          const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, l = Math.hypot(mx, my);
          out.push({ n: nrm(mx / l, my / l, 0), pts: [at(a[0], a[1], h0), at(b[0], b[1], h0), at(b[0], b[1], h1), at(a[0], a[1], h1)] });
        }
        out.push({ n: nrm(0, 0, 1), pts: ring.map(r2 => at(r2[0], r2[1], h1)) });
        out.push({ n: nrm(0, 0, -1), pts: ring.slice().reverse().map(r2 => at(r2[0], r2[1], h0)) });
      }
    }
    return out;
  }
  PARTS.forEach(p => { p.polys = polysOf(p); });

  /* ---- state ---- */
  const S = { yaw: 2.55, pitch: 0.5, zoom: 1, tab: 'overview', sel: null, drag: null, moved: false, spin: true, explode: 0 };
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduce) S.spin = false;
  let drawn = [];

  function hexToRgb(h) { const n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }

  function colorFor(p) {
    if (S.tab === 'layout') return DECKCOL[p.deck];
    if (p.id === 'rails') return COL.rail;
    return COL[p.cat];
  }
  function fadedFor(p) {
    if (S.tab === 'sensors') return p.cat !== 'sensor';
    return false;
  }

  function draw() {
    const W = cv.width, H = cv.height;
    ctx.clearRect(0, 0, W, H);
    const cyaw = Math.cos(S.yaw), syaw = Math.sin(S.yaw), cp = Math.cos(S.pitch), sp = Math.sin(S.pitch);
    const scale = (W / 760) * S.zoom;
    const ox = W / 2, oy = H / 2 + 20;
    const L = [-0.35, -0.45, 0.82];
    const list = [];
    for (const p of PARTS) {
      const dz = p.lvl * S.explode * 55;
      for (const poly of p.polys) {
        const nx = poly.n[0] * cyaw - poly.n[1] * syaw, ny = poly.n[0] * syaw + poly.n[1] * cyaw, nz = poly.n[2];
        if (nx * cp + nz * -sp >= 0) continue;
        let dsum = 0;
        const sp2 = poly.pts.map(pt => {
          const x = pt[0], y = pt[1], z = pt[2] + dz - 110;
          const xr = x * cyaw - y * syaw, yr = x * syaw + y * cyaw;
          dsum += xr * cp - z * sp;
          return [ox - yr * scale, oy - (z * cp + xr * sp) * scale];
        });
        const lit = Math.max(0, nx * L[0] + ny * L[1] + nz * L[2]);
        list.push({ part: p, pts: sp2, sub: poly.sub, depth: dsum / poly.pts.length, shade: 0.55 + 0.45 * lit });
      }
    }
    list.sort((a, b) => b.depth - a.depth);
    drawn = list;
    const css = getComputedStyle(document.documentElement);
    for (const f of list) {
      const rgb = hexToRgb(colorFor(f.part));
      const faded = fadedFor(f.part);
      const k = f.shade;
      ctx.beginPath();
      f.pts.forEach((q, i) => i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]));
      ctx.closePath();
      ctx.globalAlpha = faded ? 0.22 : (f.part.cat === 'structure' && f.part.id.startsWith('deck') ? 0.92 : 1);
      const fill = `rgb(${rgb[0] * k | 0},${rgb[1] * k | 0},${rgb[2] * k | 0})`;
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.strokeStyle = f.sub ? fill : 'rgba(10,20,20,.45)';
      ctx.lineWidth = f.sub ? 1 : 0.8;
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    if (S.sel) {
      ctx.strokeStyle = css.getPropertyValue('--accent2').trim() || '#e0561f';
      ctx.lineWidth = 2.4;
      for (const f of list) if (f.part.id === S.sel) {
        ctx.beginPath();
        f.pts.forEach((q, i) => i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]));
        ctx.closePath();
        ctx.stroke();
      }
    }
  }

  function inPoly(pt, poly) {
    let c = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const a = poly[i], b = poly[j];
      if ((a[1] > pt[1]) !== (b[1] > pt[1]) && pt[0] < (b[0] - a[0]) * (pt[1] - a[1]) / (b[1] - a[1]) + a[0]) c = !c;
    }
    return c;
  }
  function pick(ev) {
    const r = cv.getBoundingClientRect();
    const pt = [(ev.clientX - r.left) * cv.width / r.width, (ev.clientY - r.top) * cv.height / r.height];
    for (let i = drawn.length - 1; i >= 0; i--) {
      if (fadedFor(drawn[i].part)) continue;
      if (inPoly(pt, drawn[i].pts)) return drawn[i].part.id;
    }
    return null;
  }

  /* ---- side panel ---- */
  const SPECS = [
    ['Overall size', '610 x 372 x 255 mm'], ['Estimated mass', 'about 3.5 kg'], ['Drive', '4WD skid steer'],
    ['Motors', '4 x JGB37-520, 6 V, 200 rpm'], ['Wheels', '65 mm dia, 26 mm wide'], ['Wheelbase', '350 mm'],
    ['Deck 1', 'Z 56 to 62 mm, 610 x 300'], ['Deck 2', 'Z 142 to 148 mm, 490 x 300'], ['Deck 3', 'Z 208 to 214 mm, 200 x 180'],
    ['LiDAR scan plane', 'about Z 242 mm (assumed)'], ['Material', '3.5 mm acrylic, laser cut'], ['Brain', 'Raspberry Pi 4 + ESP32']
  ];
  function renderSide() {
    const sel = S.sel && byId[S.sel];
    let html = '';
    if (sel) {
      html += `<h3>${sel.name}</h3><p>${sel.info}</p><button class="btn" id="clearSel">Clear selection</button><hr style="border:0;border-top:1px dashed var(--line);margin:12px 0">`;
    }
    if (S.tab === 'overview') {
      html += `<h3>${sel ? 'Colour key' : 'The whole robot'}</h3>`;
      if (!sel) html += '<p>A four-wheel skid-steer inspection robot with three decks. Click any part to learn what it does. Slide Explode to pull the decks apart.</p>';
      html += `<div class="legend"><span><i style="background:${COL.structure}"></i>Structure</span><span><i style="background:${COL.drive}"></i>Drive</span><span><i style="background:${COL.power}"></i>Power</span><span><i style="background:${COL.compute}"></i>Compute</span><span><i style="background:${COL.sensor}"></i>Sensors</span></div>`;
    } else if (S.tab === 'layout') {
      html += `<h3>Three decks</h3><div class="legend"><span><i style="background:${DECKCOL[1]}"></i>Deck 1: battery, driver, buck, front sensor apron</span><span><i style="background:${DECKCOL[2]}"></i>Deck 2: Pi, ESP32, IMU, camera</span><span><i style="background:${DECKCOL[3]}"></i>Deck 3: LiDAR alone</span><span><i style="background:${DECKCOL[0]}"></i>Rails, motors, wheels</span></div><p>Raise Explode to see the standoffs that set each gap.</p>`;
    } else if (S.tab === 'sensors') {
      html += `<h3>Sensors</h3><p>Everything else fades. Click one to select it.</p><div class="legend">` +
        PARTS.filter(p => p.cat === 'sensor').map(p => `<span><i style="background:${COL.sensor}"></i><button class="link" data-sel="${p.id}" style="font:inherit;background:none;border:0;color:var(--accent);cursor:pointer;padding:0;text-align:left">${p.name}</button></span>`).join('') + '</div>';
    } else {
      html += '<h3>Specifications</h3><table class="spec-table">' + SPECS.map(r => `<tr><td>${r[0]}</td><td>${r[1]}</td></tr>`).join('') + '</table><p class="muted" style="font-size:13px">Values from the Rev A chassis drawing. Some heights are assumed until measured on real parts.</p>';
    }
    side.innerHTML = html;
    const cl = side.querySelector('#clearSel'); if (cl) cl.onclick = () => { S.sel = null; renderSide(); draw(); };
    side.querySelectorAll('[data-sel]').forEach(b => b.onclick = () => { S.sel = b.dataset.sel; renderSide(); draw(); });
  }

  function setTab(t) {
    S.tab = t;
    document.querySelectorAll('[data-vtab]').forEach(b => b.setAttribute('aria-selected', String(b.dataset.vtab === t)));
    if (t === 'layout' && S.explode < 0.3) { S.explode = 0.6; exploder.value = 60; }
    renderSide(); draw();
  }
  document.querySelectorAll('[data-vtab]').forEach(b => b.addEventListener('click', () => setTab(b.dataset.vtab)));
  exploder.addEventListener('input', () => { S.explode = exploder.value / 100; draw(); });

  /* ---- input ---- */
  cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); S.drag = { x: e.clientX, y: e.clientY }; S.moved = false; S.spin = false; });
  cv.addEventListener('pointermove', e => {
    if (!S.drag) return;
    const dx = e.clientX - S.drag.x, dy = e.clientY - S.drag.y;
    if (Math.abs(dx) + Math.abs(dy) > 3) S.moved = true;
    S.yaw -= dx * 0.008; S.pitch = Math.max(0.05, Math.min(1.4, S.pitch + dy * 0.006));
    S.drag = { x: e.clientX, y: e.clientY };
    draw();
  });
  cv.addEventListener('pointerup', e => {
    S.drag = null;
    if (!S.moved) { const id = pick(e); S.sel = id; renderSide(); draw(); }
  });
  cv.addEventListener('wheel', e => { e.preventDefault(); S.zoom = Math.max(0.5, Math.min(2.6, S.zoom * (e.deltaY < 0 ? 1.08 : 0.92))); draw(); }, { passive: false });

  function loop() {
    if (S.spin && cv.offsetParent !== null) { S.yaw += 0.004; draw(); }
    requestAnimationFrame(loop);
  }

  window.Viewer = {
    focus(partId, tab) { setTab(tab || 'overview'); S.sel = partId; S.spin = false; renderSide(); draw(); },
    setSpin(on) { S.spin = on && !reduce; },
    redraw: draw
  };
  renderSide(); draw(); requestAnimationFrame(loop);
})();
