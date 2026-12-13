"""Genera los diagramas de la documentación final de PetCare (SVG) con la
paleta del UI Kit. Uso: python generar.py  (crea los .svg en esta carpeta).
Luego render.ps1 los convierte a PNG con Edge en modo headless."""
import html
import os

HERE = os.path.dirname(os.path.abspath(__file__))

C = {
    'primary': '#0C6967', 'primary_dark': '#0A5453', 'primary_bg': '#E3F1F0',
    'plum': '#6B3A8C', 'plum_bg': '#F3ECF8',
    'ink': '#141C1C', 'muted': '#4A5757', 'line': '#5B6B6B', 'border': '#C9D3D3',
    'bg': '#FFFFFF', 'page': '#F6F8F8',
    'pend': '#8A5300', 'pend_bg': '#FFF4D6', 'ok': '#146C37', 'ok_bg': '#E6F4EA',
    'err': '#B42318', 'err_bg': '#FDECEA', 'info': '#1D5FA8', 'info_bg': '#E7F0FB',
}
FONT = "Figtree, 'Segoe UI', Arial, sans-serif"
TITLE_FONT = "'Bricolage Grotesque', 'Segoe UI', Arial, sans-serif"


def esc(s):
    return html.escape(s, quote=True)


class Diagram:
    def __init__(self, w, h, title=None):
        self.w, self.h, self.title = w, h, title
        self.nodes, self.parts = {}, []

    # ---------- nodos ----------
    def node(self, nid, x, y, text, kind='process', w=230, h=None, tag=None, api=None):
        lines = text.split('\n')
        extra = (1 if tag else 0) + (1 if api else 0)
        if h is None:
            h = 26 + 20 * len(lines) + 17 * extra if kind != 'decision' else 92
        self.nodes[nid] = dict(x=x, y=y, w=w, h=h, kind=kind)
        styles = {
            'start': (C['primary'], C['primary'], '#FFFFFF'),
            'end': (C['primary_dark'], C['primary_dark'], '#FFFFFF'),
            'process': (C['bg'], C['border'], C['ink']),
            'decision': (C['plum_bg'], C['plum'], C['plum']),
            'error': (C['err_bg'], C['err'], C['err']),
            'ok': (C['ok_bg'], C['ok'], C['ok']),
            'pending': (C['pend_bg'], C['pend'], C['pend']),
            'system': (C['info_bg'], C['info'], C['info']),
        }
        fill, stroke, color = styles[kind]
        x0, y0 = x - w / 2, y - h / 2
        p = self.parts
        if kind in ('start', 'end'):
            p.append(f'<rect x="{x0}" y="{y0}" width="{w}" height="{h}" rx="{h/2}" fill="{fill}" stroke="{stroke}" stroke-width="2"/>')
        elif kind == 'decision':
            p.append(f'<polygon points="{x},{y0} {x0+w},{y} {x},{y0+h} {x0},{y}" fill="{fill}" stroke="{stroke}" stroke-width="2"/>')
        else:
            p.append(f'<rect x="{x0}" y="{y0}" width="{w}" height="{h}" rx="12" fill="{fill}" stroke="{stroke}" stroke-width="{2 if kind != "process" else 1.5}"/>')
        total = 20 * len(lines) + 17 * extra
        ty = y - total / 2 + 15
        weight = 700 if kind in ('start', 'end', 'decision') else 600
        size = 15 if kind != 'decision' else 14
        for ln in lines:
            p.append(f'<text x="{x}" y="{ty}" text-anchor="middle" font-family="{FONT}" font-size="{size}" font-weight="{weight}" fill="{color}">{esc(ln)}</text>')
            ty += 20
        if tag:
            p.append(f'<text x="{x}" y="{ty-2}" text-anchor="middle" font-family="Consolas, monospace" font-size="12" fill="{C["muted"] if kind not in ("start","end") else "#D7ECEB"}">{esc(tag)}</text>')
            ty += 17
        if api:
            p.append(f'<text x="{x}" y="{ty-2}" text-anchor="middle" font-family="Consolas, monospace" font-size="12" font-weight="700" fill="{C["info"] if kind not in ("start","end") else "#FFFFFF"}">{esc(api)}</text>')

    def anchor(self, nid, side):
        n = self.nodes[nid]
        x, y, w, h = n['x'], n['y'], n['w'], n['h']
        return {'top': (x, y - h / 2), 'bottom': (x, y + h / 2), 'left': (x - w / 2, y), 'right': (x + w / 2, y)}[side]

    # ---------- conectores ----------
    def edge(self, a, b, sa='bottom', sb='top', via=None, label=None, label_at=None, color=None, dashed=False):
        p1, p2 = self.anchor(a, sa), self.anchor(b, sb)
        pts = [p1]
        if via:
            pts += via
        else:
            if sa in ('bottom', 'top') and sb in ('top', 'bottom') and p1[0] != p2[0]:
                my = (p1[1] + p2[1]) / 2
                pts += [(p1[0], my), (p2[0], my)]
            elif sa in ('left', 'right') and sb in ('top', 'bottom'):
                pts += [(p2[0], p1[1])]
            elif sa in ('bottom', 'top') and sb in ('left', 'right'):
                pts += [(p1[0], p2[1])]
        pts.append(p2)
        col = color or C['line']
        d = 'M ' + ' L '.join(f'{px},{py}' for px, py in pts)
        dash = ' stroke-dasharray="6 5"' if dashed else ''
        self.parts.append(f'<path d="{d}" fill="none" stroke="{col}" stroke-width="1.8"{dash} marker-end="url(#arrow)"/>')
        if label:
            lx, ly = label_at if label_at else ((pts[0][0] + pts[1][0]) / 2 + 8, (pts[0][1] + pts[1][1]) / 2)
            wlab = 9 * len(label) + 14
            self.parts.append(f'<rect x="{lx - 4}" y="{ly - 14}" width="{wlab}" height="20" rx="6" fill="{C["page"]}"/>')
            self.parts.append(f'<text x="{lx + 3}" y="{ly + 1}" font-family="{FONT}" font-size="13" font-weight="700" fill="{C["plum"]}">{esc(label)}</text>')

    def note(self, x, y, text, size=13, color=None, anchor='start', weight=400):
        for i, ln in enumerate(text.split('\n')):
            self.parts.append(f'<text x="{x}" y="{y + i*18}" text-anchor="{anchor}" font-family="{FONT}" font-size="{size}" font-weight="{weight}" fill="{color or C["muted"]}">{esc(ln)}</text>')

    def svg(self):
        head = (f'<svg xmlns="http://www.w3.org/2000/svg" width="{self.w}" height="{self.h}" viewBox="0 0 {self.w} {self.h}">'
                '<defs><marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse">'
                f'<path d="M 0 0 L 10 5 L 0 10 z" fill="{C["line"]}"/></marker></defs>'
                f'<rect width="100%" height="100%" fill="{C["page"]}"/>')
        if self.title:
            head += f'<text x="30" y="40" font-family="{TITLE_FONT}" font-size="22" font-weight="800" fill="{C["ink"]}">{esc(self.title)}</text>'
        return head + ''.join(self.parts) + '</svg>'

    def save(self, name):
        with open(os.path.join(HERE, name + '.svg'), 'w', encoding='utf-8') as f:
            f.write(self.svg())


def legend(d, x, y):
    items = [('start', 'Inicio / fin'), ('process', 'Pantalla o acción'), ('decision', 'Decisión'),
             ('error', 'Error o excepción'), ('system', 'Respuesta del servidor')]
    fills = {'start': (C['primary'], C['primary']), 'process': (C['bg'], C['border']), 'decision': (C['plum_bg'], C['plum']),
             'error': (C['err_bg'], C['err']), 'system': (C['info_bg'], C['info'])}
    for i, (k, t) in enumerate(items):
        fx, sx = fills[k]
        d.parts.append(f'<rect x="{x + i*190}" y="{y}" width="22" height="16" rx="4" fill="{fx}" stroke="{sx}" stroke-width="1.5"/>')
        d.note(x + i * 190 + 30, y + 13, t, size=13, color=C['ink'])
    d.note(x + 5 * 190, y + 13, 'GET/POST…  ruta de la API', size=13, color=C['info'], weight=700)


# =====================================================================
# User Flow del tutor - parte 1: acceso, registro y mascota
# =====================================================================
d = Diagram(1180, 900, 'User Flow del tutor en el MVP · Parte 1: acceso y registro')
legend(d, 30, 62)
X1, X2, X3 = 250, 590, 930
d.node('start', X2, 140, 'Abre PetCare', 'start', w=220, h=48, tag='index.html')
d.node('hascta', X2, 250, '¿Tiene cuenta?', 'decision', w=210)
d.node('reg', X1, 380, 'Crea su cuenta como tutor\nnombre, correo, contraseña\ny autorización de datos', w=270, tag='registro.html', api='POST /api/auth/register')
d.node('regerr', X1, 540, 'Correo ya registrado o\ndatos incompletos: mensaje\njunto al campo', 'error', w=250)
d.node('login', X3, 380, 'Inicia sesión\ncon correo y contraseña', w=250, tag='index.html', api='POST /api/auth/login')
d.node('cred', X3, 520, '¿Datos\ncorrectos?', 'decision', w=190)
d.node('crederr', X3 + 10, 680, '“El correo o la contraseña\nno coinciden” junto al campo', 'error', w=250)
d.node('pet', X1, 690, 'Registra su mascota\nnombre, especie, raza,\nedad, tamaño, observaciones', w=270, tag='tutor/mascota-form.html', api='POST /api/pets')
d.node('home', X2, 810, 'Inicio del tutor', 'end', w=240, h=56, tag='tutor/inicio.html · GET /api/state')
d.edge('start', 'hascta')
d.edge('hascta', 'reg', 'left', 'top', label='No', label_at=(X1 + 120, 238))
d.edge('hascta', 'login', 'right', 'top', label='Sí', label_at=(X3 - 150, 238))
d.edge('reg', 'regerr', 'bottom', 'top', label='Error', label_at=(X1 + 8, 470), color=C['err'])
d.edge('regerr', 'reg', 'left', 'left', via=[(X1 - 170, 540), (X1 - 170, 380)], dashed=True)
d.edge('reg', 'pet', 'right', 'right', via=[(X1 + 175, 380), (X1 + 175, 690)], label='Cuenta creada', label_at=(X1 + 182, 600))
d.edge('login', 'cred')
d.edge('cred', 'crederr', 'bottom', 'top', label='No', label_at=(X3 + 14, 600))
d.edge('crederr', 'login', 'right', 'right', via=[(X3 + 175, 680), (X3 + 175, 380)], dashed=True)
d.edge('cred', 'home', 'left', 'top', via=[(X2, 520)], label='Sí', label_at=(X2 + 150, 508))
d.edge('pet', 'home', 'bottom', 'left', via=[(X1, 810)])
d.note(30, 880, 'Conector A: continúa en la parte 2. El registro de la mascota también se puede hacer después, desde “Mis mascotas” o desde el paso 1 de la solicitud.', size=13)
d.save('uf_tutor_1')

# =====================================================================
# User Flow del tutor - parte 2: búsqueda, solicitud y seguimiento
# =====================================================================
d = Diagram(1240, 1670, 'User Flow del tutor en el MVP · Parte 2: búsqueda, solicitud y seguimiento')
legend(d, 30, 62)
XL, XC, XR = 230, 620, 1010
d.node('home', XC, 140, 'A · Inicio del tutor', 'start', w=240, h=48, tag='tutor/inicio.html')
d.node('search', XC, 250, 'Busca servicios y filtra\npor tipo, localidad o texto', w=280, tag='tutor/buscar.html')
d.node('res', XC, 380, '¿Hay\nresultados?', 'decision', w=190)
d.node('empty', XL, 380, 'Mensaje “No encontramos…”\ny botón Limpiar filtros', 'error', w=260)
d.node('detail', XC, 510, 'Revisa el detalle: precio,\nexperiencia, próximos horarios', w=290, tag='tutor/detalle.html')
d.node('fit', XC, 640, '¿Le sirve?', 'decision', w=180)
d.node('s1', XC, 770, 'Paso 1 de 3 · Elige mascota\n(solo las especies que atiende)', w=290, tag='tutor/solicitar.html')
d.node('haspet', XC, 900, '¿Tiene una\nmascota válida?', 'decision', w=200, h=100)
d.node('addpet', XR, 900, 'Registra otra mascota\ny vuelve a la solicitud', w=260, tag='mascota-form.html?volver=…', api='POST /api/pets')
d.node('s2', XC, 1030, 'Paso 2 de 3 · Elige día y hora\n(ocupados tachados)', w=290)
d.node('s3', XC, 1150, 'Paso 3 de 3 · Revisa y envía', w=290, api='POST /api/requests')
d.node('busy', XC, 1270, '¿El horario\nsigue libre?', 'decision', w=200, h=100)
d.node('taken', XR, 1270, '“Ese horario se acaba de\nocupar”: vuelve al paso 2', 'error', w=260, tag='409 · índice único en MongoDB')
d.node('sent', XC, 1400, 'Solicitud enviada · Pendiente', 'pending', w=290, tag='tutor/enviada.html')
d.node('list', XL, 1400, 'Consulta Mis solicitudes\ncon etiqueta de estado', w=260, tag='tutor/solicitudes.html', api='GET /api/state')
d.node('acc', 150, 1550, 'Aceptada: ve el teléfono\ndel prestador', 'ok', w=240)
d.node('pend', 410, 1550, 'Pendiente: vuelve\nmás tarde', 'pending', w=220)
d.node('rej', 670, 1550, 'Rechazada: ve el motivo\ny “Buscar otra opción”', 'error', w=250)
d.edge('home', 'search')
d.edge('search', 'res')
d.edge('res', 'empty', 'left', 'right', label='No', label_at=(XC - 160, 368))
d.edge('empty', 'search', 'top', 'left', via=[(XL, 250)], dashed=True)
d.edge('res', 'detail', label='Sí', label_at=(XC + 10, 450))
d.edge('detail', 'fit')
d.edge('fit', 'search', 'right', 'right', via=[(XC + 330, 640), (XC + 330, 250)], label='No, vuelve', label_at=(XC + 95, 628), dashed=True)
d.edge('fit', 's1', label='Sí', label_at=(XC + 10, 708))
d.edge('s1', 'haspet')
d.edge('haspet', 'addpet', 'right', 'left', label='No', label_at=(XC + 115, 888))
d.edge('addpet', 's1', 'top', 'right', via=[(XR, 770)], dashed=True)
d.edge('haspet', 's2', label='Sí', label_at=(XC + 10, 968))
d.edge('s2', 's3')
d.edge('s3', 'busy')
d.edge('busy', 'taken', 'right', 'left', label='No', label_at=(XC + 115, 1258), color=C['err'])
d.edge('taken', 's2', 'top', 'right', via=[(XR, 1030)], dashed=True)
d.edge('busy', 'sent', label='Sí', label_at=(XC + 10, 1338))
d.edge('sent', 'list', 'left', 'right')
d.edge('list', 'acc', 'bottom', 'top', via=[(XL, 1480), (150, 1480)])
d.edge('list', 'pend', 'bottom', 'top', via=[(XL, 1480), (410, 1480)])
d.edge('list', 'rej', 'bottom', 'top', via=[(XL, 1480), (670, 1480)])
d.edge('rej', 'search', 'bottom', 'left', via=[(670, 1630), (40, 1630), (40, 250)], dashed=True)
d.save('uf_tutor_2')

# =====================================================================
# User Flow del prestador
# =====================================================================
d = Diagram(1240, 1300, 'User Flow del prestador en el MVP')
legend(d, 30, 62)
XL, XC, XR = 230, 620, 1010
d.node('start', XC, 140, 'Abre PetCare', 'start', w=220, h=48, tag='index.html')
d.node('hascta', XC, 245, '¿Tiene cuenta?', 'decision', w=210)
d.node('reg', XL, 360, 'Crea su cuenta\ncomo prestador', w=240, api='POST /api/auth/register')
d.node('prof', XL, 490, 'Completa su perfil: descripción,\nexperiencia, teléfono, ubicación', w=300, tag='prestador/perfil.html', api='PUT /api/me')
d.node('login', XR, 360, 'Inicia sesión', w=220, api='POST /api/auth/login')
d.node('home', XC, 600, 'Panel del prestador: pendientes,\nturnos de la semana, próximo turno', 'end', w=330, h=78, tag='prestador/inicio.html · GET /api/state')
d.node('svc', XL, 740, 'Publica o edita un servicio:\ntipo, nombre, descripción, precio', w=300, tag='servicio-form.html', api='POST|PUT /api/services')
d.node('slots', XL, 880, 'Define días y horas de atención\npor servicio', w=300, tag='disponibilidad.html', api='PUT /api/services/:id/slots')
d.node('off', XL, 1020, 'Desactiva un servicio\n(con confirmación)', w=260, api='PATCH /api/services/:id/active')
d.node('reqs', XR, 740, 'Revisa Solicitudes recibidas\n(filtro por estado)', w=290, tag='prestador/solicitudes.html')
d.node('anyp', XR, 870, '¿Hay\npendientes?', 'decision', w=190)
d.node('none', XR + 0, 1000, 'Estado vacío: “No tienes\nsolicitudes pendientes”', 'pending', w=260)
d.node('det', XC, 1000, 'Abre el detalle: mascota,\nobservaciones, fecha y hora', w=280, tag='solicitud-detalle.html')
d.node('dec', XC, 1130, '¿Puede\natenderla?', 'decision', w=190)
d.node('acc', XC - 250, 1230, 'Acepta: el tutor la ve aceptada\ny el prestador ve su teléfono', 'ok', w=300, api='PATCH /api/requests/:id')
d.node('rej', XC + 260, 1230, 'Rechaza con motivo (confirma):\nel horario queda libre', 'error', w=300, api='PATCH /api/requests/:id')
d.edge('start', 'hascta')
d.edge('hascta', 'reg', 'left', 'top', label='No', label_at=(XL + 120, 233))
d.edge('hascta', 'login', 'right', 'top', label='Sí', label_at=(XR - 150, 233))
d.edge('reg', 'prof')
d.edge('prof', 'home', 'bottom', 'left', via=[(XL, 600)])
d.edge('login', 'home', 'bottom', 'right', via=[(XR, 600)])
d.edge('home', 'svc', 'bottom', 'top', via=[(XC, 670), (XL, 670)])
d.edge('svc', 'slots')
d.edge('slots', 'off', dashed=True)
d.edge('home', 'reqs', 'bottom', 'top', via=[(XC, 670), (XR, 670)])
d.edge('reqs', 'anyp')
d.edge('anyp', 'none', label='No', label_at=(XR + 10, 940))
d.edge('anyp', 'det', 'left', 'top', label='Sí', label_at=(XC + 120, 858))
d.edge('det', 'dec')
d.edge('dec', 'acc', 'left', 'top', label='Sí', label_at=(XC - 200, 1118))
d.edge('dec', 'rej', 'right', 'top', label='No', label_at=(XC + 140, 1118))
d.save('uf_prestador')

# =====================================================================
# Arquitectura del MVP
# =====================================================================
d = Diagram(1180, 380, 'Arquitectura del MVP de PetCare')
d.node('fe', 200, 160, 'Frontend\nHTML + CSS + JavaScript\n19 pantallas · guía de estilos', 'process', w=290, h=120, tag='js/app.js · js/data.js')
d.node('be', 590, 160, 'Backend\nNode.js + Express\nAPI REST · JWT · bcrypt', 'start', w=290, h=120, tag='server/src/app.js')
d.node('db', 980, 160, 'Base de datos\nMongoDB (Mongoose)\nusers · pets · services · requests', 'system', w=300, h=120, tag='local o MongoDB Atlas')
d.edge('fe', 'be', 'right', 'left')
d.edge('be', 'db', 'right', 'left')
d.note(355, 140, 'fetch /api', size=13, color=C['info'], weight=700)
d.note(355, 195, 'JSON + token', size=13, color=C['muted'])
d.note(745, 140, 'consultas', size=13, color=C['info'], weight=700)
d.note(745, 195, 'documentos', size=13, color=C['muted'])
d.note(60, 270, 'El mismo servidor Express entrega las páginas del sitio y responde la API, así que el sitio y los datos se publican juntos.', size=14, color=C['ink'])
d.note(60, 298, 'Navegador: solo guarda el token de sesión.   Servidor: valida datos, permisos por rol y disponibilidad.   MongoDB: guarda la información de forma persistente.', size=14, color=C['ink'])
d.note(60, 338, 'Pruebas automáticas: node:test + supertest con MongoDB en memoria (mongodb-memory-server).   Control de versiones: Git y GitHub.', size=14, color=C['muted'])
d.save('arquitectura')


# =====================================================================
# Curva emocional del CJM
# =====================================================================
def cjm_curve():
    stages = ['1. Necesidad', '2. Búsqueda', '3. Precios y\ndisponibilidad', '4. Evaluación', '5. Solicitud',
              '6. Espera de\nconfirmación', '7. Servicio', '8. Después']
    actual = [-1, -2, -2, -1, -2, -3, 1, -1]
    proto = [-1, 1, 1, 1, 2, 1, 1, 0]
    mvp = [-1, 1, 1, 1, 2, 2, 1, 0]
    W, H = 1180, 500
    left, right, top, bottom = 110, 1130, 90, 430
    d = Diagram(W, H, 'Curva emocional de Laura (tutora): antes, prototipo y MVP')
    def yv(v):
        return top + (2 - v) * (bottom - top) / 5
    step = (right - left) / (len(stages) - 1)
    for v in range(-3, 3):
        y = yv(v)
        d.parts.append(f'<line x1="{left}" y1="{y}" x2="{right}" y2="{y}" stroke="{C["border"]}" stroke-width="{1.6 if v == 0 else 1}"/>')
        d.note(left - 20, y + 5, f'{v:+d}' if v else '0', size=13, anchor='end')
    for i, s in enumerate(stages):
        x = left + i * step
        for j, ln in enumerate(s.split('\n')):
            d.note(x, bottom + 30 + j * 17, ln, size=13, anchor='middle', color=C['ink'])
    def series(vals, color, dash, label, dy):
        pts = ' '.join(f'{left + i*step},{yv(v) + dy}' for i, v in enumerate(vals))
        d.parts.append(f'<polyline points="{pts}" fill="none" stroke="{color}" stroke-width="3"{dash}/>')
        for i, v in enumerate(vals):
            d.parts.append(f'<circle cx="{left + i*step}" cy="{yv(v) + dy}" r="5.5" fill="{color}"/>')
    series(actual, C['err'], ' stroke-dasharray="7 6"', 'Hoy', 0)
    series(proto, C['plum'], ' stroke-dasharray="2 5"', 'Prototipo', -3)
    series(mvp, C['primary'], '', 'MVP', 3)
    lx = left
    for col, dash, lab in [(C['err'], '7 6', 'Situación actual (entrevistas, sección 5.1)'),
                           (C['plum'], '2 5', 'Esperada con el prototipo (Actividad 2)'),
                           (C['primary'], '', 'Esperada con el MVP (por validar)')]:
        da = f' stroke-dasharray="{dash}"' if dash else ''
        d.parts.append(f'<line x1="{lx}" y1="66" x2="{lx + 40}" y2="66" stroke="{col}" stroke-width="3"{da}/>')
        d.note(lx + 48, 71, lab, size=13, color=C['ink'])
        lx += 390
    return d


cjm_curve().save('cjm_curva')
print('SVG generados en', HERE)
