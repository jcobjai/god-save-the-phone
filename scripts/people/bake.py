"""
PEOPLE-REAL: turns Microsoft Rocketbox avatars and motion (MIT) into what the game loads, in `public/assets/people/`.

    scripts/people/fetch.sh <raw>        the originals (about 3.3 GB, not committed)
    scripts/people/bake.sh <raw>         everything, several people at a time

For each person: `<id>-color.webp` (body below, head and hair at half size side by side above it) and `<id>-normal.webp` (body, head,
hair one above another: normal in red and green; in blue, what is dyeable cloth, or for hair how much is there).
`bodies.bin` holds everybody's skinned mesh at each level of detail and `clips.bin` the motion (both gzip);
`people.json` says where everything is.

Blender has people facing -Y, Z up; the game has them facing -Z, Y up.
"""
import bpy, glob, gzip, json, math, os, struct, sys
import numpy as np
from mathutils import Matrix, Vector

RAW = os.environ['RAW']
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', '..', 'public', 'assets', 'people')
CAST = json.load(open(os.path.join(HERE, 'cast.json')))
WHAT = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
PART, PARTS = (int(v) for v in os.environ.get('PART', '0/1').split('/'))
WORK = os.path.join(RAW, 'baked')
PLACES = 24000
C = Matrix(((-1, 0, 0, 0), (0, 0, 1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))
C3 = np.array([[-1, 0, 0], [0, 0, 1], [0, 1, 0]], dtype=np.float64)
SIDE = ['Clavicle', 'UpperArm', 'Forearm', 'Hand'] + [f'Finger{f}{s}' for f in range(5) for s in ('', '1', '2')] + ['Thigh', 'Calf', 'Foot', 'Toe0']
BONES = ['Pelvis', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head'] + [f'L {b}' for b in SIDE] + [f'R {b}' for b in SIDE]
AT = {b: i for i, b in enumerate(BONES)}


def load(path):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.fbx(filepath=path)
    return next(o for o in bpy.data.objects if o.type == 'ARMATURE')


def short(name):
    return name.replace('Bip01 ', '')


def rigid(m):
    """The turn and place of a matrix, without its scale, in the game's axes."""
    loc, rot, _ = (C @ m).decompose()
    return Matrix.LocRotScale(loc, rot, None)


def parents(arm):
    out = []
    for b in BONES:
        p = arm.data.bones['Bip01 ' + b].parent
        out.append(AT[short(p.name)] if p else -1)
    return out


def quat(m):
    q = m.to_quaternion()
    return [q.x, q.y, q.z, q.w]


# ----------------------------------------------------------------------------- pictures


def picture(path, size):
    img = bpy.data.images.load(path)
    img.alpha_mode = 'CHANNEL_PACKED'
    if tuple(img.size) != (size, size):
        img.scale(size, size)
    a = np.empty(size * size * 4, dtype=np.float32)
    img.pixels.foreach_get(a)
    bpy.data.images.remove(img)
    return a.reshape(size, size, 4)


def save(tiles, path, quality):
    """Tiles one above another, the first at the bottom (v = 0 is the bottom of the first)."""
    a = np.concatenate(tiles, 0)
    h, w = a.shape[:2]
    a[..., 3] = 1
    img = bpy.data.images.new('out', w, h, alpha=False)
    img.pixels.foreach_set(np.clip(a, 0, 1).astype(np.float32).ravel())
    img.file_format = 'WEBP'
    img.save(filepath=path, quality=quality)
    bpy.data.images.remove(img)


def wipe(a, boxes):
    """Take a print or a badge off the cloth: what is to its left runs into what is to its right. Boxes are middle and size, from the top left;
    a fifth number takes what is on one side only (-1 left, 1 right)."""
    s = a.shape[0]
    for cx, cy, w, h, *only in boxes:
        x0, x1 = int((cx - w / 2) * s), int((cx + w / 2) * s)
        y0, y1 = int((1 - cy - h / 2) * s), int((1 - cy + h / 2) * s)
        t = np.linspace(0, 1, x1 - x0)[None, :, None]
        side = max(4, s // 170)
        left = a[y0:y1, x0 - side:x0].mean(1, keepdims=True)
        right = a[y0:y1, x1:x1 + side].mean(1, keepdims=True)
        if only:
            left = right = left if only[0] < 0 else right
        a[y0:y1, x0:x1] = left * (1 - t) + right * t
    return a


def raster(size, uv, tri, value):
    """Paint a number for each triangle over its place in the picture."""
    out = np.zeros((size, size), dtype=np.int32)
    for t, v in zip(tri, value):
        p = uv[t] * size
        lo = np.maximum(np.floor(p.min(0)).astype(int) - 1, 0)
        hi = np.minimum(np.ceil(p.max(0)).astype(int) + 1, size)
        if (hi <= lo).any():
            continue
        y, x = np.mgrid[lo[1]:hi[1], lo[0]:hi[0]]
        x = x + 0.5
        y = y + 0.5
        a, b, c = p
        area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
        if abs(area) < 1e-9:
            continue
        w0 = ((b[0] - x) * (c[1] - y) - (b[1] - y) * (c[0] - x)) / area
        w1 = ((c[0] - x) * (a[1] - y) - (c[1] - y) * (a[0] - x)) / area
        inside = (w0 > -0.15) & (w1 > -0.15) & (1 - w0 - w1 > -0.15)
        out[lo[1]:hi[1], lo[0]:hi[0]][inside] = v
    return out


# ----------------------------------------------------------------------------- one person


def corners(me, groups):
    """A mesh as plain arrays, one row per triangle corner."""
    me.calc_loop_triangles()
    n = len(me.loop_triangles)
    vi = np.empty(n * 3, dtype=np.int32); me.loop_triangles.foreach_get('vertices', vi)
    li = np.empty(n * 3, dtype=np.int32); me.loop_triangles.foreach_get('loops', li)
    mi = np.empty(n, dtype=np.int32); me.loop_triangles.foreach_get('material_index', mi)
    co = np.empty(len(me.vertices) * 3, dtype=np.float32); me.vertices.foreach_get('co', co)
    no = np.empty(len(me.corner_normals) * 3, dtype=np.float32); me.corner_normals.foreach_get('vector', no)
    uv = np.empty(len(me.loops) * 2, dtype=np.float32); me.uv_layers[0].data.foreach_get('uv', uv)
    skin = np.zeros((len(me.vertices), len(BONES)), dtype=np.float32)
    for v in me.vertices:
        for g in v.groups:
            skin[v.index, groups[g.group]] += g.weight
    return vi, co.reshape(-1, 3)[vi], no.reshape(-1, 3)[li], uv.reshape(-1, 2)[li], np.repeat(mi, 3), skin


def islands(uv, group):
    """Which piece of the picture each triangle is on: pieces are cut out separately, a garment being one or a few."""
    key = np.concatenate([np.round(uv * 8192), group[:, None]], 1).astype(np.int64)
    _, at = np.unique(key, axis=0, return_inverse=True)
    at = at.ravel()
    up = np.arange(at.max() + 1)

    def top(i):
        while up[i] != i:
            up[i] = up[up[i]]
            i = up[i]
        return i
    for a, b, c in at.reshape(-1, 3):
        a, b, c = top(a), top(b), top(c)
        up[b] = a
        up[top(c)] = a
    return np.array([top(i) for i in at.reshape(-1, 3)[:, 0]])


def pack(skin):
    top = np.argsort(-skin, axis=1)[:, :4]
    w = np.take_along_axis(skin, top, 1)
    w = w / np.maximum(w.sum(1, keepdims=True), 1e-6)
    q = np.floor(w * 255 + 0.5).astype(np.int32)
    q[:, 0] += 255 - q.sum(1)
    return top.astype(np.uint8), q.astype(np.uint8)


def person(entry, tris):
    folder = glob.glob(f"{RAW}/Assets/Avatars/*/{entry['from']}")[0]
    arm = load(f"{folder}/Export/{entry['from']}.fbx")
    ob = next(o for o in bpy.data.objects if o.type == 'MESH')
    face = {}
    # A bone of the face goes with the head.
    for b in arm.data.bones:
        k = b
        while short(k.name) not in AT:
            k = k.parent
        face[b.name] = AT[short(k.name)]
    groups = {g.index: face[g.name] for g in ob.vertex_groups}
    # Spectacles, tools, belts and a pistol (!) are left off. Headgear takes the place of hair, in one plain colour (`hat` in cast.json).
    LAYER = {'body': 0, 'head': 1, 'opacity': 2, 'helmet': 2, 'hat': 2, 'keffiyeh': 2, 'tools': -1, 'equipment': -1, 'pistol': -1}
    names = [m.name.split('.')[0] for m in ob.data.materials]
    layer = [-1 if 'glasses' in n else LAYER[n.split('_')[-1]] for n in names]
    if layer.count(2) > 1:
        raise SystemExit(f"{entry['id']}: more than one thing for the hair layer: {names}")
    for m in ob.modifiers:
        m.show_viewport = False
    full = len(ob.data.loop_triangles) or (ob.data.calc_loop_triangles() or len(ob.data.loop_triangles))
    rest = {b: rigid(arm.matrix_world @ arm.data.bones['Bip01 ' + b].matrix_local) for b in BONES}
    par = parents(arm)
    local = [(rest[b] if par[i] < 0 else rest[BONES[par[i]]].inverted() @ rest[b]) for i, b in enumerate(BONES)]
    M = np.array(ob.matrix_world)
    blob = bytearray()
    levels = []
    first = None
    gone = entry.get('wipe', [])
    shown = wipe(picture(glob.glob(f'{folder}/Textures/*_body_color.tga')[0], 512), gone)[..., :3]
    for want in tris:
        mod = None
        if want < full:
            mod = ob.modifiers.new('fewer', 'DECIMATE')
            mod.ratio = want / full
            mod.use_symmetry = False
        me = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
        vi, co, no, uv, mi, skin = corners(me, groups)
        worn = np.array(layer)[mi] >= 0
        vi, co, no, uv, mi = vi[worn], co[worn], no[worn], uv[worn], mi[worn]
        co = (co @ M[:3, :3].T + M[:3, 3]) @ C3.T
        no = no @ np.linalg.inv(M[:3, :3]) @ C3.T
        size = np.linalg.norm(no, axis=1, keepdims=True)
        # A sliver left by thinning can have no direction of its own: it takes its triangle's, or up.
        f = co.reshape(-1, 3, 3)
        flat = np.repeat(np.cross(f[:, 1] - f[:, 0], f[:, 2] - f[:, 0]), 3, 0)
        lf = np.linalg.norm(flat, axis=1, keepdims=True)
        flat = np.where(lf > 1e-12, flat / np.maximum(lf, 1e-12), [[0, 1, 0]])
        no = np.where(np.isfinite(size) & (size > 1e-6), no / np.maximum(size, 1e-6), flat)
        lay = np.array(layer)[mi]
        si, sw = pack(skin)
        si, sw = si[vi], sw[vi]
        # Legs or top, by what moves the corner's triangle.
        leg = np.isin(si[:, 0], [AT[s + b] for s in ('L ', 'R ') for b in ('Thigh', 'Calf', 'Foot', 'Toe0')] + [AT['Pelvis']])
        leg = leg.reshape(-1, 3).sum(1) >= 2
        # A garment is one or the other: whichever most of its piece is, by area.
        piece = islands(uv, lay)
        t = uv.reshape(-1, 3, 2)
        area = np.abs(np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0])) + 1e-9
        share = np.bincount(piece, area * leg, len(uv)) / np.maximum(np.bincount(piece, area, len(uv)), 1e-9)
        low = share[piece] > 0.5
        # The skirt of a cardigan moves with the legs, but is the colour of the rest of it.
        on = lay.reshape(-1, 3)[:, 0] == 0
        mid = np.clip((t.mean(1) * 512).astype(int), 0, 511)
        seen = shown[mid[:, 1], mid[:, 0]]
        if (on & low).any() and (on & ~low).any():
            weigh = lambda q: np.average(seen[q], 0, area[q])
            up, down = weigh(on & ~low), weigh(on & low)
            shin = np.isin(si[:, 0].reshape(-1, 3)[:, 0], [AT[s + b] for s in ('L ', 'R ') for b in ('Calf', 'Foot', 'Toe0')])
            for k in np.unique(piece[on & low]):
                q = piece == k
                own = weigh(q)
                # Whatever reaches the shins is trousers.
                if (area * shin)[q].sum() > 0.05 * area[q].sum():
                    continue
                if np.linalg.norm(own - up) < 0.5 * np.linalg.norm(own - down):
                    low[q] = False
        leg = np.repeat(low, 3)
        # Bare hands and shoes are no part of a uniform.
        most = lambda part: (np.isin(si[:, 0], [i for b, i in AT.items() if part in b]).reshape(-1, 3).sum(1) >= 2) & on

        def ends(tip, near, cloth):
            # The end of a sleeve or a trouser leg moves with the hand or foot, but has the colour of the rest of it.
            sure = most(tip)
            if not sure.any() or not cloth.any():
                return np.repeat(sure | most(near), 3)
            a, b = (np.average(seen[q], 0, area[q]) for q in (sure, cloth))
            nearer = np.linalg.norm(seen - a, axis=1) < np.linalg.norm(seen - b, axis=1)
            return np.repeat(sure | (most(near) & nearer), 3)
        bare = ends('Finger', 'Hand', most('Forearm'))
        # Shoes are pieces of their own.
        foot = most('Foot') | most('Toe')
        shod = np.repeat(foot & (np.bincount(piece, area * foot, len(uv)) / np.maximum(np.bincount(piece, area, len(uv)), 1e-9) > 0.3)[piece], 3)
        if first is None:
            first = (uv, lay, leg, si, bare, shod)
            # The skull, for hats: how high it goes, and how wide and deep it is above the ears.
            skull = co[(lay == 1) & (si[:, 0] == AT['Head'])]
            top = skull[:, 1].max()
            crown = skull[skull[:, 1] > top - 0.1]
            measure = [round(float(v), 4) for v in (top, *crown.min(0)[[0, 2]], *crown.max(0)[[0, 2]])]
            eye = rigid(arm.matrix_world @ arm.data.bones['Bip01 REye'].matrix_local).to_translation()
            measure += [round(eye.y, 4), round(eye.z, 4)]
            # Front and back of the chest, for straps.
            at = rest['L UpperArm'].to_translation().y
            trunk = co[(lay == 0) & np.isin(si[:, 0], [AT['Spine1'], AT['Spine2']]) & (np.abs(co[:, 1] - at + 0.2) < 0.08)]
            chest = [round(float(v), 4) for v in (at, trunk[:, 2].min(), trunk[:, 2].max())]
        row = np.zeros(len(vi), dtype=[('p', '<i2', 3), ('n', 'i1', 4), ('u', '<u2', 2), ('j', 'u1', 4), ('w', 'u1', 4)])
        row['p'] = np.round(co * PLACES / 2)
        row['n'][:, :3] = np.round(no * 127)
        row['n'][:, 3] = lay + 4 * leg + 8 * bare + 16 * shod
        row['u'] = np.round(np.clip(uv, 0, 1) * 65535)
        row['j'] = si
        row['w'] = sw
        verts, index = np.unique(row, return_inverse=True)
        levels.append({'at': len(blob), 'verts': len(verts), 'tris': len(index) // 3})
        # One kind of number after another, which packs smaller and is read as it lies.
        for k in 'pnujw':
            blob += np.ascontiguousarray(verts[k]).tobytes()
            blob += bytes(-len(blob) % 4)
        blob += index.astype('<u2').tobytes()
        blob += bytes(-len(blob) % 4)
        if mod:
            ob.modifiers.remove(mod)
    open(f"{WORK}/{entry['id']}.bin", 'wb').write(blob)

    tex = {k: [f for f in glob.glob(f'{folder}/Textures/*_{k}.tga') if 'glasses' not in f] for k in ('body_color', 'head_color', 'opacity_color', 'body_normal', 'head_normal')}
    S, N = 1024, 512
    body = wipe(picture(tex['body_color'][0], S), gone)
    head = picture(tex['head_color'][0], S)
    hair = picture(tex['opacity_color'][0], S) if tex['opacity_color'] else np.ones((S, S, 4), dtype=np.float32) * [*entry.get('hat', [1, 1, 1]), 1]
    # What is dyeable: cloth near the main colour of the top, or of the legs; never skin, shirt fronts, shoes or buttons.
    uv, lay, leg, si, bare, foot = first
    small = body.reshape(N, 2, N, 2, 4).mean((1, 3))
    tri = np.arange(len(uv)).reshape(-1, 3)
    is_body = lay[tri[:, 0]] == 0
    kind = np.where(foot[tri[:, 0]], 4, np.where(bare[tri[:, 0]], 3, np.where(leg[tri[:, 0]], 2, 1)))
    where = raster(N, uv, tri[is_body], kind[is_body])
    mask = np.zeros((N, N), dtype=np.float32)
    mean = {}
    skin_of = np.median(small[where == 3][:, :3], 0) if (where == 3).any() else np.array([0.7, 0.5, 0.4])
    chroma = lambda c: c / np.maximum(c.sum(-1, keepdims=True), 0.05)
    not_skin = np.clip((np.linalg.norm(chroma(small[..., :3]) - chroma(skin_of), axis=-1) - 0.03) / 0.04, 0, 1)
    for k, name in ((1, 'top'), (2, 'legs')):
        on = where == k
        cloth = on & (not_skin > 0.5)
        pick = cloth if cloth.sum() > on.sum() * 0.2 else on
        main = np.median(small[pick][:, :3], 0)
        d = small[..., :3] - main
        # Worn and faded cloth is one colour, lighter and darker: trousers above all; a white shirt under a jacket is another.
        d = d - d.mean(-1, keepdims=True) * (0.7 if k == 2 else 0.4)
        d = np.linalg.norm(d, axis=-1)
        mask += np.where(on, np.clip((entry.get('loose', 0.36) - d) / 0.12, 0, 1) * (not_skin if pick is cloth else 1), 0)
        mean[name] = [round(float(q), 4) for q in main]
    bn = wipe(picture(tex['body_normal'][0], N), gone)
    hn = picture(tex['head_normal'][0], N)
    soft = np.pad(mask, 1, mode='edge')
    bn[..., 2] = sum(soft[1 + y:N + 1 + y, 1 + x:N + 1 + x] for y in (-1, 0, 1) for x in (-1, 0, 1)) / 9
    hn[..., 2] = 0
    on = np.full((N, N, 4), 0.5, dtype=np.float32)
    on[..., 2] = hair[..., 3].reshape(N, 2, N, 2).mean((1, 3))
    half = lambda a: a.reshape(N, 2, N, 2, 4).mean((1, 3))
    save([body, np.concatenate([half(head), half(hair)], 1)], f"{OUT}/{entry['id']}-color.webp", 80)
    save([bn, hn, on], f"{OUT}/{entry['id']}-normal.webp", 88)
    print('##', entry['id'], [q['tris'] for q in levels], [q['verts'] for q in levels], len(blob), mean)
    return {
        **{k: v for k, v in entry.items() if k not in ('from', 'loose', 'hat', 'wipe')}, 'head': measure, 'chest': chest, 'levels': levels, 'mean': mean, 'parents': par,
        'rest': [[round(v, 5) for v in [*m.to_translation(), *quat(m)]] for m in local],
    }


# ----------------------------------------------------------------------------- motion


def clip(name, spec):
    path = glob.glob(f'{RAW}/Assets/Animations/*/{spec["from"]}.max.fbx')[0]
    arm = load(path)
    scene = bpy.context.scene
    end = int(arm.animation_data.action.frame_range[1])
    a, b = spec.get('frames', [1, end])
    step = spec.get('step', 1)
    par = parents(arm)
    frames = []
    root = []
    # A cycle's last frame is its first again and is left out.
    for f in range(a, b if spec.get('cycle') else b + 1, step):
        scene.frame_set(f)
        W = [rigid(arm.matrix_world @ arm.pose.bones['Bip01 ' + k].matrix) for k in BONES]
        root.append(W[0].to_translation())
        frames.append([quat(W[i] if par[i] < 0 else W[par[i]].inverted() @ W[i]) for i in range(len(BONES))])
    n = len(frames)
    scene.frame_set(b)
    last = rigid(arm.matrix_world @ arm.pose.bones['Bip01 Pelvis'].matrix).to_translation()
    gone = last - root[0] if spec.get('cycle') else Vector((0, 0, 0))
    seconds = (b - a) / 30
    root = [[r.x - gone.x * i / n - root[0].x, r.y, r.z - gone.z * i / n - root[0].z] for i, r in enumerate(root)]
    q = np.array(frames)
    # The same way round from frame to frame, so they can be blended.
    for i in range(1, n):
        flip = (q[i] * q[i - 1]).sum(-1) < 0
        q[i][flip] *= -1
    print('##', name, n, 'frames', round(seconds, 2), 's', round(-gone.z, 3), 'm')
    return {'name': name, 'frames': n, 'seconds': round(seconds, 4), 'stride': round(-gone.z, 4), 'cycle': bool(spec.get('cycle'))}, np.round(q * 32767).astype('<i2').tobytes() + np.round(np.array(root) * 8000).astype('<i2').tobytes()


os.makedirs(OUT, exist_ok=True)
os.makedirs(WORK, exist_ok=True)
if 'people' in WHAT:
    for e in CAST['people'][PART::PARTS]:
        json.dump(person(e, CAST['tris']), open(f"{WORK}/{e['id']}.json", 'w'))
if 'clips' in WHAT:
    blob = bytearray()
    heads = []
    for name, spec in CAST['clips'].items():
        head, data = clip(name, spec)
        heads.append({**head, 'at': len(blob)})
        blob += data
    open(f'{WORK}/clips.bin', 'wb').write(blob)
    json.dump(heads, open(f'{WORK}/clips.json', 'w'))
if 'join' in WHAT:
    blob = bytearray()
    info = {'bones': BONES, 'places': PLACES / 2, 'people': [], 'clips': json.load(open(f'{WORK}/clips.json'))}
    for e in CAST['people']:
        p = {**json.load(open(f"{WORK}/{e['id']}.json")), **{k: v for k, v in e.items() if k not in ('from', 'loose', 'hat', 'wipe')}}
        for l in p['levels']:
            l['at'] += len(blob)
        blob += open(f"{WORK}/{e['id']}.bin", 'rb').read()
        info['people'].append(p)
    open(f'{OUT}/bodies.bin', 'wb').write(gzip.compress(bytes(blob), 9, mtime=0))
    open(f'{OUT}/clips.bin', 'wb').write(gzip.compress(open(f'{WORK}/clips.bin', 'rb').read(), 9, mtime=0))
    json.dump(info, open(f'{OUT}/people.json', 'w'), separators=(',', ':'))
    print('## joined', len(info['people']), 'people', len(blob), 'bytes of bodies')
