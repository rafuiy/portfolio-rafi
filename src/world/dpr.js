// Adaptive render resolution: start sharp, step down only while the frame rate stays low.
export const DPR_STEP = 0.25
export const LOW_FPS = 45

export function nextDpr(dpr, fps, min) {
  return fps < LOW_FPS ? Math.max(min, dpr - DPR_STEP) : dpr
}
