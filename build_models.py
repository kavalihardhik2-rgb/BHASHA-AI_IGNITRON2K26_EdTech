"""Builds the 3D Explore models (GLB files) and their catalogue (hotspots, insights, questions).

Run from the backend/ folder:   python tools/build_models.py
Writes:
  ../frontend/public/models/<id>.glb
  app/models3d/catalogue.json

Every model is built from simple shapes in code, with proportions chosen to be scientifically sensible
(bond angles, layer depths, base pairs per turn). Where something is drawn out of scale on purpose
(atom nucleus, Earth's crust, the solar system), the catalogue says so, so students are not misled.
"""
from __future__ import annotations

import json
import math
from pathlib import Path

import numpy as np
import trimesh
from trimesh.visual.material import PBRMaterial

ROOT = Path(__file__).resolve().parents[1]
OUT_GLB = ROOT.parents[1] / "frontend" / "public" / "models"
OUT_JSON = ROOT / "app" / "models3d" / "catalogue.json"


# ---------------------------------------------------------------- geometry helpers
def _hex(c: str, alpha: float = 1.0):
    c = c.lstrip("#")
    return [int(c[i : i + 2], 16) / 255 for i in (0, 2, 4)] + [alpha]


def _paint(mesh: trimesh.Trimesh, color: str, alpha=1.0, rough=0.55, metal=0.0, emissive=None):
    mat = PBRMaterial(
        baseColorFactor=_hex(color, alpha),
        metallicFactor=metal,
        roughnessFactor=rough,
        alphaMode="BLEND" if alpha < 1 else "OPAQUE",
        doubleSided=alpha < 1,
        emissiveFactor=_hex(emissive)[:3] if emissive else None,
    )
    mesh.visual = trimesh.visual.TextureVisuals(material=mat)
    return mesh


def sphere(c, r, color, alpha=1.0, sub=3, **kw):
    m = trimesh.creation.icosphere(subdivisions=sub, radius=r)
    m.apply_translation(c)
    return _paint(m, color, alpha, **kw)


def ellipsoid(c, radii, color, alpha=1.0, rot=None, sub=3, **kw):
    m = trimesh.creation.icosphere(subdivisions=sub, radius=1.0)
    m.apply_scale(radii)
    if rot is not None:
        m.apply_transform(rot)
    m.apply_translation(c)
    return _paint(m, color, alpha, **kw)


def rod(p1, p2, r, color, alpha=1.0, sections=20, **kw):
    p1, p2 = np.asarray(p1, float), np.asarray(p2, float)
    m = trimesh.creation.cylinder(radius=r, segment=[p1, p2], sections=sections)
    return _paint(m, color, alpha, **kw)


def capsule(c, length, r, color, axis=(1, 0, 0), **kw):
    m = trimesh.creation.capsule(height=length, radius=r, count=[16, 16])
    m.apply_transform(trimesh.geometry.align_vectors([0, 0, 1], axis))
    m.apply_translation(c)
    return _paint(m, color, **kw)


def ring(radius, tube, color, normal=(0, 1, 0), center=(0, 0, 0), alpha=1.0, **kw):
    m = trimesh.creation.torus(major_radius=radius, minor_radius=tube, major_sections=96, minor_sections=10)
    m.apply_transform(trimesh.geometry.align_vectors([0, 0, 1], normal))
    m.apply_translation(center)
    return _paint(m, color, alpha, **kw)


def box(c, extents, color, alpha=1.0, **kw):
    m = trimesh.creation.box(extents=extents)
    m.apply_translation(c)
    return _paint(m, color, alpha, **kw)


def rot_axis(angle_deg, axis):
    return trimesh.transformations.rotation_matrix(math.radians(angle_deg), axis)


def unit(v):
    v = np.asarray(v, float)
    return v / np.linalg.norm(v)


def hs(hid, label, insight, pos, normal=None, more=None):
    pos = [round(float(x), 3) for x in pos]
    n = unit(normal if normal is not None else (pos if np.linalg.norm(pos) > 1e-6 else (0, 1, 0)))
    return {"id": hid, "label": label, "insight": insight, "more": more,
            "position": pos, "normal": [round(float(x), 3) for x in n]}


def q(question, options, answer, hotspot):
    return {"question": question, "options": options, "answer": answer, "hotspot": hotspot}


def export(model_id, meshes):
    scene = trimesh.Scene()
    for i, m in enumerate(meshes):
        scene.add_geometry(m, node_name=f"{model_id}_{i}")
    OUT_GLB.mkdir(parents=True, exist_ok=True)
    data = scene.export(file_type="glb")
    (OUT_GLB / f"{model_id}.glb").write_bytes(data)
    return len(data)


MODELS = []


# Provenance (PRD 9.2): every model records where it came from, its licence and its review state.
PROVENANCE = {
    "source": "Original: generated in code by backend/tools/build_models.py (trimesh primitives)",
    "creator": "Team Vidya Vertex (BHASHA AI)",
    "licence": "Project's own work; no third-party assets",
    "attribution": None,
    "modification_rights": "Full (own work)",
    "optimisation": "Low-poly primitives, no textures; glTF binary (.glb) without compression",
    "scientific_review": "Not yet reviewed by a subject teacher",
    "interaction_modes": ["rotate", "zoom", "hotspots", "guided_tour", "discover", "match", "quiz"],
}


def register(meta, meshes):
    size = export(meta["id"], meshes)
    meta["file"] = f"/models/{meta['id']}.glb"
    meta["size_kb"] = round(size / 1024)
    meta["provenance"] = dict(PROVENANCE)
    MODELS.append(meta)


# ---------------------------------------------------------------- 1. carbon atom
def carbon_atom():
    meshes = []
    rng = np.random.default_rng(6)
    pts = [unit(rng.normal(size=3)) * 0.12 for _ in range(12)]
    pts[0] = np.zeros(3)
    for i, p in enumerate(pts):
        meshes.append(sphere(p, 0.075, "#e5484d" if i % 2 == 0 else "#9ca3af", rough=0.4))
    meshes.append(ring(0.55, 0.006, "#7dd3fc", normal=(0.2, 1, 0.1), alpha=0.8))
    meshes.append(ring(0.95, 0.006, "#7dd3fc", normal=(-0.35, 1, 0.25), alpha=0.8))

    def on_ring(radius, normal, ang):
        n = unit(normal)
        a = unit(np.cross(n, [1, 0, 0]))
        b = np.cross(n, a)
        return radius * (math.cos(ang) * a + math.sin(ang) * b)

    e1 = [on_ring(0.55, (0.2, 1, 0.1), a) for a in (0.3, 0.3 + math.pi)]
    e2 = [on_ring(0.95, (-0.35, 1, 0.25), a) for a in (0.9, 0.9 + math.pi / 2, 0.9 + math.pi, 0.9 + 3 * math.pi / 2)]
    for p in e1 + e2:
        meshes.append(sphere(p, 0.05, "#3b82f6", rough=0.3, emissive="#1d4ed8"))
    proton = pts[2]
    neutron = pts[1]
    register({
        "id": "carbon-atom", "title": "Carbon atom", "subject": "Chemistry", "classes": [8, 9, 10],
        "keywords": ["atom", "atomic structure", "structure of atom", "carbon", "proton", "neutron", "electron",
                     "shell", "orbit", "bohr", "valence", "valency", "nucleus", "atomic number"],
        "summary": "Six protons, six neutrons and six electrons arranged in two shells.",
        "note": "Bohr model: a simplified picture. The nucleus is drawn far bigger than it really is.",
        "hotspots": [
            hs("nucleus", "Nucleus", "The tiny, heavy centre of the atom. Almost all its mass is here.", (0, 0.2, 0),
               more="A real nucleus is about 100,000 times smaller than the atom. We drew it bigger so you can see it."),
            hs("proton", "Proton (red)", "Positive charge. Carbon has 6 protons, and that is what makes it carbon.",
               proton + unit(proton) * 0.08, more="The number of protons is the atomic number. For carbon, Z = 6."),
            hs("neutron", "Neutron (grey)", "No charge. Neutrons add mass to the nucleus.",
               neutron + unit(neutron) * 0.08, more="Most carbon atoms have 6 neutrons, so the mass number is 12 (carbon-12)."),
            hs("shell1", "First shell (K)", "Holds at most 2 electrons. Carbon's first shell is full.", e1[0] * 1.08,
               more="A shell n can hold at most 2n² electrons: 2 in K, 8 in L."),
            hs("valence", "Outer shell (L)", "4 electrons here. Carbon shares them to make 4 bonds.", e2[1] * 1.06,
               more="Electrons in the outer shell are valence electrons. The valency of carbon is 4."),
            hs("electron", "Electron (blue)", "Negative charge. 6 electrons balance 6 protons, so the atom has no overall charge.",
               e2[2] * 1.06),
        ],
        "questions": [
            q("How many protons does a carbon atom have?", ["4", "6", "12"], 1, "proton"),
            q("How many electrons can the first shell hold?", ["2", "4", "8"], 0, "shell1"),
            q("Why does carbon usually make 4 bonds?", ["It has 4 electrons in its outer shell", "It has 4 neutrons", "It has 4 shells"], 0, "valence"),
        ],
    }, meshes)


# ---------------------------------------------------------------- 2. water molecule
def water():
    meshes = []
    O = np.array([0, 0.15, 0])
    half = math.radians(104.5 / 2)
    L = 0.62
    H1 = O + L * np.array([math.sin(half), -math.cos(half), 0])
    H2 = O + L * np.array([-math.sin(half), -math.cos(half), 0])
    meshes += [sphere(O, 0.3, "#ef4444", rough=0.35), sphere(H1, 0.19, "#f8fafc", rough=0.35),
               sphere(H2, 0.19, "#f8fafc", rough=0.35), rod(O, H1, 0.055, "#cbd5e1"), rod(O, H2, 0.055, "#cbd5e1")]
    for s in (1, -1):
        d = unit([0, 0.62, 0.78 * s])
        rot = trimesh.geometry.align_vectors([0, 0, 1], d)
        meshes.append(ellipsoid(O + d * 0.42, (0.12, 0.12, 0.2), "#a78bfa", alpha=0.45, rot=rot))
    # angle arc
    arc = [O + 0.32 * np.array([math.sin(t), -math.cos(t), 0]) for t in np.linspace(-half, half, 24)]
    for a, b in zip(arc[:-1], arc[1:]):
        meshes.append(rod(a, b, 0.012, "#facc15", sections=8))
    register({
        "id": "water-molecule", "title": "Water molecule (H₂O)", "subject": "Chemistry", "classes": [7, 8, 9, 10, 11],
        "keywords": ["water", "h2o", "molecule", "covalent bond", "polar", "bond angle", "lone pair", "chemical bonding",
                     "shape of molecules", "vsepr"],
        "summary": "One oxygen atom sharing electrons with two hydrogen atoms, in a bent shape.",
        "note": None,
        "hotspots": [
            hs("oxygen", "Oxygen atom", "Pulls the shared electrons towards itself, so this end is slightly negative (δ−).",
               O + np.array([0, 0.3, 0]), more="Oxygen is more electronegative than hydrogen."),
            hs("hydrogen", "Hydrogen atom", "This end is slightly positive (δ+).", H1 + np.array([0.19, 0, 0]), normal=(1, -0.3, 0)),
            hs("bond", "Covalent bond", "A pair of electrons shared between oxygen and hydrogen.",
               (O + H2) / 2 + np.array([0, 0, 0.06]), normal=(0, 0, 1)),
            hs("angle", "Bond angle: 104.5°", "The molecule is bent, not a straight line.",
               O + np.array([0, -0.32, 0.02]), normal=(0, 0, 1)),
            hs("lonepair", "Lone pairs (purple)", "Two pairs of unshared electrons on oxygen. They push the hydrogens closer together.",
               O + unit([0, 0.62, 0.78]) * 0.62, more="Lone pairs repel more strongly than bonds, so the angle is less than 109.5°."),
        ],
        "questions": [
            q("What shape is a water molecule?", ["Straight line", "Bent", "Square"], 1, "angle"),
            q("Which end of the molecule is slightly negative?", ["The oxygen end", "The hydrogen end", "Neither"], 0, "oxygen"),
            q("What is shared in a covalent bond?", ["A pair of electrons", "Protons", "Neutrons"], 0, "bond"),
        ],
    }, meshes)


# ---------------------------------------------------------------- 3. methane
def methane():
    meshes = []
    C = np.zeros(3)
    dirs = [unit(v) for v in ([1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1])]
    rot = trimesh.geometry.align_vectors(dirs[0], [0, 1, 0])[:3, :3]
    dirs = [rot @ d for d in dirs]
    meshes.append(sphere(C, 0.27, "#374151", rough=0.4))
    Hs = []
    for d in dirs:
        H = C + 0.72 * d
        Hs.append(H)
        meshes += [sphere(H, 0.18, "#f8fafc", rough=0.35), rod(C, H, 0.05, "#cbd5e1")]
    for i in range(4):
        for j in range(i + 1, 4):
            meshes.append(rod(Hs[i], Hs[j], 0.008, "#38bdf8", alpha=0.5, sections=6))
    register({
        "id": "methane", "title": "Methane (CH₄)", "subject": "Chemistry", "classes": [10, 11, 12],
        "keywords": ["methane", "ch4", "carbon compounds", "hydrocarbon", "alkane", "tetrahedral", "covalent bond",
                     "natural gas", "biogas", "shape of molecules", "vsepr"],
        "summary": "One carbon atom bonded to four hydrogen atoms, spread out as far apart as possible.",
        "note": None,
        "hotspots": [
            hs("carbon", "Carbon atom", "Sits in the centre and makes 4 single covalent bonds.", (0, 0, 0.3), normal=(0, 0, 1)),
            hs("hydrogen", "Hydrogen atom", "Each hydrogen shares one electron pair with carbon.", Hs[0] + np.array([0, 0.18, 0])),
            hs("angle", "Bond angle: 109.5°", "The bonds spread out as far apart as they can.",
               C + 0.35 * unit(dirs[1] + dirs[2]), more="Electron pairs repel each other, so they point to the corners of a tetrahedron."),
            hs("shape", "Tetrahedron (blue outline)", "The 4 hydrogens sit at the corners of a triangular pyramid.",
               (Hs[1] + Hs[2] + Hs[3]) / 3 + np.array([0, -0.05, 0])),
            hs("use", "Where you meet it", "Methane is the main gas in natural gas, CNG and biogas.", Hs[3] + 0.2 * dirs[3]),
        ],
        "questions": [
            q("How many bonds does carbon make in methane?", ["2", "3", "4"], 2, "carbon"),
            q("What is the H–C–H bond angle?", ["90°", "109.5°", "180°"], 1, "angle"),
            q("What shape is methane?", ["Tetrahedral", "Flat square", "Straight line"], 0, "shape"),
        ],
    }, meshes)


# ---------------------------------------------------------------- 4. DNA
def dna():
    meshes = []
    seq = "ATGCGTACCTGAGCTTAACG"
    pair = {"A": "T", "T": "A", "G": "C", "C": "G"}
    col = {"A": "#22c55e", "T": "#ef4444", "G": "#f59e0b", "C": "#3b82f6"}
    R, rise, offset = 0.5, 0.17, math.radians(150)
    n = len(seq)
    y0 = -rise * (n - 1) / 2
    s1, s2 = [], []
    for i in range(n * 4 - 3):
        t = i / 4
        th = 2 * math.pi * t / 10
        y = y0 + rise * t
        s1.append([R * math.cos(th), y, R * math.sin(th)])
        s2.append([R * math.cos(th + offset), y, R * math.sin(th + offset)])
    for s, c in ((s1, "#a855f7"), (s2, "#ec4899")):
        for a, b in zip(s[:-1], s[1:]):
            meshes.append(rod(a, b, 0.045, c, sections=10, rough=0.4))
        for k in range(0, len(s), 4):
            meshes.append(sphere(s[k], 0.065, "#fbbf24", sub=2))
    at_mid = gc_mid = None
    for i, b in enumerate(seq):
        p1, p2 = np.array(s1[i * 4]), np.array(s2[i * 4])
        mid = (p1 + p2) / 2
        meshes += [rod(p1, mid, 0.035, col[b], sections=10), rod(mid, p2, 0.035, col[pair[b]], sections=10)]
        if b in "AT" and at_mid is None and i > 2:
            at_mid = mid
        if b in "GC" and gc_mid is None and i > 6:
            gc_mid = mid
    top = np.array(s1[-1])
    register({
        "id": "dna", "camera_orbit": "0deg 85deg auto", "title": "DNA double helix", "subject": "Biology", "classes": [10, 11, 12],
        "keywords": ["dna", "double helix", "gene", "genetics", "heredity", "base pair", "adenine", "thymine",
                     "guanine", "cytosine", "nucleotide", "molecular basis of inheritance", "chromosome"],
        "summary": "Two strands twisted like a spiral ladder. The rungs are pairs of bases.",
        "note": "Base colours: A green, T red, G orange, C blue.",
        "hotspots": [
            hs("backbone", "Sugar–phosphate backbone", "The two sides of the ladder, made of sugar and phosphate.",
               np.array(s1[30]) * 1.15, more="The yellow beads mark the phosphate groups."),
            hs("at", "A–T pair", "A always pairs with T. They are held by 2 hydrogen bonds.", at_mid + np.array([0, 0.05, 0.05]),
               normal=(0, 0, 1)),
            hs("gc", "G–C pair", "G always pairs with C. They are held by 3 hydrogen bonds.", gc_mid + np.array([0, 0.05, 0.05]),
               normal=(0, 0, 1)),
            hs("turn", "One full turn", "The helix makes one full twist every 10 base pairs.", top + np.array([0, 0.1, 0]),
               more="One turn is about 3.4 nanometres long."),
            hs("strands", "Two strands", "The strands run in opposite directions, so DNA is 'antiparallel'.",
               np.array(s2[50]) * 1.15),
            hs("code", "The code", "The order of bases stores the instructions for making proteins.",
               np.array([0, y0 - 0.1, 0.55]), normal=(0, 0, 1),
               more="A section of DNA that codes for one protein is called a gene."),
        ],
        "questions": [
            q("Which base pairs with A (adenine)?", ["T (thymine)", "G (guanine)", "C (cytosine)"], 0, "at"),
            q("What are the sides of the DNA ladder made of?", ["Sugar and phosphate", "Bases", "Proteins"], 0, "backbone"),
            q("About how many base pairs make one full turn?", ["4", "10", "100"], 1, "turn"),
        ],
    }, meshes)


# ---------------------------------------------------------------- 5. animal cell
def animal_cell():
    meshes = [sphere((0, 0, 0), 1.0, "#fda4af", alpha=0.22, sub=4, rough=0.3)]
    N = np.array([0.12, 0.08, 0.0])
    meshes += [sphere(N, 0.34, "#7c3aed", alpha=0.55, sub=4), sphere(N + [0.05, 0.05, 0.06], 0.11, "#3b0764", sub=3)]
    mito = [((-0.55, 0.25, 0.2), (1, 0.3, 0.2)), ((0.45, -0.5, 0.25), (0.3, 1, -0.2)),
            ((-0.3, -0.55, -0.3), (1, -0.4, 0.5)), ((0.55, 0.45, -0.3), (0.2, 0.4, 1))]
    for c, ax in mito:
        meshes.append(capsule(c, 0.22, 0.08, "#f97316", axis=ax, rough=0.45))
    golgi_c = np.array([-0.45, -0.1, -0.45])
    for k in range(4):
        meshes.append(ellipsoid(golgi_c + [0, k * 0.055, 0], (0.22 - k * 0.025, 0.018, 0.12), "#14b8a6"))
    # endoplasmic reticulum: curved channels around the nucleus, with ribosome dots
    for k, (r, tilt) in enumerate(((0.46, 10), (0.53, 35), (0.6, -20))):
        arc_pts = [N + r * np.array([math.cos(t), math.sin(math.radians(tilt)) * math.sin(t) * 0.4, math.sin(t)])
                   for t in np.linspace(math.radians(200), math.radians(320), 18)]
        for a, b in zip(arc_pts[:-1], arc_pts[1:]):
            meshes.append(rod(a, b, 0.022, "#f472b6", sections=8))
        for p in arc_pts[::2]:
            meshes.append(sphere(np.array(p) + [0, 0.03, 0], 0.014, "#1f2937", sub=1))
    er_point = N + 0.53 * np.array([math.cos(math.radians(260)), 0, math.sin(math.radians(260))])
    lys = [(0.2, -0.7, -0.35), (-0.7, -0.2, 0.35), (0.7, 0.1, 0.45)]
    for c in lys:
        meshes.append(sphere(c, 0.07, "#84cc16", sub=2))
    register({
        "id": "animal-cell", "title": "Animal cell", "subject": "Biology", "classes": [8, 9],
        "keywords": ["cell", "animal cell", "cell structure", "fundamental unit of life", "organelle", "nucleus",
                     "mitochondria", "golgi", "endoplasmic reticulum", "lysosome", "cell membrane", "cytoplasm"],
        "summary": "The basic unit of life in animals, with its main parts (organelles).",
        "note": "Simplified: real cells have many more organelles, and they are not this tidy.",
        "hotspots": [
            hs("membrane", "Cell membrane", "A thin, flexible boundary. It lets only some substances in and out.",
               (0, 1.0, 0), more="This is called being 'selectively permeable'. Animal cells have no cell wall."),
            hs("cytoplasm", "Cytoplasm", "The jelly-like fluid that fills the cell and holds the organelles.",
               (0.6, -0.15, 0.6)),
            hs("nucleus", "Nucleus", "The control centre. It holds DNA, the cell's instructions.", N + [0.0, 0.34, 0.0]),
            hs("nucleolus", "Nucleolus", "A dense spot inside the nucleus that makes ribosomes.", N + [0.05, 0.05, 0.17],
               normal=(0, 0, 1)),
            hs("mitochondria", "Mitochondria (orange)", "The powerhouse: releases energy from food.", np.array(mito[0][0]) + [0, 0.1, 0],
               more="This process is called cellular respiration. The energy is stored as ATP."),
            hs("er", "Endoplasmic reticulum (pink)", "A network of channels that carries materials around the cell.",
               er_point + [0, 0.05, 0], more="Rough ER has ribosomes (dark dots) on it and helps make proteins."),
            hs("golgi", "Golgi apparatus (teal)", "Packs and sends out materials, like a post office.",
               golgi_c + [0, 0.22, 0]),
            hs("lysosome", "Lysosome (green)", "A small bag of enzymes that breaks down waste.", np.array(lys[1]) + [0, 0.08, 0],
               more="They are sometimes called the 'suicide bags' of the cell."),
        ],
        "questions": [
            q("Which part is called the powerhouse of the cell?", ["Nucleus", "Mitochondria", "Golgi apparatus"], 1, "mitochondria"),
            q("Which part controls the cell and holds its DNA?", ["Nucleus", "Lysosome", "Cytoplasm"], 0, "nucleus"),
            q("What is the outer boundary of an animal cell?", ["Cell wall", "Cell membrane", "Nucleolus"], 1, "membrane"),
        ],
    }, meshes)


# ---------------------------------------------------------------- 6. plant cell
def plant_cell():
    W, H, D = 1.8, 1.1, 1.1
    meshes = [box((0, 0, 0), (W, H, D), "#16a34a", alpha=0.25, rough=0.6),
              box((0, 0, 0), (W - 0.08, H - 0.08, D - 0.08), "#bbf7d0", alpha=0.18, rough=0.3),
              ellipsoid((0.12, 0, 0), (0.62, 0.38, 0.38), "#7dd3fc", alpha=0.5, sub=4, rough=0.2)]
    N = np.array([-0.66, 0.22, 0.2])
    meshes += [sphere(N, 0.18, "#7c3aed", alpha=0.75, sub=3), sphere(N + [0.02, 0.03, 0.05], 0.06, "#3b0764", sub=2)]
    chl = [(-0.6, -0.35, -0.3), (-0.2, 0.43, -0.35), (0.35, 0.43, 0.35), (0.75, -0.3, 0.2),
           (0.75, 0.3, -0.3), (-0.15, -0.43, 0.38), (0.4, -0.43, -0.38), (-0.72, 0.1, -0.38)]
    for c in chl:
        meshes.append(ellipsoid(c, (0.11, 0.05, 0.07), "#15803d", rough=0.5))
        for k in (-1, 0, 1):
            meshes.append(ellipsoid(np.array(c) + [k * 0.045, 0, 0.0], (0.018, 0.04, 0.05), "#166534", sub=1))
    meshes += [capsule((-0.55, -0.3, 0.3), 0.14, 0.05, "#f97316", axis=(1, 0.3, 0)),
               capsule((0.78, 0.05, 0.38), 0.14, 0.05, "#f97316", axis=(0.2, 1, 0))]
    register({
        "id": "plant-cell", "title": "Plant cell", "subject": "Biology", "classes": [8, 9],
        "keywords": ["cell", "plant cell", "cell wall", "chloroplast", "vacuole", "photosynthesis", "chlorophyll",
                     "cell structure", "fundamental unit of life", "organelle"],
        "summary": "A plant cell, with the parts that make it different from an animal cell.",
        "note": "Simplified: real plant cells have many more organelles.",
        "hotspots": [
            hs("wall", "Cell wall", "A stiff outer layer made of cellulose. It gives the cell a fixed shape.",
               (0, H / 2, 0), more="Animal cells do not have a cell wall."),
            hs("membrane", "Cell membrane", "Just inside the wall. It controls what enters and leaves the cell.",
               (W / 2 - 0.05, 0.2, 0), normal=(1, 0, 0)),
            hs("vacuole", "Large central vacuole", "A big store of water and sap. It keeps the cell firm.",
               (0.12, 0.0, 0.38), normal=(0, 0, 1), more="In animal cells, vacuoles are small or absent."),
            hs("chloroplast", "Chloroplast (green)", "Makes food by photosynthesis, using sunlight.",
               np.array(chl[2]) + [0, 0.07, 0], more="Its green pigment, chlorophyll, absorbs light energy."),
            hs("nucleus", "Nucleus", "The control centre, pushed to the side by the big vacuole.", N + [0, 0.18, 0]),
            hs("mitochondria", "Mitochondria (orange)", "Release energy from food, just like in animal cells.", (-0.55, -0.22, 0.3)),
        ],
        "questions": [
            q("Where does photosynthesis happen?", ["Chloroplast", "Vacuole", "Nucleus"], 0, "chloroplast"),
            q("What gives a plant cell its fixed shape?", ["Cell wall", "Cytoplasm", "Mitochondria"], 0, "wall"),
            q("Which part is much larger in plant cells than in animal cells?", ["Vacuole", "Nucleolus", "Lysosome"], 0, "vacuole"),
        ],
    }, meshes)


# ---------------------------------------------------------------- 7. Earth's layers (cut-away)
def earth_shell(r_in, r_out, color, n=72):
    """Sphere shell between r_in and r_out with the +x,+y,+z octant cut away, plus flat cut faces."""
    parts = []
    outer = trimesh.creation.uv_sphere(radius=r_out, count=[n, n])
    keep = ~np.all(outer.triangles_center > 1e-9, axis=1)
    outer.update_faces(keep)
    outer.remove_unreferenced_vertices()
    parts.append(outer)
    # three quarter-annulus faces on the cut planes
    ts = np.linspace(0, math.pi / 2, 24)
    for plane in range(3):
        verts, faces = [], []
        for t in ts:
            a, b = math.cos(t), math.sin(t)
            for r in (r_in, r_out):
                p = [0.0, 0.0, 0.0]
                axes = [i for i in range(3) if i != plane]
                p[axes[0]], p[axes[1]] = r * a, r * b
                verts.append(p)
        for i in range(len(ts) - 1):
            v = 2 * i
            faces += [[v, v + 1, v + 3], [v, v + 3, v + 2]]
        parts.append(trimesh.Trimesh(vertices=verts, faces=faces))
    m = trimesh.util.concatenate(parts)
    m = _paint(m, color, rough=0.75)
    m.visual.material.doubleSided = True
    return m


def earth_layers():
    # Real radii (km): inner core 1,220; outer core 3,480; Earth 6,371. Crust drawn thicker than real.
    E = 6371
    r_ic, r_oc, r_mantle = 1220 / E, 3480 / E, 0.94
    meshes = [earth_shell(0.0, r_ic, "#fde047"), earth_shell(r_ic, r_oc, "#f97316"),
              earth_shell(r_oc, r_mantle, "#b91c1c"), earth_shell(r_mantle, 1.0, "#8b6b4a")]
    # ocean and land on the outside so it reads as a planet (cut-away octant left open)
    def surface(radius, mask_fn, color):
        sph = trimesh.creation.uv_sphere(radius=radius, count=[96, 96])
        c = sph.triangles_center
        keep = ~np.all(c > 1e-9, axis=1) & mask_fn(c)
        sph.update_faces(keep)
        sph.remove_unreferenced_vertices()
        return _paint(sph, color, rough=0.7)
    meshes.append(surface(1.004, lambda c: np.ones(len(c), bool), "#1d4ed8"))
    land_fn = lambda c: (np.sin(c[:, 0] * 4.1 + 1.2) + np.cos(c[:, 2] * 3.3) + np.sin(c[:, 1] * 2.7 + 0.5)) > 0.55
    meshes.append(surface(1.008, land_fn, "#16a34a"))
    d = unit([1, 1, 1])
    register({
        "id": "earth-layers", "camera_orbit": "40deg 60deg auto", "title": "Layers of the Earth", "subject": "Geography / Science", "classes": [6, 7, 8, 9],
        "keywords": ["earth", "interior of the earth", "inside our earth", "layers", "crust", "mantle", "core",
                     "inner core", "outer core", "earthquake", "volcano", "magnetic field"],
        "summary": "A cut-away Earth showing the crust, mantle, outer core and inner core.",
        "note": "Layer sizes are to scale, except the crust, which is drawn much thicker so you can see it.",
        "hotspots": [
            hs("crust", "Crust", "The thin, rocky outer layer we live on.", [0.97 * 0.7071, 0.97 * 0.7071, 0.0], normal=(0, 0, 1),
               more="It is only about 5 km thick under oceans and about 35 km under continents."),
            hs("mantle", "Mantle", "Very hot rock that moves extremely slowly. It goes down to about 2,900 km.",
               [0.7071*0.77, 0.7071*0.77, 0.0], normal=(0, 0, 1),
               more="Slow movement in the mantle helps move the plates that cause earthquakes."),
            hs("outer", "Outer core", "Liquid iron and nickel. Its movement creates Earth's magnetic field.",
               [0.7071*0.37, 0.7071*0.37, 0.0], normal=(0, 0, 1)),
            hs("inner", "Inner core", "A solid ball of iron and nickel, about as hot as the Sun's surface.",
               [0.7071*0.1, 0.7071*0.1, 0.0], normal=(0, 0, 1),
               more="It stays solid because the pressure there is enormous."),
            hs("depth", "Distance to the centre", "About 6,371 km from the surface to the centre.", [0.97 * 0.7071, 0.0, 0.97 * 0.7071],
               normal=(0.7, 0.2, 0.7)),
        ],
        "questions": [
            q("Which layer is liquid?", ["Outer core", "Inner core", "Crust"], 0, "outer"),
            q("Which is the thinnest layer?", ["Crust", "Mantle", "Outer core"], 0, "crust"),
            q("What is the core mostly made of?", ["Iron and nickel", "Granite", "Water"], 0, "inner"),
        ],
    }, meshes)


# ---------------------------------------------------------------- 8. solar system
def solar_system():
    planets = [  # name, orbit radius (drawn), size (drawn), colour, angle
        ("Mercury", 1.5, 0.11, "#a8a29e", 200), ("Venus", 2.0, 0.17, "#fbbf24", 250), ("Earth", 2.55, 0.18, "#3b82f6", 300),
        ("Mars", 3.1, 0.14, "#dc2626", 20), ("Jupiter", 4.0, 0.45, "#d6a77a", 70), ("Saturn", 4.95, 0.38, "#facc15", 150),
        ("Uranus", 5.75, 0.27, "#67e8f9", 220), ("Neptune", 6.5, 0.26, "#2563eb", 340),
    ]
    meshes = [sphere((0, 0, 0), 0.8, "#f59e0b", sub=4, rough=0.9, emissive="#f59e0b")]
    pos = {}
    for name, R, r, c, ang in planets:
        meshes.append(ring(R, 0.006, "#94a3b8", alpha=0.6))
        p = np.array([R * math.cos(math.radians(ang)), 0, R * math.sin(math.radians(ang))])
        pos[name] = (p, r)
        meshes.append(sphere(p, r, c, sub=3, rough=0.6))
        if name == "Earth":
            meshes.append(sphere(p + [0.3, 0.05, 0], 0.05, "#d4d4d8", sub=2))
    sp, sr = pos["Saturn"]
    meshes.append(ring(sr * 1.7, sr * 0.28, "#e7d3a1", normal=(0.25, 1, 0.1), center=sp, alpha=0.85))
    up = np.array([0, 1, 0])

    def top(name):
        p, r = pos[name]
        return p + up * r

    register({
        "id": "solar-system", "camera_orbit": "0deg 62deg auto", "title": "The Solar System", "subject": "Science / Geography", "classes": [6, 7, 8],
        "keywords": ["solar system", "planets", "sun", "earth", "mars", "jupiter", "saturn", "mercury", "venus",
                     "uranus", "neptune", "orbit", "stars and the solar system", "the earth in the solar system"],
        "summary": "The Sun and the eight planets moving around it.",
        "note": "Sizes and distances are not to scale. The real solar system is far too big to fit on a screen.",
        "hotspots": [
            hs("sun", "Sun", "A star. Its gravity keeps all the planets moving in their orbits.", (0, 0.8, 0)),
            hs("mercury", "Mercury", "Closest to the Sun and the smallest planet.", top("Mercury")),
            hs("venus", "Venus", "The hottest planet, because its thick clouds trap heat.", top("Venus")),
            hs("earth", "Earth", "The only planet known to have life. The small grey ball is the Moon.", top("Earth")),
            hs("mars", "Mars", "The red planet. Iron oxide (rust) in its soil makes it look red.", top("Mars")),
            hs("jupiter", "Jupiter", "The largest planet. More than 1,000 Earths could fit inside it.", top("Jupiter")),
            hs("saturn", "Saturn", "Famous for its bright rings, made of pieces of ice and rock.", top("Saturn")),
            hs("uranus", "Uranus", "It spins tipped over on its side.", top("Uranus")),
            hs("neptune", "Neptune", "The farthest planet from the Sun, with very strong winds.", top("Neptune")),
        ],
        "questions": [
            q("Which is the largest planet?", ["Earth", "Jupiter", "Neptune"], 1, "jupiter"),
            q("What is the Sun?", ["A planet", "A star", "A moon"], 1, "sun"),
            q("Which planet is closest to the Sun?", ["Mercury", "Venus", "Mars"], 0, "mercury"),
        ],
    }, meshes)


def main():
    for build in (carbon_atom, water, methane, dna, animal_cell, plant_cell, earth_layers, solar_system):
        build()
    OUT_JSON.parent.mkdir(parents=True, exist_ok=True)
    OUT_JSON.write_text(json.dumps({
        "_comment": "Generated by backend/tools/build_models.py. Edit the script, not this file.",
        "models": MODELS,
    }, ensure_ascii=False, indent=1), encoding="utf-8")
    for m in MODELS:
        print(f"{m['id']:16} {m['size_kb']:5} KB  {len(m['hotspots'])} hotspots")


if __name__ == "__main__":
    main()
