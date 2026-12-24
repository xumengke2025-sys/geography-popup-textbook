"""Build the metric reference assembly used to verify the common workshop."""
from pathlib import Path
from math import pi
import sys

import bpy
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).parent))
from fieldbook_workshop import MetricWorkshop, ROOT

bpy.ops.wm.read_factory_settings(use_empty=True)
w = MetricWorkshop()
w.root.name = 'WorkshopStandard'
base = w.walnut_base(.149,.090,.010)
floor = .010*.38
x, y, z = -.013, .001, .031
module = .0015
thickness = .004
pinion, wheel = 16, 32
spacing = module*(pinion+wheel)/2
secondary = x-spacing
for ax in (x, secondary):
    w.cylinder('Spindle foot', (ax,y,floor+.0015),.009,.003,w.brass)
    w.cylinder('Spindle bush', (ax,y,(floor+.003+.020)/2),.0053,.020-floor-.003,w.brass)
    w.cylinder('Upright spindle',(ax,y,(.049+floor)/2),.0025,.049-floor,w.steel)
pair = [w.gear('SpurPinion',module,pinion,.00255,thickness),
        w.gear('SpurWheel',module,wheel,.00255,thickness)]
for gear,ax in zip(pair,(x,secondary)):
    gear.location = (ax,y,.046)
pair[1].rotation_euler.z = pi/wheel
assert abs((pair[0].location-pair[1].location).length-sum(g['pitchRadius'] for g in pair))<.0001
h,v = w.bevel_pair('Bevel',.00125,18,18,.0027,.004)
for gear in (h,v):
    gear.location = (x,y,z)
assert (h.location-v.location).length < 1e-8
shaft_radius = .0026
for bx in (.013,.047):
    bearing = w.create_pillow_block_bearing(shaft_radius)
    bearing.location = (bx,y,z)
    top = z-bearing['seatBelowAxis']
    plinth = w.block('Bearing plinth',(bx,y,(top+floor)/2),(.013,.027,top-floor),w.wood)
    w.grain_uv(plinth,False)
    assert abs(bearing.location.z-z)<1e-8 and bearing['boreRadius']>shaft_radius
lo, hi = x+.004, .065
w.cylinder('Horizontal shaft',((lo+hi)/2,y,z),shaft_radius,hi-lo,w.steel,axis='X')
w.block('Crank cheek',(.0645,y,z-.006),(.003,.005,.016),w.brass)
w.cylinder('Hand crank grip',(.070,y,z-.012),.0035,.012,w.wood,axis='X')
w.plaque('MOD. 1.5    16 : 32',(0,-.0398,.01076),.060,.008)
dest=Path(sys.argv[sys.argv.index('--')+1]) if '--' in sys.argv else ROOT/'public/instruments/workshop-standard.glb'
w.export_glb(dest)

