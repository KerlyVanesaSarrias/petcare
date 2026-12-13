// Datos de ejemplo de PetCare. Son los mismos de la maquetación (Actividad 2),
// ahora guardados en MongoDB. Las fechas se calculan a partir del día actual
// para que siempre haya solicitudes pendientes, próximas y de meses anteriores.
import bcrypt from 'bcryptjs';
import { pathToFileURL } from 'node:url';
import { User, Pet, Service, Request } from './models.js';
import { connect, disconnect } from './db.js';

export const DEMO_PASSWORD = 'PetCare2026';

const WEEK = ['dom', 'lun', 'mar', 'mie', 'jue', 'vie', 'sab'];
const pad = (n) => String(n).padStart(2, '0');
const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const addDays = (d, n) => { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() + n); return x; };

function data() {
  const users = [
    { _id: 'u-laura', role: 'tutor', name: 'Laura Gómez', email: 'laura.gomez@correo.com', phone: '310 555 0187' },
    { _id: 'u-juliana', role: 'tutor', name: 'Juliana Pérez', email: 'juliana.perez@correo.com', phone: '311 555 0144' },
    { _id: 'u-mateo', role: 'tutor', name: 'Mateo Ruiz', email: 'mateo.ruiz@correo.com', phone: '312 555 0190' },
    { _id: 'u-sofia', role: 'tutor', name: 'Sofía Medina', email: 'sofia.medina@correo.com', phone: '313 555 0121' },
    { _id: 'u-andres', role: 'tutor', name: 'Andrés Castro', email: 'andres.castro@correo.com', phone: '314 555 0133' },
    { _id: 'u-carlos', role: 'prestador', name: 'Carlos Rojas', email: 'carlos.rojas@correo.com', phone: '300 555 0142',
      desc: 'Groomer con certificación. Trabajo con perros nerviosos y uso secador de bajo ruido.', exp: 6, location: 'suba', locLabel: 'Suba, Bogotá' },
    { _id: 'u-huellitas', role: 'prestador', name: 'Huellitas Spa Canino', initials: 'HS', email: 'hola@huellitas.co', phone: '301 555 0110',
      desc: 'Spa canino con tres groomers y área de juegos.', exp: 4, location: 'suba', locLabel: 'Suba · Niza', color: 'avatar--plum' },
    { _id: 'u-lu', role: 'prestador', name: 'Estética Mascotas Lu', initials: 'EL', email: 'lu@esteticamascotas.co', phone: '302 555 0177',
      desc: 'Baños medicados y tratamientos para piel sensible.', exp: 3, location: 'suba', locLabel: 'Suba · Lisboa', color: 'avatar--blue' },
    { _id: 'u-ana', role: 'prestador', name: 'Dra. Ana Torres', email: 'ana.torres@correo.com', phone: '304 555 0168',
      desc: 'Médica veterinaria. Consulta general, vacunación y control de peso.', exp: 9, location: 'usaquen', locLabel: 'Usaquén, Bogotá', color: 'avatar--blue' },
    { _id: 'u-norte', role: 'prestador', name: 'Clínica Veterinaria Norte', initials: 'VN', email: 'citas@vetnorte.co', phone: '601 555 0100',
      desc: 'Clínica con laboratorio propio y atención de urgencias.', exp: 12, location: 'suba', locLabel: 'Suba · Prado' },
    { _id: 'u-paseos', role: 'prestador', name: 'Paseos Andrés', initials: 'PA', email: 'paseos.andres@correo.com', phone: '305 555 0155',
      desc: 'Paseos en grupos de máximo cuatro perros por el parque El Virrey.', exp: 3, location: 'chapinero', locLabel: 'Chapinero, Bogotá', color: 'avatar--plum' },
    { _id: 'u-casa', role: 'prestador', name: 'Casa Peluda', initials: 'CP', email: 'reservas@casapeluda.co', phone: '306 555 0199',
      desc: 'Guardería con patio, cámaras y reporte diario por fotos.', exp: 5, location: 'usaquen', locLabel: 'Usaquén, Bogotá' }
  ];
  const pets = [
    { _id: 'p-toby', owner: 'u-laura', name: 'Toby', species: 'perro', breed: 'Criollo', age: 4, size: 'mediano', notes: 'Se pone nervioso con el secador. Alérgico al champú de avena.' },
    { _id: 'p-mila', owner: 'u-laura', name: 'Mila', species: 'gato', breed: 'Siamés', age: 2, size: 'pequeno' },
    { _id: 'p-rocky', owner: 'u-juliana', name: 'Rocky', species: 'perro', breed: 'Labrador', age: 6, size: 'grande', notes: 'Tiene dermatitis; usar el champú que envío.' },
    { _id: 'p-luna', owner: 'u-mateo', name: 'Luna', species: 'perro', breed: 'Pinscher', age: 3, size: 'pequeno' },
    { _id: 'p-max', owner: 'u-sofia', name: 'Max', species: 'perro', breed: 'Beagle', age: 5, size: 'mediano' },
    { _id: 'p-kira', owner: 'u-andres', name: 'Kira', species: 'perro', breed: 'Pastor alemán', age: 7, size: 'grande', notes: 'No le gusta que le toquen las patas.' }
  ];
  const S = (lun, mar, mie, jue, vie, sab, dom) => ({ lun: lun || [], mar: mar || [], mie: mie || [], jue: jue || [], vie: vie || [], sab: sab || [], dom: dom || [] });
  const services = [
    { _id: 's-banocorte', provider: 'u-carlos', type: 'peluqueria', name: 'Baño y corte', price: 45000, species: ['perro'],
      desc: 'Baño con champú hipoalergénico, corte según raza, limpieza de oídos y corte de uñas. Duración aproximada: 2 horas.',
      slots: S(['2:00 p. m.', '4:00 p. m.'], 0, ['9:00 a. m.', '11:00 a. m.'], 0, ['3:00 p. m.'], ['8:00 a. m.', '9:00 a. m.', '11:00 a. m.', '2:00 p. m.']) },
    { _id: 's-medicado', provider: 'u-carlos', type: 'peluqueria', name: 'Baño medicado', price: 55000, species: ['perro'],
      desc: 'Baño con champú medicado según fórmula del veterinario. Incluye secado de bajo ruido.',
      slots: S(['2:00 p. m.'], 0, ['9:00 a. m.'], 0, ['3:00 p. m.'], ['11:00 a. m.']) },
    { _id: 's-unas', provider: 'u-carlos', type: 'peluqueria', name: 'Corte de uñas', price: 15000, active: false, species: ['perro', 'gato'],
      desc: 'Corte y limado de uñas. Toma unos 20 minutos.', slots: S(['4:00 p. m.'], 0, 0, 0, ['4:00 p. m.'], ['2:00 p. m.']) },
    { _id: 's-huellitas', provider: 'u-huellitas', type: 'peluqueria', name: 'Baño, corte y uñas', price: 55000, species: ['perro', 'gato'],
      desc: 'Servicio completo de estética con perfume hipoalergénico y moño.', slots: S(['10:00 a. m.'], ['10:00 a. m.'], 0, ['10:00 a. m.'], 0, ['9:00 a. m.'], ['10:00 a. m.']) },
    { _id: 's-lu', provider: 'u-lu', type: 'peluqueria', name: 'Baño medicado', price: 60000, species: ['perro', 'gato'],
      desc: 'Baño medicado para piel sensible, con hidratación.', slots: S(['2:00 p. m.'], 0, ['2:00 p. m.'], 0, 0, ['10:00 a. m.']) },
    { _id: 's-ana', provider: 'u-ana', type: 'veterinaria', name: 'Consulta general', price: 70000, species: ['perro', 'gato', 'otro'],
      desc: 'Revisión completa, plan de vacunación y recomendaciones de alimentación. 40 minutos.', slots: S(['4:00 p. m.'], ['4:00 p. m.'], 0, ['4:00 p. m.'], ['3:00 p. m.'], ['9:00 a. m.']) },
    { _id: 's-norte', provider: 'u-norte', type: 'veterinaria', name: 'Vacunación', price: 50000, species: ['perro', 'gato'],
      desc: 'Aplicación de vacunas con carné actualizado. Incluye revisión rápida.', slots: S(['8:00 a. m.'], ['8:00 a. m.'], ['8:00 a. m.'], ['8:00 a. m.'], ['8:00 a. m.'], ['9:00 a. m.']) },
    { _id: 's-paseo', provider: 'u-paseos', type: 'paseo', name: 'Paseo de 1 hora', price: 20000, species: ['perro'],
      desc: 'Recogida en casa, paseo de una hora y reporte con fotos.', slots: S(['7:00 a. m.'], ['7:00 a. m.'], ['7:00 a. m.'], ['7:00 a. m.'], ['7:00 a. m.']) },
    { _id: 's-casa', provider: 'u-casa', type: 'guarderia', name: 'Guardería por día', price: 60000, species: ['perro'],
      desc: 'Jornada de 7:00 a. m. a 6:00 p. m. con juegos, siesta y snack.', slots: S(['7:00 a. m.'], ['7:00 a. m.'], ['7:00 a. m.'], ['7:00 a. m.'], ['7:00 a. m.']) }
  ];

  const now = new Date();
  const t = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const d = (n) => iso(addDays(t, n));
  const nextWd = (wd) => { for (let i = 1; i <= 7; i++) { const x = addDays(t, i); if (WEEK[x.getDay()] === wd) return iso(x); } return d(7); };
  const ago = (days, h, m = 0) => { const x = addDays(t, -days); x.setHours(h, m); return x; };
  const requests = [
    { _id: 'r-1', service: 's-banocorte', tutor: 'u-laura', pet: 'p-toby', date: nextWd('sab'), time: '9:00 a. m.', note: 'Lo recogen mis papás a las 11:00.', status: 'pending', created: ago(0, 10, 24) },
    { _id: 'r-2', service: 's-ana', tutor: 'u-laura', pet: 'p-mila', date: d(-8), time: '4:00 p. m.', status: 'accepted', created: ago(12, 18, 5) },
    { _id: 'r-3', service: 's-paseo', tutor: 'u-laura', pet: 'p-toby', date: d(-17), time: '7:00 a. m.', status: 'rejected', reason: 'No tengo cupo en ese horario', created: ago(19, 20, 40) },
    { _id: 'r-4', service: 's-casa', tutor: 'u-laura', pet: 'p-toby', date: d(-35), time: '7:00 a. m.', status: 'accepted', created: ago(38, 9, 12) },
    { _id: 'r-5', service: 's-medicado', tutor: 'u-juliana', pet: 'p-rocky', date: nextWd('lun'), time: '2:00 p. m.', status: 'pending', created: ago(0, 8, 50) },
    { _id: 'r-6', service: 's-banocorte', tutor: 'u-mateo', pet: 'p-luna', date: nextWd('mie'), time: '9:00 a. m.', status: 'pending', created: ago(1, 19, 15) },
    { _id: 'r-7', service: 's-banocorte', tutor: 'u-sofia', pet: 'p-max', date: d(1), time: '3:00 p. m.', status: 'accepted', created: ago(3, 11, 0) }
  ];

  // Historial de los tres meses anteriores para el resumen del prestador.
  const who = [['u-juliana', 'p-rocky'], ['u-mateo', 'p-luna'], ['u-sofia', 'p-max'], ['u-andres', 'p-kira']];
  const svcCycle = ['s-banocorte', 's-banocorte', 's-medicado', 's-banocorte', 's-unas', 's-banocorte', 's-medicado'];
  const hours = ['9:00 a. m.', '11:00 a. m.', '2:00 p. m.', '3:00 p. m.'];
  let n = 100;
  for (const [monthsBack, count] of [[3, 8], [2, 12], [1, 15]]) {
    const base = new Date(t.getFullYear(), t.getMonth() - monthsBack, 1);
    const days = new Date(base.getFullYear(), base.getMonth() + 1, 0).getDate();
    for (let i = 0; i < count; i++) {
      const day = 1 + Math.floor((i + 0.5) * days / count);
      const [tutor, pet] = who[i % who.length];
      const rejected = i % 5 === 4;
      requests.push({
        _id: 'r-' + (n++), service: svcCycle[i % svcCycle.length], tutor, pet,
        date: iso(new Date(base.getFullYear(), base.getMonth(), day)), time: hours[i % 4],
        status: rejected ? 'rejected' : 'accepted', reason: rejected ? 'No tengo cupo en ese horario' : '',
        created: new Date(base.getFullYear(), base.getMonth(), Math.max(1, day - 2), 9, 30)
      });
    }
  }
  for (const r of requests) if (r.status !== 'rejected') r.slotKey = `${r.service}|${r.date}|${r.time}`;
  return { users, pets, services, requests };
}

export async function seedDatabase() {
  const { users, pets, services, requests } = data();
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);
  await Promise.all([User.deleteMany({}), Pet.deleteMany({}), Service.deleteMany({}), Request.deleteMany({})]);
  await User.insertMany(users.map((u) => ({ ...u, passwordHash })));
  await Pet.insertMany(pets);
  await Service.insertMany(services);
  await Request.insertMany(requests);
  return { users: users.length, pets: pets.length, services: services.length, requests: requests.length };
}

// "npm run seed": reinicia la base de datos con los datos de ejemplo.
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  await connect();
  const counts = await seedDatabase();
  console.log('Datos de ejemplo cargados:', counts);
  await disconnect();
}
