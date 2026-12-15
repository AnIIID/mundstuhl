"""Numerical regression checks, independent of networks and footage."""
import sys
import unittest
from pathlib import Path
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
import rig
import speech
from labor import runs


class RigTests(unittest.TestCase):
    def test_jaw_rigid_and_independent(self):
        points = np.array([[-.62, .2, .5], [.62, .2, .5], [0, .7, -.13], [0, 1.2, -.2]])
        skin = rig.Skin.__new__(rig.Skin)
        skin.hinge = np.array([0., .2, .5])
        c = np.zeros((4, 10))
        c[:, 0] = [0, .15, .15, .29]
        c[1:3, 8:10] = [.01, -.04]
        c[2, 1] = .12
        jaw = skin.articulate(points, c)
        np.testing.assert_allclose(jaw[0], points)
        np.testing.assert_allclose(jaw[1], jaw[2])
        self.assertGreater(jaw[-1, -1, 1], jaw[0, -1, 1])
        self.assertLess(jaw[1, 0, 2], jaw[0, 0, 2])
        for frame in jaw:
            np.testing.assert_allclose(rig.length(frame-frame[0]), rig.length(points-points[0]))

    def test_pose_and_neck(self):
        pose = np.random.default_rng(42).normal(0, .12, (100, 3))
        rotation, offset, joints = speech.neck(pose, pose.mean(0))
        np.testing.assert_allclose(rig.PIVOT @ rotation + offset, joints[:, -1], atol=1e-10)
        np.testing.assert_allclose(rig.angles(rotation), pose, atol=1e-10)
        self.assertLess(np.ptp(rig.length(np.diff(joints, axis=1)), axis=0).max(), 1e-10)

    def test_blind_split_and_invalid_frames(self):
        face = np.random.default_rng(12).normal(0, 10, (478, 3))
        face[[33,263,234,454]] = [[-50,0,0],[50,0,0],[-75,25,60],[75,25,60]]
        p = np.tile(face, (220, 1, 1))
        train = np.arange(len(p)) < 180
        ref = rig.align(p, train)[0]
        rot = rig.rotations(np.array([[.25,-.18,.1]]))[0]
        p[180:] = (face @ rot)*1.3 + [250,180,4]
        p[-1] = np.nan
        local, _, _, _, ok = rig.align(p, train)
        self.assertFalse(ok[-1])
        np.testing.assert_allclose(local[:-1], ref[:-1], atol=1e-9)
        self.assertRaises(ValueError, rig.align, p[:50], train[:50])

    def test_silence_and_short_track(self):
        x = speech.features(np.zeros(540), 1)
        self.assertTrue(np.isfinite(speech.context(x)).all())
        np.testing.assert_array_equal(runs([True, True, False, True]), [[0,2],[3,4]])

    def test_closed_lips_on_open_jaw(self):
        c = np.zeros((30, 16))
        c[:, 0] = .12
        c[:, 4] = .7
        skin = rig.Skin(np.zeros((478,3)), np.array([0., .2, .6]),
                        np.zeros((30,478,3)), c, np.ones(30, bool))
        mesh = skin.mesh(c)
        np.testing.assert_allclose(mesh[:,rig.TOP], mesh[:,rig.BOTTOM])
        self.assertTrue((mesh[:,152,1] > 0).all())


if __name__ == "__main__":
    unittest.main()
