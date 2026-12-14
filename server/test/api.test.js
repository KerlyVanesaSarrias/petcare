// Pruebas de la API con una base MongoDB en memoria: recorren el flujo
// principal del MVP (tutor solicita → prestador responde → tutor ve el estado).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { connect, disconnect } from '../src/db.js';
import { createApp } from '../src/app.js';
import { seedDatabase, DEMO_PASSWORD } from '../src/seed.js';

let app, tutor, prestador;

const login = async (email) => (await request(app).post('/api/auth/login').send({ email, password: DEMO_PASSWORD }).expect(200)).body.token;
const as = (token) => ({ Authorization: 'Bearer ' + token });
const WEEK = ['dom', 'lun', 'mar', 'mie', 'jue', 'vie', 'sab'];
const pad = (n) => String(n).padStart(2, '0');

// Primer turno libre de un servicio en los próximos días (desde mañana).
function freeSlot(state, serviceId) {
  const s = state.services.find((x) => x.id === serviceId);
  for (let i = 1; i < 14; i++) {
    const d = new Date(); d.setDate(d.getDate() + i);
    const date = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    for (const time of s.slots[WEEK[d.getDay()]] || []) {
      if (!state.busy.some((b) => b.service === serviceId && b.date === date && b.time === time)) return { date, time };
    }
  }
  throw new Error('sin turnos libres');
}

before(async () => {
  await connect({ memory: true });
  await seedDatabase();
  app = createApp();
  tutor = await login('laura.gomez@correo.com');
  prestador = await login('carlos.rojas@correo.com');
});
after(disconnect);

test('rechaza credenciales incorrectas', async () => {
  const r = await request(app).post('/api/auth/login').send({ email: 'laura.gomez@correo.com', password: 'otra-clave' });
  assert.equal(r.status, 401);
});

test('las rutas privadas piden token', async () => {
  await request(app).get('/api/state').expect(401);
});

test('registro de un tutor nuevo y de su mascota', async () => {
  const reg = await request(app).post('/api/auth/register')
    .send({ rol: 'tutor', nombre: 'Prueba Uno', email: 'prueba.uno@correo.com', password: '12345678', consent: true }).expect(201);
  assert.ok(reg.body.token);
  assert.equal(reg.body.user.passwordHash, undefined);
  await request(app).post('/api/auth/register')
    .send({ rol: 'tutor', nombre: 'Otra', email: 'prueba.uno@correo.com', password: '12345678', consent: true }).expect(409);
  await request(app).post('/api/auth/register').send({ rol: 'tutor', nombre: 'Sin permiso', email: 'sin.permiso@correo.com', password: '12345678' }).expect(400);
  const pet = await request(app).post('/api/pets').set(as(reg.body.token))
    .send({ nombre: 'Bruno', especie: 'perro', raza: 'Criollo', edad: '2', tamano: 'mediano' }).expect(201);
  assert.equal(pet.body.name, 'Bruno');
  await request(app).post('/api/pets').set(as(reg.body.token)).send({ nombre: '', especie: 'perro', edad: 2, tamano: 'mediano' }).expect(400);
});

test('el tutor solo ve sus mascotas y no ve correos de otros', async () => {
  const st = (await request(app).get('/api/state').set(as(tutor)).expect(200)).body;
  assert.ok(st.pets.every((p) => p.owner === 'u-laura'));
  assert.ok(st.users.every((u) => u.email === undefined));
  assert.ok(st.services.some((s) => s.id === 's-banocorte'));
});

test('flujo completo: solicitud, aceptación y estado visible para el tutor', async () => {
  const st = (await request(app).get('/api/state').set(as(tutor))).body;
  const { date, time } = freeSlot(st, 's-banocorte');
  const created = await request(app).post('/api/requests').set(as(tutor))
    .send({ service: 's-banocorte', pet: 'p-toby', date, time, note: 'Prueba' }).expect(201);
  assert.equal(created.body.status, 'pending');

  // El mismo turno ya no se puede reservar.
  await request(app).post('/api/requests').set(as(tutor)).send({ service: 's-banocorte', pet: 'p-toby', date, time }).expect(409);
  // Un gato no puede pedir un servicio solo para perros.
  await request(app).post('/api/requests').set(as(tutor)).send({ service: 's-banocorte', pet: 'p-mila', date, time }).expect(400);
  // El tutor no puede responder solicitudes.
  await request(app).patch('/api/requests/' + created.body.id).set(as(tutor)).send({ status: 'accepted' }).expect(403);

  const pst = (await request(app).get('/api/state').set(as(prestador))).body;
  assert.ok(pst.requests.some((r) => r.id === created.body.id));
  await request(app).patch('/api/requests/' + created.body.id).set(as(prestador)).send({ status: 'accepted' }).expect(200);
  await request(app).patch('/api/requests/' + created.body.id).set(as(prestador)).send({ status: 'rejected' }).expect(409);

  const after = (await request(app).get('/api/state').set(as(tutor))).body;
  assert.equal(after.requests.find((r) => r.id === created.body.id).status, 'accepted');
});

test('al rechazar, el horario vuelve a quedar libre', async () => {
  const st = (await request(app).get('/api/state').set(as(tutor))).body;
  const { date, time } = freeSlot(st, 's-medicado');
  const r = (await request(app).post('/api/requests').set(as(tutor)).send({ service: 's-medicado', pet: 'p-toby', date, time }).expect(201)).body;
  await request(app).patch('/api/requests/' + r.id).set(as(prestador)).send({ status: 'rejected', reason: 'No tengo cupo' }).expect(200);
  await request(app).post('/api/requests').set(as(tutor)).send({ service: 's-medicado', pet: 'p-toby', date, time }).expect(201);
});

test('el prestador publica un servicio y define su disponibilidad', async () => {
  const s = (await request(app).post('/api/services').set(as(prestador))
    .send({ tipo: 'peluqueria', nombre: 'Deslanado', descripcion: 'Quita el pelo muerto', precio: '40000' }).expect(201)).body;
  assert.deepEqual(s.species, ['perro', 'gato']);
  const gatos = (await request(app).post('/api/services').set(as(prestador))
    .send({ tipo: 'peluqueria', nombre: 'Baño para gatos', descripcion: 'Con secado suave', precio: '50000', especies: ['gato', 'loro'] }).expect(201)).body;
  assert.deepEqual(gatos.species, ['gato']);
  const upd = (await request(app).put(`/api/services/${s.id}/slots`).set(as(prestador))
    .send({ slots: { lun: ['4:00 p. m.', '9:00 a. m.', 'xx'] } }).expect(200)).body;
  assert.deepEqual(upd.slots.lun, ['9:00 a. m.', '4:00 p. m.']);
  await request(app).put(`/api/services/${s.id}/slots`).set(as(tutor)).send({ slots: {} }).expect(403);
});
