import { Box3, BoxGeometry, Group, Mesh, MeshStandardMaterial, Plane, ShaderLib, Vector3, type Material, type WebGLRenderer } from 'three';
import { describe, expect, it, vi } from 'vitest';
import { attachClothFlutter, attachFoliageSway, bindSpiritLampLights, CutawayClipPlane, FlowRibbonMesh, SpiritLampFlame, VapourPlume, VfxDisposables } from '../src/textbook-museum-vfx';
import { INSTRUMENT_LIGHT_LAYER } from '../src/textbook-solid-materials';

vi.mock('../src/reference/engine.js', async () => ({ THREE: await import('three') }));

function compile(material: Material) {
  const shader = { ...ShaderLib.standard, uniforms: { ...ShaderLib.standard.uniforms } };
  material.onBeforeCompile(shader as Parameters<Material['onBeforeCompile']>[0], {} as WebGLRenderer);
  return shader;
}

describe('museum VFX', () => {
  it('builds a tapered UV ribbon at the glass sorting boundary and freezes its scroll', () => {
    const ribbon = new FlowRibbonMesh([new Vector3(), new Vector3(.03, .01, .01), new Vector3(.04, .03, -.02)]);
    const { position, uv } = ribbon.geometry.attributes;
    expect(position.count).toBe(130);
    expect(uv.getX(uv.count - 1)).toBe(1);
    expect(position.getX(0)).toBe(position.getX(1));
    expect(ribbon.renderOrder).toBe(1);
    expect(ribbon.material.depthWrite).toBe(false);
    ribbon.setReveal(.4);
    ribbon.tick(.2);
    expect(ribbon.material.uniforms.uTime.value).toBe(.2);
    ribbon.tick(.2, true);
    expect(ribbon.material.uniforms.uTime.value).toBe(0);
    expect(ribbon.material.uniforms.uReveal.value).toBe(.4);
    ribbon.dispose();
  });

  it('integrates texture travel when a current changes speed or reverses', () => {
    const ribbon = new FlowRibbonMesh([new Vector3(), new Vector3(.03, 0, 0)], { speed: .8 });
    const travel = ribbon.material.uniforms.uTravel;
    ribbon.tick(.25);
    expect(travel.value).toBeCloseTo(.2);
    ribbon.setSpeed(-.4);
    expect(travel.value).toBeCloseTo(.2);
    ribbon.tick(.25);
    expect(travel.value).toBeCloseTo(.1);
    ribbon.tick(.25, true);
    expect(travel.value).toBe(0);
    ribbon.tick(0);
    expect(travel.value).toBeCloseTo(.1);
    ribbon.dispose();
  });

  it('drives offline billboard particles from synthetic seeds and a movable emitter', () => {
    const plume = new VapourPlume({ count: 22 });
    const origin = new Vector3(.02, .01, .03);
    plume.setEmitOrigin(origin);
    plume.setIntensity(2);
    expect(plume.count).toBe(22);
    expect(plume.geometry.getAttribute('aPuff').count).toBe(22);
    expect(plume.material.uniforms.uIntensity.value).toBe(1);
    expect(plume.material.uniforms.uOrigin.value.equals(origin)).toBe(true);
    expect(Object.values(plume.material.uniforms).some(({ value }) => value?.isTexture)).toBe(false);
    const scene = new Group().add(plume);
    const disposed = vi.fn();
    plume.addEventListener('dispose', disposed);
    plume.dispose();
    expect(scene.children).toHaveLength(0);
    expect(disposed).toHaveBeenCalledOnce();
  });

  it('frames a descending plume from its emitter and shader radius in metres', () => {
    const plume = new VapourPlume({ height: -.018, size: .004, spread: .005 });
    plume.setEmitOrigin(new Vector3(.03, .05, -.01));
    const bounds = new Box3().setFromObject(new Group().add(plume));
    const size = bounds.getSize(new Vector3());
    expect(size.x).toBeLessThan(.03);
    expect(size.y).toBeLessThan(.04);
    expect(bounds.containsPoint(new Vector3(.03, .032, -.01))).toBe(true);
    expect(bounds.getCenter(new Vector3()).y).toBeCloseTo(.041, 6);
    plume.dispose();
  });

  it('updates a runoff path in place, including its bounds and unchanged UV buffer', () => {
    const ribbon = new FlowRibbonMesh([new Vector3(0, 0, 0), new Vector3(.05, .02, 0)]);
    const { position, uv } = ribbon.geometry.attributes;
    expect(new Box3().setFromObject(ribbon).min.x).toBeCloseTo(0, 7);
    ribbon.setPoints([new Vector3(.02, .025, 0), new Vector3(.03, .03, .01), new Vector3(.05, .02, -.01)]);
    expect(ribbon.geometry.attributes.position).toBe(position);
    expect(ribbon.geometry.attributes.uv).toBe(uv);
    expect(new Box3().setFromObject(ribbon).min.x).toBeGreaterThan(.016);
    expect(position.getY(0)).toBeCloseTo(.025, 7);
    ribbon.dispose();
  });

  it('keeps wind attachments local, pins their bases and restores colour and shadow materials', () => {
    const shared = new MeshStandardMaterial();
    const cloth = new Mesh(new BoxGeometry(.04, .015, .001), shared);
    const foliage = new Mesh(new BoxGeometry(.015, .05, .013), shared);
    cloth.castShadow = true;
    const effects = new VfxDisposables();
    const flag = effects.add(attachClothFlutter(cloth, 'x'));
    const crown = effects.add(attachFoliageSway(foliage));
    const flagShader = compile(cloth.material), crownShader = compile(foliage.material);
    expect(flagShader.uniforms.uMuseumWindPin.value.x).toBeCloseTo(-.02);
    expect(crownShader.uniforms.uMuseumWindPin.value.x).toBeCloseTo(-.025);
    expect(compile(cloth.customDepthMaterial!).uniforms.uMuseumWind).toBe(flagShader.uniforms.uMuseumWind);
    flag.setWindStrength(.4);
    expect(flag.tick(.016)).toBe(true);
    expect(flagShader.uniforms.uMuseumWind.value).toBe(.4);
    expect(crown.tick(.016)).toBe(false);
    expect(flag.tick(.016, true)).toBe(true);
    expect(flagShader.uniforms.uMuseumWind.value).toBe(0);
    expect(flag.tick(.016, true)).toBe(false);
    effects.dispose();
    expect(cloth.material).toBe(shared);
    expect(foliage.material).toBe(shared);
    expect(cloth.customDepthMaterial).toBeUndefined();
  });

  it('uses the warm point source only in the exhibit receiver materials', () => {
    const shared = new MeshStandardMaterial(), geometry = new BoxGeometry();
    const instrument = new Mesh(geometry, shared), page = new Mesh(geometry, shared);
    const flame = new SpiritLampFlame({ unitsPerMetre: 800 });
    const group = new Group().add(instrument, flame);
    flame.position.set(9, 4, 3);
    const binding = bindSpiritLampLights(group, [flame]);
    flame.tick(0, true);
    binding.update();
    expect(flame.light.layers.mask).toBe(1 << INSTRUMENT_LIGHT_LAYER);
    expect(flame.light.distance).toBeCloseTo(.14 * 800);
    const light = compile(instrument.material).uniforms.uMuseumLamps.value[0];
    expect(light.x).toBe(9);
    expect(light.w).toBeGreaterThan(0);
    expect(compile(page.material).uniforms.uMuseumLamps).toBeUndefined();
    binding.dispose();
    expect(instrument.material).toBe(shared);
    flame.dispose();
  });

  it('moves the cut plane with the frame and restores pre-existing clipping and shadow flags', () => {
    const material = new MeshStandardMaterial();
    const already = new Plane(new Vector3(0, 0, 1), 1);
    material.clippingPlanes = [already];
    const specimen = new Mesh(new BoxGeometry(), material);
    const frame = new Group().add(specimen);
    const cutting = new CutawayClipPlane(specimen, new Plane(new Vector3(1, 0, 0), 0), frame);
    frame.position.x = 3;
    cutting.update();
    expect(specimen.material.clippingPlanes?.[1].distanceToPoint(new Vector3(3, 0, 0))).toBeCloseTo(0);
    expect(specimen.material.clipShadows).toBe(true);
    cutting.setEnabled(false);
    expect(specimen.material.clippingPlanes).toHaveLength(1);
    expect(specimen.material.clipShadows).toBe(false);
    cutting.dispose();
    expect(specimen.material).toBe(material);
  });
});
