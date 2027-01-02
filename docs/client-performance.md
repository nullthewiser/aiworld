# Client performance and technology limits

Written 2027-01-01 for 0.1. It covers what draws the game, where the limits are, and when to change anything.

## Verdict
Keep Vue, Ionic, three.js, Rapier, Electron and Capacitor. None of them limits the game we have. Our own drawing code
did, and 0.1 fixes that.

## What does the work
```mermaid
flowchart LR
  subgraph app["Web view: Electron, Capacitor, browser or Xbox shell"]
    ui["Vue and Ionic<br>menus and forms"]
    sim["JavaScript and WebAssembly<br>Rapier physics, paths, three.js"]
    draw["WebGL<br>one call per object drawn"]
    ui --- sim --> draw
  end
  draw --> driver["Graphics driver"] --> gpu["Graphics chip"]
```

## Web compared with native
| Part | In a web view | Native engine | Does it matter for us? |
| --- | --- | --- | --- |
| Drawing pixels and triangles | Graphics chip, close to native | Graphics chip | No |
| Issuing draw calls | Extra checking on every call | Cheaper, and can use several threads | Only with many objects |
| Game logic | JavaScript, one main thread unless moved to workers | Compiled code, many threads | Not at this size |
| Physics | Rapier, compiled to WebAssembly | Compiled | No |
| Memory | The web view sets the ceiling | The system sets it | On phones and Xbox, with large worlds |
| Starting up | Downloads and compiles script (web only) | Installed program | Yes, on the web |

"WebGL means native performance" is true of the graphics chip and not of the processor.

## Where a picture's time goes
```mermaid
flowchart LR
  tick["Screen refresh"] --> due{"World step due?<br>60 a second"}
  due -- no --> wait["Do nothing"]
  due -- yes --> step["Move physics and weather"]
  step --> busy{"Anything moving?"}
  busy -- yes --> full["Draw, up to 60 a second"]
  busy -- no --> rest["Draw 20 a second"]
```

At 60 pictures a second there are 16.7 ms for each.

## Fixed in 0.1
| Problem | Before | Now |
| --- | --- | --- |
| World speed followed the screen | Double speed at 120 Hz, half at 30 Hz | Same speed everywhere |
| Soft picture on dense screens | Drawn at 1 pixel per point | Screen density, at most 2 |
| Drew all the time | Full rate when still | 20 a second when still, never above 60 |
| Rotating or resizing | Wrong size | Follows the window |
| Leaving the screen | Shapes stayed on the graphics card | Freed |

Drawing more pixels on dense screens costs graphics time. It has not been measured on a phone.

## Smaller downloads
The gateway sends the app's scripts, styles and 3D models compressed (Brotli or gzip). Pages and answers to calls are
sent as they are, because compressing a secret beside text a caller chose can give it away.

## By platform
| Platform | Outlook | Watch |
| --- | --- | --- |
| Desktop (the 0.1 target) | Fine | The local AI model shares the graphics chip |
| Web | Fine once loaded | First download |
| Android | Likely fine | Untested on low-end phones; web view version |
| iPhone and iPad | Likely fine | Low Power Mode halves the screen rate |
| Xbox | Highest risk | [An app gets 1 GB and 45% of the graphics chip; a game gets 5 GB and all of it](https://learn.microsoft.com/en-us/windows/uwp/xbox-apps/system-resource-allocation) |
| PlayStation, Switch | No web route | [A Godot client](godot.md) or the [C++ core](console-client.md) |
| Luanti block world | Native engine, unaffected by any of this | Not measured |

## Options and what they cost
| Option | Gain | Cost | Rework |
| --- | --- | --- | --- |
| Keep and improve (chosen) | One code base | A web view ceiling | Small to medium |
| Add a Godot adapter or client | Native speed, a console route | A second thing to keep in step | Large for a full client |
| Replace the web client with Godot | One native engine | Heavier web build; menus and accessibility rebuilt | Very large |
| Tauri instead of Electron | Smaller installer | No 3D gain; [weaker graphics on some Linux machines](https://v2.tauri.app/develop/debug/linux-graphics/); the local game needs Node shipped beside it | Medium |
| Babylon.js or PlayCanvas | More built-in tools | Same ceiling | Medium to large |
| Unity or Unreal | Mature console tools | Licence terms; heavy on the web | Very large |
| WebGPU | Less cost per draw call in time | [Gaps on Linux and some Android chips](https://github.com/gpuweb/gpuweb/wiki/Implementation-Status); [a user measured three.js's WebGPU renderer slower on many objects](https://discourse.threejs.org/t/webgpurenderer-2x-slower-cpu-and-5-10x-slower-first-frame-than-webglrenderer-on-many-mesh-scenes-r183-same-on-both-backends/91904) | Small, not worth it yet |

## When to look again
```mermaid
flowchart TD
  measure["Measure on real devices"] --> ok{"60 fps desktop,<br>30 fps low-end phone,<br>playable in 5 s on 4G?"}
  ok -- yes --> keep["Keep going"]
  ok -- no --> tune["Batch objects, fewer shadows,<br>quality setting, load 3D later"]
  tune --> again{"Targets met?"}
  again -- yes --> keep
  again -- no --> native["Consider a native world client"]
```

These targets are proposals. **Nothing here has been measured on a real graphics chip or phone.** Benchmarking and
diagnostics tools are being built for 0.2.
