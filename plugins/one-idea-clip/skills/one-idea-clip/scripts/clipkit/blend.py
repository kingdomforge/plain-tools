"""The only place that draws the 3D picture: builds the parts in Blender, moves
them as pose(f) says and renders. Lights and colours are set here."""
import math
import os
import time

import bpy

from . import checks, for_blender, geo, place

SAMPLES = 64


def linear(hexa):
    c = [int(hexa[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return [v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in c] + [1.0]


def material(part):
    m = bpy.data.materials.new('m_' + part.name)
    m.use_nodes = True
    p = m.node_tree.nodes['Principled BSDF']
    for socket, value in (('Base Color', linear(part.colour)), ('Roughness', part.rough),
                          ('Specular IOR Level', 0.35), ('Emission Color', linear(part.colour)),
                          ('Emission Strength', part.glow)):
        p.inputs[socket].default_value = value
    return m


def make_object(part):
    me = bpy.data.meshes.new(part.name)
    shape = part.shape.finer() if part.shape.finer else part.shape
    me.from_pydata(shape.verts, [], shape.faces)
    for polygon in me.polygons:
        polygon.use_smooth = True
    me.set_sharp_from_angle(angle=math.radians(40))
    me.materials.append(material(part))
    obj = bpy.data.objects.new(part.name, me)
    bpy.context.scene.collection.objects.link(obj)
    return obj


def place_object(obj, t):
    obj.location, obj.rotation_euler, obj.scale = t[:3]
    if len(t) > 3:                                  # a line that bends: new places for its points
        obj.data.vertices.foreach_set('co', [v for point in t[3] for v in point])
        obj.data.update()


def sun(name, colour, strength, turn, angle, shadows):
    data = bpy.data.lights.new(name, 'SUN')
    data.color = linear(colour)[:3]
    data.energy = strength
    data.use_shadow = shadows
    data.angle = math.radians(angle)
    obj = bpy.data.objects.new(name, data)
    obj.rotation_euler = [math.radians(v) for v in turn]
    bpy.context.scene.collection.objects.link(obj)


def build(parts, small=False):
    """An empty Blender with place, parts, light and camera. Returns {name: object}."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    for part, where in place.parts():
        place_object(make_object(part), where)
    objects = {part.name: make_object(part) for part in parts}

    world = bpy.data.worlds.new('sky')
    scene.world = world
    world.use_nodes = True
    background = world.node_tree.nodes['Background']
    background.inputs['Color'].default_value = linear(place.SKY)
    background.inputs['Strength'].default_value = 0.8
    for light in geo.LIGHTS:
        sun(*light)

    camera = bpy.data.cameras.new('camera')
    camera.lens = geo.LENS
    camera.sensor_fit = 'VERTICAL'
    camera.sensor_height = geo.SENSOR
    obj = bpy.data.objects.new('camera', camera)
    obj.location = geo.CAMERA
    obj.rotation_euler = (math.radians(90) - geo.PITCH, 0.0, 0.0)
    scene.collection.objects.link(obj)
    scene.camera = obj

    r = scene.render
    r.engine = 'BLENDER_EEVEE'
    r.resolution_x, r.resolution_y = geo.WIDTH, geo.HEIGHT
    r.resolution_percentage = 50 if small else 100
    r.fps = geo.FPS
    r.image_settings.file_format = 'PNG'
    r.image_settings.color_mode = 'RGB'
    scene.eevee.taa_render_samples = SAMPLES
    scene.eevee.use_shadows = True
    scene.view_settings.view_transform = 'Standard'
    return objects


def render(objects, pose, frames, folder):
    """Renders the frames that are not in `folder` yet, so a stopped run goes on.
    Returns the seconds a picture took, or None if too few were made to say."""
    os.makedirs(folder, exist_ok=True)
    scene = bpy.context.scene
    ends = []
    for f in frames:
        target = os.path.join(folder, 'f%04d.png' % f)
        if os.path.exists(target):
            continue
        here = checks.shown(pose(f))        # a part scaled to nothing, a shut eye, is hidden
        for name, obj in objects.items():
            obj.hide_render = name not in here
            if name in here:
                place_object(obj, here[name])
        part_written = os.path.join(folder, 'writing.png')
        scene.render.filepath = for_blender(part_written)
        bpy.ops.render.render(write_still=True)
        os.replace(part_written, target)
        print('frame %d done' % f, flush=True)
        ends.append(time.time())
    # the first picture also sets things up, so it is not counted
    return (ends[-1] - ends[0]) / (len(ends) - 1) if len(ends) > 1 else None
