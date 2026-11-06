(function () {
  'use strict';

  var KEY = 'petcare-db-v1';
  var SESSION = 'petcare-session';
  var mem = {};
  function get(k) { try { return localStorage.getItem(k); } catch (e) { return k in mem ? mem[k] : null; } }
  function set(k, v) { try { localStorage.setItem(k, v); } catch (e) { mem[k] = v; } }
  function del(k) { try { localStorage.removeItem(k); } catch (e) { delete mem[k]; } }

  var TYPES = {
    veterinaria: { label: 'Veterinaria', long: 'Veterinaria', plural: 'veterinarias', icon: 'vet' },
    peluqueria: { label: 'Peluquería', long: 'Peluquería canina', plural: 'peluquerías', icon: 'groom' },
    paseo: { label: 'Paseo', long: 'Paseo de perros', plural: 'paseadores', icon: 'walk' },
    guarderia: { label: 'Guardería', long: 'Guardería y hospedaje', plural: 'guarderías', icon: 'stay' }
  };
  var LOCATIONS = { suba: 'Suba', usaquen: 'Usaquén', chapinero: 'Chapinero' };
  var SPECIES = { perro: 'Perro', gato: 'Gato', otro: 'Otro' };
  var SIZES = { pequeno: 'Pequeño', mediano: 'Mediano', grande: 'Grande' };
  var HOURS = ['7:00 a. m.', '8:00 a. m.', '9:00 a. m.', '10:00 a. m.', '11:00 a. m.', '2:00 p. m.', '3:00 p. m.', '4:00 p. m.'];
  var WEEK = ['dom', 'lun', 'mar', 'mie', 'jue', 'vie', 'sab'];
  var WEEK_NAMES = { lun: 'Lunes', mar: 'Martes', mie: 'Miércoles', jue: 'Jueves', vie: 'Viernes', sab: 'Sábado', dom: 'Domingo' };
  var DAY_SHORT = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
  var DAY_LONG = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
  var MONTH_SHORT = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  var MONTH_LONG = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function iso(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function parse(s) { var p = s.split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function addDays(d, n) { var x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() + n); return x; }
  function today() { var n = new Date(); return new Date(n.getFullYear(), n.getMonth(), n.getDate()); }
  function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
  var fmt = {
    short: function (s) { var d = parse(s); return DAY_SHORT[d.getDay()] + ' ' + d.getDate() + ' ' + MONTH_SHORT[d.getMonth()]; },
    long: function (s) { var d = parse(s); return DAY_LONG[d.getDay()] + ' ' + d.getDate() + ' de ' + MONTH_LONG[d.getMonth()]; },
    dayNum: function (s) { return parse(s).getDate(); },
    dayShort: function (s) { return DAY_SHORT[parse(s).getDay()]; },
    month: function (y, m) { return cap(MONTH_LONG[m]); },
    monthShort: function (m) { return cap(MONTH_SHORT[m]); },
    created: function (isoTime) {
      var d = new Date(isoTime), t = today();
      var h = d.getHours(), ap = h < 12 ? 'a. m.' : 'p. m.', h12 = h % 12 || 12;
      var hour = h12 + ':' + pad(d.getMinutes()) + ' ' + ap;
      if (iso(d) === iso(t)) return 'hoy, ' + hour;
      if (iso(d) === iso(addDays(t, -1))) return 'ayer, ' + hour;
      return 'el ' + d.getDate() + ' ' + MONTH_SHORT[d.getMonth()];
    },
    money: function (n) { return '$' + String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }
  };
  function weekday(s) { return WEEK[parse(s).getDay()]; }
  function hourValue(label) {
    var m = /(\d+):(\d+)\s*([ap])/.exec(label); if (!m) return 0;
    var h = +m[1] % 12 + (m[3] === 'p' ? 12 : 0); return h * 60 + +m[2];
  }

  function seed() {
    var users = [
      { id: 'u-laura', role: 'tutor', name: 'Laura Gómez', email: 'laura.gomez@correo.com', phone: '310 555 0187', active: true, demo: 'tutor' },
      { id: 'u-juliana', role: 'tutor', name: 'Juliana Pérez', email: 'juliana.perez@correo.com', phone: '311 555 0144', active: true },
      { id: 'u-mateo', role: 'tutor', name: 'Mateo Ruiz', email: 'mateo.ruiz@correo.com', phone: '312 555 0190', active: true },
      { id: 'u-sofia', role: 'tutor', name: 'Sofía Medina', email: 'sofia.medina@correo.com', phone: '313 555 0121', active: true },
      { id: 'u-andres', role: 'tutor', name: 'Andrés Castro', email: 'andres.castro@correo.com', phone: '314 555 0133', active: true },
      { id: 'u-carlos', role: 'prestador', name: 'Carlos Rojas', email: 'carlos.rojas@correo.com', phone: '300 555 0142', active: true, demo: 'prestador',
        desc: 'Groomer con certificación. Trabajo con perros nerviosos y uso secador de bajo ruido.', exp: 6, location: 'suba', locLabel: 'Suba, Bogotá', color: '' },
      { id: 'u-huellitas', role: 'prestador', name: 'Huellitas Spa Canino', initials: 'HS', email: 'hola@huellitas.co', phone: '301 555 0110', active: true,
        desc: 'Spa canino con tres groomers y área de juegos.', exp: 4, location: 'suba', locLabel: 'Suba · Niza', color: 'avatar--plum' },
      { id: 'u-lu', role: 'prestador', name: 'Estética Mascotas Lu', initials: 'EL', email: 'lu@esteticamascotas.co', phone: '302 555 0177', active: true,
        desc: 'Baños medicados y tratamientos para piel sensible.', exp: 3, location: 'suba', locLabel: 'Suba · Lisboa', color: 'avatar--blue' },
      { id: 'u-ana', role: 'prestador', name: 'Dra. Ana Torres', email: 'ana.torres@correo.com', phone: '304 555 0168', active: true,
        desc: 'Médica veterinaria. Consulta general, vacunación y control de peso.', exp: 9, location: 'usaquen', locLabel: 'Usaquén, Bogotá', color: 'avatar--blue' },
      { id: 'u-norte', role: 'prestador', name: 'Clínica Veterinaria Norte', initials: 'VN', email: 'citas@vetnorte.co', phone: '601 555 0100', active: true,
        desc: 'Clínica con laboratorio propio y atención de urgencias.', exp: 12, location: 'suba', locLabel: 'Suba · Prado', color: '' },
      { id: 'u-paseos', role: 'prestador', name: 'Paseos Andrés', initials: 'PA', email: 'paseos.andres@correo.com', phone: '305 555 0155', active: true,
        desc: 'Paseos en grupos de máximo cuatro perros por el parque El Virrey.', exp: 3, location: 'chapinero', locLabel: 'Chapinero, Bogotá', color: 'avatar--plum' },
      { id: 'u-casa', role: 'prestador', name: 'Casa Peluda', initials: 'CP', email: 'reservas@casapeluda.co', phone: '306 555 0199', active: true,
        desc: 'Guardería con patio, cámaras y reporte diario por fotos.', exp: 5, location: 'usaquen', locLabel: 'Usaquén, Bogotá', color: '' }
    ];
    var pets = [
      { id: 'p-toby', owner: 'u-laura', name: 'Toby', species: 'perro', breed: 'Criollo', age: 4, size: 'mediano', notes: 'Se pone nervioso con el secador. Alérgico al champú de avena.' },
      { id: 'p-mila', owner: 'u-laura', name: 'Mila', species: 'gato', breed: 'Siamés', age: 2, size: 'pequeno', notes: '' },
      { id: 'p-rocky', owner: 'u-juliana', name: 'Rocky', species: 'perro', breed: 'Labrador', age: 6, size: 'grande', notes: 'Tiene dermatitis; usar el champú que envío.' },
      { id: 'p-luna', owner: 'u-mateo', name: 'Luna', species: 'perro', breed: 'Pinscher', age: 3, size: 'pequeno', notes: '' },
      { id: 'p-max', owner: 'u-sofia', name: 'Max', species: 'perro', breed: 'Beagle', age: 5, size: 'mediano', notes: '' },
      { id: 'p-kira', owner: 'u-andres', name: 'Kira', species: 'perro', breed: 'Pastor alemán', age: 7, size: 'grande', notes: 'No le gusta que le toquen las patas.' }
    ];
    var S = function (lun, mar, mie, jue, vie, sab, dom) { return { lun: lun || [], mar: mar || [], mie: mie || [], jue: jue || [], vie: vie || [], sab: sab || [], dom: dom || [] }; };
    var services = [
      { id: 's-banocorte', provider: 'u-carlos', type: 'peluqueria', name: 'Baño y corte', price: 45000, active: true, species: ['perro'],
        desc: 'Baño con champú hipoalergénico, corte según raza, limpieza de oídos y corte de uñas. Duración aproximada: 2 horas.',
        slots: S(['2:00 p. m.', '4:00 p. m.'], 0, ['9:00 a. m.', '11:00 a. m.'], 0, ['3:00 p. m.'], ['8:00 a. m.', '9:00 a. m.', '11:00 a. m.', '2:00 p. m.']) },
      { id: 's-medicado', provider: 'u-carlos', type: 'peluqueria', name: 'Baño medicado', price: 55000, active: true, species: ['perro'],
        desc: 'Baño con champú medicado según fórmula del veterinario. Incluye secado de bajo ruido.',
        slots: S(['2:00 p. m.'], 0, ['9:00 a. m.'], 0, ['3:00 p. m.'], ['11:00 a. m.']) },
      { id: 's-unas', provider: 'u-carlos', type: 'peluqueria', name: 'Corte de uñas', price: 15000, active: false, species: ['perro', 'gato'],
        desc: 'Corte y limado de uñas. Toma unos 20 minutos.', slots: S(['4:00 p. m.'], 0, 0, 0, ['4:00 p. m.'], ['2:00 p. m.']) },
      { id: 's-huellitas', provider: 'u-huellitas', type: 'peluqueria', name: 'Baño, corte y uñas', price: 55000, active: true, species: ['perro', 'gato'],
        desc: 'Servicio completo de estética con perfume hipoalergénico y moño.', slots: S(['10:00 a. m.'], ['10:00 a. m.'], 0, ['10:00 a. m.'], 0, ['9:00 a. m.'], ['10:00 a. m.']) },
      { id: 's-lu', provider: 'u-lu', type: 'peluqueria', name: 'Baño medicado', price: 60000, active: true, species: ['perro', 'gato'],
        desc: 'Baño medicado para piel sensible, con hidratación.', slots: S(['2:00 p. m.'], 0, ['2:00 p. m.'], 0, 0, ['10:00 a. m.']) },
      { id: 's-ana', provider: 'u-ana', type: 'veterinaria', name: 'Consulta general', price: 70000, active: true, species: ['perro', 'gato', 'otro'],
        desc: 'Revisión completa, plan de vacunación y recomendaciones de alimentación. 40 minutos.', slots: S(['4:00 p. m.'], ['4:00 p. m.'], 0, ['4:00 p. m.'], ['3:00 p. m.'], ['9:00 a. m.']) },
      { id: 's-norte', provider: 'u-norte', type: 'veterinaria', name: 'Vacunación', price: 50000, active: true, species: ['perro', 'gato'],
        desc: 'Aplicación de vacunas con carné actualizado. Incluye revisión rápida.', slots: S(['8:00 a. m.'], ['8:00 a. m.'], ['8:00 a. m.'], ['8:00 a. m.'], ['8:00 a. m.'], ['9:00 a. m.']) },
      { id: 's-paseo', provider: 'u-paseos', type: 'paseo', name: 'Paseo de 1 hora', price: 20000, active: true, species: ['perro'],
        desc: 'Recogida en casa, paseo de una hora y reporte con fotos por la aplicación.', slots: S(['7:00 a. m.'], ['7:00 a. m.'], ['7:00 a. m.'], ['7:00 a. m.'], ['7:00 a. m.']) },
      { id: 's-casa', provider: 'u-casa', type: 'guarderia', name: 'Guardería por día', price: 60000, active: true, species: ['perro'],
        desc: 'Jornada de 7:00 a. m. a 6:00 p. m. con juegos, siesta y snack.', slots: S(['7:00 a. m.'], ['7:00 a. m.'], ['7:00 a. m.'], ['7:00 a. m.'], ['7:00 a. m.']) }
    ];
    var t = today();
    var d = function (n) { return iso(addDays(t, n)); };
    var nextWd = function (wd) { var x = t; for (var i = 1; i <= 7; i++) { x = addDays(t, i); if (WEEK[x.getDay()] === wd) return iso(x); } return iso(x); };
    var ago = function (days, h, m) { var x = addDays(t, -days); x.setHours(h, m || 0); return x.toISOString(); };
    var requests = [
      { id: 'r-1', service: 's-banocorte', tutor: 'u-laura', pet: 'p-toby', date: nextWd('sab'), time: '9:00 a. m.', note: 'Lo recogen mis papás a las 11:00.', status: 'pending', created: ago(0, 10, 24) },
      { id: 'r-2', service: 's-ana', tutor: 'u-laura', pet: 'p-mila', date: d(-8), time: '4:00 p. m.', note: '', status: 'accepted', created: ago(12, 18, 5) },
      { id: 'r-3', service: 's-paseo', tutor: 'u-laura', pet: 'p-toby', date: d(-17), time: '7:00 a. m.', note: '', status: 'rejected', reason: 'No tengo cupo en ese horario', created: ago(19, 20, 40) },
      { id: 'r-4', service: 's-casa', tutor: 'u-laura', pet: 'p-toby', date: d(-35), time: '7:00 a. m.', note: '', status: 'accepted', created: ago(38, 9, 12) },
      { id: 'r-5', service: 's-medicado', tutor: 'u-juliana', pet: 'p-rocky', date: nextWd('lun'), time: '2:00 p. m.', note: '', status: 'pending', created: ago(0, 8, 50) },
      { id: 'r-6', service: 's-banocorte', tutor: 'u-mateo', pet: 'p-luna', date: nextWd('mie'), time: '9:00 a. m.', note: '', status: 'pending', created: ago(1, 19, 15) },
      { id: 'r-7', service: 's-banocorte', tutor: 'u-sofia', pet: 'p-max', date: d(1), time: '3:00 p. m.', note: '', status: 'accepted', created: ago(3, 11, 0) }
    ];

    var hist = [[3, 8], [2, 12], [1, 15]];
    var who = [['u-juliana', 'p-rocky'], ['u-mateo', 'p-luna'], ['u-sofia', 'p-max'], ['u-andres', 'p-kira']];
    var svcCycle = ['s-banocorte', 's-banocorte', 's-medicado', 's-banocorte', 's-unas', 's-banocorte', 's-medicado'];
    var n = 100;
    hist.forEach(function (h) {
      var base = new Date(t.getFullYear(), t.getMonth() - h[0], 1);
      var days = new Date(base.getFullYear(), base.getMonth() + 1, 0).getDate();
      for (var i = 0; i < h[1]; i++) {
        var day = 1 + Math.floor((i + 0.5) * days / h[1]);
        var w = who[i % who.length];
        var rejected = (i % 5 === 4);
        requests.push({ id: 'r-' + (n++), service: svcCycle[i % svcCycle.length], tutor: w[0], pet: w[1],
          date: iso(new Date(base.getFullYear(), base.getMonth(), day)), time: ['9:00 a. m.', '11:00 a. m.', '2:00 p. m.', '3:00 p. m.'][i % 4],
          note: '', status: rejected ? 'rejected' : 'accepted', reason: rejected ? 'No tengo cupo en ese horario' : '',
          created: new Date(base.getFullYear(), base.getMonth(), Math.max(1, day - 2), 9, 30).toISOString() });
      }
    });
    return { version: 1, users: users, pets: pets, services: services, requests: requests };
  }

  var db;
  function load() {
    var raw = get(KEY);
    if (raw) { try { db = JSON.parse(raw); if (db && db.version === 1) return; } catch (e) {  } }
    db = seed(); save();
  }
  function save() { set(KEY, JSON.stringify(db)); }
  function reset() { db = seed(); save(); del(SESSION); }
  load();

  function byId(list, id) { for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i]; return null; }
  function uid(prefix) { return prefix + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function initials(name) {
    var w = (name || '').split(/\s+/).filter(function (x) { return x && !/\.$/.test(x); });
    if (!w.length) return '?';
    return (w[0][0] + (w.length > 1 ? w[w.length - 1][0] : '')).toUpperCase();
  }

  var api = {
    db: function () { return db; },
    save: save, reset: reset, uid: uid, initials: initials,
    TYPES: TYPES, LOCATIONS: LOCATIONS, SPECIES: SPECIES, SIZES: SIZES, HOURS: HOURS, WEEK: WEEK, WEEK_NAMES: WEEK_NAMES,
    fmt: fmt, iso: iso, parse: parse, addDays: addDays, today: today, weekday: weekday, hourValue: hourValue,
    user: function (id) { return byId(db.users, id); },
    pet: function (id) { return byId(db.pets, id); },
    service: function (id) { return byId(db.services, id); },
    request: function (id) { return byId(db.requests, id); },
    userByEmail: function (email) { email = (email || '').trim().toLowerCase(); return db.users.filter(function (u) { return u.email.toLowerCase() === email; })[0] || null; },
    session: {
      get: function () { return get(SESSION); },
      set: function (id) { set(SESSION, id); },
      clear: function () { del(SESSION); }
    },
    currentUser: function () { var id = get(SESSION); return id ? byId(db.users, id) : null; },
    petsOf: function (owner) { return db.pets.filter(function (p) { return p.owner === owner; }); },
    servicesOf: function (provider) { return db.services.filter(function (s) { return s.provider === provider; }); },
    requestsOfTutor: function (tutor) {
      return db.requests.filter(function (r) { return r.tutor === tutor; }).sort(function (a, b) { return b.created.localeCompare(a.created); });
    },
    requestsOfProvider: function (provider) {
      var mine = {}; db.services.forEach(function (s) { if (s.provider === provider) mine[s.id] = 1; });
      return db.requests.filter(function (r) { return mine[r.service]; });
    },
    searchable: function () {
      return db.services.filter(function (s) { var p = byId(db.users, s.provider); return s.active && p && p.active; });
    },
    isBooked: function (serviceId, date, time) {
      return db.requests.some(function (r) { return r.service === serviceId && r.date === date && r.time === time && r.status !== 'rejected'; });
    },

    days: function (service, n) {
      var out = [], t = today(), now = new Date();
      for (var i = 0; i < (n || 7); i++) {
        var dd = addDays(t, i), s = iso(dd), wd = WEEK[dd.getDay()];
        var slots = (service.slots[wd] || []).slice().sort(function (a, b) { return hourValue(a) - hourValue(b); }).map(function (h) {
          var past = i === 0 && hourValue(h) <= now.getHours() * 60 + now.getMinutes();
          return { time: h, taken: past || api.isBooked(service.id, s, h) };
        });
        out.push({ date: s, wd: wd, slots: slots, open: slots.some(function (x) { return !x.taken; }) });
      }
      return out;
    },
    nextSlots: function (service, max) {
      var res = [];
      api.days(service, 14).forEach(function (d) { d.slots.forEach(function (s) { if (!s.taken && res.length < (max || 3)) res.push({ date: d.date, time: s.time }); }); });
      return res;
    }
  };
  window.PC = api;
})();
