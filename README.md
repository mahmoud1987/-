# Warehouse Simulator 3D
A self-contained WebGL forklift game. Open index.html in a browser or serve with GitHub Pages.
- Six timed stages (28 deliveries, with levels 1–3 in sequence and continuous North → South → Center → South journeys, alternating directions across stages) or free play, 4 camera views including redesigned cab with rotating interactive steering wheel, free look and dashboard, map, sound, collision penalties, score and local high score; distinct wall, rack and movable cargo impacts; 42 × 348 m warehouse (eight times the previous area), four zones, shared geometry and distance-based rendering, three-level shelf delivery (up to 3.50 m fork target), wider clear aisles and spaced rack bays.
- W/A/S/D or arrow keys to drive; Q/E lift/lower; align forks and Space engages; Q raises, E lowers in the bay, then Space releases. Drag the scene in any view to look around; Shift brakes; H sounds the horn. F exits or boards the forklift with a short animated transition; walk or run with arrows, follow the yellow forklift marker on the map to return. Five walking camera perspectives include front/rear/side/overhead/first person, with drag-to-look. Tap the mini map for an enlarged full warehouse overview or nearby area. Touch buttons work on mobile; switch between a rotating wheel and arrows from the header in any camera view.
- Arabic and English. No external runtime CDN, accounts or warehouse data. V31 includes locally hosted licensed assets.
- Fictional entertainment simulation, not approved industrial operator training.

- Three roles: forklift driver, walking inspector with six checkpoints per stage, or manager monitoring four virtual live CCTV views from a 3D office. NPC workers and forklifts move in designated aisles; all are fictional.
- Auto return follows a collision-checked route with an normal-speed animated journey with cancelable return, preserving the score and current task.
- Connected character torso, hips, limbs and a side-on boarding camera; first-person view retains the visible body below eye level.
- 128 varied workers and 53 NPC forklifts with drivers (181 autonomous people), distributed across four zones with distance-based character detail; request a team driver to load, carry, raise, deliver and credit the active mission.
- Walkable manager office with entrance, desk seating, stand-up action and virtual CCTV control while seated.
- All virtual CCTV views pan and tilt by dragging, with a recenter control.
- An NPC manager occupies the monitoring desk when playing as worker or forklift driver, cycles virtual cameras, and observes completed tasks.
- Worker missions alternate inspections and carrying two individual cartons, with pickup, physical held cartons, drop and delivery.

## Visual quality settings (v24)
Economy, balanced, high and ultra options are available in the opening and pause menus. WebGL adds textured materials, soft distance fog, lighting and floor highlights; high/ultra use a local depth shadow map. Rack braces, package labels, office glazing and moving detailed forklift wheels retain the existing simulation. Devices without the advanced shader fall back to simpler rendering.

## Three.js/Blender upgrade (v25)
Uses the vendored MIT-licensed Three.js r160 renderer with PBR materials, instancing, procedural grain textures, environment reflections and performance-based shadow settings. The beveled forklift and articulated worker geometry are original Blender-authored meshes; their source generator scripts are included. The original game simulation and fallback renderer remain available. All assets are cached for PWA use.

## Stage 1 (v26): renderer stability
The published index.html is self-contained (embedded Three.js r160, Blender assets, renderer, simulation and controls). The editable JS files are retained for maintainability. WebGL 2 is preferred with WebGL 1 and Canvas 2D fallbacks. Adaptive resolution changes only pixel density, not missions or physics. Instanced matrix updates are skipped when unchanged; shadows refresh at a reduced cadence; menu and minimap drawing are throttled. Graphics context loss pauses safely. Inspect the current renderer with window.warehouseGraphicsStatus.

## V27 lighting review
ACES exposure 1.15, sRGB output, one warm directional light, mild hemisphere and ambient fill, fog exponential density 0.0105 and a single procedural HDR industrial room PMREM. Every GPU quality profile uses PCF soft shadows (512/1024/2048 based on the selected quality); the shadow camera follows the viewed warehouse region with throttled updates. Office glass uses environment reflections without a transmission pass. Simulation and inputs remain unchanged.

## V28 Graphics Foundation Audit
Explicit mobile DPR limit 1.25 and desktop 1.75; renderer receives already-scaled physical dimensions and sets its internal pixel ratio to 1. Safe procedural PMREM checks core availability and half-float render-target support, with direct PBR lighting fallback. Newly created mesh batches use a narrowly scoped traverse shadow policy, preserving floor/roof non-caster and glass exclusions. Shadow resolution respects GPU maxTextureSize. No addons, simulation or touch/UI changes.

## V31: detailed workers, forklift and supervisor
The existing V30 floor plan, 128 autonomous workers, 53 autonomous forklifts, roles and controls remain. A restored optional help button assigns one available team forklift; other staff keep working in their bays and the helper returns home afterward. The desktop/high graphics profile displays textured indexed 3D models with many more surface details; distant and fallback profiles use lower-detail geometry. The supervisor uses an alternate blue uniform material. Models are not scans or photographic actors.

Asset credits and licensing:
- Construction Worker (rigged), [Grab3D](https://grab3d.com/models/characters/construction-worker/), CC0 per source page; adapted, decimated, posed and baked for V31.
- Forklift, [Mint](https://mint.gg/free-3d-models/forklift), CC0 per source page; adapted, recolored and split for moving forks and wheels.
- Concrete030, [ambientCG](https://ambientcg.com/view?id=Concrete030), CC0; local base color, normal and roughness textures.
The Three.js r160 UMD core remains embedded; no ESM dependencies. Textures and compact model buffers are fetched from local static assets, with procedural fallback.

## V32: multiplayer, visual and movement update
Solo mode remains fully local. Online mode opens private six-character room codes, up to 30 players, shared server-driven 128 worker and 53 forklift NPCs, player motion and competition scores across devices. Players choose driver, worker, or monitor, and each keeps individual assignments. Leaderboard ranks completed load units (a pallet counts as one, carried cartons count individually), then accidents; +5% energy per completed unit, capped at 100%. This is a casual game, not an anti-cheat competition. Sessions are intentionally temporary and disappear after server restart.
Node WebSocket backend uses the same repository, `npm ci && npm start`, PORT 10000 by default, /health, and /ws. Static hosting keeps solo and uses the same online endpoint. Free hosting may sleep and real simultaneous-device performance depends on connection, transfer and CPU limits.
Ultra graphics is selected by default with no quality menu; adaptive resolution and legacy renderer fallback remain. Steering wheel is always visible on the left when driving, with arrows on the right. Dedicated rigged standing pose straightens legs, and the optional arcade speed limit in pause menu is 15–100 km/h with swept collision sampling. The arcade upper limit is a fictional game setting, not a real forklift safety recommendation.
