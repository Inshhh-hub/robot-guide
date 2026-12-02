/* Routing, components page, status, settings. */
(function () {
  const D = window.DATA;
  const $ = s => document.querySelector(s);
  const views = ['home', 'lessons', 'components', 'wiring', 'simulator', 'settings'];
  const SKEY = 'inspection-robot-settings-v1';
  let settings = { theme: 'auto', spin: 'on', cost: 0 };
  try { Object.assign(settings, JSON.parse(localStorage.getItem(SKEY) || '{}')); } catch (e) { /* ignore */ }
  const saveSettings = () => { try { localStorage.setItem(SKEY, JSON.stringify(settings)); } catch (e) { /* ignore */ } };

  /* ---- settings ---- */
  function applyTheme() {
    if (settings.theme === 'auto') document.documentElement.removeAttribute('data-theme');
    else document.documentElement.setAttribute('data-theme', settings.theme);
    if (window.Viewer) window.Viewer.redraw();
  }
  $('#themeSel').value = settings.theme;
  $('#spinSel').value = settings.spin;
  $('#costIn').value = settings.cost;
  $('#themeSel').onchange = e => { settings.theme = e.target.value; saveSettings(); applyTheme(); };
  $('#spinSel').onchange = e => { settings.spin = e.target.value; saveSettings(); window.Viewer.setSpin(settings.spin === 'on'); };
  $('#costIn').oninput = e => { settings.cost = e.target.value; saveSettings(); };
  $('#resetProg').onclick = () => { window.Lessons.reset(); };
  applyTheme();
  window.Viewer.setSpin(settings.spin === 'on');

  /* ---- status + footer ---- */
  $('#statusGrid').innerHTML = D.status.map(s => `<div class="status"><h3><span class="pill ${s.cls === 'good' ? 'low' : s.cls === 'warn' ? 'medium' : 'high'}">${s.title}</span></h3><ul>${s.items.map(i => `<li>${i}</li>`).join('')}</ul></div>`).join('');
  $('#teamLine').innerHTML = `<strong>${D.team.project}</strong><br>${D.team.members.join(' &middot; ')}<br>Guide: ${D.team.guide} &middot; ${D.team.dept}`;

  /* ---- components ---- */
  const PARTMAP = { 'Raspberry Pi 4': 'pi', 'ESP32 DevKit': 'esp', 'ESP32-CAM': 'cam', 'RPLIDAR C1': 'lidar', 'MQ gas sensor': 'mq', 'DHT22': 'dht', 'Soil moisture probe': 'soil', 'MPU-6050': 'imu', 'JGB37-520 gear motor x4': 'motors', 'Wheels, 65 mm x4': 'wheels', 'Motor driver': 'driver', 'Battery pack with BMS': 'battery', '5 V buck converter': 'buck', 'Side rails x2': 'rails', 'Decks x3': 'deck1' };
  const roles = ['All', ...new Set(D.components.map(c => c.role))];
  let role = 'All';
  function renderComps() {
    $('#compFilters').innerHTML = roles.map(r => `<button class="chip" aria-pressed="${r === role}" data-r="${r}">${r}</button>`).join('');
    $('#compFilters').querySelectorAll('.chip').forEach(b => b.onclick = () => { role = b.dataset.r; renderComps(); });
    $('#compGrid').innerHTML = D.components.filter(c => role === 'All' || c.role === role).map(c => `
      <article class="comp"><span class="role">${c.role}</span><h3>${c.name}</h3><p>${c.what}</p>
      <button class="link" data-lesson="${c.lesson}">Read lesson ${c.lesson}</button>
      <button class="link" data-part="${PARTMAP[c.name]}">Show in 3D</button>
      <div class="where">Location: ${c.where}</div></article>`).join('');
    $('#compGrid').querySelectorAll('[data-lesson]').forEach(b => b.onclick = () => { location.hash = 'lesson-' + b.dataset.lesson; });
    $('#compGrid').querySelectorAll('[data-part]').forEach(b => b.onclick = () => { location.hash = 'home'; setTimeout(() => { window.Viewer.focus(b.dataset.part, 'overview'); document.querySelector('.viewer-wrap').scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 30); });
  }
  renderComps();

  /* ---- routing ---- */
  function route() {
    const h = (location.hash || '#home').slice(1);
    let view = h, lesson = null;
    if (h.startsWith('lesson-')) { view = 'lessons'; lesson = parseInt(h.slice(7), 10) || 1; }
    if (h === 'lessons') { lesson = window.Lessons.current(); }
    if (!views.includes(view)) view = 'home';
    views.forEach(v => { $('#view-' + v).hidden = v !== view; });
    document.querySelectorAll('.nav a').forEach(a => a.classList.toggle('on', a.dataset.nav === view));
    if (view !== 'lessons') window.Lessons.stop();
    if (view === 'lessons') window.Lessons.open(lesson);
    if (view !== 'lessons') window.scrollTo({ top: 0 });
  }
  window.addEventListener('hashchange', route);
  route();
})();
