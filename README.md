# PetCare - MVP funcional

MVP de PetCare para Análisis y Diseño de Sistemas. Parte de la maquetación de la Actividad 2 (HTML, CSS y JavaScript, con los mismos colores, tipografía y componentes del diseño en Figma) y le agrega un backend en **Node.js + Express + MongoDB**, como se planteó en el Sprint 1.

El sitio se adapta a celular, tableta y computador.

## Cómo ejecutarlo

Requiere Node.js 22 o superior.

```bash
cd server
npm install
```

Hay dos formas de arrancarlo:

**1. Rápida, sin instalar MongoDB** (los datos se borran al cerrar el servidor):

```bash
npm run demo
```

**2. Con MongoDB real** (los datos quedan guardados):

1. Copia `server/.env.example` como `server/.env`.
2. En `MONGODB_URI` pon la dirección de tu MongoDB: local (`mongodb://127.0.0.1:27017/petcare`) o de MongoDB Atlas (gratis).
3. Ejecuta:

```bash
npm start
```

Después abre http://localhost:3000. Si el puerto 3000 está ocupado, define otro con `PORT` en el `.env`.

Si la base de datos está vacía, el servidor carga los datos de ejemplo. Para reiniciarlos usa `npm run seed` o el botón "Restablecer datos de ejemplo" de la pantalla de inicio de sesión.

### Cuentas de ejemplo

Contraseña de todas: `PetCare2026`

- Tutora: `laura.gomez@correo.com`
- Prestador: `carlos.rojas@correo.com`

También se pueden crear cuentas nuevas desde "Crear cuenta".

### Pruebas automáticas

```bash
cd server
npm test
```

Prueban la API con una base MongoDB en memoria: inicio de sesión, permisos por rol, registro de mascotas, el flujo de solicitud (enviar, aceptar o rechazar, ver el estado), que un mismo horario no se reserve dos veces y la definición de disponibilidad.

## Qué se puede hacer

**Tutor:** registrar mascotas, buscar servicios por tipo y ubicación, ver el detalle de un prestador, enviar una solicitud y revisar su estado.

**Prestador:** publicar servicios, definir horarios, aceptar o rechazar solicitudes y ver un resumen del mes.

Las dos partes están conectadas por el servidor: si el prestador acepta una solicitud, el tutor la ve aceptada desde cualquier computador.

## Cómo está construido

```
navegador (HTML + CSS + JS)  ──fetch /api──▶  Express (Node.js)  ──Mongoose──▶  MongoDB
```

- El frontend no cambió de estructura. `js/data.js` ya no guarda los datos en el navegador: los pide a la API y le envía cada cambio. En el navegador solo queda el token de sesión.
- Las contraseñas se guardan cifradas con bcrypt y la sesión usa un token JWT que dura 7 días.
- El servidor revisa todo de nuevo aunque el formulario ya lo haya validado: que la mascota sea del tutor, que el servicio atienda esa especie, que el horario esté habilitado y no haya pasado, y que cada usuario solo vea y cambie lo suyo.
- Un índice único en MongoDB impide que dos tutores reserven el mismo horario, aunque envíen la solicitud al mismo tiempo. Si una solicitud se rechaza, el horario vuelve a quedar libre.
- Por privacidad, el teléfono del tutor solo le llega al prestador cuando este acepta una de sus solicitudes, y los correos de los demás usuarios nunca se envían al navegador.

### API

| Método | Ruta | Quién | Para qué | HU |
|---|---|---|---|---|
| POST | `/api/auth/register` | Todos | Crear cuenta de tutor o prestador | HU-01 |
| POST | `/api/auth/login` | Todos | Iniciar sesión y recibir el token | HU-01 |
| GET | `/api/state` | Con sesión | Datos que necesita la pantalla según el rol | — |
| POST / PUT / DELETE | `/api/pets[/:id]` | Tutor | Registrar, editar y eliminar mascotas | HU-02 |
| POST / PUT | `/api/services[/:id]` | Prestador | Publicar y editar servicios | HU-08 |
| PATCH | `/api/services/:id/active` | Prestador | Mostrar u ocultar un servicio en la búsqueda | HU-08 |
| PUT | `/api/services/:id/slots` | Prestador | Definir los horarios de atención | HU-09 |
| POST | `/api/requests` | Tutor | Enviar una solicitud | HU-05 |
| PATCH | `/api/requests/:id` | Prestador | Aceptar o rechazar una solicitud | HU-10 |
| PUT | `/api/me` | Prestador | Editar el perfil | HU-07 |
| DELETE | `/api/me` | Con sesión | Desactivar la cuenta | — |
| POST | `/api/dev/reset` | Todos | Restablecer los datos de ejemplo (se apaga con `ALLOW_RESET=false`) | — |

La búsqueda (HU-03), el detalle del servicio (HU-04) y la consulta del estado (HU-06) usan los datos de `/api/state`.

## Carpetas

- `index.html`, `registro.html`: inicio de sesión y registro
- `tutor/`: pantallas del tutor
- `prestador/`: pantallas del prestador
- `css/styles.css`: estilos
- `js/data.js`: conexión con la API y utilidades de fechas y formato
- `js/app.js`: funcionamiento de las pantallas
- `js/icons.js`: íconos
- `server/src/app.js`: rutas de la API y servidor del sitio web
- `server/src/models.js`: modelos de MongoDB (usuario, mascota, servicio, solicitud)
- `server/src/seed.js`: datos de ejemplo
- `server/test/`: pruebas automáticas de la API

## Publicación

La versión de Vercel (https://petcare-lyart-six.vercel.app) es la maquetación anterior, sin servidor. Para publicar esta versión hace falta un servicio que ejecute Node.js (por ejemplo Render o Railway) y una base de datos en MongoDB Atlas, con `MONGODB_URI`, `JWT_SECRET` y `ALLOW_RESET=false` como variables de entorno.
