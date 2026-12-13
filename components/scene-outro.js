const clamp = (n) => Math.max(0, Math.min(1, n));
const ease = (n) => {
  n = clamp(n);
  return n * n * n * (n * (n * 6 - 15) + 10);
};
const phase = (p, a, b) => ease((p - a) / (b - a));

export function smoothSceneProgress(current, target, dt, reduced = false) {
  target = clamp(target);
  // Exponential smoothing approaches 1 without ever reaching it. Endpoints
  // must settle exactly so the end-of-film visibility state is deterministic.
  if (
    reduced ||
    target === 0 ||
    target === 1 ||
    Math.abs(target - current) < 0.0001
  )
    return target;
  return current + (target - current) * (1 - Math.exp(-dt / 165));
}
export function sampleOutro(progress, target = progress) {
  return {
    closing: phase(progress, 0.968, 0.985),
    release: phase(progress, 0.985, 0.995),
    showClosingHand: progress > 0.956 && progress < 0.995,
    showJarHand: progress > 0.805 && progress < 0.995,
    hideAllHands: target >= 0.995 || progress >= 0.995,
  };
}
