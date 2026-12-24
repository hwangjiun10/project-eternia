# Ashcat Blender pipeline
Requires Blender 4.x with the glTF exporter. From the repository root:
```sh
blender -b -P tools/blender/ashcat.py
```
This creates assets/models/ashcat.blend and assets/models/ashcat.glb. Commit both files to main. The browser loads the GLB on a fresh page load; if absent it uses the existing procedural 3D model. No image is used for Ashcat. The generated model is a stylized prototype, not a hand-sculpted replica of the reference. Open the blend file in Blender to refine the mesh, materials and animation. The named Idle, Walk and Attack NLA tracks are exported to glTF. The script creates a joint hierarchy of rigid parts, not a skinned continuous mesh. Other partners still use the existing art. Blender has not been run in this environment; verify the export and animation in Blender before publishing.
