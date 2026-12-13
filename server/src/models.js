import mongoose from 'mongoose';

const { Schema, model } = mongoose;

// Los documentos usan _id de texto ("u-laura", "s-banocorte"...) para que el
// frontend siga trabajando con los mismos identificadores de la maquetación.
// Al convertir a JSON se expone como "id" y se ocultan los campos internos.
function toJSON(extraHidden = []) {
  return {
    versionKey: false,
    transform(_doc, ret) {
      ret.id = ret._id;
      delete ret._id;
      for (const k of extraHidden) delete ret[k];
      return ret;
    }
  };
}

export const WEEKDAYS = ['lun', 'mar', 'mie', 'jue', 'vie', 'sab', 'dom'];
export const SERVICE_TYPES = ['veterinaria', 'peluqueria', 'paseo', 'guarderia'];
export const SPECIES = ['perro', 'gato', 'otro'];
export const SIZES = ['pequeno', 'mediano', 'grande'];
export const LOCATIONS = ['suba', 'usaquen', 'chapinero', 'otra'];

const userSchema = new Schema({
  _id: { type: String, required: true },
  role: { type: String, enum: ['tutor', 'prestador'], required: true },
  name: { type: String, required: true, trim: true, maxlength: 80 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, required: true },
  phone: { type: String, default: '', trim: true, maxlength: 30 },
  active: { type: Boolean, default: true },
  // Fecha en que el usuario autorizó el tratamiento de datos (Ley 1581 de 2012, RQNF-021).
  consentAt: { type: Date },
  // Solo prestadores
  desc: { type: String, default: '', maxlength: 500 },
  exp: { type: Number, default: 0, min: 0, max: 60 },
  location: { type: String, enum: LOCATIONS, default: 'otra' },
  locLabel: { type: String, default: '', maxlength: 80 },
  color: { type: String, default: '' },
  initials: { type: String, default: '' }
}, { toJSON: toJSON(['passwordHash']) });

const petSchema = new Schema({
  _id: { type: String, required: true },
  owner: { type: String, ref: 'User', required: true, index: true },
  name: { type: String, required: true, trim: true, maxlength: 40 },
  species: { type: String, enum: SPECIES, required: true },
  breed: { type: String, default: '', trim: true, maxlength: 60 },
  age: { type: Number, min: 0, max: 40, required: true },
  size: { type: String, enum: SIZES, required: true },
  notes: { type: String, default: '', maxlength: 300 }
}, { toJSON: toJSON() });

const slotsShape = Object.fromEntries(WEEKDAYS.map((d) => [d, { type: [String], default: [] }]));

const serviceSchema = new Schema({
  _id: { type: String, required: true },
  provider: { type: String, ref: 'User', required: true, index: true },
  type: { type: String, enum: SERVICE_TYPES, required: true },
  name: { type: String, required: true, trim: true, maxlength: 60 },
  desc: { type: String, default: '', maxlength: 500 },
  price: { type: Number, required: true, min: 0 },
  active: { type: Boolean, default: true },
  species: { type: [String], enum: SPECIES, default: [] },
  slots: { type: new Schema(slotsShape, { _id: false }), default: () => ({}) }
}, { toJSON: toJSON() });

const requestSchema = new Schema({
  _id: { type: String, required: true },
  service: { type: String, ref: 'Service', required: true, index: true },
  tutor: { type: String, ref: 'User', required: true, index: true },
  pet: { type: String, ref: 'Pet', required: true },
  date: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
  time: { type: String, required: true },
  note: { type: String, default: '', maxlength: 300 },
  status: { type: String, enum: ['pending', 'accepted', 'rejected'], default: 'pending' },
  reason: { type: String, default: '' },
  created: { type: Date, default: Date.now },
  // "servicio|fecha|hora" mientras la solicitud ocupa el horario. Se quita al
  // rechazarla. El índice único evita que dos tutores reserven el mismo turno
  // aunque envíen la solicitud al mismo tiempo.
  slotKey: { type: String }
}, { toJSON: toJSON(['slotKey']) });
requestSchema.index({ slotKey: 1 }, { unique: true, sparse: true });

export const User = model('User', userSchema);
export const Pet = model('Pet', petSchema);
export const Service = model('Service', serviceSchema);
export const Request = model('Request', requestSchema);

export function newId(prefix) {
  return prefix + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}
