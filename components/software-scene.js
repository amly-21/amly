import * as T from "three";

// CPU fallback with a real per-pixel depth buffer. Triangle-average sorting
// cannot correctly hide a hand behind one part of a bowl and in front of another.
export function createSoftwareRenderer(canvas) {
  const ctx = canvas.getContext("2d", { alpha: true }),
    textures = new WeakMap();
  const mvp = new T.Matrix4(),
    normalMatrix = new T.Matrix3(),
    pv = new T.Matrix4();
  const gamma = new Uint8Array(4097);
  for (let i = 0; i < gamma.length; i++)
    gamma[i] = Math.round(Math.pow(i / 4096, 1 / 2.2) * 255);
  const byte = (x) => gamma[Math.min(4096, Math.max(0, Math.round(x * 4096)))];
  let width = 1,
    height = 1,
    frame,
    depth,
    opaque = [],
    transparent = [];
  function setSize(w, h) {
    const scale = Math.min(
      1,
      640 / Math.max(1, w),
      Math.sqrt(260000 / Math.max(1, w * h)),
    );
    width = Math.max(1, Math.round(w * scale));
    height = Math.max(1, Math.round(h * scale));
    canvas.width = width;
    canvas.height = height;
    canvas.style.width = w + "px";
    canvas.style.height = h + "px";
    frame = ctx.createImageData(width, height);
    depth = new Float32Array(width * height);
  }
  function textureFor(mesh, mat) {
    const image = mesh.userData.label;
    if (!image) return null;
    const version = mat.map?.version ?? 0;
    let t = textures.get(image);
    if (!t || t.version !== version) {
      const imageData = image
        .getContext("2d")
        .getImageData(0, 0, image.width, image.height);
      t = {
        data: imageData.data,
        width: image.width,
        height: image.height,
        version,
      };
      textures.set(image, t);
    }
    return t;
  }
  function raster(f, writeDepth) {
    const v = f.v,
      a = f.a,
      b = f.b,
      c = f.c,
      ax = v[a],
      ay = v[a + 1],
      bx = v[b],
      by = v[b + 1],
      cx = v[c],
      cy = v[c + 1];
    const den = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy);
    if (Math.abs(den) < 0.001) return;
    const x0 = Math.max(0, Math.ceil(Math.min(ax, bx, cx) - 0.5)),
      x1 = Math.min(width - 1, Math.floor(Math.max(ax, bx, cx) - 0.5));
    const y0 = Math.max(0, Math.ceil(Math.min(ay, by, cy) - 0.5)),
      y1 = Math.min(height - 1, Math.floor(Math.max(ay, by, cy) - 0.5));
    if (x0 > x1 || y0 > y1) return;
    const dax = (by - cy) / den,
      day = (cx - bx) / den,
      dbx = (cy - ay) / den,
      dby = (ax - cx) / den;
    let rowA =
      ((by - cy) * (x0 + 0.5 - cx) + (cx - bx) * (y0 + 0.5 - cy)) / den;
    let rowB =
      ((cy - ay) * (x0 + 0.5 - cx) + (ax - cx) * (y0 + 0.5 - cy)) / den;
    const pixels = frame.data,
      texture = f.texture;
    for (let y = y0; y <= y1; y++, rowA += day, rowB += dby) {
      let wa = rowA,
        wb = rowB,
        index = y * width + x0;
      for (let x = x0; x <= x1; x++, index++, wa += dax, wb += dbx) {
        const wc = 1 - wa - wb;
        if (wa < -0.00001 || wb < -0.00001 || wc < -0.00001) continue;
        const z = wa * v[a + 2] + wb * v[b + 2] + wc * v[c + 2];
        if (z < -1 || z > 1 || z > depth[index] + 0.0000001) continue;
        let r,
          g,
          bl,
          alpha = f.alpha;
        if (texture) {
          const inv = wa * v[a + 3] + wb * v[b + 3] + wc * v[c + 3];
          if (inv <= 0) continue;
          const u = (wa * v[a + 7] + wb * v[b + 7] + wc * v[c + 7]) / inv,
            w = (wa * v[a + 8] + wb * v[b + 8] + wc * v[c + 8]) / inv;
          const tx = Math.min(
              texture.width - 1,
              Math.max(0, Math.round(u * (texture.width - 1))),
            ),
            ty = Math.min(
              texture.height - 1,
              Math.max(0, Math.round((1 - w) * (texture.height - 1))),
            ),
            ti = (ty * texture.width + tx) * 4;
          r = texture.data[ti];
          g = texture.data[ti + 1];
          bl = texture.data[ti + 2];
          alpha *= texture.data[ti + 3] / 255;
        } else {
          r = wa * v[a + 4] + wb * v[b + 4] + wc * v[c + 4];
          g = wa * v[a + 5] + wb * v[b + 5] + wc * v[c + 5];
          bl = wa * v[a + 6] + wb * v[b + 6] + wc * v[c + 6];
        }
        if (alpha < 0.001) continue;
        const j = index * 4;
        if (alpha > 0.999) {
          pixels[j] = r;
          pixels[j + 1] = g;
          pixels[j + 2] = bl;
          pixels[j + 3] = 255;
          if (writeDepth) depth[index] = z;
        } else {
          const old = pixels[j + 3] / 255,
            aa = alpha + old * (1 - alpha),
            remain = old * (1 - alpha);
          pixels[j] = (r * alpha + pixels[j] * remain) / aa;
          pixels[j + 1] = (g * alpha + pixels[j + 1] * remain) / aa;
          pixels[j + 2] = (bl * alpha + pixels[j + 2] * remain) / aa;
          pixels[j + 3] = aa * 255;
        }
      }
    }
  }
  function render(scene, camera) {
    if (!frame) return;
    frame.data.fill(0);
    depth.fill(Infinity);
    opaque.length = 0;
    transparent.length = 0;
    scene.updateMatrixWorld(true);
    camera.updateMatrixWorld(true);
    camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
    pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    scene.traverseVisible((mesh) => {
      if (!mesh.isMesh || !mesh.geometry?.attributes.position) return;
      const mat = Array.isArray(mesh.material)
        ? mesh.material[0]
        : mesh.material;
      if (mat.visible === false || mat.opacity < 0.005) return;
      const geometry = mesh.geometry,
        p = geometry.attributes.position.array,
        normals = geometry.attributes.normal?.array,
        colors = geometry.attributes.color?.array,
        uv = geometry.attributes.uv?.array,
        indices = geometry.index?.array,
        morph = geometry.morphAttributes.position?.[0]?.array,
        influence = mesh.morphTargetInfluences?.[0] ?? 0;
      mvp.multiplyMatrices(pv, mesh.matrixWorld);
      normalMatrix.getNormalMatrix(mesh.matrixWorld);
      const m = mvp.elements,
        n = normalMatrix.elements;
      const v = new Float32Array((p.length / 3) * 9),
        valid = new Uint8Array(p.length / 3),
        texture = textureFor(mesh, mat);
      for (let i = 0, j = 0; i < p.length; i += 3, j += 9) {
        let x = p[i],
          y = p[i + 1],
          z = p[i + 2];
        if (morph && influence) {
          x += (morph[i] - x) * influence;
          y += (morph[i + 1] - y) * influence;
          z += (morph[i + 2] - z) * influence;
        }
        const w = m[3] * x + m[7] * y + m[11] * z + m[15];
        if (w <= 0.001) continue;
        valid[i / 3] = 1;
        const inv = 1 / w;
        v[j] =
          ((m[0] * x + m[4] * y + m[8] * z + m[12]) * inv * 0.5 + 0.5) * width;
        v[j + 1] =
          (-(m[1] * x + m[5] * y + m[9] * z + m[13]) * inv * 0.5 + 0.5) *
          height;
        v[j + 2] = (m[2] * x + m[6] * y + m[10] * z + m[14]) * inv;
        v[j + 3] = inv;
        let nx = 0,
          ny = 1,
          nz = 0;
        if (normals) {
          nx =
            n[0] * normals[i] + n[3] * normals[i + 1] + n[6] * normals[i + 2];
          ny =
            n[1] * normals[i] + n[4] * normals[i + 1] + n[7] * normals[i + 2];
          nz =
            n[2] * normals[i] + n[5] * normals[i + 1] + n[8] * normals[i + 2];
          const len = Math.hypot(nx, ny, nz) || 1;
          nx /= len;
          ny /= len;
          nz /= len;
        }
        const lit =
            0.28 +
            0.07 * (ny + 1) +
            Math.max(0, nx * -0.42 + ny * 0.65 + nz * 0.64) * 0.58,
          spec =
            Math.pow(
              Math.max(0, nx * -0.22 + ny * 0.4 + nz * 0.89),
              mat.metalness > 0.4 ? 28 : 48,
            ) * (mat.metalness > 0.4 ? 0.4 : 0.035);
        v[j + 4] = byte(
          (mat.color?.r ?? 0.5) * (colors ? colors[i] : 1) * lit + spec,
        );
        v[j + 5] = byte(
          (mat.color?.g ?? 0.5) * (colors ? colors[i + 1] : 1) * lit +
            spec * 0.86,
        );
        v[j + 6] = byte(
          (mat.color?.b ?? 0.5) * (colors ? colors[i + 2] : 1) * lit +
            spec * 0.63,
        );
        if (uv) {
          v[j + 7] = uv[(i / 3) * 2] * inv;
          v[j + 8] = uv[(i / 3) * 2 + 1] * inv;
        }
      }
      const total = indices ? indices.length : p.length / 3,
        winding = mesh.matrixWorld.determinant() < 0 ? -1 : 1,
        alpha = mat.transparent ? mat.opacity : 1;
      for (let i = 0; i < total; i += 3) {
        const ia = indices ? indices[i] : i,
          ib = indices ? indices[i + 1] : i + 1,
          ic = indices ? indices[i + 2] : i + 2;
        if (!valid[ia] || !valid[ib] || !valid[ic]) continue;
        const a = ia * 9,
          b = ib * 9,
          c = ic * 9,
          area =
            (v[b] - v[a]) * (v[c + 1] - v[a + 1]) -
            (v[b + 1] - v[a + 1]) * (v[c] - v[a]);
        if (
          Math.abs(area) < 0.001 ||
          (mat.side !== T.DoubleSide && area * winding >= 0)
        )
          continue;
        if (
          Math.max(v[a], v[b], v[c]) < 0 ||
          Math.min(v[a], v[b], v[c]) >= width ||
          Math.max(v[a + 1], v[b + 1], v[c + 1]) < 0 ||
          Math.min(v[a + 1], v[b + 1], v[c + 1]) >= height
        )
          continue;
        const f = {
          v,
          a,
          b,
          c,
          alpha,
          texture,
          z: (v[a + 2] + v[b + 2] + v[c + 2]) / 3,
        };
        (alpha > 0.999 ? opaque : transparent).push(f);
      }
    });
    for (const f of opaque) raster(f, true);
    transparent.sort((a, b) => b.z - a.z);
    for (const f of transparent) raster(f, false);
    ctx.putImageData(frame, 0, 0);
  }
  return {
    setSize,
    render,
    dispose() {
      frame = null;
      depth = null;
      opaque = [];
      transparent = [];
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    },
  };
}
