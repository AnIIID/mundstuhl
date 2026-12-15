"""Offline audio features, articulation regression and retrieval of gesture sequences."""
import numpy as np
from capture import FPS, SR
from rig import smooth, rotations, PIVOT


def features(pcm, n):
    # 40 ms windows around video frame centres. Keep exact silence finite.
    hop = SR // FPS
    x = np.pad(pcm, (0, max(0, n*hop-len(pcm))))[:n*hop].reshape(n, hop)
    x = (x - x.mean(1, keepdims=True)) * np.hanning(hop)
    power = np.abs(np.fft.rfft(x, 1024))**2
    bands = np.geomspace(1+60/700, 1+7600/700, 28)*700 - 700
    frequency = np.fft.rfftfreq(1024, 1/SR)
    mel = np.stack([np.minimum((frequency-a)/(b-a), (c-frequency)/(c-b)).clip(0)
                    for a, b, c in zip(bands, bands[1:], bands[2:])])
    energy = np.log(1e-8 + power.mean(1))
    spectrum = np.log(1e-7 + power @ mel.T)
    ac = np.fft.irfft(power)
    lag = ac[:, 45:230].argmax(1) + 45
    voice = ac[np.arange(n), lag] / ac[:, 0].clip(1e-7)
    return np.column_stack((energy, voice, voice*np.log((SR/lag)/150),
                            spectrum - spectrum.mean(1, keepdims=True)))


def context(x):
    i = np.arange(len(x))
    return np.hstack([x[(i+k).clip(0, len(x)-1)] for k in (-3, -2, -1, 0, 1, 2, 3, 5)])


def fit(x, y):
    x = np.column_stack((np.ones(len(x)), x))
    penalty = np.eye(x.shape[1])*len(x)*.025
    penalty[0, 0] = 0
    return np.linalg.solve(x.T @ x + penalty, x.T @ y)


def apply(x, weights):
    return weights[0] + x @ weights[1:]


def contact_fit(x, gap):
    # Fit a separate probability for lip seal, which the mean gap tends to blur.
    target = (gap < .015).astype(float)
    inputs = np.column_stack((np.ones(len(x)), x))
    coef = np.zeros(inputs.shape[1])
    penalty = np.eye(len(coef)) * (len(x)*.003)
    penalty[0, 0] = .01
    for _ in range(10):
        p = 1/(1+np.exp(-(inputs @ coef).clip(-30, 30)))
        h = (inputs.T * (p*(1-p))) @ inputs + penalty
        coef -= np.linalg.solve(h, inputs.T @ (p-target) + penalty @ coef)
    return coef


class Speech:
    def __init__(self, x, controls, pose, valid, skin, z_whisper=None):
        self.skin = skin
        self.mu, self.sd = x[valid].mean(0), x[valid].std(0).clip(.01)
        z = self.normalize(x)
        self.energy = fit(z[valid, :1], controls[valid, :10])
        if z_whisper is not None:
            self.center = z_whisper[valid].mean(0)
            self.spread = z_whisper[valid].std(0).clip(.01)
        design = self.design(z, z_whisper)
        self.seal = contact_fit(design[valid], controls[valid, 1])
        self.weights = fit(design[valid], controls[valid, :10])
        # Only complete 1.64 s motion sequences may enter the library.
        self.starts = np.array([i for i in range(0, len(x)-40, 4) if valid[i:i+41].all()])
        if not len(self.starts):
            raise ValueError("Keine durchgehende Sequenz von 41 Bildern")
        self.keys = np.stack([self.key(z[i:i+41]) for i in self.starts])
        self.motion = np.column_stack((pose, controls[:, 10:]))
        self.base = pose[valid].mean(0)
        self.silence = np.percentile(x[valid, 0], 3) - 1.5

    @staticmethod
    def key(window):
        return window[:40, :3].reshape(8, 5, 3).mean(1).ravel()

    def normalize(self, x):
        return ((x - self.mu) / self.sd).clip(-4, 4)

    def gesture(self, z):
        pad = np.pad(z, ((20, 40), (0, 0)), mode="edge")
        out = np.zeros((len(pad), self.motion.shape[1]))
        weights = np.zeros(len(pad))
        window = np.hanning(41)
        for t in range(0, len(z)+20, 20):
            distances = ((self.keys-self.key(pad[t:t+41]))**2).mean(1)
            i = self.starts[distances.argmin()]
            segment = self.motion[i:i+41].copy()
            segment[:, :3] += self.base - segment[:, :3].mean(0)
            out[t:t+41] += segment * window[:, None]
            weights[t:t+41] += window
        out = (out / weights[:, None].clip(.001))[20:20+len(z)]
        out[:, :3] = smooth(out[:, :3], 1.3)
        return out

    def design(self, z, hidden):
        if hidden is None:
            return context(z)
        return ((hidden-self.center)/self.spread).clip(-4, 4)*.35

    def predict(self, x, hidden=None):
        design = self.design(self.normalize(x), hidden)
        z = self.normalize(x)
        gest = self.gesture(z)
        mouth = smooth(apply(design, self.weights), .63)
        quiet = smooth((x[:, 0] < self.silence).astype(float), 1)
        mouth[:, :2] *= 1-quiet[:, None]
        out = np.column_stack((mouth, gest[:, 3:])).clip(self.skin.low, self.skin.high)
        prob = 1/(1+np.exp(-apply(design, self.seal).clip(-30, 30)))
        out[:, 1] *= ((.82-prob)/.28).clip(0, 1)
        out[quiet > .98, :2] = 0
        baseline = apply(z[:, :1], self.energy)[:, 1].clip(0)
        return out, gest[:, :3], baseline


def neck(pose, base):
    # Lower neck follows a fraction of head excursion. Two rigid links
    # terminate at the skull base. Rotation of the skull preserves that joint.
    root = np.broadcast_to([0., 1.93, .64], pose.shape)
    delta = pose-base
    mid = root + [0., -.81, 0.] @ rotations(delta*.25)
    top = mid + [0., -.78, -.06] @ rotations(delta*.55)
    rot = rotations(pose)
    return rot, top - PIVOT @ rot, np.stack((root, mid, top), 1)
