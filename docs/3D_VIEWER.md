# 3D Viewer Implementation

## Library
Three.js r158+ with OrbitControls

## Scene structure
- Camera: PerspectiveCamera, FOV 45, position (0, 2, 8)
- Lighting: AmbientLight 0.6 + DirectionalLight 1.2 from above-right
- Controls: OrbitControls, damping enabled, constrained polar angle

## Tooth mesh strategy
Each tooth = BoxGeometry scaled to anatomical proportions
Upper arch: y = 1.5, arranged in parabolic curve on x/z plane
Lower arch: y = -1.5, mirrored
Each mesh has userData: { toothNumber, toothId }

## Condition → color map (in utils/conditionColors.js)
healthy:    0x7DC97D
cavity:     0xE8943A
filled:     0xA8B8D8
crown:      0xD4B840
missing:    null (socket outline only)
root_canal: 0xC84040
cracked:    0xC8A030
bridge:     0x9060C8
implant:    0x4090C8
impacted:   0xC87030
abscess:    0x9C2020

## Interaction
Click: Raycaster → intersectObjects(Object.values(meshMap)) → userData → Zustand
Hover: scale 1.08x + tooltip
Orbit: left drag. Zoom: scroll. Pan: right drag.

## React integration
- Scene in useEffect, cleanup on unmount
- meshMap in useRef (not state)
- Color updates: direct mesh.material.color.setHex(), no React re-render needed
- Canvas sized to 100% width, 500px height
