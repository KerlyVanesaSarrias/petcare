import { connect } from './db.js';
import { createApp } from './app.js';
import { User } from './models.js';
import { seedDatabase, DEMO_PASSWORD } from './seed.js';

const memory = process.argv.includes('--memory');
const PORT = Number(process.env.PORT) || 3000;

try {
  await connect({ memory });
} catch (e) {
  console.error('\nNo se pudo conectar con MongoDB:', e.message);
  console.error('Revisa MONGODB_URI en server/.env, o prueba sin MongoDB con: npm run demo\n');
  process.exit(1);
}

// Si la base está vacía se cargan los datos de ejemplo.
if (!(await User.estimatedDocumentCount())) {
  const counts = await seedDatabase();
  console.log('Base vacía: se cargaron los datos de ejemplo', counts);
}

createApp().listen(PORT, () => {
  console.log(`PetCare listo en http://localhost:${PORT}  (MongoDB ${memory ? 'en memoria' : 'conectado'})`);
  console.log(`Cuentas de ejemplo: laura.gomez@correo.com / carlos.rojas@correo.com · contraseña ${DEMO_PASSWORD}`);
});
