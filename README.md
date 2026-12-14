# Proxa Engine
A browser-based 3D editor and engine foundation built on Three.js.

Proxa is not a drop-in replacement for Three.js or a feature-equivalent Unreal Engine. It currently uses Three.js for cross-browser WebGL rendering, with Proxa editor features layered on top. Unreal-scale rendering, game tooling, and performance require a much larger, iterative project.

## Features

- Three.js WebGL perspective viewport
- PBR materials with a generated studio environment
- Orbit camera controls
- Real-time shadows and fog
- Distance-based object-level-of-detail (LOD) switching
- GLB model import by button or drag-and-drop
- Optional bloom post-processing
- Scene outliner and object selection
- Basic transform, wireframe, shadow, and pixel-ratio controls
- Instanced demo geometry to reduce draw calls
- Responsive interface

The GLB importer currently supports self-contained binary glTF files (`.glb`).

## Run locally

```bash
npm install
npm run dev
```

Open the local URL printed by Vite.

## Build

```bash
npm run build
npm run preview
```
