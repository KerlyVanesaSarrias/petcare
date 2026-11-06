(function () {
  'use strict';

  var D = window.PC;
  var $ = function (s, ctx) { return (ctx || document).querySelector(s); };
  var $$ = function (s, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(s)); };
  var ic = function (n, cls) { return '<svg class="ic ' + (cls || '') + '" aria-hidden="true"><use href="#i-' + n + '"/></svg>'; };
  var esc = function (v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var Q = new URLSearchParams(window.location.search);
  var page = document.body.dataset.page || '';
  var fmt = D.fmt;

  var flash = {
    get: function () { try { var v = sessionStorage.getItem('pc-toast'); sessionStorage.removeItem('pc-toast'); return v; } catch (e) { return null; } },
    set: function (v) { try { sessionStorage.setItem('pc-toast', v); } catch (e) {  } }
  };

  var role = page.indexOf('tutor-') === 0 ? 'tutor' : page.indexOf('prestador-') === 0 ? 'prestador' : null;
  var me = null;
  if (role) {
    me = D.currentUser();
    if (me && !me.active) { D.session.clear(); window.location.replace('../index.html'); return; }
    if (!me || me.role !== role) {
      me = D.db().users.filter(function (u) { return u.demo === role && u.active; })[0];
      if (!me) { window.location.replace('../index.html'); return; }
      D.session.set(me.id);
    }
  }
  var first = function (name) { return esc((name || '').split(/\s+/).filter(function (w) { return !/\.$/.test(w); })[0] || name); };

  function toast(msg, type) {
    var region = $('.toast-region');
    if (!region) {
      region = document.createElement('div');
      region.className = 'toast-region';
      region.setAttribute('aria-live', 'polite');
      document.body.appendChild(region);
    }
    var t = document.createElement('div');
    t.className = 'toast' + (type === 'error' ? ' toast--error' : '');
    t.setAttribute('role', 'status');
    t.innerHTML = ic(type === 'error' ? 'alert' : 'okc') + '<span>' + esc(msg) + '</span>';
    region.appendChild(t);
    setTimeout(function () { t.remove(); }, 2800);
  }
  function go(url, msg) { if (msg) flash.set(msg); window.location.href = url; }
  var pending = flash.get();
  if (pending) setTimeout(function () { toast(pending); }, 150);

  function setLoading(btn, text) {
    if (!btn) return;
    btn.dataset.label = btn.innerHTML;
    btn.classList.add('is-loading');
    btn.setAttribute('aria-busy', 'true');
    btn.innerHTML = '<span class="spinner" aria-hidden="true"></span>' + esc(text || 'Cargando…');
  }
  function clearLoading(btn) {
    if (!btn || !btn.dataset.label) return;
    btn.innerHTML = btn.dataset.label;
    btn.classList.remove('is-loading');
    btn.removeAttribute('aria-busy');
  }
  function later(fn) { setTimeout(fn, 600); }

  var BADGES = {
    pending: ['badge--pending', 'clock', 'Pendiente'],
    accepted: ['badge--accepted', 'okc', 'Aceptada'],
    rejected: ['badge--rejected', 'ban', 'Rechazada']
  };
  function badge(st) { var b = BADGES[st]; return '<span class="badge ' + b[0] + '">' + ic(b[1]) + b[2] + '</span>'; }
  function petDesc(p) {
    return [D.SPECIES[p.species], p.breed, D.SIZES[p.size], p.age === '' || p.age == null ? '' : p.age + (+p.age === 1 ? ' año' : ' años')]
      .filter(Boolean).map(esc).join(' · ');
  }
  function petShort(p) { return p ? esc(p.name) + ' · ' + esc((D.SPECIES[p.species] || '').toLowerCase()) + (p.size ? ' ' + esc(D.SIZES[p.size].toLowerCase()) : '') : 'Mascota eliminada'; }
  function initialsOf(u) { return esc(u.initials || D.initials(u.name)); }
  function speciesText(list) {
    var names = { perro: 'perros', gato: 'gatos', otro: 'otras mascotas' };
    var l = (list || []).map(function (s) { return names[s]; });
    return l.length > 1 ? l.slice(0, -1).join(', ') + ' y ' + l[l.length - 1] : l[0] || 'mascotas';
  }
  function emptyLi(icon, title, text, action) {
    return '<li class="empty-state" data-empty><span class="empty-state__icon">' + ic(icon, 'ic--40') + '</span><h2 class="t-h2" data-empty-title>' + title + '</h2><p>' + text + '</p>' + (action || '') + '</li>';
  }
  function notFound(what, href, label) {
    return '<div class="empty-state"><span class="empty-state__icon">' + ic('search', 'ic--40') + '</span><h2 class="t-h2">No encontramos ' + what + '</h2><p>Puede que se haya eliminado o que el enlace esté incompleto.</p><a class="btn btn--primary" href="' + href + '">' + label + '</a></div>';
  }

  function tutorRequestCard(r, tag) {
    var s = D.service(r.service) || {}, pv = D.user(s.provider) || {}, pet = D.pet(r.pet);
    var type = D.TYPES[s.type] || { label: '' };
    var extra = '';
    if (r.status === 'pending') extra = '<p class="t-caption">Enviada ' + fmt.created(r.created) + '</p>';
    if (r.status === 'rejected') extra = '<p class="t-caption">' + esc(r.reason || first(pv.name) + ' no puede atender en ese horario.') + '</p><a class="link" href="buscar.html?tipo=' + esc(s.type) + '">Buscar otra opción</a>';
    if (r.status === 'accepted' && r.date >= D.iso(D.today())) extra = '<p class="t-caption">Teléfono de ' + first(pv.name) + ': ' + esc(pv.phone) + '</p>';
    tag = tag || 'li';
    return '<' + tag + ' class="card" data-status="' + r.status + '">' +
      '<div class="card__row card__row--top"><div class="grow"><h2 class="t-h3">' + esc(s.name) + '</h2><p class="t-caption">' + esc(pv.name) + ' · ' + type.label + '</p></div>' + badge(r.status) + '</div>' +
      '<div class="meta"><span>' + ic('paw') + (pet ? esc(pet.name) : 'Mascota eliminada') + '</span><span>' + ic('calendar') + fmt.short(r.date) + ' · ' + esc(r.time) + '</span></div>' + extra +
      '</' + tag + '>';
  }
  function providerRequestCard(r) {
    var s = D.service(r.service) || {}, t = D.user(r.tutor) || {}, pet = D.pet(r.pet);
    return '<li data-status="' + r.status + '"><a class="card card--link" href="solicitud-detalle.html?id=' + r.id + '">' +
      '<div class="card__row"><span class="avatar avatar--sm avatar--pet" aria-hidden="true">' + ic('paw') + '</span>' +
      '<div class="grow"><h2 class="t-h3">' + esc(t.name) + '</h2><p class="t-caption">' + (pet ? esc(pet.name) + ' · ' + esc(D.SPECIES[pet.species]) + ' ' + esc((D.SIZES[pet.size] || '').toLowerCase()) : 'Mascota eliminada') + '</p></div>' + badge(r.status) + '</div>' +
      '<div class="meta"><span>' + ic(D.TYPES[s.type] ? D.TYPES[s.type].icon : 'brief') + esc(s.name) + '</span><span>' + ic('calendar') + fmt.short(r.date) + ' · ' + esc(r.time) + '</span></div>' +
      '</a></li>';
  }
  function serviceCard(s) {
    var pv = D.user(s.provider), next = D.nextSlots(s, 1)[0];
    return '<li data-tipo="' + s.type + '" data-ubicacion="' + esc(pv.location || 'otra') + '"><a class="card card--link" href="detalle.html?id=' + s.id + '">' +
      '<div class="card__row"><span class="avatar ' + esc(pv.color || '') + '" aria-hidden="true">' + initialsOf(pv) + '</span>' +
      '<div class="grow"><h2 class="t-h3 truncate">' + esc(pv.name) + '</h2><span class="tag tag--service">' + D.TYPES[s.type].label + '</span></div>' +
      '<div style="text-align:right"><p class="t-price">' + fmt.money(s.price) + '</p><p class="t-caption">por servicio</p></div></div>' +
      '<p>' + esc(s.name) + '</p>' +
      '<div class="meta"><span>' + ic('pin') + esc(pv.locLabel || 'Bogotá') + '</span><span>' + ic('shield') + (pv.exp ? esc(pv.exp) + ' años de experiencia' : 'Nuevo en PetCare') + '</span><span>' + ic('calendar') +
      (next ? 'Próximo: ' + fmt.short(next.date).toLowerCase() + ', ' + esc(next.time) : 'Sin horarios esta semana') + '</span></div>' +
      '</a></li>';
  }

  if (me) {
    $$('[data-bind="hello"]').forEach(function (e) { e.textContent = 'Hola, ' + (me.name.split(/\s+/)[0] || me.name); });
    $$('[data-bind="name"]').forEach(function (e) { e.textContent = me.name; });
    $$('[data-bind="email"]').forEach(function (e) { e.textContent = me.email; });
    $$('[data-bind="initials"]').forEach(function (e) { e.textContent = me.initials || D.initials(me.name); });
  }
  $$('[data-logout]').forEach(function (a) { a.addEventListener('click', function () { D.session.clear(); }); });

  var R = {};

  R['index'] = function () {
    var b = $('#reset-demo');
    if (b) b.addEventListener('click', function () { D.reset(); toast('Datos de ejemplo restablecidos'); });
  };

  R['tutor-inicio'] = function () {
    var pets = D.petsOf(me.id), reqs = D.requestsOfTutor(me.id);
    $('[data-bind="greet-sub"]').textContent = '¿Qué necesita ' + (pets[0] ? pets[0].name : 'tu mascota') + ' hoy?';
    $('#last-request').innerHTML = reqs.length ? tutorRequestCard(reqs[0], 'article')
      : '<div class="card"><p>Aún no has enviado solicitudes.</p><a class="link" href="buscar.html">Buscar un servicio</a></div>';
    $('#pet-chips').innerHTML = pets.map(function (p) { return '<a class="chip" href="mascotas.html">' + ic('paw', 'ic--18') + esc(p.name) + '</a>'; }).join('') +
      '<a class="chip" href="mascota-form.html">' + ic('plus', 'ic--18') + 'Agregar</a>';
  };

  R['tutor-buscar'] = function () {
    var sf = $('#search-form');
    var results = $('#results'), sk = $('#results-loading'), empty = $('#results-empty'), status = $('#results-status');
    results.innerHTML = D.searchable().map(serviceCard).join('');
    var tipo = Q.get('tipo'), q = Q.get('q');
    if (tipo && sf.querySelector('input[name="tipo"][value="' + tipo + '"]')) sf.querySelector('input[name="tipo"][value="' + tipo + '"]').checked = true;
    else if (q) sf.querySelector('input[name="tipo"][value="todos"]').checked = true;
    if (q) sf.q.value = q;
    var timer;
    function run(instant) {
      var t = sf.querySelector('input[name="tipo"]:checked').value, ub = sf.ubicacion.value, text = sf.q.value.trim().toLowerCase();
      results.hidden = true; empty.hidden = true; sk.hidden = false;
      status.textContent = 'Buscando servicios…';
      clearTimeout(timer);
      timer = setTimeout(function () {
        var n = 0;
        $$('[data-tipo]', results).forEach(function (c) {
          var ok = (t === 'todos' || c.dataset.tipo === t) && (ub === 'todas' || c.dataset.ubicacion === ub) && (!text || c.textContent.toLowerCase().indexOf(text) >= 0);
          c.hidden = !ok; if (ok) n++;
        });
        sk.hidden = true;
        var what = t === 'todos' ? 'servicios' : D.TYPES[t].plural;
        var where = ub === 'todas' ? 'Bogotá' : D.LOCATIONS[ub];
        if (n) { results.hidden = false; status.textContent = n + (n === 1 ? ' resultado' : ' resultados') + ' de ' + what + ' en ' + where; }
        else { empty.hidden = false; status.textContent = 'Sin resultados'; $('#empty-title').textContent = 'No encontramos ' + what + ' en ' + where; }
      }, instant ? 0 : 500);
    }
    sf.addEventListener('change', function () { run(); });
    sf.addEventListener('submit', function (e) { e.preventDefault(); run(); });
    sf.q.addEventListener('input', function () { run(); });
    $$('[data-clear-filters]').forEach(function (b) {
      b.addEventListener('click', function () {
        sf.querySelector('input[name="tipo"][value="todos"]').checked = true;
        sf.ubicacion.value = 'todas'; sf.q.value = ''; run();
      });
    });
    run(true);
  };

  R['tutor-detalle'] = function () {
    var s = D.service(Q.get('id')) || D.searchable()[0];
    var box = $('#svc-detail');
    if (!s || !s.active) { box.innerHTML = notFound('este servicio', 'buscar.html', 'Buscar servicios'); $('.layout-2__aside').hidden = true; document.body.classList.remove('has-actionbar'); return; }
    var pv = D.user(s.provider), next = D.nextSlots(s, 3);
    document.title = s.name + ' · ' + pv.name + ' · PetCare';
    box.innerHTML =
      '<div class="card__row"><span class="avatar avatar--lg ' + esc(pv.color || '') + '" aria-hidden="true">' + initialsOf(pv) + '</span>' +
      '<div class="grow stack" style="gap:6px"><h2 class="t-h2">' + esc(pv.name) + '</h2><span><span class="tag tag--service">' + D.TYPES[s.type].long + '</span></span>' +
      '<div class="meta"><span>' + ic('pin') + esc(pv.locLabel || 'Bogotá') + '</span></div></div></div>' +
      '<div class="grid-2"><div class="stat"><span class="stat__value stat__value--md">' + (pv.exp ? esc(pv.exp) + ' años' : 'Nuevo') + '</span><span class="stat__label">de experiencia</span></div>' +
      '<div class="stat"><span class="stat__value stat__value--md" style="text-transform:capitalize">' + speciesText(s.species) + '</span><span class="stat__label">mascotas que atiende</span></div></div>' +
      '<section class="card" aria-labelledby="h-svc"><div class="price-row"><h2 class="t-h3" id="h-svc">' + esc(s.name) + '</h2><p class="t-price">' + fmt.money(s.price) + '</p></div>' +
      '<p>' + esc(s.desc) + '</p><p class="note note--info">' + ic('info') + '<span>El pago se acuerda directamente con ' + first(pv.name) + '. PetCare no cobra por este servicio.</span></p></section>' +
      (pv.desc ? '<section class="stack" aria-labelledby="h-sobre"><h2 class="t-overline" id="h-sobre">Sobre ' + first(pv.name) + '</h2><p>' + esc(pv.desc) + '</p></section>' : '') +
      '<section class="stack" aria-labelledby="h-horarios"><h2 class="t-overline" id="h-horarios">Próximos horarios disponibles</h2>' +
      (next.length ? '<ul class="slots">' + next.map(function (x) { return '<li class="slot slot--static">' + fmt.dayShort(x.date) + ' ' + fmt.dayNum(x.date) + ' · ' + esc(x.time.replace(' a. m.', '').replace(' p. m.', '')) + '</li>'; }).join('') + '</ul>'
        : '<p class="t-secondary">Este prestador no tiene horarios libres en los próximos 14 días.</p>') + '</section>';
    $('#svc-price').textContent = fmt.money(s.price);
    $('#svc-name').textContent = s.name;
    var btn = $('#svc-request');
    btn.href = 'solicitar.html?id=' + s.id;
    if (!next.length) { btn.setAttribute('aria-disabled', 'true'); btn.removeAttribute('href'); btn.textContent = 'Sin horarios disponibles'; }
  };

  R['tutor-solicitar'] = function () {
    var s = D.service(Q.get('id'));
    var rf = $('#request-form');
    if (!s || !s.active) { $('.layout-2').innerHTML = notFound('este servicio', 'buscar.html', 'Buscar servicios'); document.body.classList.remove('has-actionbar'); return; }
    var pv = D.user(s.provider), pets = D.petsOf(me.id), days = D.days(s, 7);
    $('#sol-service').innerHTML = '<span class="avatar avatar--sm ' + esc(pv.color || '') + '" aria-hidden="true">' + initialsOf(pv) + '</span><div class="grow"><p class="t-strong">' + esc(s.name) + '</p><p class="t-caption">' + esc(pv.name) + ' · ' + fmt.money(s.price) + '</p></div>';
    $('#sol-name').textContent = s.name; $('#sol-provider').textContent = pv.name; $('#sol-price').textContent = fmt.money(s.price);
    $('#sol-pet-note').textContent = first(pv.name).replace(/&amp;/g, '&') + ' verá los datos y observaciones de tu mascota para preparar la atención.';
    $('#sol-slots-help').textContent = 'Solo ves los horarios que ' + (pv.name.split(/\s+/)[0]) + ' habilitó. Los tachados ya están reservados.';
    $('label[for="nota"]').textContent = 'Nota para ' + (pv.name.split(/\s+/)[0]) + ' (opcional)';
    $('#add-pet-link').href = 'mascota-form.html?volver=' + encodeURIComponent('solicitar.html?id=' + s.id);

    var firstOk = null;
    $('#pet-options').innerHTML = pets.length ? pets.map(function (p) {
      var ok = s.species.indexOf(p.species) >= 0; if (ok && !firstOk) firstOk = p.id;
      return '<label class="radio-card"><input type="radio" name="mascota" value="' + p.id + '"' + (ok ? '' : ' disabled') + (ok && firstOk === p.id ? ' checked' : '') + '>' +
        '<span class="grow"><span class="radio-card__title">' + esc(p.name) + '</span><span class="t-caption">' + (ok ? petDesc(p) : 'Este servicio es solo para ' + speciesText(s.species)) + '</span></span>' +
        '<span class="avatar avatar--sm avatar--pet">' + ic('paw') + '</span></label>';
    }).join('') : '<p class="note note--warn">' + ic('alert') + '<span>Aún no tienes mascotas registradas. Registra una para continuar.</span></p>';

    var firstDay = null;
    $('#days-month').textContent = fmt.month(0, D.parse(days[0].date).getMonth()) + ' ' + D.parse(days[0].date).getFullYear();
    $('#days').innerHTML = days.map(function (d) {
      if (d.open && !firstDay) firstDay = d.date;
      return '<label class="day"><input type="radio" name="dia" value="' + d.date + '"' + (d.open ? '' : ' disabled') + (firstDay === d.date && d.open ? ' checked' : '') + '>' +
        fmt.dayShort(d.date) + '<b>' + fmt.dayNum(d.date) + '</b>' + (d.open ? '' : '<span class="sr-only"> (sin horarios)</span>') + '</label>';
    }).join('');

    var steps = $$('[data-step]', rf), step = 0;
    var LABELS = ['Mascota', 'Fecha y hora', 'Revisar'];
    var back = $('#step-back'), next = $('#step-next');
    function renderSlots() {
      var dsel = rf.querySelector('input[name="dia"]:checked'), box = $('#slots'), title = $('#slots-title');
      if (!dsel) { box.innerHTML = ''; title.textContent = days.some(function (d) { return d.open; }) ? 'Elige un día para ver los horarios' : 'No hay horarios libres en los próximos 7 días'; return; }
      var day = days.filter(function (d) { return d.date === dsel.value; })[0];
      title.textContent = 'Horarios disponibles el ' + fmt.long(day.date).toLowerCase().replace(/ de \w+$/, '');
      var prev = rf.querySelector('input[name="hora"]:checked');
      box.innerHTML = day.slots.map(function (x, i) {
        return '<label class="slot" for="hora-' + i + '"><input type="radio" id="hora-' + i + '" name="hora" value="' + esc(x.time) + '"' + (x.taken ? ' disabled' : '') +
          (prev && prev.value === x.time && !x.taken ? ' checked' : '') + '>' + esc(x.time) + (x.taken ? '<span class="sr-only"> (no disponible)</span>' : '') + '</label>';
      }).join('');
    }
    function summary() {
      var p = D.pet((rf.querySelector('input[name="mascota"]:checked') || {}).value);
      var d = rf.querySelector('input[name="dia"]:checked'), h = rf.querySelector('input[name="hora"]:checked');
      return { servicio: s.name, prestador: pv.name, precio: fmt.money(s.price), mascota: p ? petShort(p).replace(/&amp;/g, '&') : '', fecha: d ? fmt.long(d.value) : '', hora: h ? h.value : '', nota: rf.nota.value.trim() };
    }
    function show(i) {
      step = i;
      steps.forEach(function (st, k) { st.hidden = k !== i; });
      $('#stepper-text').textContent = 'Paso ' + (i + 1) + ' de 3 · ' + LABELS[i];
      $('#stepper-left').textContent = i < 2 ? (2 - i) + ' más' : 'Último paso';
      $$('#stepper-bars i').forEach(function (b, k) { b.className = k < i ? 'is-done' : k === i ? 'is-current' : ''; });
      back.textContent = i === 0 ? 'Cancelar' : 'Atrás';
      next.textContent = i === 2 ? 'Enviar solicitud' : 'Continuar';
      if (i === 2) { var sm = summary(); Object.keys(sm).forEach(function (k) { $$('[data-sum="' + k + '"]').forEach(function (el) { el.textContent = sm[k] || 'Sin nota'; }); }); }
      var h = steps[i].querySelector('legend, h2'); if (h) { h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: true }); }
      window.scrollTo(0, 0);
    }
    rf.addEventListener('change', function (e) {
      if (e.target.name === 'dia') renderSlots();
      var g = e.target.closest('[data-required-group]'); if (g) clearError(g);
    });
    back.addEventListener('click', function () { if (step === 0) window.location.href = 'detalle.html?id=' + s.id; else show(step - 1); });
    rf.addEventListener('submit', function (e) {
      e.preventDefault();
      var first = null;
      $$('[data-required-group]', steps[step]).forEach(function (g) {
        if (!g.querySelector('input:checked')) { showError(g, g.dataset.error); first = first || g.querySelector('input:not(:disabled)') || g; }
      });
      if (first) { if (first.focus) first.focus(); return; }
      if (step < 2) { show(step + 1); return; }
      var d = rf.querySelector('input[name="dia"]:checked').value, h = rf.querySelector('input[name="hora"]:checked').value;
      if (D.isBooked(s.id, d, h)) { toast('Ese horario se acaba de ocupar. Elige otro.', 'error'); renderSlots(); show(1); return; }
      var req = { id: D.uid('r'), service: s.id, tutor: me.id, pet: rf.querySelector('input[name="mascota"]:checked').value, date: d, time: h,
        note: rf.nota.value.trim(), status: 'pending', created: new Date().toISOString() };
      D.db().requests.push(req); D.save();
      setLoading(next, 'Enviando solicitud…');
      later(function () { go('enviada.html?id=' + req.id); });
    });
    renderSlots(); show(0);
  };

  R['tutor-enviada'] = function () {
    var r = D.request(Q.get('id')) || D.requestsOfTutor(me.id)[0];
    if (!r) { $('#sent-card').outerHTML = notFound('la solicitud', 'solicitudes.html', 'Ver mis solicitudes'); return; }
    var s = D.service(r.service) || {}, pv = D.user(s.provider) || {}, pet = D.pet(r.pet);
    $('#sent-text').textContent = (pv.name || '').split(/\s+/)[0] + ' ya la recibió. Verás su respuesta en Mis solicitudes.';
    $('#sent-card').innerHTML =
      '<div class="card__row card__row--top"><div class="grow"><h2 class="t-h3">' + esc(s.name) + '</h2><p class="t-caption">' + esc(pv.name) + ' · ' + fmt.money(s.price || 0) + '</p></div>' + badge(r.status) + '</div>' +
      '<div class="meta"><span>' + ic('paw') + petShort(pet) + '</span><span>' + ic('calendar') + fmt.long(r.date) + '</span><span>' + ic('clock') + esc(r.time) + '</span></div>';
  };

  R['tutor-solicitudes'] = function () {
    $('#req-list').innerHTML = D.requestsOfTutor(me.id).map(function (r) { return tutorRequestCard(r); }).join('') +
      emptyLi('clipboard', 'No tienes solicitudes', 'Cuando envíes una solicitud aparecerá aquí con su estado.', '<a class="btn btn--primary" href="buscar.html">Buscar servicios</a>');
  };

  function renderPets() {
    var pets = D.petsOf(me.id);
    $('[data-pet-list]').innerHTML = pets.map(function (p) {
      return '<li class="card" data-removable>' +
        '<div class="card__row"><span class="avatar avatar--pet" aria-hidden="true">' + ic('paw', 'ic--24') + '</span>' +
        '<div class="grow"><h2 class="t-h3">' + esc(p.name) + '</h2><p class="t-caption">' + petDesc(p) + '</p></div>' +
        '<a class="icon-btn" href="mascota-form.html?id=' + p.id + '" aria-label="Editar a ' + esc(p.name) + '">' + ic('edit') + '</a>' +
        '<button type="button" class="icon-btn icon-btn--danger" data-dialog="dlg-delete" data-name="' + esc(p.name) + '" data-id="' + p.id + '" aria-label="Eliminar a ' + esc(p.name) + '">' + ic('trash') + '</button></div>' +
        (p.notes ? '<p class="note note--pet">' + ic('info') + '<span>' + esc(p.notes) + '</span></p>' : '') + '</li>';
    }).join('');
    $('[data-pet-empty]').hidden = pets.length > 0;
  }
  R['tutor-mascotas'] = renderPets;

  R['tutor-mascota-form'] = function () {
    var p = D.pet(Q.get('id'));
    if (p && p.owner === me.id) {
      $('.topbar__title').textContent = 'Editar mascota'; document.title = 'Editar a ' + p.name + ' · PetCare';
      var f = $('#pet-form');
      f.nombre.value = p.name; f.raza.value = p.breed || ''; f.edad.value = p.age; f.observaciones.value = p.notes || '';
      var sp = f.querySelector('input[name="especie"][value="' + p.species + '"]'); if (sp) sp.checked = true;
      var sz = f.querySelector('input[name="tamano"][value="' + p.size + '"]'); if (sz) sz.checked = true;
      f.querySelector('[type="submit"]').textContent = 'Guardar cambios';
    }
    var back = safeBack(); if (back) $('.topbar .icon-btn').href = back;
  };
  function safeBack() { var v = Q.get('volver'); return v && /^[\w-]+\.html(\?[\w=&%.-]*)?$/.test(v) ? v : null; }

  R['tutor-perfil'] = function () {  };

  R['prestador-inicio'] = function () {
    var svcs = D.servicesOf(me.id), reqs = D.requestsOfProvider(me.id);
    var types = svcs.length ? D.TYPES[svcs[0].type].long : 'Sin servicios publicados';
    $('[data-bind="provider-sub"]').textContent = types + (me.locLabel ? ' · ' + me.locLabel.split(',')[0] : '');
    var pend = reqs.filter(function (r) { return r.status === 'pending'; }).sort(function (a, b) { return (a.date + D.hourValue(a.time)).localeCompare(b.date + D.hourValue(b.time)); });
    var t = D.today(), mon = D.addDays(t, -((t.getDay() + 6) % 7)), sun = D.addDays(mon, 6), now = new Date();
    var week = reqs.filter(function (r) { return r.status === 'accepted' && r.date >= D.iso(mon) && r.date <= D.iso(sun); }).length;
    var upcoming = reqs.filter(function (r) {
      return r.status === 'accepted' && (r.date > D.iso(t) || (r.date === D.iso(t) && D.hourValue(r.time) > now.getHours() * 60 + now.getMinutes()));
    }).sort(function (a, b) { return a.date === b.date ? D.hourValue(a.time) - D.hourValue(b.time) : a.date.localeCompare(b.date); })[0];
    $('#st-pending').textContent = pend.length;
    $('#st-week').textContent = week;
    $('#st-active').textContent = svcs.filter(function (s) { return s.active; }).length;
    $('#st-next').textContent = upcoming ? (upcoming.date === D.iso(t) ? 'Hoy' : fmt.short(upcoming.date)) + ' · ' + upcoming.time : 'Sin turnos';
    $('#pending-list').innerHTML = pend.length ? pend.slice(0, 3).map(providerRequestCard).join('')
      : '<li class="card"><p class="t-secondary">No tienes solicitudes por responder.</p></li>';
  };

  R['prestador-solicitudes'] = function () {
    var reqs = D.requestsOfProvider(me.id).sort(function (a, b) { return b.created.localeCompare(a.created); });
    $('#p-list').innerHTML = reqs.map(providerRequestCard).join('') + emptyLi('clipboard', 'No tienes solicitudes', 'Cuando un tutor te envíe una solicitud aparecerá aquí.');
  };

  var currentReq = null;
  R['prestador-solicitud-detalle'] = function () {
    var reqs = D.requestsOfProvider(me.id);
    var r = D.request(Q.get('id'));
    if (!r || reqs.indexOf(r) < 0) r = Q.get('id') ? null : reqs.filter(function (x) { return x.status === 'pending'; })[0];
    if (!r) { $('.layout-2').innerHTML = notFound('la solicitud', 'solicitudes.html', 'Ver solicitudes recibidas'); document.body.classList.remove('has-actionbar'); return; }
    currentReq = r;
    var s = D.service(r.service), t = D.user(r.tutor), pet = D.pet(r.pet);
    document.title = 'Solicitud de ' + t.name + ' · PetCare';
    var decided = r.status !== 'pending';
    $('#req-detail').innerHTML =
      '<div class="row">' + badge(r.status) + '<span class="t-caption">Recibida ' + fmt.created(r.created) + '</span></div>' +
      (decided ? '<p class="note note--info">' + ic('info') + '<span>' + (r.status === 'accepted'
        ? 'Aceptaste esta solicitud. Teléfono de ' + first(t.name) + ': ' + esc(t.phone) + '.'
        : 'Rechazaste esta solicitud' + (r.reason ? ' (' + esc(r.reason.toLowerCase()) + ')' : '') + '. ' + first(t.name) + ' ya puede verlo.') + '</span></p>' : '') +
      '<section class="card" aria-labelledby="h-s"><div class="price-row"><h2 class="t-h3" id="h-s">' + esc(s.name) + '</h2><p class="t-price">' + fmt.money(s.price) + '</p></div>' +
      '<div class="meta"><span>' + ic('calendar') + fmt.long(r.date) + '</span><span>' + ic('clock') + esc(r.time) + '</span></div>' +
      (r.note ? '<p class="t-caption">Nota: “' + esc(r.note) + '”</p>' : '') + '</section>' +
      (pet ? '<section class="card card--pet" aria-labelledby="h-pet"><div class="card__row"><span class="avatar avatar--pet" aria-hidden="true">' + ic('paw', 'ic--24') + '</span>' +
        '<div class="grow"><h2 class="t-h3" id="h-pet">' + esc(pet.name) + '</h2><p class="t-caption">Mascota de ' + esc(t.name) + '</p></div></div>' +
        '<dl class="kv"><dt>Especie</dt><dd>' + esc(D.SPECIES[pet.species]) + '</dd><dt>Raza</dt><dd>' + esc(pet.breed || 'Sin dato') + '</dd><dt>Edad</dt><dd>' + esc(pet.age) + (+pet.age === 1 ? ' año' : ' años') + '</dd><dt>Tamaño</dt><dd>' + esc(D.SIZES[pet.size] || 'Sin dato') + '</dd></dl>' +
        (pet.notes ? '<p class="note note--warn">' + ic('alert') + '<span><b>Observaciones:</b> ' + esc(pet.notes) + '</span></p>' : '<p class="t-caption">Sin observaciones.</p>') + '</section>'
        : '<p class="note note--warn">' + ic('alert') + '<span>El tutor eliminó esta mascota de su perfil.</span></p>') +
      '<section class="card" style="flex-direction:row;align-items:center" aria-label="Tutor"><span class="avatar avatar--sm" aria-hidden="true">' + initialsOf(t) + '</span>' +
      '<div class="grow"><p class="t-strong">' + esc(t.name) + '</p><p class="t-caption">' + (r.status === 'accepted' ? 'Teléfono: ' + esc(t.phone) : 'Verás su teléfono cuando aceptes.') + '</p></div></section>';
    $$('[data-bind="tutor-first"]').forEach(function (e) { e.textContent = (t.name || '').split(/\s+/)[0]; });
    $('#ask-pet').textContent = '¿Puedes atender a ' + (pet ? pet.name : 'esta mascota') + '?';
    if (decided) { $('.layout-2__aside').hidden = true; document.body.classList.remove('has-actionbar'); }
    $('#btn-accept').addEventListener('click', function () {
      var b = this; r.status = 'accepted'; D.save(); setLoading(b, 'Aceptando…');
      later(function () { go('solicitudes.html', 'Solicitud aceptada. ' + t.name.split(/\s+/)[0] + ' ya puede verla'); });
    });
  };

  R['prestador-servicios'] = function () {
    var svcs = D.servicesOf(me.id);
    $('#svc-list').innerHTML = svcs.length ? svcs.map(function (s) {
      return '<li class="card" data-service>' +
        '<div class="price-row"><div class="stack" style="gap:6px"><h2 class="t-h3">' + esc(s.name) + '</h2><span><span class="tag tag--service">' + D.TYPES[s.type].label + '</span></span></div><p class="t-price">' + fmt.money(s.price) + '</p></div>' +
        '<hr class="divider"><div class="card__row">' +
        '<input type="checkbox" class="switch" role="switch" id="sw-' + s.id + '" data-id="' + s.id + '"' + (s.active ? ' checked' : '') + ' data-confirm-off="dlg-svc" data-name="' + esc(s.name) + '" aria-describedby="sw-' + s.id + '-help">' +
        '<label class="grow" for="sw-' + s.id + '"><span class="t-label" data-switch-title style="display:block">' + (s.active ? 'Activo' : 'Inactivo') + '</span><span class="t-caption" id="sw-' + s.id + '-help" data-switch-help>' + (s.active ? 'Aparece en la búsqueda' : 'No aparece en la búsqueda') + '</span></label>' +
        '<a class="btn btn--ghost btn--sm" href="servicio-form.html?id=' + s.id + '">' + ic('edit', 'ic--18') + 'Editar</a></div></li>';
    }).join('') : '<li class="empty-state" style="grid-column:1/-1"><span class="empty-state__icon">' + ic('brief', 'ic--40') + '</span><h2 class="t-h2">Aún no publicas servicios</h2><p>Publica tu primer servicio para que los tutores te encuentren en la búsqueda.</p></li>';
  };

  R['prestador-servicio-form'] = function () {
    var s = D.service(Q.get('id'));
    if (s && s.provider === me.id) {
      var f = $('#service-form');
      $('.topbar__title').textContent = 'Editar servicio'; document.title = 'Editar ' + s.name + ' · PetCare';
      f.tipo.value = s.type; f.nombre.value = s.name; f.descripcion.value = s.desc; f.precio.value = s.price;
      f.querySelector('[type="submit"]').textContent = 'Guardar cambios';
    }
  };

  function renderDays(s) {
    var order = ['lun', 'mar', 'mie', 'jue', 'vie', 'sab', 'dom'];
    $('#day-rows').innerHTML = order.map(function (wd) {
      var on = (s.slots[wd] || []).length > 0, name = D.WEEK_NAMES[wd];
      return '<div class="day-row" data-day="' + wd + '" role="group" aria-labelledby="d-' + wd + '">' +
        '<div class="card__row"><span class="grow t-strong" id="d-' + wd + '">' + name + '</span><span class="t-caption" data-day-info aria-live="polite"></span>' +
        '<input type="checkbox" class="switch" role="switch" aria-label="Atiendo el ' + name.toLowerCase() + '"' + (on ? ' checked' : '') + '></div>' +
        '<div class="slots">' + D.HOURS.map(function (h) {
          return '<label class="slot"><input type="checkbox" name="' + wd + '" value="' + esc(h) + '"' + ((s.slots[wd] || []).indexOf(h) >= 0 ? ' checked' : '') + '>' + esc(h) + '</label>';
        }).join('') + '</div></div>';
    }).join('');
    bindDayRows();
  }
  function bindDayRows() {
    $$('[data-day]').forEach(function (row) {
      var sw = row.querySelector('.switch'), slots = row.querySelector('.slots'), info = row.querySelector('[data-day-info]');
      function upd() {
        slots.classList.toggle('is-off', !sw.checked);
        $$('input', slots).forEach(function (i) { i.disabled = !sw.checked; });
        var n = $$('input:checked', slots).length;
        info.textContent = !sw.checked ? 'No atiendo' : n ? n + (n === 1 ? ' horario' : ' horarios') : 'Elige horarios';
      }
      row.addEventListener('change', upd); upd();
    });
  }
  R['prestador-disponibilidad'] = function () {
    var svcs = D.servicesOf(me.id), sel = $('#servicio');
    if (!svcs.length) {
      $('#agenda-form').innerHTML = '<div class="empty-state"><span class="empty-state__icon">' + ic('calendar', 'ic--40') + '</span><h2 class="t-h2">Primero publica un servicio</h2><p>Los horarios se definen para cada servicio.</p><a class="btn btn--primary" href="servicio-form.html">Publicar servicio</a></div>';
      document.body.classList.remove('has-actionbar'); return;
    }
    sel.innerHTML = svcs.map(function (s) { return '<option value="' + s.id + '">' + esc(s.name) + '</option>'; }).join('');
    if (Q.get('id') && D.service(Q.get('id'))) sel.value = Q.get('id');
    sel.addEventListener('change', function () { renderDays(D.service(sel.value)); });
    renderDays(D.service(sel.value));
  };

  R['prestador-perfil'] = function () {
    var f = $('#provider-form');
    f.nombre.value = me.name; f.descripcion.value = me.desc || ''; f.experiencia.value = me.exp || 0; f.telefono.value = me.phone || ''; f.ubicacion.value = me.locLabel || '';
  };

  R['prestador-resumen'] = function () {
    var reqs = D.requestsOfProvider(me.id), t = D.today();
    var months = [3, 2, 1, 0].map(function (k) { var d = new Date(t.getFullYear(), t.getMonth() - k, 1); return { key: d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2), m: d.getMonth(), y: d.getFullYear(), current: k === 0 }; });
    function inMonth(key) { return reqs.filter(function (r) { return r.date.slice(0, 7) === key; }); }
    var counts = months.map(function (m) { return inMonth(m.key).length; }), max = Math.max.apply(null, counts.concat([1]));
    $('#rep-bars').innerHTML = months.map(function (m, i) {
      return '<div class="bars__col"><span class="bars__value">' + counts[i] + '</span><span class="bars__bar' + (m.current ? ' bars__bar--current' : '') + '" style="height:' + Math.round(counts[i] / max * 120) + 'px"></span>' + fmt.monthShort(m.m) + '</div>';
    }).join('');
    $('#rep-bars').setAttribute('aria-label', months.map(function (m, i) { return fmt.month(m.y, m.m) + ' ' + counts[i]; }).join(', ') + ' (el último mes está en curso)');
    $('#rep-current').textContent = fmt.month(0, months[3].m) + ' en curso';
    var chips = months.slice(1).reverse();
    $('#rep-months').innerHTML = chips.map(function (m) {
      return '<label class="chip"><input type="radio" name="mes" value="' + m.key + '" data-label="' + MONTHS_L(m.m) + '"' + (m.key === months[2].key ? ' checked' : '') + '>' + fmt.month(m.y, m.m) + '</label>';
    }).join('');
    function MONTHS_L(m) { return fmt.month(0, m).toLowerCase(); }
    function show() {
      var sel = $('#rep-months input:checked'), list = inMonth(sel.value);
      $('#rep-r').textContent = list.length;
      $('#rep-a').textContent = list.filter(function (r) { return r.status === 'accepted'; }).length;
      $('#rep-n').textContent = list.filter(function (r) { return r.status === 'rejected'; }).length;
      $('#rep-month').textContent = sel.dataset.label;
      var by = {}; D.servicesOf(me.id).forEach(function (s) { by[s.id] = { name: s.name, n: 0 }; });
      list.forEach(function (r) { if (by[r.service]) by[r.service].n++; });
      var arr = Object.keys(by).map(function (k) { return by[k]; }).sort(function (a, b) { return b.n - a.n; }), mx = Math.max.apply(null, arr.map(function (x) { return x.n; }).concat([1]));
      $('#rep-services').innerHTML = arr.length ? arr.map(function (x) {
        return '<div class="hbar"><span>' + esc(x.name) + '</span><b>' + x.n + '</b><span class="hbar__track"><span class="hbar__fill" style="width:' + (x.n / mx * 100) + '%"></span></span></div>';
      }).join('') : '<p class="t-caption">Aún no tienes servicios publicados.</p>';
    }
    $('#report').addEventListener('change', show); show();
    var hist = reqs.filter(function (r) { return r.status !== 'pending'; }).sort(function (a, b) { return b.date.localeCompare(a.date); }).slice(0, 4);
    $('#rep-history').innerHTML = hist.length ? hist.map(function (r) {
      var s = D.service(r.service), u = D.user(r.tutor), p = D.pet(r.pet);
      return '<li class="card" style="flex-direction:row;align-items:center"><div class="grow"><p class="t-strong">' + esc(u.name) + (p ? ' · ' + esc(p.name) : '') + '</p><p class="t-caption">' + esc(s.name) + ' · ' + fmt.short(r.date).toLowerCase() + '</p></div>' + badge(r.status) + '</li>';
    }).join('') : '<li class="card"><p class="t-secondary">Aún no tienes solicitudes respondidas.</p></li>';
  };

  if (R[page]) R[page]();

  $$('[data-toggle-password]').forEach(function (b) {
    b.addEventListener('click', function () {
      var input = b.parentElement.querySelector('input');
      var show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      b.setAttribute('aria-pressed', show ? 'true' : 'false');
      b.setAttribute('aria-label', show ? 'Ocultar contraseña' : 'Mostrar contraseña');
    });
  });

  function fieldOf(el) { return el.closest('.field') || el.closest('fieldset') || el.parentElement; }
  function showError(el, msg) {
    var field = fieldOf(el);
    var err = field.querySelector(':scope > .field__error');
    if (!err) {
      err = document.createElement('p');
      err.className = 'field__error';
      err.id = (el.id || el.getAttribute('name') || 'campo') + '-error';
      field.appendChild(err);
    }
    err.innerHTML = ic('alert') + '<span>' + esc(msg) + '</span>';
    el.setAttribute('aria-invalid', 'true');
    var target = el.matches('input,select,textarea') ? el : el.querySelector('input');
    if (target) {
      var d = (target.getAttribute('aria-describedby') || '').split(' ').filter(Boolean);
      if (d.indexOf(err.id) < 0) d.push(err.id);
      target.setAttribute('aria-describedby', d.join(' '));
    }
  }
  function clearError(el) {
    var field = fieldOf(el);
    var err = field && field.querySelector(':scope > .field__error');
    if (err) err.remove();
    el.removeAttribute('aria-invalid');
  }
  function validate(form) {
    var firstBad = null;
    $$('input,select,textarea', form).forEach(function (el) {
      if (el.type === 'radio' || el.disabled) return;
      var v = (el.value || '').trim(), msg = '';
      if (el.type === 'checkbox') { if (el.required && !el.checked) msg = el.dataset.error || 'Debes marcar esta casilla para continuar.'; }
      else if (el.required && !v) msg = el.dataset.error || 'Este campo es obligatorio.';
      else if (v && el.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) msg = 'Escribe un correo válido, por ejemplo nombre@correo.com.';
      else if (v && el.minLength > 0 && v.length < el.minLength) msg = 'Debe tener mínimo ' + el.minLength + ' caracteres. Te faltan ' + (el.minLength - v.length) + '.';
      else if (v && el.type === 'number' && (isNaN(+v) || (el.min !== '' && +v < +el.min) || (el.max !== '' && +v > +el.max))) msg = el.dataset.error || 'Revisa el número ingresado.';
      if (msg) { showError(el, msg); firstBad = firstBad || el; } else if (el.getAttribute('aria-invalid')) clearError(el);
    });
    $$('[data-required-group]', form).forEach(function (g) {
      if (!g.querySelector('input:checked')) { showError(g, g.dataset.error || 'Elige una opción.'); firstBad = firstBad || g.querySelector('input:not(:disabled)'); }
      else clearError(g);
    });
    if (firstBad) firstBad.focus();
    return !firstBad;
  }
  var val = function (form, name) { var el = form.querySelector('[name="' + name + '"]'); if (!el) return ''; if (el.type === 'radio') { var c = form.querySelector('[name="' + name + '"]:checked'); return c ? c.value : ''; } return el.value.trim(); };

  var handlers = {
    login: function (form, btn) {
      var u = D.userByEmail(form.email.value);
      setLoading(btn, 'Ingresando…');
      later(function () {
        clearLoading(btn);
        if (!u) { showError(form.password, 'El correo o la contraseña no coinciden. Revísalos e intenta de nuevo.'); form.password.focus(); return; }
        if (!u.active) { showError(form.email, 'Esta cuenta está desactivada. Crea una cuenta nueva o restablece los datos de ejemplo.'); form.email.focus(); return; }
        D.session.set(u.id);
        go(u.role === 'prestador' ? 'prestador/inicio.html' : 'tutor/inicio.html');
      });
    },
    registro: function (form, btn) {
      var email = val(form, 'email').toLowerCase();
      if (D.userByEmail(email)) { showError(form.email, 'Ya existe una cuenta con este correo. Inicia sesión o usa otro correo.'); form.email.focus(); return; }
      var rol = val(form, 'rol'), name = val(form, 'nombre');
      var u = { id: D.uid('u'), role: rol, name: name, email: email, phone: '', active: true };
      if (rol === 'prestador') { u.desc = ''; u.exp = 0; u.location = 'otra'; u.locLabel = ''; u.color = ''; }
      D.db().users.push(u); D.save(); D.session.set(u.id);
      setLoading(btn, 'Creando cuenta…');
      later(function () {
        if (rol === 'prestador') go('prestador/perfil.html', 'Cuenta creada. Completa tu perfil para que los tutores te conozcan');
        else go('tutor/mascota-form.html', 'Cuenta creada. Ahora registra a tu mascota');
      });
    },
    pet: function (form, btn) {
      var p = D.pet(Q.get('id')), isNew = !p || p.owner !== me.id;
      if (isNew) { p = { id: D.uid('p'), owner: me.id }; D.db().pets.push(p); }
      p.name = val(form, 'nombre'); p.species = val(form, 'especie'); p.breed = val(form, 'raza');
      p.age = +val(form, 'edad'); p.size = val(form, 'tamano'); p.notes = val(form, 'observaciones');
      D.save(); setLoading(btn, 'Guardando…');
      later(function () { go(safeBack() || 'mascotas.html', isNew ? p.name + ' quedó registrado en tus mascotas' : 'Cambios guardados'); });
    },
    service: function (form, btn) {
      var s = D.service(Q.get('id')), isNew = !s || s.provider !== me.id;
      var SP = { veterinaria: ['perro', 'gato', 'otro'], peluqueria: ['perro', 'gato'], paseo: ['perro'], guarderia: ['perro'] };
      if (isNew) { s = { id: D.uid('s'), provider: me.id, active: true, slots: { lun: [], mar: [], mie: [], jue: [], vie: [], sab: [], dom: [] } }; D.db().services.push(s); }
      if (isNew || s.type !== val(form, 'tipo')) s.species = SP[val(form, 'tipo')];
      s.type = val(form, 'tipo'); s.name = val(form, 'nombre'); s.desc = val(form, 'descripcion'); s.price = +val(form, 'precio');
      D.save(); setLoading(btn, isNew ? 'Publicando…' : 'Guardando…');
      later(function () { go(isNew ? 'disponibilidad.html?id=' + s.id : 'servicios.html', isNew ? 'Servicio publicado. Ahora define sus horarios' : 'Cambios guardados'); });
    },
    agenda: function (form, btn) {
      var s = D.service($('#servicio').value);
      $$('[data-day]').forEach(function (row) {
        var on = row.querySelector('.switch').checked;
        s.slots[row.dataset.day] = on ? $$('.slots input:checked', row).map(function (i) { return i.value; }) : [];
      });
      D.save(); setLoading(btn, 'Guardando…');
      later(function () { go('inicio.html', 'Disponibilidad de “' + s.name + '” guardada'); });
    },
    provider: function (form, btn) {
      me.name = val(form, 'nombre'); me.desc = val(form, 'descripcion'); me.exp = +val(form, 'experiencia');
      me.phone = val(form, 'telefono'); me.locLabel = val(form, 'ubicacion'); me.initials = D.initials(me.name);
      var low = me.locLabel.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
      me.location = Object.keys(D.LOCATIONS).filter(function (k) { return low.indexOf(k) >= 0; })[0] || 'otra';
      D.save(); setLoading(btn, 'Guardando…');
      later(function () { go('inicio.html', 'Perfil actualizado'); });
    }
  };
  $$('form[data-validate]').forEach(function (form) {
    form.setAttribute('novalidate', '');
    form.addEventListener('input', function (e) { if (e.target.getAttribute('aria-invalid')) clearError(e.target); });
    form.addEventListener('change', function (e) {
      var g = e.target.closest('[data-required-group]');
      if (g && g.getAttribute('aria-invalid')) clearError(g);
    });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!validate(form)) return;
      var btn = form.querySelector('[type="submit"]') || document.querySelector('[form="' + form.id + '"][type="submit"]');
      var h = handlers[form.dataset.validate];
      if (h) return h(form, btn);
      setLoading(btn, form.dataset.loading);
      later(function () { go(form.dataset.next, form.dataset.toast); });
    });
  });

  var opener = null;
  function openDialog(d) { if (typeof d.showModal === 'function') d.showModal(); else d.setAttribute('open', ''); }
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-dialog]');
    if (!b) return;
    var d = document.getElementById(b.dataset.dialog);
    if (!d) return;
    opener = b;
    if (b.dataset.name) $$('[data-dialog-name]', d).forEach(function (n) { n.textContent = b.dataset.name; });
    openDialog(d);
  });
  $$('.dialog').forEach(function (d) {
    d.addEventListener('click', function (e) { if (e.target === d) d.close(); });
    d.addEventListener('close', function () {
      if (d.dataset.onCancel === 'revert-switch' && opener && opener.type === 'checkbox' && d.returnValue !== 'ok') opener.checked = true;
      d.returnValue = '';
    });
  });
  $$('[data-dialog-close]').forEach(function (b) { b.addEventListener('click', function () { b.closest('dialog').close(); }); });
  $$('[data-confirm]').forEach(function (b) {
    b.addEventListener('click', function () {
      var d = b.closest('dialog'), action = b.dataset.confirm;
      d.returnValue = 'ok'; d.close();
      if (action === 'remove-pet' && opener) {
        var db = D.db(), id = opener.dataset.id, name = opener.dataset.name;
        db.pets = db.pets.filter(function (p) { return p.id !== id; }); D.save();
        renderPets(); toast(name + ' se eliminó de tus mascotas');
        return;
      }
      if (action === 'switch-off' && opener) {
        var s = D.service(opener.dataset.id); s.active = false; D.save();
        opener.checked = false; updateSwitchLabel(opener);
        toast('“' + s.name + '” ya no aparece en la búsqueda');
        return;
      }
      if (action === 'reject' && currentReq) {
        var m = $('input[name="motivo"]:checked', d);
        currentReq.status = 'rejected'; currentReq.reason = m ? m.parentElement.textContent.trim() : ''; D.save();
        var tu = D.user(currentReq.tutor);
        go('solicitudes.html', 'Solicitud rechazada. ' + tu.name.split(/\s+/)[0] + ' ya puede verla');
        return;
      }
      if (action === 'deactivate' && me) {
        me.active = false; D.save(); D.session.clear();
        go('../index.html', 'Tu cuenta fue desactivada');
      }
    });
  });

  $$('[data-filter-list]').forEach(function (bar) {
    var list = document.getElementById(bar.dataset.filterList);
    var items = function () { return $$('[data-status]', list); };
    $$('[data-filter]', bar).forEach(function (c) {
      var f = c.dataset.filter;
      var n = f === 'all' ? items().length : items().filter(function (i) { return i.dataset.status === f; }).length;
      var span = c.querySelector('.chip__count'); if (span) span.textContent = n;
    });
    function apply(f) {
      var shown = 0;
      items().forEach(function (i) { var ok = f === 'all' || i.dataset.status === f; i.hidden = !ok; if (ok) shown++; });
      var empty = list.querySelector('[data-empty]');
      if (empty) {
        empty.hidden = shown > 0;
        var label = { pending: 'pendientes', accepted: 'aceptadas', rejected: 'rechazadas', all: '' }[f];
        var t = empty.querySelector('[data-empty-title]');
        if (t) t.textContent = 'No tienes solicitudes ' + label;
      }
    }
    bar.addEventListener('click', function (e) {
      var c = e.target.closest('[data-filter]'); if (!c) return;
      $$('[data-filter]', bar).forEach(function (x) { x.setAttribute('aria-pressed', x === c ? 'true' : 'false'); });
      apply(c.dataset.filter);
    });
    var cur = bar.querySelector('[aria-pressed="true"]');
    apply(cur ? cur.dataset.filter : 'all');
  });

  function updateSwitchLabel(sw) {
    var box = sw.closest('[data-service]');
    if (!box) return;
    box.querySelector('[data-switch-title]').textContent = sw.checked ? 'Activo' : 'Inactivo';
    box.querySelector('[data-switch-help]').textContent = sw.checked ? 'Aparece en la búsqueda' : 'No aparece en la búsqueda';
  }
  document.addEventListener('change', function (e) {
    var sw = e.target;
    if (!sw.matches || !sw.matches('input.switch[data-confirm-off]')) return;
    var s = D.service(sw.dataset.id);
    if (!sw.checked) {
      sw.checked = true; opener = sw;
      var d = document.getElementById(sw.dataset.confirmOff);
      $$('[data-dialog-name]', d).forEach(function (n) { n.textContent = sw.dataset.name; });
      openDialog(d);
    } else {
      s.active = true; D.save(); updateSwitchLabel(sw);
      toast('“' + s.name + '” ya aparece en la búsqueda');
    }
  });

})();
