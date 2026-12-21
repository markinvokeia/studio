"""Medidas de raíz con geometría de vóxeles conocida (mm): cilindros en un bloque de hueso."""

import numpy as np

from dental3d.processing.measures import analyze_tooth, march, margin_for, min_distance, neighbors

SP = np.array([0.25, 0.25, 0.25])  # x, y, z en mm


def grid(nx=120, ny=80, nz=140):
    z, y, x = np.mgrid[0:nz, 0:ny, 0:nx]
    return x * SP[0], y * SP[1], z * SP[2]


def cylinder(x, y, z, cx, cy, r, z0, z1):
    return ((x - cx) ** 2 + (y - cy) ** 2 <= r**2) & (z >= z0) & (z <= z1)


def test_min_distance_between_roots():
    x, y, z = grid()
    a = cylinder(x, y, z, 8.0, 10.0, 2.0, 5, 25)
    b = cylinder(x, y, z, 15.0, 10.0, 2.0, 5, 25)  # superficies a 3 mm
    assert abs(min_distance(a, b, SP) - 3.0) <= 0.3
    c = cylinder(x, y, z, 11.0, 10.0, 2.0, 5, 25)  # se solapa con a
    assert min_distance(a, c, SP) == 0.0


def test_march_measures_bone_thickness():
    x, _y, _z = grid()
    bone = (x >= 5.0) & (x <= 12.0)
    assert abs(march(bone, np.array([6.0, 10.0, 10.0]), np.array([1.0, 0, 0]), SP) - 6.0) <= 0.3
    assert march(bone, np.array([2.0, 10.0, 10.0]), np.array([1.0, 0, 0]), SP) == 0.0


def test_lower_tooth_root_length_from_bone_crest():
    x, y, z = grid()
    # Diente inferior: corona arriba (z 24-32 mm), raíz abajo (z 6-24); el hueso llega hasta z = 22 mm.
    tooth = cylinder(x, y, z, 15.0, 10.0, 2.5, 6.0, 32.0)
    bone = (z <= 22.0) & ~tooth
    a = analyze_tooth(tooth, bone, SP, upper=False)
    assert a is not None
    assert a.axis[2] < -0.95  # apical hacia abajo
    assert abs(a.root_length_mm - 17.0) <= 1.5  # de la cresta (~23 mm, con 1 mm de contacto) al ápice (6 mm)


def test_margin_and_neighbors():
    m, level = margin_for(0.3, 0.95, False, None)
    assert level == "high" and m < 0.8
    m2, level2 = margin_for(0.3, 0.6, True, 0.4)
    assert m2 > m and level2 == "low"
    assert neighbors([11, 12, 21, 22, 16]) == [(11, 12), (21, 22), (11, 21)]
