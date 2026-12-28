"""
A choir that sings our notes to our words (npm run audio:sing). Needs numpy and ffmpeg.

Somebody speaks single syllables with silence between them (audio-src/vox/sp_*.wav); each is cut out, its vowel found and held for as
long as the note is, and its spectral envelope (which is what makes it a word) is put on as many voices as the choir has, each at the
pitch written in scripts/audio/songs.ts with its own small drift, vibrato and mouth. Nothing is guessed about the tune: it is the tune.
"""
import json, os, subprocess, sys
import numpy as np

SR = 44100
HOP = 220
WIN = 1024
NFFT = 2048
rng = np.random.default_rng(1727)


def load(path):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).astype(np.float64)


def cut(a):
    """The syllables: islands of sound between the silences."""
    h = SR // 100
    env = np.array([np.sqrt((a[i:i + h] ** 2).mean()) for i in range(0, len(a) - h, h)])
    on = env > env.max() * 0.03
    islands, start = [], None
    quiet = 0
    for i, v in enumerate(on):
        if v:
            if start is None:
                start = i
            quiet = 0
        elif start is not None:
            quiet += 1
            # A stop consonant is a short gap inside a syllable.
            if quiet > 22:
                islands.append((start, i - quiet + 1))
                start = None
    if start is not None:
        islands.append((start, len(on)))
    out = [(s, e) for s, e in islands if e - s > 8 and env[s:e].max() > env.max() * 0.1]
    return [a[max(0, s * h - h * 2):min(len(a), e * h + h * 3)] for s, e in out]


def analyse(a):
    """Frames of spectral envelope (cepstrally smoothed), loudness, and how voiced each is."""
    a = np.concatenate([np.zeros(WIN), a, np.zeros(WIN)])
    w = np.hanning(WIN)
    env, loud, voiced = [], [], []
    for i in range(0, len(a) - WIN, HOP):
        x = a[i:i + WIN] * w
        mag = np.abs(np.fft.rfft(x, NFFT)) + 1e-7
        cep = np.fft.irfft(np.log(mag))
        lift = np.zeros(NFFT)
        n = int(SR / 420)
        lift[:n] = 1
        lift[-n + 1:] = 1
        # Raised a little: the envelope should pass over the harmonics, not through their middle.
        env.append(np.fft.rfft(cep * lift).real + 0.35)
        loud.append(np.sqrt((x ** 2).mean()))
        s = a[i:i + WIN]
        ac = np.fft.irfft(np.abs(np.fft.rfft(s * w, NFFT)) ** 2)
        lo, hi = int(SR / 420), int(SR / 80)
        voiced.append(ac[lo:hi].max() / (ac[0] + 1e-9))
    return np.array(env), np.array(loud), np.array(voiced)


def syllable(a):
    env, loud, voiced = analyse(a)
    good = (loud > loud.max() * 0.35) & (voiced > 0.3)
    if not good.any():
        good = loud > loud.max() * 0.35
    idx = np.where(good)[0]
    # The steady part: the longest voiced run.
    runs = np.split(idx, np.where(np.diff(idx) > 2)[0] + 1)
    run = max(runs, key=len)
    a0, a1 = run[0], run[-1]
    third = max(2, (a1 - a0) // 4)
    on = max(0, int(np.argmax(loud > loud.max() * 0.04)) - 1)
    off = len(loud) - int(np.argmax(loud[::-1] > loud.max() * 0.03))
    return dict(env=env, loud=loud / loud.max(), voiced=np.clip((voiced - 0.2) / 0.3, 0, 1), on=on, hold=(a0 + third, max(a0 + third + 2, a1 - third)), off=off)


def timeline(s, frames, staccato):
    """Which source frame each output frame comes from: consonants at their own pace, the vowel held between."""
    h0, h1 = s['hold']
    lead = np.arange(s['on'], h0)
    tail = np.arange(h1, s['off'])
    # Long endings are not allowed to eat the note.
    tail = tail[:: max(1, int(np.ceil(len(tail) / max(6, frames * 0.4))))]
    lead = lead[:: max(1, int(np.ceil(len(lead) / max(6, frames * 0.4))))]
    mid = frames - len(tail)
    n = max(2, mid)
    # A slow walk back and forth over the steady part, so a held vowel is not a photograph.
    t = np.arange(n) / SR * HOP
    c, r = (h0 + h1) / 2, max(0.5, (h1 - h0) / 2 * 0.8)
    held = c - r * np.cos(2 * np.pi * t / 1.7)
    held[0] = h0
    ramp = np.minimum(1, t / 0.08)
    held = h0 + (held - h0) * ramp
    return lead, held, tail


def voice(notes, sylls, seconds, formant, cents, vib, delay, level, staccato=False):
    """One singer. notes: (start, length, midi)."""
    n = int(seconds * SR) + SR
    frames = n // HOP + 4
    f0 = np.zeros(frames)
    env = np.full((frames, NFFT // 2 + 1), -14.0)
    amp = np.zeros(frames)
    voi = np.zeros(frames)
    bins = np.clip(np.arange(NFFT // 2 + 1) / formant, 0, NFFT // 2)
    b0 = np.floor(bins).astype(int)
    b1 = np.minimum(b0 + 1, NFFT // 2)
    bf = bins - b0
    pitch = np.array([p for _, _, p in notes], float)
    for k, ((st, ln, midi), s) in enumerate(zip(notes, sylls)):
        beat = int((st + delay + rng.normal(0, 0.008)) * SR / HOP)
        last = k + 1 >= len(notes) or notes[k + 1][0] - (st + ln) > 0.05
        length = max(8, int(ln * (0.8 if staccato else 1.0) * SR / HOP))
        lead, held, tail = timeline(s, length, staccato)
        src = np.concatenate([lead, held, tail])
        # The vowel lands on the beat; the consonant comes before it.
        start = beat - int(len(lead) * 0.8)
        for j, q in enumerate(src):
            f = start + j
            if f < 0 or f >= frames:
                continue
            q0 = int(q)
            q1 = min(q0 + 1, len(s['loud']) - 1)
            m = q - q0
            e = s['env'][q0] * (1 - m) + s['env'][q1] * m
            e = e[b0] * (1 - bf) + e[b1] * bf
            l = s['loud'][q0] * (1 - m) + s['loud'][q1] * m
            if len(lead) <= j < len(lead) + len(held):
                l = max(l, 0.75)
                # Held notes swell and ease.
                x = (j - len(lead)) / max(1, len(held))
                l *= 0.86 + 0.2 * np.sin(np.pi * min(1, x * 1.1))
            edge = min(1, (j + 1) / 4, (len(src) - j) / 10)
            g = l * edge
            if g >= amp[f] * 0.9 or amp[f] < 0.05:
                env[f] = e
                amp[f] = max(amp[f], g)
                # A held vowel is sung, whatever the speaker's creak was doing.
                voi[f] = 1.0 if len(lead) - 2 <= j < len(lead) + len(held) else s['voiced'][q0]
                f0[f] = midi
    # Pitch everywhere, slid between notes.
    last = pitch[0]
    for f in range(frames):
        if f0[f] == 0:
            f0[f] = last
        last = f0[f]
    # A chant steps from note to note; a hymn leans.
    w = 7 if staccato else 19
    k = np.hanning(w)
    f0 = np.convolve(np.pad(f0, w // 2, mode='edge'), k / k.sum(), mode='valid')
    t = np.arange(frames) * HOP / SR
    drift = np.interp(t, np.arange(0, t[-1] + 2, 0.4), rng.normal(0, 4, int((t[-1] + 2) / 0.4) + 1)[: len(np.arange(0, t[-1] + 2, 0.4))])
    f0 = f0 + (cents + drift + vib * np.sin(2 * np.pi * (5.1 + rng.normal(0, 0.25)) * t + rng.uniform(0, 6))) / 100
    hz = 440 * 2 ** ((f0 - 69) / 12)
    # Excitation: a band-limited pulse train at that pitch, and breath.
    inst = np.interp(np.arange(n), np.arange(frames) * HOP, hz)
    phase = np.cumsum(inst / SR) + rng.uniform()
    pulse = np.zeros(n)
    edges = np.where(np.diff(np.floor(phase)) > 0)[0]
    frac = (np.ceil(phase[edges]) - phase[edges]) / (phase[edges + 1] - phase[edges])
    gain = np.sqrt(SR / inst[edges])
    pulse[edges] += (1 - frac) * gain
    pulse[edges + 1] += frac * gain
    noise = rng.normal(0, 1, n)
    out = np.zeros(n + NFFT)
    norm = np.zeros(n + NFFT)
    w = np.hanning(WIN)
    for f in range(frames):
        i = f * HOP
        if i + WIN > n:
            break
        if amp[f] < 1e-3:
            norm[i:i + WIN] += w
            continue
        v = voi[f]
        x = (pulse[i:i + WIN] * v + noise[i:i + WIN] * (0.03 * v + 0.55 * (1 - v))) * w
        e = np.exp(env[f] - env[f].max())
        y = np.fft.irfft(np.fft.rfft(x, NFFT) * e)
        out[i:i + NFFT] += y * amp[f]
        norm[i:i + WIN] += w
    out = out[:n] / np.maximum(norm[:n], 0.5)
    return out * level


def reverb(x, seconds=2.4, wet=0.5, seed=3):
    r = np.random.default_rng(seed)
    n = int(seconds * SR)
    t = np.arange(n) / SR
    ch = []
    for c in range(2):
        ir = r.normal(0, 1, n) * np.exp(-t * 6.9 / seconds)
        ir[: int(0.018 * SR)] = 0
        # High notes die first in a stone room.
        spec = np.fft.rfft(ir)
        fr = np.fft.rfftfreq(n, 1 / SR)
        spec *= 1 / (1 + (fr / 3800) ** 2)
        ir = np.fft.irfft(spec)
        ir /= np.sqrt((ir ** 2).sum())
        m = len(x[c]) + n
        size = 1 << int(np.ceil(np.log2(m)))
        ch.append(np.fft.irfft(np.fft.rfft(x[c], size) * np.fft.rfft(ir, size))[:m])
    pad = np.stack([np.concatenate([x[c], np.zeros(n)]) for c in range(2)])
    return pad * (1 - wet * 0.4) + np.stack(ch) * wet


SPOKEN = {
    'sp_hook': 'give it back to me', 'sp_film1': 'my_f phone oh where art thou gone', 'sp_film2': 'i_f was watch ing+a film and left_f+it_f on',
    'sp_pay': 'twen ty four_a months i have_a left to_a pay', 'sp_dog1': 'my moth ers num ber train fare home', 'sp_dog2': 'four thou sand pho to_b graphs of dog al lone',
    'sp_sir': 'ex cuse me_f sir give_f it_g back_f to_f', 'sp_log1': 'we have logged heres your ref rence num_l ber_l has any one pen',
    'sp_forty': 'for ty_f to_f2 six work king min its', 'sp_tea': 'tea is can celled put down the+bis cuit cup', 'sp_tea2': 'hel ee cop ter up re lease dog_t and_t hide cake',
    'sp_nick': 'you are nicked ah men it_n is_n mine',
}


def bank():
    out = {}
    for name, words in SPOKEN.items():
        p = f'audio-src/vox/{name}.wav'
        if not os.path.exists(p):
            continue
        parts = cut(load(p))
        words = words.split()
        print(f'{name}: {len(parts)} heard, {len(words)} wanted' + ('' if len(parts) == len(words) else '   <-- MISMATCH ' + ' '.join(f'{len(q)/SR:.2f}' for q in parts)))
        for w, q in zip(words, parts):
            if '+' in w:
                # Two run together: part them at the quietest moment in the middle.
                h = SR // 100
                e = np.array([np.sqrt((q[i:i + h] ** 2).mean()) for i in range(0, len(q) - h, h)])
                e = np.convolve(e, np.ones(5) / 5, mode='same')
                lo, hi = int(len(e) * 0.25), int(len(e) * 0.72)
                at = (lo + int(np.argmin(e[lo:hi]))) * h
                first, second = w.split('+')
                out[first], out[second] = syllable(q[:at]), syllable(q[at:])
            else:
                out[w] = syllable(q)
    return out


CHOIRS = {
    # (semitones, formant, how many, pan spread, level): the sections of the choir.
    'full': [(0, 1.14, 4, -0.5, 1.0), (0, 1.02, 3, 0.2, 0.9), (-12, 0.95, 4, 0.5, 0.95), (12, 1.22, 2, -0.2, 0.35)],
    'treble': [(0, 1.16, 5, 0.0, 1.0)],
    'trebles': [(0, 1.16, 4, -0.3, 1.0), (12, 1.22, 2, 0.3, 0.3)],
    'solo': [(0, 1.1, 1, 0.0, 1.0)],
    'men': [(0, 0.96, 5, -0.2, 1.0), (-12, 0.9, 3, 0.3, 0.6)],
}


def section(b, words, notes, choir, staccato=False):
    """words: syllable names, notes: (seconds, seconds, midi). Returns stereo."""
    sylls = [b[w] for w in words]
    assert len(sylls) == len(notes), (len(sylls), len(notes), words)
    seconds = max(s + l for s, l, _ in notes) + 1.2
    mix = None
    for semis, formant, n, pan, level in CHOIRS[choir]:
        for k in range(n):
            q = [(s, l, p + semis) for s, l, p in notes]
            x = voice(q, sylls, seconds, formant * (1 + rng.normal(0, 0.025)), rng.normal(0, 5), rng.uniform(8, 18) if choir != 'solo' else 12, rng.normal(0, 0.012), level, staccato)
            a = (pan + rng.uniform(-0.5, 0.5) + 1) / 2 * np.pi / 2
            a = np.clip(a, 0.1, np.pi / 2 - 0.1)
            st = np.stack([x * np.cos(a), x * np.sin(a)])
            mix = st if mix is None else mix + st
    return mix / np.sqrt((mix ** 2).mean() + 1e-12) * 0.1


def save(path, st):
    st = np.clip(st, -1, 1)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-c:a', 'pcm_s24le', path], input=st.T.astype(np.float32).tobytes(), check=True)


LINES = {
    'hook': ('full', 'give it back give it back give it back to me', False),
    'hookm': ('full', 'give it back give it back give it back to me', False),
    'film': ('solo', 'my_f phone my_f phone oh where art thou gone i_f was watch ing a film and i_f left_f it_f on', False),
    'pay': ('full', 'twen ty four_a months i have_a left to_a pay give it back to me', False),
    'dog': ('men', 'my moth ers num ber my train fare home four thou sand pho to_b graphs of my dog al lone', False),
    'sweet': ('trebles', 'give_f it_g back_f to_f me_f', False),
    'sir': ('trebles', 'ex cuse me_f sir ex cuse me_f sir', False),
    'logged': ('full', 'we have logged it we have logged it heres your ref rence num_l ber_l we have logged it we have logged it has any one a pen', True),
    'forty': ('full', 'for ty_f to_f2 six ty_f work king min its for ty_f to_f2 six ty_f work king min its', True),
    'tea': ('full', 'tea is can celled tea is can celled put down the bis cuit put down the cup tea is can celled the hel ee cop ter is up', True),
    'dog2': ('full', 'tea is can celled tea is can celled re lease the dog_t and_t hide the cake tea is can celled', True),
    'nicked': ('full', 'you are nicked ah men', False),
    'mine': ('full', 'it_n is_n mine it_n is_n mine ah men', False),
    'amen': ('trebles', 'ah men', False),
}


def wav(path):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).astype(np.float64).reshape(-1, 2).T


def main():
    songs = json.load(open('audio-src/midi/songs.json'))
    b = bank()
    done = {}
    os.makedirs('audio-src/mix', exist_ok=True)
    for name, song in songs.items():
        length = song['seconds']
        n = int(round(length * SR))
        vox = np.zeros((2, n + SR * 6))
        for sec, start in song['order']:
            key = (name, sec)
            if key not in done:
                choir, words, stac = LINES[sec]
                words = words.split()
                notes = [tuple(q) for q in song['sections'][sec]]
                if len(words) != len(notes):
                    raise SystemExit(f'{name}/{sec}: {len(words)} syllables for {len(notes)} notes')
                done[key] = section(b, words, notes, choir, stac)
            x = done[key]
            i = int(start * SR)
            vox[:, i:i + x.shape[1]] += x[:, : vox.shape[1] - i]
        big = name in ('m_title', 'busted', 'win', 'escaped')
        vox = reverb(vox, 2.8 if big else 1.5, 0.6 if big else 0.35)
        band = wav(f'audio-src/wav/{name}.wav')
        total = max(vox.shape[1], band.shape[1])
        out = np.zeros((2, total))
        # The band is set against the choir by measurement: a little under it where it sings.
        sung = np.abs(vox).sum(0) > 0.02
        vr = np.sqrt((vox[:, sung] ** 2).mean())
        br = np.sqrt((band[:, :n] ** 2).mean())
        out[:, : band.shape[1]] += band * (vr / br) * song['band']
        out[:, : vox.shape[1]] += vox
        if song['loop']:
            # The tail of the last bar rings on over the first, so it goes round without a join.
            tail = out[:, n:n + int(SR * 2.5)]
            out = out[:, :n]
            out[:, : tail.shape[1]] += tail[:, : out.shape[1]]
        else:
            out = out[:, : n + int(SR * 1.6)]
            k = int(SR * 0.8)
            out[:, -k:] *= np.linspace(1, 0, k)
        level = 10 ** (song['rms'] / 20) / np.sqrt((out ** 2).mean())
        out = np.tanh(out * level * 1.1) / 1.1
        save(f'audio-src/mix/{name}.wav', out)
        print(f"{name}: {out.shape[1] / SR:.3f} s, {20 * np.log10(np.sqrt((out ** 2).mean())):.1f} dB rms, peak {20 * np.log10(np.abs(out).max()):.1f}")


if __name__ == '__main__':
    bank() if sys.argv[1:] == ['bank'] else main()
