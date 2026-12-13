import * as T from "three";
import handPoses from "./generated/anatomical-hands.js";

// Anatomical continuous hand mesh, posed from the MIT-licensed WebXR model.
// Every grip is baked around an explicit tool radius, with a surface clearance.
export function createArtisanHand({
  radius = 0.12,
  software = false,
  left = false,
  contact = "cylinder",
} = {}) {
  const group = new T.Group();
  const key = Object.keys(handPoses).reduce((a, b) =>
    Math.abs(Number(a) - radius) < Math.abs(Number(b) - radius) ? a : b,
  );
  const data = handPoses[key],
    geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(data.position, 3));
  geo.setAttribute("normal", new T.Float32BufferAttribute(data.normal, 3));
  const indices = data.index.slice();
  if (left) {
    const p = geo.attributes.position,
      n = geo.attributes.normal;
    for (let i = 0; i < p.count; i++) {
      p.setX(i, -p.getX(i));
      n.setX(i, -n.getX(i));
    }
    for (let i = 0; i < indices.length; i += 3)
      [indices[i + 1], indices[i + 2]] = [indices[i + 2], indices[i + 1]];
  }
  geo.setIndex(indices);
  if (contact === "almond") {
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      let x = p.getX(i),
        y = p.getY(i),
        z = p.getZ(i) * 0.65;
      const sy = (y - 0.45) / 1.18;
      if (Math.abs(sy) < 1) {
        const taper = 1 - 0.63 * Math.pow((sy + 1) / 2, 2),
          ring = Math.sqrt(1 - sy * sy),
          rx = 0.65 * taper * ring * 1.07,
          rz = 0.4 * taper * ring * 1.07,
          cx = 0.08 * sy * sy;
        const d = Math.hypot((x - cx) / rx, z / rz);
        if (d < 1) {
          x = cx + (x - cx) / Math.max(0.001, d);
          z /= Math.max(0.001, d);
        }
      }
      p.setXYZ(i, x, y, z);
    }
    const open = handPoses["0.55"].position;
    const openPositions = new Float32Array(open.length);
    const wristOffset = 0.55 - Number(key);
    for (let i = 0; i < p.count; i++) {
      const offset = i * 3;
      openPositions[offset] = (left ? -1 : 1) * (open[offset] - wristOffset);
      openPositions[offset + 1] = open[offset + 1];
      openPositions[offset + 2] = open[offset + 2] * 0.65;
    }
    geo.morphAttributes.position = [new T.BufferAttribute(openPositions, 3)];
  }
  let contactOffset = 0;
  if (contact === "lid") {
    // Move the whole anatomical grip outside the cap's supporting plane.
    // A rigid offset preserves the joints and also keeps every triangle outside.
    const p = geo.attributes.position;
    let minX = Infinity;
    for (let i = 0; i < p.count; i++) minX = Math.min(minX, p.getX(i));
    contactOffset = Math.max(0, 0.748 - 0.8 - minX);
    for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) + contactOffset);
  }
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  const skin = new T.MeshStandardMaterial({
    color: "#bc8664",
    roughness: 0.61,
    metalness: 0,
  });
  const mesh = new T.Mesh(geo, skin);
  mesh.userData.hand = true;
  group.add(mesh);
  const sign = left ? -1 : 1,
    wristX = Number(key) + 0.5 + contactOffset;
  const linen = new T.MeshStandardMaterial({
    color: "#e0d7c2",
    roughness: 0.95,
  });
  const sleeve = new T.MeshStandardMaterial({
    color: "#2d4436",
    roughness: 0.94,
  });
  const arm = new T.Mesh(
    new T.CapsuleGeometry(0.11, 0.21, software ? 4 : 8, software ? 10 : 20),
    skin,
  );
  arm.rotation.z = -Math.PI / 2;
  arm.position.set(sign * (wristX + 0.1), -0.065, -0.035);
  group.add(arm);
  const cuff = new T.Mesh(
    new T.CylinderGeometry(0.137, 0.142, 0.26, software ? 14 : 28, 1),
    linen,
  );
  cuff.rotation.z = -Math.PI / 2;
  cuff.position.set(sign * (wristX + 0.27), -0.065, -0.035);
  group.add(cuff);
  const coat = new T.Mesh(
    new T.CylinderGeometry(0.15, 0.18, 0.94, software ? 16 : 32, 1),
    sleeve,
  );
  coat.rotation.z = -Math.PI / 2;
  coat.position.set(sign * (wristX + 0.82), -0.065, -0.035);
  group.add(coat);
  return group;
}
