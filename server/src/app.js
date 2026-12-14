import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { User, Pet, Service, Request, newId, SERVICE_TYPES, SPECIES, SIZES, WEEKDAYS } from './models.js';
import { seedDatabase } from './seed.js';

const SECRET = process.env.JWT_SECRET || 'petcare-dev-secret-cambiar-en-produccion';
const WEB_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const WEEK = ['dom', 'lun', 'mar', 'mie', 'jue', 'vie', 'sab'];
const SPECIES_BY_TYPE = { veterinaria: ['perro', 'gato', 'otro'], peluqueria: ['perro', 'gato'], paseo: ['perro'], guarderia: ['perro'] };
const LOCATION_KEYS = { suba: 'suba', usaquen: 'usaquen', chapinero: 'chapinero' };

class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
const fail = (status, message) => { throw new HttpError(status, message); };

// ---------- utilidades ----------
const pad = (n) => String(n).padStart(2, '0');
const isoDate = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
function hourValue(label) {
  const m = /(\d+):(\d+)\s*([ap])/.exec(label || '');
  return m ? ((+m[1] % 12) + (m[3] === 'p' ? 12 : 0)) * 60 + +m[2] : -1;
}
function initials(name) {
  const w = (name || '').split(/\s+/).filter((x) => x && !/\.$/.test(x));
  return w.length ? (w[0][0] + (w.length > 1 ? w[w.length - 1][0] : '')).toUpperCase() : '?';
}
const str = (v, max = 500) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
function required(value, message) { if (!value) fail(400, message); return value; }
function oneOf(value, list, message) { if (!list.includes(value)) fail(400, message); return value; }
function number(value, min, max, message) {
  const n = Number(value);
  if (value === '' || value == null || !Number.isFinite(n) || n < min || n > max) fail(400, message);
  return n;
}

function sign(user) { return jwt.sign({ sub: user._id, role: user.role }, SECRET, { expiresIn: '7d' }); }

// Verifica el token "Authorization: Bearer ..." y deja el usuario en req.user.
async function auth(req, _res, next) {
  const token = (req.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (!token) fail(401, 'Inicia sesión para continuar.');
  let payload;
  try { payload = jwt.verify(token, SECRET); } catch { fail(401, 'Tu sesión expiró. Inicia sesión de nuevo.'); }
  const user = await User.findById(payload.sub);
  if (!user || !user.active) fail(401, 'Tu sesión ya no es válida. Inicia sesión de nuevo.');
  req.user = user;
  next();
}
const only = (role) => (req, _res, next) => { if (req.user.role !== role) fail(403, 'Esta acción no está disponible para tu tipo de cuenta.'); next(); };

// Datos públicos de un usuario que ve la otra parte (sin correo ni contraseña).
function publicUser(u, { phone = true } = {}) {
  const o = u.toJSON();
  delete o.email;
  if (!phone) o.phone = '';
  return o;
}

// ---------- estado que necesita cada pantalla ----------
// Cada rol recibe solo lo que le corresponde: el tutor ve sus mascotas y
// solicitudes y los servicios publicados; el prestador ve sus servicios, las
// solicitudes que recibió y los datos de las mascotas de esas solicitudes.
async function stateFor(me) {
  if (me.role === 'tutor') {
    const [pets, requests] = await Promise.all([Pet.find({ owner: me._id }), Request.find({ tutor: me._id })]);
    const activeProviders = await User.find({ role: 'prestador', active: true }, { _id: 1 });
    const services = await Service.find({ $or: [
      { active: true, provider: { $in: activeProviders.map((p) => p._id) } },
      { _id: { $in: requests.map((r) => r.service) } }
    ] });
    const providers = await User.find({ _id: { $in: [...new Set(services.map((s) => s.provider))] } });
    const busy = await Request.find({ service: { $in: services.map((s) => s._id) }, status: { $ne: 'rejected' }, date: { $gte: isoDate(new Date()) } },
      { service: 1, date: 1, time: 1, _id: 0 }).lean();
    return { me, users: providers.map((u) => publicUser(u)), pets, services, requests, busy };
  }
  const services = await Service.find({ provider: me._id });
  const requests = await Request.find({ service: { $in: services.map((s) => s._id) } });
  const [pets, tutors] = await Promise.all([
    Pet.find({ _id: { $in: requests.map((r) => r.pet) } }),
    User.find({ _id: { $in: [...new Set(requests.map((r) => r.tutor))] } })
  ]);
  // El teléfono del tutor solo se comparte cuando el prestador aceptó alguna de sus solicitudes.
  const accepted = new Set(requests.filter((r) => r.status === 'accepted').map((r) => r.tutor));
  return { me, users: tutors.map((u) => publicUser(u, { phone: accepted.has(u._id) })), pets, services, requests, busy: [] };
}

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '50kb' }));

  const api = express.Router();

  api.get('/health', (_req, res) => res.json({ ok: true }));

  // ----- autenticación (HU-01) -----
  api.post('/auth/login', async (req, res) => {
    const email = str(req.body.email, 120).toLowerCase();
    const password = typeof req.body.password === 'string' ? req.body.password : '';
    const user = await User.findOne({ email });
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) fail(401, 'El correo o la contraseña no coinciden. Revísalos e intenta de nuevo.');
    if (!user.active) fail(403, 'Esta cuenta está desactivada. Crea una cuenta nueva o restablece los datos de ejemplo.');
    res.json({ token: sign(user), user });
  });

  api.post('/auth/register', async (req, res) => {
    const role = oneOf(req.body.rol || req.body.role, ['tutor', 'prestador'], 'Elige si buscas servicios o los ofreces.');
    const name = required(str(req.body.nombre || req.body.name, 80), 'Escribe tu nombre.');
    const email = str(req.body.email, 120).toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail(400, 'Escribe un correo válido, por ejemplo nombre@correo.com.');
    const password = typeof req.body.password === 'string' ? req.body.password : '';
    if (password.length < 8) fail(400, 'La contraseña debe tener mínimo 8 caracteres.');
    if (req.body.consent !== true) fail(400, 'Debes autorizar el tratamiento de tus datos para crear la cuenta.');
    if (await User.exists({ email })) fail(409, 'Ya existe una cuenta con este correo. Inicia sesión o usa otro correo.');
    const user = await User.create({
      _id: newId('u'), role, name, email, passwordHash: await bcrypt.hash(password, 10), initials: initials(name), consentAt: new Date()
    });
    res.status(201).json({ token: sign(user), user });
  });

  api.get('/state', auth, async (req, res) => res.json(await stateFor(req.user)));

  // ----- perfil -----
  api.put('/me', auth, only('prestador'), async (req, res) => {
    const me = req.user;
    me.name = required(str(req.body.nombre, 80), 'Escribe tu nombre o el de tu negocio.');
    me.desc = str(req.body.descripcion, 500);
    me.exp = number(req.body.experiencia ?? 0, 0, 60, 'Revisa los años de experiencia.');
    me.phone = str(req.body.telefono, 30);
    me.locLabel = str(req.body.ubicacion, 80);
    me.initials = initials(me.name);
    const low = me.locLabel.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
    me.location = Object.keys(LOCATION_KEYS).find((k) => low.includes(k)) || 'otra';
    await me.save();
    res.json(me);
  });

  api.delete('/me', auth, async (req, res) => {
    req.user.active = false;
    await req.user.save();
    res.status(204).end();
  });

  // ----- mascotas (HU-02) -----
  function petFields(body) {
    return {
      name: required(str(body.nombre, 40), 'Escribe el nombre de tu mascota.'),
      species: oneOf(body.especie, SPECIES, 'Elige la especie de tu mascota.'),
      breed: str(body.raza, 60),
      age: number(body.edad, 0, 40, 'Escribe una edad entre 0 y 40 años.'),
      size: oneOf(body.tamano, SIZES, 'Elige el tamaño de tu mascota.'),
      notes: str(body.observaciones, 300)
    };
  }
  async function ownPet(req) {
    const pet = await Pet.findOne({ _id: req.params.id, owner: req.user._id });
    return pet || fail(404, 'No encontramos esta mascota.');
  }
  api.post('/pets', auth, only('tutor'), async (req, res) => {
    res.status(201).json(await Pet.create({ _id: newId('p'), owner: req.user._id, ...petFields(req.body) }));
  });
  api.put('/pets/:id', auth, only('tutor'), async (req, res) => {
    const pet = await ownPet(req);
    pet.set(petFields(req.body));
    res.json(await pet.save());
  });
  api.delete('/pets/:id', auth, only('tutor'), async (req, res) => {
    await (await ownPet(req)).deleteOne();
    res.status(204).end();
  });

  // ----- servicios (HU-08, HU-09) -----
  async function ownService(req) {
    const s = await Service.findOne({ _id: req.params.id, provider: req.user._id });
    return s || fail(404, 'No encontramos este servicio.');
  }
  function serviceFields(body) {
    return {
      type: oneOf(body.tipo, SERVICE_TYPES, 'Elige el tipo de servicio.'),
      name: required(str(body.nombre, 60), 'Escribe el nombre del servicio.'),
      desc: str(body.descripcion, 500),
      price: number(body.precio, 0, 10000000, 'Escribe un precio válido en pesos.')
    };
  }
  // Especies que atiende el servicio; si no se envían, se usan las habituales del tipo.
  function speciesFrom(body) {
    const list = Array.isArray(body.especies) ? body.especies : [];
    return [...new Set(list.filter((x) => SPECIES.includes(x)))];
  }
  api.post('/services', auth, only('prestador'), async (req, res) => {
    const f = serviceFields(req.body);
    const sp = speciesFrom(req.body);
    res.status(201).json(await Service.create({ _id: newId('s'), provider: req.user._id, ...f, species: sp.length ? sp : SPECIES_BY_TYPE[f.type] }));
  });
  api.put('/services/:id', auth, only('prestador'), async (req, res) => {
    const s = await ownService(req);
    const f = serviceFields(req.body);
    const sp = speciesFrom(req.body);
    if (sp.length) s.species = sp;
    else if (f.type !== s.type) s.species = SPECIES_BY_TYPE[f.type];
    s.set(f);
    res.json(await s.save());
  });
  api.patch('/services/:id/active', auth, only('prestador'), async (req, res) => {
    const s = await ownService(req);
    s.active = req.body.active === true;
    res.json(await s.save());
  });
  api.put('/services/:id/slots', auth, only('prestador'), async (req, res) => {
    const s = await ownService(req);
    const input = req.body.slots || {};
    const slots = {};
    for (const wd of WEEKDAYS) {
      const list = Array.isArray(input[wd]) ? input[wd] : [];
      slots[wd] = [...new Set(list.filter((h) => typeof h === 'string' && hourValue(h) >= 0))].sort((a, b) => hourValue(a) - hourValue(b));
    }
    s.slots = slots;
    res.json(await s.save());
  });

  // ----- solicitudes (HU-05, HU-06, HU-10) -----
  api.post('/requests', auth, only('tutor'), async (req, res) => {
    const service = await Service.findById(str(req.body.service, 60));
    const provider = service && await User.findById(service.provider);
    if (!service || !service.active || !provider || !provider.active) fail(404, 'Este servicio ya no está disponible.');
    const pet = await Pet.findOne({ _id: str(req.body.pet, 60), owner: req.user._id });
    if (!pet) fail(400, 'Elige una de tus mascotas.');
    if (!service.species.includes(pet.species)) fail(400, `Este servicio no atiende ${pet.species === 'otro' ? 'esta especie' : pet.species + 's'}.`);

    const date = str(req.body.date, 10), time = str(req.body.time, 20);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) fail(400, 'Elige el día del servicio.');
    const [y, m, d] = date.split('-').map(Number);
    const day = new Date(y, m - 1, d);
    const now = new Date(), today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const diff = Math.round((day - today) / 86400000);
    if (diff < 0 || diff > 13) fail(400, 'Elige un día dentro de las próximas dos semanas.');
    if (!(service.slots[WEEK[day.getDay()]] || []).includes(time)) fail(400, 'Ese horario no está habilitado por el prestador.');
    if (diff === 0 && hourValue(time) <= now.getHours() * 60 + now.getMinutes()) fail(400, 'Ese horario ya pasó. Elige otro.');

    try {
      const r = await Request.create({
        _id: newId('r'), service: service._id, tutor: req.user._id, pet: pet._id, date, time,
        note: str(req.body.note, 300), status: 'pending', slotKey: `${service._id}|${date}|${time}`
      });
      res.status(201).json(r);
    } catch (e) {
      if (e.code === 11000) fail(409, 'Ese horario se acaba de ocupar. Elige otro.');
      throw e;
    }
  });

  api.patch('/requests/:id', auth, only('prestador'), async (req, res) => {
    const r = await Request.findById(req.params.id);
    const s = r && await Service.findOne({ _id: r.service, provider: req.user._id });
    if (!r || !s) fail(404, 'No encontramos esta solicitud.');
    if (r.status !== 'pending') fail(409, 'Esta solicitud ya fue respondida.');
    const status = oneOf(req.body.status, ['accepted', 'rejected'], 'Indica si aceptas o rechazas la solicitud.');
    r.status = status;
    if (status === 'rejected') { r.reason = str(req.body.reason, 120); r.slotKey = undefined; }
    res.json(await r.save());
  });

  // Reinicia los datos de ejemplo (botón de la pantalla de inicio de sesión).
  // Se desactiva en producción con ALLOW_RESET=false.
  api.post('/dev/reset', async (_req, res) => {
    if (process.env.ALLOW_RESET === 'false') fail(403, 'El reinicio de datos está desactivado.');
    res.json(await seedDatabase());
  });

  api.use((_req, _res, next) => next(new HttpError(404, 'Ruta no encontrada.')));
  app.use('/api', api);

  // ----- sitio web -----
  // Solo se publican las carpetas del frontend; la carpeta server/ no se sirve.
  for (const dir of ['css', 'js', 'tutor', 'prestador']) app.use('/' + dir, express.static(path.join(WEB_ROOT, dir)));
  app.get(['/', '/index.html'], (_req, res) => res.sendFile(path.join(WEB_ROOT, 'index.html')));
  app.get('/registro.html', (_req, res) => res.sendFile(path.join(WEB_ROOT, 'registro.html')));

  // eslint-disable-next-line no-unused-vars
  app.use((err, _req, res, _next) => {
    if (err instanceof HttpError) return res.status(err.status).json({ error: err.message });
    if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Datos con formato inválido.' });
    if (err.name === 'ValidationError') return res.status(400).json({ error: 'Revisa los datos enviados.' });
    console.error(err);
    res.status(500).json({ error: 'Ocurrió un error en el servidor. Intenta de nuevo.' });
  });
  return app;
}
