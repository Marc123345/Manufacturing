// Mutable per-frame state shared by the DOM and the WebGL loop (never triggers React renders).
export const drive = {
  p: 0,            // smoothed journey progress 0..1 (camera)
  pRaw: 0,         // scroll position as journey progress
  compare: 0.5,    // precision slider 0..1 (screen-space x), set by the user
  compareShown: 1, // where the comparison plane actually is (auto sweep until touched)
  build: 0,        // current illustrative build progress 0..1
  pointer: { x: 0, y: 0 },
  portrait: false,
  touch: false,
  clock: 0,        // scene time in seconds (stops when paused)
  introT0: -1,     // when the hero intro started (scene clock)
  library: 0,      // 0..1 visibility of the material library setup
  final: 0,        // 0..1 visibility of the closing scene
  showcase: null as null | { t: number; playing: boolean; format: 'landscape' | 'portrait' | 'vertical'; capture: boolean },
  stepping: false, // frame-stepped capture
  film: false,     // ?film=1: the recorder owns the clock (scene renders only when stepped)
  fps: 60,
  showcaseCard: 0, // closing brand card opacity in /showcase
};
