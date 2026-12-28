"""The black cab: tall, upright and round-shouldered. Our own face: a low, wide grille of
flat slats with a spine between round lamps; no maker's marks."""
from fit import *

L, R = 4.6, 0.35
AXLES = (0.17 * L, 0.81 * L)
GAP = 0.405

deck = table([(-0.2, .86), (0.08, .925), (0.3, .985), (0.8, 1.05), (1.35, 1.10), (1.8, 1.115), (3.7, 1.11), (4.1, 1.08), (4.35, 1.01), (4.5, .92), (4.8, .7)])
wing = table([(-0.2, .60), (0.05, .72), (0.2, .845), (0.45, .93), (0.85, .985), (1.35, 1.06), (1.8, 1.11), (4.8, 1.11)])
bonnet = table([(-0.2, .27), (0.1, .30), (0.6, .43), (1.35, .64), (1.7, .85), (4.8, .9)])
plan = table([(-0.2, .60), (0.05, .755), (0.25, .84), (0.7, .885), (1.6, .9), (3.6, .895), (4.1, .865), (4.4, .80), (4.8, .60)])
tum = table([(0.0, .93), (0.25, .965), (0.5, .995), (0.68, 1.0), (0.9, .99), (1.08, .965), (1.4, .9)])
roof = table([(1.0, 1.40), (1.5, 1.615), (1.9, 1.735), (2.3, 1.785), (2.8, 1.80), (3.4, 1.77), (3.8, 1.69), (4.2, 1.52), (4.6, 1.2)])
gw = table([(0.8, .862), (1.05, .848), (1.2, .827), (1.4, .786), (1.6, .73), (1.85, .64)])
scr = table([(0.8, 1.10), (1.05, 1.32), (1.4, 1.60), (1.7, 1.86), (1.9, 2.05)])
back = table([(0.8, 4.42), (1.05, 4.33), (1.4, 4.12), (1.7, 3.90), (1.9, 3.7)])


def field(x, y, z):
    u, a = z + L / 2, np.abs(x)
    b = bonnet(u)
    top = wing(u) + (deck(u) - wing(u)) * (1 - step(b - .05, b + .07, a))
    flare = sum(.020 * bump(np.hypot(u - q, y - R), GAP + .02, .045) for q in AXLES)
    w = plan(u) * tum(y)
    q = np.minimum(a / .86, 1.1)
    f0 = .10 + .20 * q ** 2.8 + .10 * np.maximum(y - .5, 0)
    b0 = 4.52 - .20 * q ** 3.2 - .10 * np.maximum(y - .62, 0)
    low = smax(y - top, a - w - flare, .15)
    low = smax(low, np.maximum(f0 - u, -1), .13)
    low = smax(low, np.maximum(u - b0, -1), .15)
    # Lamp pods, running back into the wings.
    t = np.clip((u - .235) / .5, 0, 1)
    pod = np.sqrt((a - .60 - .05 * t) ** 2 + (y - .755 + .02 * t) ** 2 + (u - .235 - .5 * t) ** 2) - .158 + .05 * t
    low = smin(low, pod, .09)
    g = smax(y - roof(u), a - gw(y), .17)
    q2 = np.minimum(a / .75, 1.15)
    g = smax(g, scr(y) + .17 * q2 ** 2.6 - u, .07)
    g = smax(g, u - back(y) + .20 * q2 ** 2.8, .12)
    g = smax(g, .95 - y, .05)
    d = smin(low, g, .045)
    # Bumpers, wrapping the corners.
    band = np.abs(y - .425) - .125
    nose = smax(smax(band, a - plan(u) - .012, .07), smax(.045 + .20 * q ** 2.8 - u, u - .42, .03), .07)
    tail = smax(smax(band - .01, a - plan(u) - .012, .07), smax(u - 4.60 + .20 * q ** 3.2, 4.10 - u, .03), .07)
    d = smin(d, smin(nose, tail, .02), .035)
    return smax(d, .235 - y, .05)


def make():
    c = Car('cab', L, field, ((-1.02, .15, -L / 2 - .08), (1.02, 1.88, L / 2 + .08)))
    BODY = 0xffffff
    openings(c, AXLES, R, GAP)
    c.m.cut('under', lambda v: v[:, 1] - .252, lambda q, n: q[:, 1] < .32)
    c.m.drop('under')
    side = {
        'g1': [(1.70, 1.135, .05), (2.355, 1.135, .035), (2.355, 1.645, .05), (2.13, 1.63, .12)],
        'g2': [(2.465, 1.135, .035), (3.325, 1.135, .035), (3.325, 1.635, .05), (2.465, 1.65, .05)],
        'g3': [(3.43, 1.135, .035), (3.96, 1.15, .10), (3.76, 1.575, .14), (3.43, 1.625, .05)]}
    for k, p in side.items():
        c.side(k, p)
    c.end('g4', [(-.715, 1.155, .06), (.715, 1.155, .06), (.60, 1.65, .10), (-.60, 1.65, .10)], True, near=2.3, face=.12)
    c.end('g5', [(-.63, 1.17, .09), (.63, 1.17, .09), (.55, 1.60, .12), (-.55, 1.60, .12)], False, near=1.2, face=.12)
    c.end('grille', [(-.30, .60, .04), (.30, .60, .04), (.345, .80, .05), (.30, .872, .04), (-.30, .872, .04), (-.345, .80, .05)], True, near=.5)
    for s in (-1, 1):
        c.end('lamp', lambda v, s=s: np.hypot(v[:, 0] - s * .60, v[:, 1] - .755) - .128, True, near=.4)
        blob(c, f't{s}', (s * .765, .885, L / 2 - .235), (.052, .150, .13), 'taillamp', 0xffffff, 150, .010, 'chrome')
        blob(c, f'f{s}', (s * .70, .43, -L / 2 + .165), (.085, .035, .12), 'amber', 0xffa040, 60, .006, 'trim')
    c.m.drop('lamp')
    c.m.cut('low', lambda v: v[:, 1] - .345, lambda q, n: np.abs(q[:, 2]) < 1.4)
    c.skin('body', 'fleetPaint', 13500, BODY)
    c.skin('low', 'fleetPaint', 700, 0x8a8a8a)
    for k in ('g1', 'g2', 'g3', 'g4', 'g5'):
        c.skin(k, 'carGlass', 260 if k in ('g4', 'g5') else 70, 0xffffff, -.004)
        c.rim(k, 'trim', GLASS_RUBBER, BLACK, .035)
    lips(c, AXLES, R, GAP, .24)
    finish(c)
    # Grille: a deep black mouth, upright bars, a heavy bright frame.
    c.skin('grille', 'trim', 200, 0x050505, -.02)
    c.rim('grille', 'chrome', [(-.012, -.02), (-.010, .012), (.002, .022), (.016, .018), (.024, .0)], 0xd9dbde, .02)
    # Four flat slats and a spine: ours, and nobody's badge on it.
    for y in (.650, .702, .754, .806):
        w = .30 + .045 * min(1, (y - .60) / .2) - .012
        p = c.cast(np.array([[x, y, -L / 2 - .5] for x in np.linspace(-w, w, 18)]), (0, 0, 1))
        c.sweep('chrome', p + [0, 0, .001], [(-.011, .0), (-.007, .007), (.007, .007), (.011, .0)], 0xb4b8bc)
    p = c.cast(np.array([[0, y, -L / 2 - .5] for y in np.linspace(.605, .868, 8)]), (0, 0, 1))
    put(c, 'chrome', tube(p + [0, 0, -.004], .011, 6), 0xd9dbde)
    # Lamps.
    for s in (-1, 1):
        round_lamp(c, s * .60, .755, .150, .125, (s * .10, .03, -1))
        p, n = c.on(s * .47, .445, 'front')
        put(c, 'trim', place(lathe([(-.03, .001), (-.03, .05), (.004, .056), (.006, .048), (-.004, .046)], 20), p, x=n), 0x111111)
        put(c, 'headlamp', place(lathe([(-.004, .046), (.006, .03), (.010, .0001)], 18), p, x=n), 0xffffff)
        # Side repeaters.
        p, n = c.on(1.30, .84, 'side', s)
        put(c, 'amber', place(box(0, 0, 0, .06, .024, .014, .006), p + n * .004, x=(0, 0, 1)), 0xffa040)
    # Intake below the bumper, plates' plinths.
    P = c.cast(np.array([[x, .36, -L / 2 - .5] for x in np.linspace(-.40, .40, 15)]), (0, 0, 1))
    c.sweep('trim', P, [(-.022, .002), (.022, .002)], 0x040404)
    # Bumper split lines.
    for v, yy in (('front', .557), ('back', .565)):
        c.seam([(x, yy) for x in np.linspace(-.74, .74, 40)], v, w=.005)
    for s in (-1, 1):
        c.seam([(1.515, 1.09), (1.49, .95), (1.47, .75), (1.465, .345)], 'side', s)
        c.seam([(2.41, 1.675), (2.41, .345)], 'side', s)
        c.seam([(3.378, 1.665), (3.378, 1.08), (3.36, .92), (3.30, .80), (3.245, .66), (3.225, .345)], 'side', s)
        c.seam([(1.465, .345), (3.225, .345)], 'side', s)
        c.seam([(1.56, 1.105), (1.80, 1.36), (2.06, 1.625), (2.16, 1.672), (3.378, 1.672)], 'side', s, .04)
        # A crease of brightwork along the waist.
        P = c.cast(np.array([[2.0 * s, 1.093, u - L / 2] for u in np.linspace(1.62, 4.0, 40)]), (-s, 0, 0))
        c.sweep('chrome', P, [(-.007, .0008), (-.004, .006), (.004, .006), (.007, .0008)], 0xb9bcc0)
        handle(c, 2.245, .985, s, 0xc6c9cd, 'chrome')
        handle(c, 2.585, .985, s, 0xc6c9cd, 'chrome')
        mirror(c, 1.70, 1.165, s, .20, .145)
    bl = lambda u: float(bonnet(np.array(u))) + .005
    for s in (-1, 1):
        c.seam([(s * bl(u), u) for u in np.linspace(.17, 1.31, 26)], 'top')
    c.seam([(x, 1.335 + .12 * (abs(x) / .6) ** 2.4) for x in np.linspace(-.63, .63, 30)], 'top')
    # Scuttle, wipers.
    P = c.cast(np.array([[x, 3.0, 1.385 + .13 * (abs(x) / .6) ** 2.5 - L / 2] for x in np.linspace(-.6, .6, 24)]), (0, -1, 0))
    c.sweep('trim', P, [(-.026, .002), (.026, .002)], 0x0a0a0b)
    for x0, x1 in ((-.48, .02), (.06, .55)):
        a = c.on(x0, 1.185, 'front')[0]; b = c.on(x1, 1.20, 'front')[0]
        put(c, 'trim', tube([a + [0, .0, -.02], (a + b) / 2 + [0, .01, -.055], b + [0, 0, -.02]], .006, 5), BLACK)
    # Boot lid and its bright handle; the plate sits in a recess.
    c.seam([(-.545, 1.02), (-.56, .96), (-.58, .74), (-.54, .655), (.54, .655), (.58, .74), (.56, .96), (.545, 1.02)], 'back')
    p, n = c.on(0, .925, 'back')
    put(c, 'chrome', place(box(0, 0, 0, .60, .036, .03, .012), p + n * .014, x=(1, 0, 0)), 0xd0d3d6)
    c.plates.append(('back', (p + n * .012 + [0, -.10, .0]).tolist(), .52, .112, float(np.arctan2(n[1], n[2]))))
    p, n = c.on(0, .455, 'front')
    put(c, 'trim', place(box(0, 0, 0, .56, .14, .02, .006, 1), p + n * .004, x=(-1, 0, 0)), BLACK)
    c.plates.append(('front', (p + n * .017).tolist(), .52, .112, 0.0))
    # The light on the roof: a low rounded pod with a lit amber face.
    p, n = c.on(0, 1.965, 'top')
    put(c, 'fleetPaint', box(0, p[1] + .045, p[2] + .02, .40, .13, .17, .055, 4), BODY)
    put(c, 'glow', box(0, p[1] + .052, p[2] - .045, .31, .072, .06, .028, 3), 0xffa21c)
    put(c, 'trim', words('TAXI', .072, (0, p[1] + .052, p[2] - .0765), (-1, 0, 0), (0, 1, 0)), 0x140c02)
    put(c, 'trim', tube([(.35, 1.785, .75), (.35, 1.98, .88)], .004, 4), BLACK)
    # Inside.
    fl = .33
    put(c, 'trim', box(0, .27, .12, 1.30, .05, 2.05, 0), 0x0b0b0c)
    put(c, 'trim', box(0, .30, 1.55, 1.16, .05, .9, 0), 0x0b0b0c)
    put(c, 'trim', box(0, .30, -1.62, 1.10, .05, .8, 0), 0x0b0b0c)
    put(c, 'trim', box(0, .99, 1.60 - L / 2, 1.42, .20, .34, .06), 0x17181a)
    put(c, 'trim', box(.36, 1.10, 1.62 - L / 2, .40, .09, .22, .04), 0x101012)
    wheel_steer(c, .36, 1.07, 1.90)
    seat(c, .36, fl, 2.32, .52, 0x1b1c1f)
    put(c, 'trim', box(0, .70, 2.74 - L / 2, 1.44, .74, .04, .01, 1), 0x1a1b1d)
    put(c, 'chrome', tube([(-.72, 1.09, 2.74 - L / 2), (.72, 1.09, 2.74 - L / 2)], .012, 6), 0xf2c21a)
    put(c, 'cloth', box(0, fl + .33, 3.54 - L / 2, 1.24, .17, .52, .05), 0x2a2d36)
    put(c, 'cloth', place(box(0, 0, 0, 1.24, .62, .14, .05), (0, fl + .66, 3.80 - L / 2), y=(0, 1, .2)), 0x2a2d36)
    for x in (-.4, 0, .4):
        put(c, 'cloth', place(box(0, 0, 0, .25, .16, .09, .035), (x, fl + 1.02, 3.86 - L / 2), y=(0, 1, .2)), 0x2a2d36)
    put(c, 'cloth', box(0, 1.742, 2.85 - L / 2, 1.0, .015, 1.4, 0), 0x6a6862)
    for s in (-1, 1):
        put(c, 'trim', box(s * .80, .72, 2.55 - L / 2, .03, .72, 2.0, .01, 1), 0x1a1b1e)
    c.seat = (.36, 2.30 - L / 2, fl + .40)
    c.track = .79
    return c


VIEWS = [('f', (-3.4, 1.75, -4.6), (0, .82, -.3), 45), ('s', (-7.2, 1.25, 0), (0, .88, 0), 50), ('b', (3.3, 1.9, 4.7), (0, .82, .3), 45), ('n', (-1.3, 1.1, -4.1), (-.1, .72, -1.9), 50)]
TINT = 0x07080b
