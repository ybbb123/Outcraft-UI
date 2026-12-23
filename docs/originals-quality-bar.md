# The quality bar for Originals

An Original ships when it clears every line. "It works" is the start, not the bar.

| Axis | It passes when |
| --- | --- |
| Subject | The default view is something a studio would put on a home page: original pictures or real type, lit and composed. No placeholder gradients, no lorem, no technical micro-labels as decoration. |
| Concept | The tagline describes one physical idea ("the picture is printed on glass"), and every parameter belongs to that idea. |
| Material | Light behaves: highlights sit where a lamp would put them, edges have thickness, things cast soft shadows. |
| Motion | It has weight. Things speed up, overshoot and settle; nothing moves in unison or at constant speed. The first two seconds are worth watching without touching it. |
| Interaction | The answer to the cursor is immediate, obvious and different from the idle state. Touch and keyboard work too. |
| Presets | Each one looks like a different piece, not a recolour. |
| Performance | 60 fps on a laptop at the default settings (measured in `/lab?harness`), adaptive below that. Under 40 KB gzipped code; pictures lazy. |
| Robustness | Reduced motion shows a finished still. Without WebGL2 the fallback resembles the work. No leaks after repeated mounts. Readable at 375px. |
| Honesty | The description claims only what the code does. |

## How to look

Never judge a single screenshot. Capture a sequence of frames through `/lab?o=<slug>&preset=<name>`, look at the idle state, a stroke, a press and the state a second later, then every preset side by side. If two neighbouring Originals could be mistaken for each other, one of them isn't finished.
