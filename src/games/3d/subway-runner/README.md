# Metro Dash 3D

A procedural Three.js endless runner for the Web Game platform.

## Route

`/games/subway-runner`

## Controls

- Left / Right arrows or A / D: change lanes
- Up arrow or W: jump
- Down arrow or S: slide or fast-drop
- Space: jump; double-tap Space to activate the hoverboard shield
- Escape or P: pause / resume
- Touch or pointer swipe: left/right to change lanes, up to jump, down to slide or fast-drop

## Systems

- Three parallel railway lanes with procedural rail, sleeper, ballast, brick-wall, catenary, bridge, signal and skyline geometry
- Canvas-generated PBR surface textures and warm directional / hemisphere lighting with fog and soft shadows
- Pooled obstacle, coin and particle objects
- Oncoming trains, jump barriers and overhead slide barriers
- Articulated runner, animated inspector and guard dog
- Jetpack, super sneakers, coin magnet, score multiplier and hoverboard shield
- Synthesized Web Audio effects with one lazily unlocked AudioContext
- Local high-score persistence

## Performance and lifecycle

The renderer caps device pixel ratio, caps frame delta, pools recurring gameplay objects, throttles HUD updates and disposes scene geometries, materials, textures, audio nodes and renderer resources on unmount. The game uses no external model or texture downloads.

The environment and character are procedural stylized assets, not photogrammetry or licensed Subway Surfers assets. Browser profiling and device-specific tuning are still required before making a 60 FPS guarantee.
