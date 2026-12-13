import mongoose from 'mongoose';

let memoryServer = null;

// Conecta con MongoDB. Con --memory (npm run demo) levanta una base temporal en
// memoria para probar sin instalar MongoDB; los datos se pierden al cerrar.
export async function connect({ memory = false } = {}) {
  let uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/petcare';
  if (memory) {
    const { MongoMemoryServer } = await import('mongodb-memory-server');
    memoryServer = await MongoMemoryServer.create();
    uri = memoryServer.getUri('petcare');
  }
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 8000 });
  const { User, Pet, Service, Request } = await import('./models.js');
  await Promise.all([User.init(), Pet.init(), Service.init(), Request.init()]);
  return uri;
}

export async function disconnect() {
  await mongoose.disconnect();
  if (memoryServer) await memoryServer.stop();
}
