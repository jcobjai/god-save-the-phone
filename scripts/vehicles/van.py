"""A present-day panel van, high roof, short nose. Our own face: slim swept lamps over a plain dark grille; no badge."""
from fit import *

L, R = 5.2, 0.36
AXLES = (0.17 * L, 0.77 * L)
GAP = 0.425

deck = table([(-0.2, .80), (0.03, .93), (0.15, 1.00), (0.45, 1.10), (0.85, 1.20), (1.15, 1.27), (1.5, 1.30), (6, 1.30)])
plan = table([(-0.2, .62), (0.05, .80), (0.25, .90), (0.65, .958), (1.4, .972), (2.2, .975), (4.9, .972), (5.4, .95)])
tum = table([(0.0, .95), (0.3, .975), (0.55, .995), (0.85, 1.0), (1.25, .990), (1.7, .960), (2.1, .905), (2.4, .85)])
roof = table([(1.0, 1.75), (1.4, 2.02), (1.75, 2.18), (2.2, 2.27), (3.2, 2.30), (4.6, 2.30), (5.4, 2.27)])
scr = table([(0.9, .62), (1.22, .93), (1.6, 1.24), (2.0, 1.60), (2.3, 1.92)])


def field(x, y, z):
    u, a = z + L / 2, np.abs(x)
    flare = sum(.024 * bump(np.hypot(u - q, y - R), GAP + .03, .05) for q in AXLES)
    # The sides are pressed: long shallow panels, and a crease under the windows.
    press = -.010 * step(2.30, 2.36, u) * (1 - step(4.86, 4.92, u)) * step(1.12, 1.17, y) * (1 - step(1.92, 1.98, y)) * (1 - bump(u, 3.60, .05))
    crease = .007 * bump(y, 1.03, .035) * step(.5, 1.2, u)
    w = plan(u) * tum(y) + flare + press + crease
    q = np.minimum(a / .95, 1.1)
    f0 = .05 + .27 * q ** 3.0 + .12 * np.maximum(y - .62, 0) - .05 * bump(y, .42, .2)
    low = smax(y - deck(u) + .05 * (a / .9) ** 2, a - w, .13)
    low = smax(low, np.maximum(f0 - u, -1), .10)
    q2 = np.minimum(a / .85, 1.1)
    g = smax(y - roof(u) + .035 * (a / .85) ** 2, a - w, .20)
    g = smax(g, scr(y) + .17 * q2 ** 3 - u, .09)
    d = smin(low, g, .05)
    b0 = L - .02 - .05 * q ** 4 - .05 * np.maximum(y - 1.7, 0)
    d = smax(d, u - b0, .07)
    return smax(d, .27 - y, .05)


def make():
    c = Car('van', L, field, ((-1.08, .2, -L / 2 - .06), (1.08, 2.38, L / 2 + .06)), .0135)
    openings(c, AXLES, R, GAP)
    c.m.cut('under', lambda v: v[:, 1] - .29, lambda q, n: q[:, 1] < .36)
    c.m.drop('under')
    c.side('g1', [(1.36, 1.335, .05), (2.115, 1.30, .05), (2.115, 1.965, .10), (1.86, 1.955, .16), (1.62, 1.72, .5)])
    c.end('g2', [(-.80, 1.315, .07), (.80, 1.315, .07), (.665, 2.06, .13), (-.665, 2.06, .13)], True, near=2.3, face=.10)
    # Lamps: swept back round the corner.
    for s in (-1, 1):
        f = poly([(.52, .865, .02), (1.06, .985, .03), (1.17, 1.09, .015), (.93, 1.045, .10), (.55, .955, .025)])
        c.m.cut('lamp', lambda v, s=s: f(np.stack([v[:, 0] * s + np.maximum(v[:, 2] + L / 2 - .10, 0) * .62, v[:, 1]], 1)), lambda q, n, s=s: (q[:, 0] * s > .3) & (q[:, 2] < -L / 2 + .75), ('body',))
    # Dark plastic: bumper, grille, wheel arch edging, sills, rubbing strip.
    c.end('grille', [(-.50, .70, .03), (.50, .70, .03), (.535, .90, .04), (.42, .925, .05), (-.42, .925, .05), (-.535, .90, .04)], True, near=.5)
    U = lambda v: v[:, 2] + L / 2
    c.m.cut('plastic', lambda v: np.maximum(v[:, 1] - .665, U(v) - .60), lambda q, n: q[:, 2] < -L / 2 + .8)
    c.m.cut('plastic', lambda v: np.maximum(v[:, 1] - .50, L - .22 - U(v)), lambda q, n: q[:, 2] > L / 2 - .4)
    for u0, u1 in ((1.36, AXLES[1] - GAP + .02), (AXLES[1] + GAP - .02, L - .16)):
        c.m.cut('plastic', lambda v: np.maximum.reduce([np.abs(v[:, 1] - .62) - .052, u0 - U(v), U(v) - u1]), lambda q, n: np.abs(n[:, 0]) > .3)
    c.m.cut('vent', lambda v: np.maximum(np.abs(np.abs(v[:, 0]) - .46) - .17, np.abs(U(v) - .90 - .05 * (np.abs(v[:, 0]) / .6) ** 2) - .042), lambda q, n: n[:, 1] > .5)
    c.m.cut('vent', lambda v: np.abs(U(v) - 1.03 - .16 * (np.abs(v[:, 0]) / .8) ** 3) - .038, lambda q, n: (n[:, 1] > .45) & (np.abs(q[:, 0]) < .80) & (q[:, 1] < 1.4))
    for s in (-1, 1):
        c.m.cut('tail', lambda v, s=s: np.maximum.reduce([.80 - v[:, 0] * s, L - .13 - U(v), np.abs(v[:, 1] - 1.16) - .30]), lambda q, n, s=s: (q[:, 0] * s > .5) & (q[:, 2] > L / 2 - .4))
    c.skin('body', 'fleetPaint', 11000)
    c.skin('plastic', 'trim', 2200, 0x141517)
    c.skin('vent', 'trim', 300, 0x0a0a0b, .001)
    c.skin('grille', 'trim', 260, 0x060607, -.018)
    c.skin('tail', 'taillamp', 360, 0xffffff, .012)
    c.rim('tail', 'trim', [(-.004, .012), (.002, .012), (.005, 0)], BLACK, .03)
    c.rim('grille', 'trim', [(-.02, -.018), (-.012, .006), (.004, .010), (.014, .0)], 0x232427, .03)
    c.skin('lamp', 'lens', 300, 0xffffff, .002)
    c.skin('lamp', 'trim', 200, 0x0b0b0d, -.045)
    c.rim('lamp', 'trim', [(-.012, -.045), (-.006, .001), (.004, .003), (.007, 0)], 0x141416, .025)
    for k in ('g1', 'g2'):
        c.skin(k, 'carGlass', 260 if k == 'g2' else 110, 0xffffff, -.004)
        c.rim(k, 'trim', GLASS_RUBBER, BLACK, .035)
    lips(c, AXLES, R, GAP, .295, 'trim', 0x1a1b1d, .06, .60, .045)
    # Lamp insides: two bright barrels and a running light.
    for s in (-1, 1):
        for x, y, r in ((.61, .925, .040), (.735, .955, .043)):
            p, n = c.on(s * x, y, 'front')
            n = np.array([s * .12, 0, -1.0]); n /= np.linalg.norm(n)
            put(c, 'chrome', place(lathe([(-.05, .004), (-.03, r * .8), (-.004, r), (.0, r * 1.12), (-.03, r * 1.14)], 20), p - np.array([0, 0, -.03]), x=n), 0xe6e8ea)
            put(c, 'headlamp', place(lathe([(-.034, r * .7), (-.014, r * .45), (-.008, .0001)], 16), p - np.array([0, 0, -.03]), x=n), 0xffffff)
        P = [c.on(s * x, y, 'front')[0] + [0, 0, .006] for x, y in np.stack([np.linspace(.56, .78, 9), np.linspace(.885, .925, 9)], 1)]
        put(c, 'headlamp', tube(P, .007, 6), 0xffffff)
        P = [c.on(u, y, 'side', s)[0] - [s * .008, 0, 0] for u, y in np.stack([np.linspace(.42, .56, 6), np.linspace(1.0, 1.045, 6)], 1)]
        put(c, 'amber', tube(P, .011, 6), 0xffa040)
        p, n = c.on(s * .60, .49, 'front')
        put(c, 'trim', place(box(0, 0, 0, .19, .085, .02, .012), p + n * .002, x=np.cross([0, 1, 0], n), y=(0, 1, 0)), 0x08080a)
        put(c, 'headlamp', place(lathe([(-.004, .034), (.008, .022), (.012, .0001)], 16), p + n * .012, x=n), 0xffffff)
        # Tail lamp bars.
        for y, m, col in ((1.36, 'amber', 0xff9a30), (.93, 'headlamp', 0xd8d8d8)):
            p, n = c.on(s * .885, y, 'back')
            put(c, m, box(p[0], y, p[2] + .012, .10, .09, .016, .006), col)
    # Grille bars, and a wide mouth lower down.
    for y in (.755, .81, .865):
        P = c.cast(np.array([[x, y, -L / 2 - .5] for x in np.linspace(-.49, .49, 22)]), (0, 0, 1))
        put(c, 'trim', tube(P + [0, 0, .003], .010, 6), 0x2c2d30)
    P = c.cast(np.array([[x, .40, -L / 2 - .5] for x in np.linspace(-.46, .46, 20)]), (0, 0, 1))
    c.sweep('trim', P, [(-.045, .002), (.045, .002)], 0x050506)
    # Shut lines.
    for s in (-1, 1):
        c.seam([(1.33, 1.24), (1.325, .95), (1.36, .72), (1.40, .55), (1.40, .345)], 'side', s)
        c.seam([(2.195, 2.03), (2.195, .345)], 'side', s)
        c.seam([(1.40, .345), (2.195, .345)], 'side', s)
        c.seam([(1.33, 1.24), (1.56, 1.52), (1.84, 1.90), (1.98, 2.02), (2.195, 2.03)], 'side', s, .04)
        handle(c, 2.05, 1.06, s, 0x141416)
        mirror(c, 1.50, 1.42, s, .20, .27, 0x151618, 'trim', .12)
        P = c.cast(np.array([[2.0 * s, 2.13, u - L / 2] for u in np.linspace(2.25, 5.05, 40)]), (-s, 0, 0))
        c.sweep('trim', P[~np.isnan(P[:, 0])], [(-.008, .001), (.008, .001)], 0x222326)
    # The sliding door is on the kerb side.
    c.seam([(3.50, 2.03), (3.50, .345)], 'side', -1)
    c.seam([(2.195, .345), (3.50, .345)], 'side', -1)
    c.seam([(2.195, 2.03), (3.50, 2.03)], 'side', -1)
    handle(c, 2.36, 1.06, -1, 0x141416)
    P = c.cast(np.array([[-2.0, 1.225, u - L / 2] for u in np.linspace(3.54, 4.90, 24)]), (1, 0, 0))
    c.sweep('trim', P, [(-.014, .001), (-.011, .007), (.011, .007), (.014, .001)], 0x101012)
    # Bonnet, with its two vents.
    for s in (-1, 1):
        c.seam([(s * x, u) for x, u in ((.60, .36), (.70, .50), (.775, .75), (.80, .98))], 'top')
    for x0, x1 in ((-.62, .04), (.05, .70)):
        a = c.on(x0, 1.36, 'front')[0]; b = c.on(x1, 1.38, 'front')[0]
        put(c, 'trim', tube([a + [0, 0, -.02], (a + b) / 2 + [0, .012, -.045], b + [0, 0, -.02]], .008, 5), BLACK)
    # Back doors.
    c.seam([(0, .52), (0, 2.16)], 'back', w=.006)
    c.seam([(-.77, .53), (-.77, 2.02), (-.70, 2.15), (.70, 2.15), (.77, 2.02), (.77, .53)], 'back')
    c.seam([(-.90, .505), (.90, .505)], 'back')
    for s in (-1, 1):
        for y in (.80, 1.42, 1.98):
            p, n = c.on(s * .785, y, 'back')
            put(c, 'trim', box(p[0], y, p[2] + .006, .075, .05, .03, .010), 0x1a1b1d)
    p, n = c.on(.09, 1.12, 'back')
    put(c, 'trim', box(.09, 1.12, p[2] + .014, .05, .19, .03, .010), 0x121214)
    c.plates.append(('back', [-.38, 1.02, p[2] + .012], .52, .112, 0.0))
    put(c, 'trim', box(-.38, 1.10, p[2] + .012, .56, .03, .03, .010), 0x141416)
    p, n = c.on(0, 2.22, 'back')
    put(c, 'taillamp', box(0, 2.205, p[2] + .004, .34, .028, .02, .008), 0xffffff)
    p, n = c.on(0, .565, 'front')
    put(c, 'trim', box(0, .565, p[2] - .004, .56, .135, .02, .006), 0x101012)
    c.plates.append(('front', [0, .565, float(p[2] - .017)], .52, .112, 0.0))
    # Inside.
    fl = .52
    put(c, 'trim', box(0, .40, 1.72 - L / 2, 1.7, .20, .95, 0), 0x0b0b0c)
    put(c, 'trim', box(0, .32, 2.45 - L / 2, 1.15, .06, 4.6, 0), 0x0a0a0b)
    put(c, 'trim', box(0, 1.17, 1.24 - L / 2, 1.66, .24, .50, .08), 0x1a1b1e)
    put(c, 'trim', box(0, 1.05, 1.42 - L / 2, .40, .42, .20, .04), 0x141518)
    put(c, 'trim', box(.40, 1.30, 1.24 - L / 2, .40, .08, .22, .035), 0x101012)
    wheel_steer(c, .40, 1.22, 1.55, .2, .75)
    seat(c, .40, fl, 1.88, .52, 0x24262b, back=.66)
    seat(c, -.42, fl, 1.88, .80, 0x24262b, back=.66, head=False)
    for x in (-.60, -.24):
        put(c, 'cloth', box(x, fl + 1.13, 2.24 - L / 2, .25, .18, .10, .04), 0x24262b)
    put(c, 'trim', box(0, 1.28, 2.32 - L / 2, 1.76, 1.66, .03, .0), 0x55585c)
    for s in (-1, 1):
        put(c, 'trim', box(s * .86, .86, 1.72 - L / 2, .05, .78, .85, .02), 0x1c1d20)
    c.seat = (.40, 1.90 - L / 2, fl + .40)
    c.track = .855
    return c


VIEWS = [('f', (-3.9, 1.8, -5.0), (0, 1.02, -.3), 45), ('s', (-7.8, 1.4, 0), (0, 1.15, 0), 48), ('b', (3.7, 2.0, 5.1), (0, 1.05, .3), 45), ('n', (-1.4, 1.35, -4.6), (-.1, .95, -2.2), 48)]
TINT = 0xe2dfd6
