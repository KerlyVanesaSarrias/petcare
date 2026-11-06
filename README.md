# PetCare - Maquetación HTML y CSS

Maquetación del MVP de PetCare para la Actividad 2 de Análisis y Diseño de Sistemas. Sigue el diseño hecho en Figma (mismos colores, tipografía y componentes) y se adapta a celular, tableta y computador.

## Cómo abrirlo

Abre `index.html` en el navegador.

Usuarios de prueba (la contraseña puede ser cualquiera de 8 caracteres o más):

- Tutor: `laura.gomez@correo.com`
- Prestador: `carlos.rojas@correo.com`

También se pueden crear cuentas nuevas desde "Crear cuenta".

## Qué se puede hacer

Tutor: registrar mascotas, buscar servicios por tipo y ubicación, ver el detalle de un prestador, enviar una solicitud y revisar su estado.

Prestador: publicar servicios, definir horarios, aceptar o rechazar solicitudes y ver un resumen del mes.

Las dos partes están conectadas: si el prestador acepta una solicitud, el tutor la ve como aceptada.

Todavía no hay servidor. Los datos se guardan en el navegador con `localStorage`, así que cada computador tiene sus propios datos. En la pantalla de inicio de sesión está el botón "Restablecer datos de ejemplo" para volver al estado inicial.

## Carpetas

- `index.html`, `registro.html`: inicio de sesión y registro
- `tutor/`: pantallas del tutor
- `prestador/`: pantallas del prestador
- `css/styles.css`: estilos
- `js/data.js`: datos de prueba
- `js/app.js`: funcionamiento de las pantallas
- `js/icons.js`: íconos
