(function () {
  'use strict';

  // En el navegador solo se guarda el token de sesión; los datos viven en MongoDB.
  var mem = {};
  function get(k) { try { return localStorage.getItem(k); } catch (e) { return k in mem ? mem[k] : null; } }
  function set(k, v) { try { localStorage.setItem(k, v); } catch (e) { mem[k] = v; } }
  function del(k) { try { localStorage.removeItem(k); } catch (e) { delete mem[k]; } }
  // Limpia lo que dejó la maquetación anterior, que guardaba todo en el navegador.
  del('petcare-db-v1'); del('petcare-session');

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

  // ---------- conexión con la API (Node.js + Express + MongoDB) ----------
  // La sesión es un token JWT que entrega el servidor al iniciar sesión.
  var API = window.PETCARE_API || (location.protocol === 'file:' ? 'http://localhost:3000/api' : '/api');
  var TOKEN = 'petcare-token';

  function call(method, path, body) {
    var headers = { 'Accept': 'application/json' };
    var token = get(TOKEN);
    if (token) headers.Authorization = 'Bearer ' + token;
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    return fetch(API + path, { method: method, headers: headers, body: body === undefined ? undefined : JSON.stringify(body) })
      .catch(function () {
        var e = new Error('No pudimos conectar con el servidor. Revisa tu conexión e intenta de nuevo.'); e.status = 0; throw e;
      })
      .then(function (res) {
        if (res.status === 204) return null;
        return res.json().catch(function () { return {}; }).then(function (data) {
          if (res.ok) return data;
          if (res.status === 401 && token) del(TOKEN);
          var e = new Error(data.error || 'Ocurrió un error. Intenta de nuevo.'); e.status = res.status; throw e;
        });
      });
  }

  var db = { users: [], pets: [], services: [], requests: [], busy: [] };
  var me = null;
  function fill(state) {
    me = state.me;
    db = { users: state.users.concat([me]), pets: state.pets, services: state.services, requests: state.requests, busy: state.busy || [] };
  }
  function upsert(list, obj) {
    for (var i = 0; i < list.length; i++) if (list[i].id === obj.id) { list[i] = obj; return obj; }
    list.push(obj); return obj;
  }
  function startSession(res) { set(TOKEN, res.token); me = res.user; return res.user; }

  // Las pantallas esperan a que lleguen los datos del usuario antes de pintarse.
  var ready = get(TOKEN)
    ? call('GET', '/state').then(fill).catch(function (e) { if (e.status !== 401) window.PC_LOAD_ERROR = e; })
    : Promise.resolve();

  function byId(list, id) { for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i]; return null; }
  function uid(prefix) { return prefix + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function initials(name) {
    var w = (name || '').split(/\s+/).filter(function (x) { return x && !/\.$/.test(x); });
    if (!w.length) return '?';
    return (w[0][0] + (w.length > 1 ? w[w.length - 1][0] : '')).toUpperCase();
  }

  var api = {
    ready: ready,
    db: function () { return db; },
    uid: uid, initials: initials,
    TYPES: TYPES, LOCATIONS: LOCATIONS, SPECIES: SPECIES, SIZES: SIZES, HOURS: HOURS, WEEK: WEEK, WEEK_NAMES: WEEK_NAMES,
    fmt: fmt, iso: iso, parse: parse, addDays: addDays, today: today, weekday: weekday, hourValue: hourValue,
    user: function (id) { return byId(db.users, id); },
    pet: function (id) { return byId(db.pets, id); },
    service: function (id) { return byId(db.services, id); },
    request: function (id) { return byId(db.requests, id); },
    session: {
      get: function () { return get(TOKEN); },
      clear: function () { del(TOKEN); me = null; }
    },
    currentUser: function () { return me; },

    // ----- acciones que se guardan en el servidor -----
    login: function (email, password) { return call('POST', '/auth/login', { email: email, password: password }).then(startSession); },
    register: function (fields) { return call('POST', '/auth/register', fields).then(startSession); },
    reset: function () { return call('POST', '/dev/reset').then(function (r) { del(TOKEN); return r; }); },
    savePet: function (id, fields) {
      return call(id ? 'PUT' : 'POST', '/pets' + (id ? '/' + encodeURIComponent(id) : ''), fields).then(function (p) { return upsert(db.pets, p); });
    },
    deletePet: function (id) {
      return call('DELETE', '/pets/' + encodeURIComponent(id)).then(function () { db.pets = db.pets.filter(function (p) { return p.id !== id; }); });
    },
    saveService: function (id, fields) {
      return call(id ? 'PUT' : 'POST', '/services' + (id ? '/' + encodeURIComponent(id) : ''), fields).then(function (s) { return upsert(db.services, s); });
    },
    setServiceActive: function (id, active) {
      return call('PATCH', '/services/' + encodeURIComponent(id) + '/active', { active: active }).then(function (s) { return upsert(db.services, s); });
    },
    saveSlots: function (id, slots) {
      return call('PUT', '/services/' + encodeURIComponent(id) + '/slots', { slots: slots }).then(function (s) { return upsert(db.services, s); });
    },
    saveProfile: function (fields) {
      return call('PUT', '/me', fields).then(function (u) { me = upsert(db.users, u); return me; });
    },
    deactivate: function () { return call('DELETE', '/me').then(function () { del(TOKEN); me = null; }); },
    createRequest: function (fields) {
      return call('POST', '/requests', fields).then(function (r) {
        db.busy.push({ service: r.service, date: r.date, time: r.time });
        return upsert(db.requests, r);
      }, function (e) {
        if (e.status === 409) db.busy.push({ service: fields.service, date: fields.date, time: fields.time });
        throw e;
      });
    },
    decide: function (id, status, reason) {
      return call('PATCH', '/requests/' + encodeURIComponent(id), { status: status, reason: reason || '' }).then(function (r) { return upsert(db.requests, r); });
    },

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
      var same = function (r) { return r.service === serviceId && r.date === date && r.time === time && r.status !== 'rejected'; };
      return db.requests.some(same) || db.busy.some(same);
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
