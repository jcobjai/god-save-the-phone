"""A present-day red double-decker, two doors, both on the kerb side (-x). Our own: a glass wave over the nose, dark bands of
windows on both decks, slim lamps. No operator's name or roundel."""
from fit import *

L, R = 9.6, 0.5
AXLES = (0.21 * L, 0.74 * L)
GAP = 0.575
W = 1.25
tum = table([(0.0, .985), (0.6, 1.0), (2.2, 1.0), (3.0, .988), (3.7, .955), (4.4, .90)])
nose = table([(0.0, .07), (0.6, .03), (1.1, .035), (2.0, .10), (2.7, .20), (3.4, .38), (4.0, .62), (4.6, .95)])
tail = table([(0.0, .03), (0.9, .02), (2.4, .06), (3.2, .16), (3.8, .36), (4.6, .9)])


def field(x, y, z):
    u, a = z + L / 2, np.abs(x)
    q = np.minimum(a / W, 1.1)
    w = W * tum(y)
    d = smax(y - 4.17 + .05 * q ** 2, a - w, .30)
    d = smax(d, np.maximum(nose(y) + .42 * q ** 3.6 - u, -1), .22)
    d = smax(d, np.maximum(u - L + tail(y) + .16 * q ** 5, -1), .22)
    return smax(d, .30 - y, .06)


def make():
    c = Car('bus', L, field, ((-1.33, .22, -L / 2 - .07), (1.33, 4.25, L / 2 + .07)), .02)
    U = lambda v: v[:, 2] + L / 2
    openings(c, AXLES, R, GAP)
    c.m.cut('under', lambda v: v[:, 1] - .325, lambda q, n: q[:, 1] < .42)
    c.m.drop('under')
    # Doors first: whole openings.
    doors = [(.52, 1.36), (4.35, 5.55)]
    for i, (u0, u1) in enumerate(doors):
        c.side(f'door{i}', [(u0, .39, .03), (u1, .39, .03), (u1, 2.20, .10), (u0, 2.20, .10)], (-1,), face=.25)
    # Glass: the nose is one sheet from the driver's sill to the roof, dark across the middle.
    front = [(-1.32, 1.06), (1.32, 1.06), (1.32, 3.60, .3), (-1.32, 3.60, .3)]
    curl = table([(0, .75), (1.0, .75), (1.7, .95), (2.3, 1.0), (2.8, .92), (3.3, 1.10), (3.8, 1.55), (5, 1.9)])
    f = poly([(-3, 1.08), (3, 1.08), (3, 3.64), (-3, 3.64)])
    c.m.cut('nose', lambda v: np.maximum(f(v[:, :2]), U(v) - curl(v[:, 1])), lambda q, n: (q[:, 2] < -L / 2 + 2.2) & (n[:, 1] < .8))
    c.m.cut('blind', lambda v: np.abs(v[:, 1] - 2.46) - .235, lambda q, n: q[:, 2] < 0, ('nose',))
    for s in (-1, 1):
        c.side('lower', [(1.52 if s > 0 else 1.50, 1.22, .06), (4.27 if s < 0 else 8.72, 1.22, .06), (4.27 if s < 0 else 8.60, 2.14, .06), (1.52, 2.14, .06)], (s,))
        c.side('upper', [(1.30, 2.78, .06), (9.02, 2.78, .10), (8.72, 3.60, .30), (1.86, 3.60, .10)], (s,))
    c.side('lower', [(5.63, 1.22, .06), (8.72, 1.22, .06), (8.60, 2.14, .06), (5.63, 2.14, .06)], (-1,))
    c.end('rear', [(-.98, 2.86, .12), (.98, 2.86, .12), (.86, 3.62, .2), (-.86, 3.62, .2)], False, near=1.6, face=.1)
    c.end('engine', [(-.72, .74, .05), (.72, .74, .05), (.72, 1.42, .05), (-.72, 1.42, .05)], False, near=.5)
    c.m.cut('skirt', lambda v: v[:, 1] - .44, lambda q, n: q[:, 1] < .6)
    for s in (-1, 1):
        g = poly([(.70, .66, .04), (1.44, .74, .03), (1.52, .87, .02), (1.30, .87, .06), (.72, .80, .04)])
        c.m.cut('lamp', lambda v, s=s: g(np.stack([v[:, 0] * s + np.maximum(U(v) - .15, 0) * .9, v[:, 1]], 1)), lambda q, n, s=s: (q[:, 0] * s > .4) & (q[:, 2] < -L / 2 + .9))
        c.m.cut('tail', lambda v, s=s: np.maximum(np.abs(v[:, 0] * s - 1.0) - .075, np.abs(v[:, 1] - 1.16) - .40), lambda q, n, s=s: (q[:, 0] * s > .5) & (n[:, 2] > .3) & (q[:, 2] > L / 2 - .5))
    c.skin('body', 'fleetPaint', 9500, 0xffffff)
    c.skin('skirt', 'trim', 1100, 0x17181a)
    c.skin('nose', 'carGlass', 900, 0xffffff, -.004)
    c.skin('blind', 'trim', 260, 0x08080a, -.002)
    c.skin('lower', 'carGlass', 420, 0xffffff, -.004)
    c.skin('upper', 'carGlass', 420, 0xffffff, -.004)
    c.skin('rear', 'carGlass', 240, 0xffffff, -.004)
    c.skin('engine', 'trim', 120, 0x08080a, -.02)
    c.skin('lamp', 'lens', 260, 0xffffff, .002)
    c.skin('lamp', 'trim', 160, 0x0a0a0c, -.05)
    c.skin('tail', 'taillamp', 260, 0xffffff, .008)
    c.rim('lamp', 'trim', [(-.012, -.05), (-.006, .001), (.006, .003), (.012, 0)], 0x101012, .03)
    c.rim('tail', 'trim', [(-.004, .008), (.006, .006), (.012, 0)], BLACK, .04)
    rub = [(-.05, .0005), (-.045, .003), (.006, .004), (.014, .0005)]
    for k in ('nose', 'lower', 'upper', 'rear'):
        c.rim(k, 'trim', rub, BLACK, .06)
    c.rim('engine', 'trim', [(-.012, -.02), (-.006, .004), (.010, .004), (.016, 0)], 0x141416, .05)
    lips(c, AXLES, R, GAP, .335, 'fleetPaint', 0xffffff, .07, .78, .02)
    # Window joints: dark uprights behind flush glass, and opening lights along the top.
    def upright(u, y0, y1, s, w=.045, lean=0.0):
        ys = np.linspace(y0, y1, 6)
        P = c.cast(np.stack([np.full(6, 2.0 * s), ys, u - L / 2 + lean * (ys - y0)], 1), (-s, 0, 0))
        c.sweep('trim', P[~np.isnan(P[:, 0])], [(-w, .0008), (w, .0008)], 0x09090a)
    for s in (-1, 1):
        lows = [2.75, 6.95] if s < 0 else [2.95, 4.40, 5.85, 7.25]
        for u in lows:
            upright(u, 1.24, 2.12, s)
        for u in (3.02, 4.45, 5.88, 7.31):
            upright(u, 2.80, 3.58, s)
        for (u0, u1), y in ([((3.1, 4.36), 3.36), ((4.54, 5.79), 3.36), ((5.97, 7.22), 3.36)]):
            P = c.cast(np.array([[2.0 * s, y, u - L / 2] for u in np.linspace(u0, u1, 10)]), (-s, 0, 0))
            c.sweep('trim', P, [(-.012, .0012), (.012, .0012)], 0x0b0b0c)
        # Panel joints low down, a filler flap, a reflector or two.
        for u in ((3.35, 6.35, 8.35) if s < 0 else (1.42, 3.35, 4.85, 6.35, 8.35)):
            c.seam([(u, .46), (u, 1.15)], 'side', s, .1)
        c.seam([(u, 1.12) for u in np.linspace(1.6 if s > 0 else 2.75, 4.2 if s < 0 else 8.9, 30)], 'side', s, .2)
        for u in (3.0, 6.0, 8.6):
            p, n = c.on(u, .56, 'side', s)
            put(c, 'amber', box(p[0] + s * .004, .56, p[2], .012, .035, .09, .004, 1), 0xff9a30)
        c.plates.append(('adL' if s < 0 else 'adR', [s * 1.256, 2.465, 5.55 - L / 2], 5.2, .305, 0.0))
    c.seam([(u, 2.19) for u in np.linspace(5.7, 9.2, 24)], 'side', -1, .2)
    # Doors: two leaves each, glass almost full height, dark frames, a step, yellow grab rails.
    for i, (u0, u1) in enumerate(doors):
        c.rim(f'door{i}', 'trim', [(-.03, -.03), (-.024, .002), (.006, .003), (.014, 0)], BLACK, .05)
        c.skin(f'door{i}', 'carGlass', 200, 0xffffff, -.035)
        n = 2
        for j in range(n + 1):
            u = u0 + (u1 - u0) * j / n
            ys = np.linspace(.42, 2.17, 8)
            P = c.cast(np.stack([np.full(8, -2.0), ys, np.full(8, u - L / 2)], 1), (1, 0, 0))
            P = P[~np.isnan(P[:, 0])]
            c.sweep('trim', P, [(-.045, -.030), (.045, -.030)], 0x111113)
        for y in (.47, 2.12):
            P = c.cast(np.array([[-2.0, y, u - L / 2] for u in np.linspace(u0 + .03, u1 - .03, 8)]), (1, 0, 0))
            c.sweep('trim', P, [(-.05, -.030), (.05, -.030)], 0x111113)
        for f_ in (.42, .58):
            u = u0 + (u1 - u0) * f_
            p = c.on(u, 1.3, 'side', -1)[0]
            put(c, 'chrome', tube([(p[0] + .07, .95, p[2]), (p[0] + .07, 1.70, p[2])], .014, 6), 0xf2c21a)
        mid = (u0 + u1) / 2
        put(c, 'trim', box(-.95, .36, mid - L / 2, .50, .05, u1 - u0, 0), 0x2b2c2e)
    for text, x, size in (('88½', .80, .22), ('CIRCUS · SOHO', -.20, .175)):
        V, N, T = words(text, size, (x, 2.46, -L / 2 - .3), (-1, 0, 0), (0, 1, 0))
        c.add('glow', c.cast(V, (0, 0, 1)) + [0, 0, -.006], N, T, 0xffb43a)
    # Lamps: twin barrels and a thin running light; fog lamps; indicators.
    for s in (-1, 1):
        for x, y, r in ((.80, .725, .050), (.94, .745, .050)):
            p, n = c.on(s * x, y, 'front')
            n = np.array([s * .10, 0, -1.0]); n /= np.linalg.norm(n)
            o = p + np.array([0, 0, .035])
            put(c, 'chrome', place(lathe([(-.05, .004), (-.03, r * .8), (-.004, r), (.0, r * 1.12), (-.03, r * 1.14)], 20), o, x=n), 0xe6e8ea)
            put(c, 'headlamp', place(lathe([(-.034, r * .7), (-.014, r * .45), (-.008, .0001)], 16), o, x=n), 0xffffff)
        P = np.array([c.on(s * x, y, 'front')[0] for x, y in np.stack([np.linspace(.74, 1.08, 10), np.linspace(.805, .845, 10)], 1)])
        put(c, 'headlamp', tube(P + [0, 0, .004], .009, 6), 0xffffff)
        p, n = c.on(s * .82, .52, 'front')
        put(c, 'headlamp', place(lathe([(-.004, .045), (.008, .03), (.012, .0001)], 16), p, x=n), 0xffffff)
        for y, m, col in ((1.40, 'amber', 0xff9a30), (.90, 'headlamp', 0xd8d8d8)):
            p, n = c.on(s * 1.0, y, 'back')
            put(c, m, place(box(0, 0, 0, .11, .11, .02, .008), p + n * .010, x=np.cross([0, 1, 0], n)), col)
        p, n = c.on(s * .86, 3.80, 'back')
        put(c, 'taillamp', place(box(0, 0, 0, .13, .05, .02, .008), p + n * .006, x=np.cross([0, 1, 0], n)), 0xffffff)
        # Mirror arms, down from the roof line of the cab.
        a, n = c.on(s * 1.10, 2.36, 'front')
        o = a + np.array([s * .30, -.10, -.14])
        put(c, 'trim', tube([a, a + (o - a) * .5 + [0, .05, -.03], o, o + [0, -.18, 0]], .020, 7), BLACK)
        put(c, 'trim', box(o[0], o[1] - .36, o[2], .19, .40, .09, .035, 3), 0x151618)
        put(c, 'mirror', sheet(outline3([(-.075, -.17, .02), (.075, -.17, .02), (.075, .17, .02), (-.075, .17, .02)], o + [0, -.36, .0465]), (0, 0, 1)), 0xffffff)
    # Wipers.
    for x0, x1 in ((-.75, -.10), (.05, .75)):
        a = c.on(x0, 1.16, 'front')[0]; b = c.on(x1, 1.22, 'front')[0]
        put(c, 'trim', tube([a + [0, 0, -.02], (a + b) / 2 + [0, .02, -.04], b + [0, 0, -.02]], .010, 5), BLACK)
    # Bumper line, a tow cover, plates.
    c.seam([(x, .60) for x in np.linspace(-1.05, 1.05, 40)], 'front', w=.005)
    c.seam([(x, 1.0) for x in np.linspace(-1.0, 1.0, 36)], 'front', w=.004)
    c.seam([(x, .60) for x in np.linspace(-1.05, 1.05, 40)], 'back', w=.005)
    c.seam([(-.86, .64), (-.86, 2.10), (.86, 2.10), (.86, .64)], 'back')
    p, n = c.on(0, .50, 'front')
    put(c, 'trim', box(0, .50, p[2] - .004, .56, .135, .02, .006), 0x101012)
    c.plates.append(('front', [0, .50, float(p[2] - .017)], .52, .112, 0.0))
    p, n = c.on(0, 1.72, 'back')
    put(c, 'trim', box(0, 1.72, p[2] + .004, .56, .135, .02, .006), 0x101012)
    c.plates.append(('back', [0, 1.72, float(p[2] + .017)], .52, .112, 0.0))
    for y in np.arange(.80, 1.40, .055):
        p = c.on(0, y, 'back')[0]
        put(c, 'trim', place(box(0, 0, 0, 1.38, .012, .035, 0), p + [0, 0, -.004], y=(0, 1, -.5)), 0x232427)
    p, n = c.on(-.62, 2.38, 'back')
    put(c, 'trim', place(box(0, 0, 0, .42, .30, .02, .02), p + n * .004, x=(1, 0, 0), y=(0, 1, 0)), 0x08080a)
    put(c, 'glow', words('88½', .20, p + n * .030, (1, 0, 0), np.array([0, n[2], -n[1]])), 0xffb43a)
    # Inside, both decks: floors, seats, poles, a stair, lit ceilings, the driver behind a screen.
    f0, f1 = .42, 2.42
    z = lambda u: u - L / 2
    put(c, 'trim', box(0, f0 - .03, z(4.55), 1.50, .06, 8.6, 0), 0x3a3b3e)
    for u0, u1 in ((2.62, 4.35), (5.55, 6.50)):
        put(c, 'trim', box(0, f0 - .03, z((u0 + u1) / 2), 2.36, .06, u1 - u0, 0), 0x3a3b3e)
    put(c, 'trim', box(0, 2.36, z(4.95), 2.38, .10, 8.6, 0), 0x2c2d30)
    put(c, 'cloth', box(0, 2.305, z(4.95), 2.30, .012, 8.4, 0), 0xb9b7b0)
    put(c, 'cloth', box(0, 3.99, z(4.95), 1.70, .012, 7.4, 0), 0xb9b7b0)
    for y, l in ((2.292, 7.8), (3.978, 6.8)):
        for s in (-1, 1):
            put(c, 'cabinLight', box(s * .55, y, z(4.95), .07, .012, l, 0), 0xffffff)
    for s in (-1, 1):
        for a in AXLES:
            # Wheel boxes: a lid and an inner wall, clear of the wheel.
            put(c, 'trim', box(s * .98, 1.115, z(a), .46, .03, 1.24, .01, 1), 0x2a2b2e)
            put(c, 'trim', box(s * .755, .77, z(a), .03, .70, 1.24, .01, 1), 0x2a2b2e)
    # Somebody may sit at each window: across, along, the hip's height.
    c.riders = []
    def pair(u, floor, x, face=1, base=.32):
        c.riders.append((x + math.copysign(.225, x), z(u), floor + base + .10))
        for k in (-.225, .225):
            zz = z(u)
            put(c, 'trim', box(x + k, floor + base * .5, zz, .05, base, .30, 0), 0x1a1b1d)
            put(c, 'cloth', box(x + k, floor + base + .03, zz, .42, .10, .42, .035, 1), 0x1b2440)
            put(c, 'cloth', place(box(0, 0, 0, .42, .62, .08, .03, 1), (x + k, floor + base + .36, zz + face * .22), y=(0, 1, .12 * face)), 0x1b2440)
            put(c, 'chrome', place(box(0, 0, 0, .34, .03, .03, .010, 1), (x + k, floor + base + .69, zz + face * .26)), 0xf2c21a)
    for u in (3.05, 3.80):
        pair(u, f0, .76); 
        if u < 3.6: pair(u, f0, -.76)
    for u in (6.0, 6.40):
        pair(u, f0, .76) if u < 6.1 else None
    for u in (6.85, 7.60, 8.35):
        for s in (-1, 1): pair(u, f0 + .30, s * .76)
    for i in range(10):
        u = 1.55 + i * .76
        for s in (-1, 1):
            if s > 0 and 2.2 < u < 3.6: continue
            pair(u, f1, s * .74)
    # The stair climbs on the driver's side.
    for i in range(8):
        put(c, 'trim', box(.80, f0 + .24 * (i + .6), z(4.45 + .22 * i), .72, .05, .28, 0), 0x4a4b4f)
    put(c, 'trim', box(.42, 1.10, z(5.2), .03, 1.30, 1.9, .008, 1), 0x5a5c60)
    for u in (3.4, 4.25, 5.7, 7.2):
        for s in (-1, 1):
            put(c, 'chrome', tube([(s * .42, f0, z(u)), (s * .42, 2.30, z(u))], .016, 6), 0xf2c21a)
    for s in (-1, 1):
        put(c, 'chrome', tube([(s * .42, 2.14, z(2.2)), (s * .42, 2.14, z(8.4))], .014, 6), 0xf2c21a)
        put(c, 'chrome', tube([(s * .9, 2.98, z(.98)), (0, 2.98, z(.60))], .014, 6), 0xf2c21a)
    put(c, 'trim', box(.55, .90, z(.62), 1.10, .34, .42, .08), 0x1a1b1e)
    put(c, 'trim', box(0, .74, z(.45), 1.9, .60, .30, .05), 0x141518)
    wheel_steer(c, .60, 1.24, .88, .23, 1.0)
    seat(c, .60, .62, 1.42, .50, 0x1d1e22, back=.72)
    put(c, 'trim', box(.50, .52, z(1.18), .74, .20, .52, 0), 0x18191b)
    put(c, 'trim', box(.04, 1.20, z(1.35), .03, 1.55, .95, .008, 1), 0x26272a)
    put(c, 'trim', box(.60, 1.70, z(1.86), 1.14, 1.10, .03, 0), 0x26272a)
    c.seat = (.60, z(1.42), .62 + .42)
    c.track = 1.03
    return c


VIEWS = [('f', (-5.6, 2.1, -8.8), (-.1, 2.0, -.8), 42), ('s', (-14.5, 2.0, 0), (0, 2.05, 0), 44), ('b', (5.8, 2.6, 9.0), (0, 2.0, .7), 42), ('n', (3.6, 1.7, -7.6), (.1, 1.85, -3.4), 40)]
TINT = 0x960d14
