import * as T from "three";

export const BOWL_OUTER_RADIUS = 1.24;
export const BOWL_HAND_CLEARANCE = 0.025;
export const BOWL_RIM_HEIGHT = -0.595;

export const BOWL_HANDLE_CENTER = new T.Vector3(-1.58, -0.94, 0);
export const BOWL_HANDLE_RADIUS = 0.072;
export const BOWL_HANDLE_LENGTH = 0.72;

export function createBowlHandle(software = false) {
  const handle = new T.Group();
  handle.name = "bowl-side-handle";
  const material = new T.MeshStandardMaterial({
    color: "#a48d60",
    metalness: 0.65,
    roughness: 0.4,
  });
  const grip = new T.Mesh(
    new T.CylinderGeometry(
      BOWL_HANDLE_RADIUS,
      BOWL_HANDLE_RADIUS,
      BOWL_HANDLE_LENGTH,
      software ? 14 : 28,
    ),
    material,
  );
  grip.name = "bowl-handle-grip";
  grip.position.copy(BOWL_HANDLE_CENTER);
  handle.add(grip);
  const paths = [
    [
      [-1.58, -0.58, 0],
      [-1.48, -0.51, 0],
      [-1.3, -0.53, 0],
      [-1.16, -0.69, 0],
    ],
    [
      [-1.58, -1.3, 0],
      [-1.45, -1.39, 0],
      [-1.17, -1.42, 0],
      [-0.88, -1.38, 0],
    ],
  ];
  for (const path of paths) {
    const curve = new T.CatmullRomCurve3(path.map((p) => new T.Vector3(...p)));
    handle.add(
      new T.Mesh(
        new T.TubeGeometry(
          curve,
          software ? 16 : 32,
          0.065,
          software ? 7 : 12,
          false,
        ),
        material,
      ),
    );
  }
  return handle;
}

// Fingers wrap the visible vertical handle, sharing its local coordinate frame.
// The hand follows the vessel as a rigid grip instead of hovering near the rim.
export function placeSupportingHand(hand) {
  hand.position.copy(BOWL_HANDLE_CENTER);
  hand.rotation.set(0, 0, 0);
  hand.updateMatrixWorld(true);
}

export function stirringPose(progress) {
  const smooth = (x) => {
    x = Math.max(0, Math.min(1, x));
    return x * x * x * (x * (x * 6 - 15) + 10);
  };
  const incoming = smooth((progress - 0.598) / 0.032),
    outgoing = smooth((progress - 0.765) / 0.033),
    phase = (progress - 0.6) * Math.PI * 28;
  return {
    x: Math.cos(phase) * 0.52 + (1 - incoming) * 3 + outgoing * 3,
    y: -0.33 + Math.sin(phase) * 0.025,
    z: Math.sin(phase) * 0.48,
    rx: 0.11 * Math.sin(phase),
    rz: 0.13 * Math.cos(phase),
  };
}
