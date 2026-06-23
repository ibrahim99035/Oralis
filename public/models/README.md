# Real GLB models

Drop your dental GLB files here:

- `upper-denture.glb`
- `lower-denture.glb`  (or one combined full-arch file)

Required mesh names inside the GLB:

- `tooth_11` … `tooth_48` (FDI numbering — 32 permanent teeth)
- `gingiva_upper`
- `gingiva_lower`
- `denture_base` (optional)

Once files are present, replace `buildArchGroup()` in
`src/components/dental/Viewer3D.tsx` with `useGLTF("/models/upper-denture.glb")`
and pass the loaded scene root to `applyDentalData()`. All material updates
(color, emissive, opacity, roughness, visibility) flow automatically from the
JSON case files in `src/data/cases/`.
