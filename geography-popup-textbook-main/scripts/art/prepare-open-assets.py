"""Preprocess cached open-source textures inside Blender 4.5 (using numpy & bpy.data.images).

Outputs:
1. public/desk/leather_{nor_gl,rough,ao}_1k.jpg   (1024x1024 leather desk pad maps)
2. work/open-assets/planets-1k/*.{jpg,png}         (1024x512 crisp equirectangular maps for GLB)
3. public/instruments/water-normal.png             (1024x1024 seamless multi-directional capillary wave normal map)
4. public/instruments/foam-noise.png               (1024x1024 seamless fBm/cellular foam noise)
"""
from pathlib import Path
import sys

import bpy
import numpy as np

ROOT = Path(__file__).resolve().parents[2]
CACHE = ROOT / 'work/open-assets'
DESK = ROOT / 'public/desk'
INST = ROOT / 'public/instruments'
PLANETS_1K = CACHE / 'planets-1k'


def save_image(name, arr_rgba, out_path, fmt='PNG', quality=90, colorspace='Non-Color'):
    out_path.parent.mkdir(parents=True, exist_ok=True)
    h, w, _ = arr_rgba.shape
    img = bpy.data.images.new(name, width=w, height=h, alpha=True, float_buffer=False)
    img.colorspace_settings.name = colorspace
    # Blender expects bottom-to-top flattened RGBA float32
    flipped = np.ascontiguousarray(arr_rgba[::-1, :, :], dtype=np.float32)
    img.pixels.foreach_set(flipped.ravel())
    scene = bpy.context.scene
    settings = scene.render.image_settings
    settings.file_format = fmt
    settings.color_mode = 'RGBA' if fmt == 'PNG' else 'RGB'
    settings.color_depth = '8'
    if fmt == 'JPEG':
        settings.quality = quality
    img.save_render(str(out_path), scene=scene)
    bpy.data.images.remove(img)


def resize_and_save(src_path, out_path, width, height, fmt='JPEG', quality=88, colorspace='sRGB', keep_alpha=False):
    out_path.parent.mkdir(parents=True, exist_ok=True)
    img = bpy.data.images.load(str(src_path), check_existing=False)
    img.colorspace_settings.name = colorspace
    img.scale(width, height)
    scene = bpy.context.scene
    settings = scene.render.image_settings
    settings.file_format = fmt
    settings.color_mode = 'RGBA' if (fmt == 'PNG' and keep_alpha) else 'RGB'
    settings.color_depth = '8'
    if fmt == 'JPEG':
        settings.quality = quality
    img.save_render(str(out_path), scene=scene)
    bpy.data.images.remove(img)


def prepare_desk_leather():
    src = CACHE / 'textures/brown_leather'
    mapping = [
        ('brown_leather_nor_gl_2k.jpg', 'leather_nor_gl_1k.jpg'),
        ('brown_leather_rough_2k.jpg', 'leather_rough_1k.jpg'),
        ('brown_leather_ao_2k.jpg', 'leather_ao_1k.jpg'),
    ]
    for src_name, dst_name in mapping:
        p = src / src_name
        if not p.is_file():
            raise FileNotFoundError(f'Missing {p}. Run fetch-open-assets.mjs first.')
        resize_and_save(p, DESK / dst_name, 1024, 1024, fmt='JPEG', quality=88, colorspace='Non-Color')
        print(f'[DESK] -> {DESK / dst_name}')


def prepare_planets():
    src = CACHE / 'planets'
    PLANETS_1K.mkdir(parents=True, exist_ok=True)
    for f in sorted(src.glob('*')):
        if f.name == 'saturn_ring_alpha.png':
            resize_and_save(f, PLANETS_1K / 'saturn_ring_alpha.png', 1024, 256, fmt='PNG', colorspace='sRGB', keep_alpha=True)
        elif f.suffix.lower() in ('.jpg', '.jpeg', '.png'):
            resize_and_save(f, PLANETS_1K / f.name, 1024, 512, fmt='JPEG', quality=86, colorspace='sRGB')
        print(f'[PLANET-1K] -> {PLANETS_1K / f.name}')


def synthesize_water_maps():
    """Generate seamless periodic ocean ripple normal & foam textures via 2D FFT spectral synthesis."""
    size = 1024
    rng = np.random.default_rng(1815)

    # 1. Realistic multi-directional gravity-capillary wave heightfield (seamless by construction via FFT)
    kx = np.fft.fftfreq(size, d=1.0 / size)
    ky = np.fft.fftfreq(size, d=1.0 / size)
    KX, KY = np.meshgrid(kx, ky)
    K = np.hypot(KX, KY)

    # Band-pass energy spectrum emphasizing delicate tank ripples + mid swells (cycles 4..96 per tile)
    spectrum = np.zeros((size, size), dtype=np.complex128)
    mask = (K >= 3.0) & (K <= 110.0)
    theta = np.arctan2(KY, KX)
    # Directional wind bias + cross-swells reflected off tank walls
    dir_weight = 0.45 + 0.55 * (np.cos(theta - 0.55) ** 2) + 0.25 * (np.cos(theta + 0.85) ** 2)
    amp = np.zeros_like(K)
    amp[mask] = (K[mask] ** -1.65) * np.exp(-((3.5 / K[mask]) ** 2)) * np.exp(-((K[mask] / 62.0) ** 2)) * dir_weight[mask]
    phase = rng.uniform(0.0, 2.0 * np.pi, size=(size, size))
    gauss = rng.normal(0.0, 1.0, size=(size, size))
    spectrum = amp * gauss * (np.cos(phase) + 1j * np.sin(phase))
    height = np.fft.ifft2(spectrum).real
    height = (height - height.mean()) / max(1e-9, height.std())

    # Periodic central differences for tangent-space OpenGL normal map (Y-up = green up)
    strength = 0.42
    dh_dx = (np.roll(height, -1, axis=1) - np.roll(height, 1, axis=1)) * 0.5 * strength
    dh_dy = (np.roll(height, -1, axis=0) - np.roll(height, 1, axis=0)) * 0.5 * strength
    nx = -dh_dx
    ny = dh_dy
    nz = np.ones_like(height)
    norm = np.sqrt(nx * nx + ny * ny + nz * nz)
    rgba_n = np.zeros((size, size, 4), dtype=np.float32)
    rgba_n[..., 0] = 0.5 + 0.5 * (nx / norm)
    rgba_n[..., 1] = 0.5 + 0.5 * (ny / norm)
    rgba_n[..., 2] = 0.5 + 0.5 * (nz / norm)
    rgba_n[..., 3] = 1.0
    save_image('water_normal', rgba_n, INST / 'water-normal.png', fmt='PNG', colorspace='Non-Color')
    print(f'[WATER] -> {INST / "water-normal.png"}')

    # 2. Seamless lacy shoreline foam noise (multi-octave ridge + cellular-like thresholding)
    f_amp = np.zeros_like(K)
    f_mask = (K >= 6.0) & (K <= 160.0)
    f_amp[f_mask] = (K[f_mask] ** -1.15) * np.exp(-((K[f_mask] / 95.0) ** 2))
    f_phase = rng.uniform(0.0, 2.0 * np.pi, size=(size, size))
    f_spec = f_amp * rng.normal(0.0, 1.0, size=(size, size)) * (np.cos(f_phase) + 1j * np.sin(f_phase))
    fbm = np.fft.ifft2(f_spec).real
    fbm = (fbm - fbm.mean()) / max(1e-9, fbm.std())
    # Fine lace ridges + bubbles
    f_amp2 = np.zeros_like(K)
    f_mask2 = (K >= 22.0) & (K <= 240.0)
    f_amp2[f_mask2] = K[f_mask2] ** -1.0
    f_spec2 = f_amp2 * rng.normal(0.0, 1.0, size=(size, size)) * np.exp(1j * rng.uniform(0, 2 * np.pi, (size, size)))
    fine = np.fft.ifft2(f_spec2).real
    fine = (fine - fine.mean()) / max(1e-9, fine.std())
    lacy = np.clip(0.5 + 0.28 * fbm + 0.18 * (1.0 - np.abs(fine) * 1.4), 0.0, 1.0)
    rgba_f = np.zeros((size, size, 4), dtype=np.float32)
    rgba_f[..., 0] = lacy
    rgba_f[..., 1] = np.clip(0.5 + 0.35 * fine, 0.0, 1.0)
    rgba_f[..., 2] = np.clip(0.5 + 0.35 * fbm, 0.0, 1.0)
    rgba_f[..., 3] = 1.0
    save_image('foam_noise', rgba_f, INST / 'foam-noise.png', fmt='PNG', colorspace='Non-Color')
    print(f'[FOAM] -> {INST / "foam-noise.png"}')


if __name__ == '__main__':
    bpy.ops.wm.read_factory_settings(use_empty=True)
    prepare_desk_leather()
    prepare_planets()
    synthesize_water_maps()
    print('Open assets preprocessed cleanly.')
