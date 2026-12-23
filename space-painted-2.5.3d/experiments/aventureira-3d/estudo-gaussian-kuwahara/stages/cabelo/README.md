# Cabelo separado — Aventureira

`hair-runtime.js` is the module addendum. Append it after the face/neck/clothing patches and before the bundled license marker. It expects the existing Three.js aliases from Aventureira-Kuwahara-rosto-corrigido and its head transform. No resources or network requests are added. The runtime inserts a hair checkbox beside shirtCheck and registers the separate closed hair meshes in wB, with painted, clay and wire views inherited from the existing style switch. Its headTurn wrapper composes with prior wrappers.

Geometry: scalp cross-sections measured against the actual head, softened crown dome, manually guided swept front/back groups, tapered elliptical cross-section locks with pigmented strands, half-up twist and long waves. No image or photogrammetric billboard. 50 separate named surface meshes, 98,528 triangles.

`build.py` builds a standalone from the original latest HTML. `prove.cjs` verifies offline browser operation and writes front, 3/4, profile, rear, clay, full-body and independent 35° head rotation screenshots. `board.py` makes the board.

Known limitation: shape and pigment interpretation are stylized and not an exact 3D reconstruction of the reference, particularly at the rear gathered section. The hair follows the head rigidly; independent tip dynamics are intentionally not included.
