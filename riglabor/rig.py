"""Weak-perspective, row-vector rig. Units are outer canthus spans. +y down, +z away."""
import cv2
import numpy as np

ANCHORS = [33, 263, 133, 362, 168, 6, 197, 195, 5, 4, 10, 151, 127, 356, 21, 251]
DRIVE = [175, 199, 200]
CHIN = [152, 148, 377, 176, 400]
TOP = [191, 80, 81, 82, 13, 312, 311, 310, 415]
BOTTOM = [95, 88, 178, 87, 14, 317, 402, 318, 324]
LIPS = TOP + BOTTOM + [61, 291]
CHECK_LIPS = [i for i in TOP + BOTTOM if i not in (13, 14)]
PIVOT = np.array([0., .34, .58])


def length(x):
    return np.linalg.norm(x, axis=-1)


def unit(x):
    return x / length(x)[..., None].clip(1e-8)


def interpolate(x, valid):
    if valid.all():
        return x
    if not valid.any():
        raise ValueError("Keine brauchbaren Gesichtsbeobachtungen")
    flat = x.reshape(len(x), -1).copy()
    for col in flat.T:
        col[~valid] = np.interp(np.flatnonzero(~valid), np.flatnonzero(valid), col[valid])
    return flat.reshape(x.shape)


def smooth(x, sigma):
    width = max(1, round(3 * sigma))
    kernel = np.exp(-.5 * (np.arange(-width, width + 1) / sigma) ** 2)
    y = np.pad(x, ((width, width),) + ((0, 0),) * (x.ndim - 1), mode="edge")
    return sum(k * y[i:i+len(x)] for i, k in enumerate(kernel / kernel.sum()))


def align(raw, train):
    # First build a local template only on calibration frames, then solve a
    # similarity transform per frame by proper orthogonal Procrustes.
    span = length(raw[:, 263] - raw[:, 33])
    valid = np.isfinite(raw).all(axis=(1, 2)) & (span > 38)
    if (valid & train).sum() < 150:
        raise ValueError("Mindestens sechs Sekunden mit klar sichtbarem Gesicht erforderlich")
    points = interpolate(raw, valid)
    eyes = points[:, [33, 263]].mean(1)
    x = unit(points[:, 263] - points[:, 33])
    rear = points[:, [234, 454]].mean(1) - eyes
    y = unit(np.cross(rear, x))
    z = np.cross(x, y)
    local = (points - eyes[:, None]) @ np.stack([x, y, z], axis=2)
    # Approximate neutral pitch. Temple landmarks sit below the eye line.
    local = local @ cv2.Rodrigues(np.array([.44, 0., 0.]))[0]
    template = np.median((local[valid & train] / span[valid & train, None, None]), axis=0)
    ref = template[ANCHORS]
    a = ref - ref.mean(0)
    b = points[:, ANCHORS]
    center = b.mean(1)
    b = b - center[:, None]
    u, _, vt = np.linalg.svd(a.T @ b)
    u[:, :, -1] *= np.linalg.det(u @ vt)[:, None]
    rot = u @ vt
    scale = ((a @ rot) * b).sum((1, 2)) / (a*a).sum()
    offset = center - (ref.mean(0) @ rot) * scale[:, None]
    local = ((points - offset[:, None]) @ rot.transpose(0, 2, 1)) / scale[:, None, None].clip(1)
    residual = np.sqrt((length(local[:, ANCHORS] - ref)**2).mean(1))
    valid &= (residual < .065) & (rot[:, 2, 2] > .45)
    return local, rot, scale, offset, valid


def mandible(rest, hinge, angle):
    # Bilateral axis. Condyles glide forward and down during opening.
    c, s = np.cos(angle)[:, None], np.sin(angle)[:, None]
    x, y, z = (rest - hinge).T
    return np.stack([np.broadcast_to(x, (len(angle), len(x))),
                     c*y - s*z + .25*(1-c), s*y + c*z - .75*(1-c)], axis=2) + hinge


def channels(local, train):
    chin = local[:, DRIVE].mean(1)
    zero = np.percentile(chin[train, 1], 6)
    rest = np.median(local[train & (chin[:, 1] <= zero)], 0)
    hinge = rest[[234, 454]].mean(0) + [0, -.055, .045]
    hinge[0] = 0
    angles = np.linspace(0, .48, 481)
    arc = mandible(rest[DRIVE], hinge, angles).mean(1)[:, 1]
    if np.min(np.diff(arc)) <= 0:
        raise ValueError("Gelenkgeometrie unplausibel")
    jaw = np.interp(chin[:, 1], arc, angles)
    # Estimate lateral and anterior excursion at the driving points only.
    # Limit the contribution of monocular depth. Units are eye spans.
    residual = chin - mandible(rest[DRIVE], hinge, jaw).mean(1)
    slide = residual[:, [0, 2]].clip([-.055, -.13], [.055, .045])
    gap = (local[:, 14, 1] - local[:, 13, 1]).clip(0)
    width = local[:, 291, 0] - local[:, 61, 0]
    lip = local[:, [13, 14]].mean(1)
    lids = local[:, [145, 374], 1] - local[:, [159, 386], 1]
    look = local[:, [468, 473]].mean(1) - local[:, [33, 263, 133, 362]].mean(1)
    return rest, hinge, np.column_stack((jaw, gap, width, lip, local[:, [61, 291], 1], slide,
                                          lids, look[:, :2], local[:, [105, 334], 1]))


class Skin:
    def __init__(self, rest, hinge, local, controls, train):
        self.rest, self.hinge = rest, hinge
        self.mean = controls[train].mean(0)
        self.std = controls[train].std(0).clip(.002)
        self.low, self.high = np.percentile(controls[train], [.2, 99.8], axis=0)
        # Hard bony controls, learned soft tissue. The withheld jaw points
        # never contribute to the angle fit and get no learned correction.
        self.weight = ((rest[:, 1] - rest[13, 1] + .1) / .32).clip(0, 1)
        self.weight[CHIN + DRIVE] = 1
        self.weight[TOP] = 0
        self.weight[BOTTOM] = 1
        X = self.design(controls[train])
        target = local[train] - self.bones(controls[train])
        self.beta = np.linalg.solve(X.T @ X + 12*np.eye(X.shape[1]),
                                    X.T @ target.reshape(len(X), -1)).reshape(len(X.T), -1, 3)
        self.beta[:, ANCHORS + CHIN + DRIVE] = 0

    def design(self, controls):
        return np.column_stack((np.ones(len(controls)), (controls-self.mean)/self.std))

    def articulate(self, rest, controls):
        jaw = mandible(rest, self.hinge, controls[:, 0])
        jaw[:, :, 0] += controls[:, 8, None]
        jaw[:, :, 2] += controls[:, 9, None]
        return jaw

    def bones(self, controls):
        jaw = self.articulate(self.rest, controls)
        return self.rest + self.weight[None, :, None] * (jaw - self.rest)

    def mesh(self, controls):
        points = self.bones(controls) + (self.design(controls) @ self.beta.reshape(len(self.beta), -1)).reshape(-1, 478, 3)
        upper, lower = points[:, TOP, 1], points[:, BOTTOM, 1]
        mid = (upper + lower) / 2
        half = np.minimum(np.maximum(0, lower-upper), controls[:, 1, None]*1.3) / 2
        points[:, TOP, 1], points[:, BOTTOM, 1] = mid - half, mid + half
        points[:, 13, 1] = controls[:, 4] - controls[:, 1]/2
        points[:, 14, 1] = controls[:, 4] + controls[:, 1]/2
        # A closed gap must also seal in a rotated view. Match transverse
        # and depth coordinates at contact and release them over 2% span.
        for axis in (0, 2):
            a, b = points[:, TOP, axis], points[:, BOTTOM, axis]
            shift = (b-a)*.5*(1-controls[:, 1, None]/.02).clip(0, 1)
            points[:, TOP, axis] += shift
            points[:, BOTTOM, axis] -= shift
        return points


def angles(rot):
    return np.array([cv2.Rodrigues(m.T.copy())[0].ravel() for m in rot])


def rotations(vec):
    return np.stack([cv2.Rodrigues(v)[0].T for v in vec])
