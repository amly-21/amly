"use client";
import { useEffect, useRef, useState } from "react";
import * as T from "three";
import { createSoftwareRenderer } from "./software-scene";
import { createArtisanHand } from "./artisan-hands";
import { smoothSceneProgress, sampleOutro } from "./scene-outro";
import { useLanguage } from "../i18n/LanguageProvider";
import { formatWeight } from "../i18n/locale";
import {
  placeSupportingHand,
  stirringPose,
  createBowlHandle,
} from "./bowl-contact";
const clamp = (x) => Math.max(0, Math.min(1, x));
const smooth = (x) => {
  x = clamp(x);
  return x * x * x * (x * (x * 6 - 15) + 10);
};
const between = (p, a, b) => smooth((p - a) / (b - a));
const lerp = (a, b, t) => a + (b - a) * t;

export default function AmlouWorld({
  progress,
  playing,
  size,
  reduced,
  onFirstFrame,
}) {
  const {
    locale,
    t: { film },
  } = useLanguage();
  const { packaging } = film;
  const host = useRef(null),
    input = useRef({
      progress,
      playing,
      size,
      reduced,
      onFirstFrame,
      locale,
      packaging,
    }),
    [ready, setReady] = useState(false);
  useEffect(() => {
    input.current = {
      progress,
      playing,
      size,
      reduced,
      onFirstFrame,
      locale,
      packaging,
    };
  }, [progress, playing, size, reduced, onFirstFrame, locale, packaging]);
  useEffect(() => {
    const el = host.current,
      scene = new T.Scene(),
      camera = new T.PerspectiveCamera(34, 1, 0.1, 60);
    let renderer,
      software = false;
    const canvas = document.createElement("canvas");
    // Probe once without instantiating a failing Three renderer on devices without WebGL.
    let gl = null;
    try {
      gl = canvas.getContext("webgl2", {
        alpha: true,
        antialias: true,
        powerPreference: "low-power",
      });
    } catch {}
    if (gl) {
      renderer = new T.WebGLRenderer({
        canvas,
        context: gl,
        alpha: true,
        antialias: true,
      });
      renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6));
      renderer.outputColorSpace = T.SRGBColorSpace;
      renderer.toneMapping = T.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.35;
    } else {
      software = true;
      renderer = createSoftwareRenderer(canvas);
    }
    el.appendChild(canvas);
    const ambient = new T.HemisphereLight("#fff1cd", "#371806", 2.4);
    scene.add(ambient);
    const key = new T.DirectionalLight("#ffe2aa", 4);
    key.position.set(-3, 5, 6);
    scene.add(key);
    const rim = new T.DirectionalLight("#e7f5d5", 2.8);
    rim.position.set(4, 3, -4);
    scene.add(rim);
    const soft = new T.DirectionalLight("#a88a4b", 1.7);
    soft.position.set(-4, -1, 3);
    scene.add(soft);
    const glow = new T.PointLight("#fa9c2a", 0, 12);
    glow.position.set(0, -1.5, 2);
    scene.add(glow);
    let environment;
    if (!software) {
      const studio = new T.Scene();
      studio.background = new T.Color("#966945");
      [
        [-4, 3, 3, 3, 6],
        [4, 3, -1, 2, 6],
        [0, 6, 0, 7, 2],
      ].forEach(([x, y, z, w, h]) => {
        const panel = new T.Mesh(
          new T.PlaneGeometry(w, h),
          new T.MeshBasicMaterial({
            color: new T.Color("#fff0cb").multiplyScalar(3),
            side: T.DoubleSide,
          }),
        );
        panel.position.set(x, y, z);
        panel.lookAt(0, 0, 0);
        studio.add(panel);
      });
      const pm = new T.PMREMGenerator(renderer);
      // At 256px per face this blur fits PMREM’s 20-sample limit.
      environment = pm.fromScene(studio, 0.04);
      scene.environment = environment.texture;
      pm.dispose();
      studio.traverse((o) => {
        o.geometry?.dispose();
        o.material?.dispose();
      });
    }
    const root = new T.Group();
    scene.add(root);
    const stage = new T.Mesh(
      new T.CylinderGeometry(1.9, 2, 0.075, 64),
      new T.MeshStandardMaterial({
        color: "#371806",
        roughness: 0.65,
        metalness: 0.18,
      }),
    );
    stage.position.y = -1.78;
    root.add(stage);
    const stageRim = new T.Mesh(
      new T.TorusGeometry(1.92, 0.008, 6, 72),
      new T.MeshStandardMaterial({
        color: "#947844",
        metalness: 0.65,
        roughness: 0.4,
      }),
    );
    stageRim.rotation.x = Math.PI / 2;
    stageRim.position.y = -1.735;
    root.add(stageRim);
    let seed = 1337;
    const random = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    const material = (color, extra = {}) =>
      new T.MeshStandardMaterial({ color, roughness: 0.65, ...extra });
    const skinCanvas = document.createElement("canvas");
    skinCanvas.width = skinCanvas.height = 256;
    const sx = skinCanvas.getContext("2d");
    sx.fillStyle = "#a66a34";
    sx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 340; i++) {
      const x = random() * 256;
      sx.strokeStyle = `rgba(54,25,9,${0.08 + random() * 0.27})`;
      sx.lineWidth = 0.5 + random() * 1.7;
      sx.beginPath();
      sx.moveTo(x, 0);
      sx.bezierCurveTo(x + random() * 15, 80, x - random() * 18, 170, x, 256);
      sx.stroke();
    }
    const skinTex = new T.CanvasTexture(skinCanvas);
    skinTex.colorSpace = T.SRGBColorSpace;
    const almondGeometry = new T.SphereGeometry(
        1,
        software ? 30 : 56,
        software ? 22 : 40,
      ),
      ap = almondGeometry.attributes.position,
      ac = [];
    for (let i = 0; i < ap.count; i++) {
      const x = ap.getX(i),
        y = ap.getY(i),
        z = ap.getZ(i),
        angle = Math.atan2(z, x),
        taper = 1 - 0.63 * Math.pow((y + 1) / 2, 2),
        groove =
          1 +
          0.036 * Math.sin(angle * 29 + y * 3) +
          0.013 * Math.sin(angle * 51 - y * 9);
      ap.setXYZ(
        i,
        (x * 0.65 * taper + 0.08 * y * y) * groove,
        y * 1.18,
        z * 0.4 * taper * groove,
      );
      const c = 0.69 + 0.27 * (0.5 + 0.5 * Math.sin(angle * 29 + y * 3));
      ac.push(c, c * 0.93, c * 0.82);
    }
    almondGeometry.setAttribute("color", new T.Float32BufferAttribute(ac, 3));
    almondGeometry.computeVertexNormals();
    const skin = material("#b68049", {
      map: skinTex,
      bumpMap: skinTex,
      bumpScale: 0.07,
      vertexColors: true,
      roughness: 0.68,
    });
    const almond = new T.Mesh(almondGeometry, skin);
    root.add(almond);
    const almondHand = createArtisanHand({
      radius: 0.31,
      software,
      contact: "almond",
    });
    almondHand.position.set(0, -0.45, 0);
    almond.add(almondHand);
    const almondFingers = almondHand.children[0];
    const orbitGeo = software
      ? new T.SphereGeometry(1, 14, 10)
      : almondGeometry;
    if (software) {
      const pos = orbitGeo.attributes.position,
        colors = [];
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i),
          y = pos.getY(i),
          z = pos.getZ(i),
          a = Math.atan2(z, x),
          taper = 1 - 0.63 * Math.pow((y + 1) / 2, 2);
        pos.setXYZ(
          i,
          x * 0.65 * taper + 0.08 * y * y,
          y * 1.18,
          z * 0.4 * taper,
        );
        const c = 0.75 + 0.2 * Math.sin(a * 20 + y * 4);
        colors.push(c, c * 0.93, c * 0.82);
      }
      orbitGeo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
      orbitGeo.computeVertexNormals();
    }
    const orbitAlmonds = [];
    for (let i = 0; i < 5; i++) {
      const m = new T.Mesh(orbitGeo, skin);
      m.scale.setScalar(0.22 + random() * 0.17);
      root.add(m);
      orbitAlmonds.push({
        m,
        a: (i / 5) * Math.PI * 2,
        r: 1.55 + random() * 0.35,
      });
    }
    const flesh = material("#e3c08b"),
      chipGeometry = new T.IcosahedronGeometry(1, 0),
      chips = [];
    for (let i = 0; i < 48; i++) {
      const m = new T.Mesh(chipGeometry, i % 3 === 0 ? flesh : skin);
      const sc = 0.06 + random() * 0.12;
      m.scale.set(sc, sc * (0.5 + random()), sc * 0.6);
      root.add(m);
      chips.push({
        m,
        scale: m.scale.clone(),
        d: new T.Vector3(
          random() * 2 - 1,
          random() * 1.7 - 0.5,
          random() * 2 - 1,
        ).normalize(),
        a: random() * Math.PI * 2,
        s: 1 + random() * 1.7,
      });
    }
    const dust = [];
    const dustMat = material("#d0a569", { transparent: true, opacity: 0.55 });
    for (let i = 0; i < 36; i++) {
      const m = new T.Mesh(
        new T.OctahedronGeometry(0.013 + random() * 0.012, 0),
        dustMat,
      );
      root.add(m);
      dust.push({
        m,
        a: random() * 6.28,
        r: 0.7 + random() * 1.5,
        y: random() * 3 - 1,
      });
    }
    const bowl = new T.Group();
    root.add(bowl);
    const bp = [
      [0, -1.65],
      [0.65, -1.65],
      [0.97, -1.4],
      [1.22, -0.85],
      [1.24, -0.62],
      [1.17, -0.57],
      [1.1, -0.8],
      [0.83, -1.36],
      [0, -1.4],
    ].map(([x, y]) => new T.Vector2(x, y));
    const stoneGeo = new T.LatheGeometry(bp, software ? 36 : 72),
      stoneColors = [],
      sp = stoneGeo.attributes.position;
    for (let i = 0; i < sp.count; i++) {
      const noise =
        0.6 +
        0.3 *
          (0.5 +
            0.5 *
              Math.sin(sp.getX(i) * 47 + sp.getY(i) * 79 + sp.getZ(i) * 37));
      stoneColors.push(noise, noise, noise * 0.94);
    }
    stoneGeo.setAttribute(
      "color",
      new T.Float32BufferAttribute(stoneColors, 3),
    );
    const stone = material("#58604c", { vertexColors: true, roughness: 0.94 });
    const mortar = new T.Mesh(stoneGeo, stone);
    bowl.add(mortar);
    const rimMesh = new T.Mesh(
      new T.TorusGeometry(1.205, 0.035, 8, software ? 36 : 72),
      material("#7e8165", { roughness: 0.8 }),
    );
    rimMesh.rotation.x = Math.PI / 2;
    rimMesh.position.y = -0.595;
    bowl.add(rimMesh);
    const bowlHandle = createBowlHandle(software);
    bowl.add(bowlHandle);
    const supportingHand = createArtisanHand({
      radius: 0.065,
      software,
      left: true,
    });
    placeSupportingHand(supportingHand);
    bowl.add(supportingHand);
    const pasteMat = material("#b17c42", { roughness: 0.35, metalness: 0.05 });
    const paste = new T.Mesh(
      new T.CylinderGeometry(1.04, 0.82, 0.41, software ? 36 : 64),
      pasteMat,
    );
    paste.position.y = -0.97;
    bowl.add(paste);
    const topGeo = new T.CircleGeometry(1.045, software ? 42 : 80),
      topBase = topGeo.attributes.position.array.slice();
    const pasteTop = new T.Mesh(topGeo, pasteMat);
    pasteTop.rotation.x = -Math.PI / 2;
    pasteTop.position.y = -0.755;
    bowl.add(pasteTop);
    const gold = new T.MeshPhysicalMaterial({
      color: "#d79d32",
      roughness: 0.15,
      metalness: 0.15,
      clearcoat: 1,
      clearcoatRoughness: 0.04,
    });
    const honeyMat = new T.MeshPhysicalMaterial({
      color: "#d79726",
      roughness: 0.12,
      metalness: 0.13,
      clearcoat: 1,
    });
    const oilGroup = new T.Group();
    root.add(oilGroup);
    const bottle = new T.Group();
    oilGroup.add(bottle);
    bottle.position.set(1.12, 0.85, 0);
    const bottleProfile = [
      [0, -0.5],
      [0.28, -0.5],
      [0.31, -0.4],
      [0.31, 0.45],
      [0.17, 0.66],
      [0.105, 0.73],
      [0.105, 1.1],
      [0.14, 1.12],
    ].map(([x, y]) => new T.Vector2(x, y));
    const bottleMat = new T.MeshPhysicalMaterial({
      color: "#59683b",
      transparent: true,
      opacity: 0.75,
      roughness: 0.15,
      metalness: 0.1,
      clearcoat: 1,
      side: T.DoubleSide,
    });
    bottle.add(
      new T.Mesh(
        new T.LatheGeometry(bottleProfile, software ? 24 : 48),
        bottleMat,
      ),
    );
    const bottleFood = new T.Mesh(
      new T.CylinderGeometry(0.265, 0.265, 0.78, 24),
      gold,
    );
    bottleFood.position.y = -0.04;
    bottle.add(bottleFood);
    const bottleLip = new T.Mesh(new T.TorusGeometry(0.12, 0.022, 8, 24), gold);
    bottleLip.rotation.x = Math.PI / 2;
    bottleLip.position.y = 1.12;
    bottle.add(bottleLip);
    const oilLabelCanvas = document.createElement("canvas");
    oilLabelCanvas.width = 512;
    oilLabelCanvas.height = 256;
    const ox = oilLabelCanvas.getContext("2d");
    const oilLabelTex = new T.CanvasTexture(oilLabelCanvas);
    oilLabelTex.colorSpace = T.SRGBColorSpace;
    function drawOilLabel(locale, packaging) {
      const arabic = locale === "ar";
      ox.fillStyle = "#d6d1ab";
      ox.fillRect(0, 0, 512, 256);
      ox.fillStyle = "#803b0a";
      ox.textAlign = "center";
      ox.direction = arabic ? "rtl" : "ltr";
      ox.font = arabic ? '48px "Noto Naskh Arabic Variable"' : "48px Georgia";
      ox.fillText(packaging.oil, 256, 126);
      ox.font = arabic ? '22px "Noto Sans Arabic Variable"' : "16px sans-serif";
      ox.fillText(packaging.origin, 256, 176);
      oilLabelTex.needsUpdate = true;
    }
    const bottleLabel = new T.Mesh(
      new T.CylinderGeometry(0.318, 0.318, 0.45, 24, 1, true, -1.1, 2.2),
      material("#ffffff", { map: oilLabelTex }),
    );
    bottleLabel.userData.label = oilLabelCanvas;
    bottleLabel.renderOrder = 6;
    bottleLabel.position.y = -0.05;
    bottle.add(bottleLabel);
    const oilHand = createArtisanHand({ radius: 0.31, software });
    oilHand.position.set(0, -0.03, 0);
    bottle.add(oilHand);
    const honeyGroup = new T.Group();
    root.add(honeyGroup);
    const dipper = new T.Group();
    honeyGroup.add(dipper);
    dipper.position.set(0.25, 1.28, 0);
    dipper.rotation.z = -0.65;
    const wood = material("#b78d52", { roughness: 0.55 }),
      handle = new T.Mesh(new T.CylinderGeometry(0.055, 0.07, 1.7, 12), wood);
    handle.position.y = 0.83;
    dipper.add(handle);
    const dipHead = new T.Mesh(
      new T.CylinderGeometry(0.24, 0.24, 0.47, 24),
      wood,
    );
    dipHead.position.y = -0.12;
    dipper.add(dipHead);
    for (let i = 0; i < 6; i++) {
      const ring = new T.Mesh(new T.TorusGeometry(0.24, 0.043, 8, 24), wood);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = -0.34 + i * 0.088;
      dipper.add(ring);
    }
    const honeyHand = createArtisanHand({ radius: 0.065, software });
    honeyHand.position.set(0, 0.8, 0);
    honeyHand.scale.setScalar(0.88);
    dipper.add(honeyHand);
    const pestle = new T.Group();
    root.add(pestle);
    const pestlePoints = [
      [0, -0.65],
      [0.14, -0.65],
      [0.2, -0.55],
      [0.18, -0.38],
      [0.105, -0.17],
      [0.1, 0.8],
      [0.14, 0.9],
      [0, 0.92],
    ].map(([x, y]) => new T.Vector2(x, y));
    pestle.add(
      new T.Mesh(new T.LatheGeometry(pestlePoints, software ? 18 : 36), wood),
    );
    const grindingHand = createArtisanHand({ radius: 0.1, software });
    grindingHand.position.y = 0.35;
    pestle.add(grindingHand);
    const spoon = new T.Group();
    root.add(spoon);
    const spoonHandle = new T.Mesh(
      new T.CylinderGeometry(0.035, 0.05, 1.65, software ? 10 : 18),
      wood,
    );
    spoonHandle.position.y = 0.68;
    spoon.add(spoonHandle);
    const spoonHead = new T.Mesh(
      new T.SphereGeometry(1, software ? 12 : 24, software ? 8 : 16),
      wood,
    );
    spoonHead.scale.set(0.15, 0.26, 0.06);
    spoonHead.position.y = -0.24;
    spoon.add(spoonHead);
    const stirringHand = createArtisanHand({ radius: 0.048, software });
    stirringHand.position.y = 0.78;
    stirringHand.scale.setScalar(0.9);
    spoon.add(stirringHand);
    const flowing = (mat, radius) => {
      const geo = new T.CylinderGeometry(
          radius,
          radius,
          1,
          software ? 8 : 14,
          20,
          true,
        ),
        base = geo.attributes.position.array.slice(),
        mesh = new T.Mesh(geo, mat);
      root.add(mesh);
      return { mesh, base, radius };
    };
    const oilFlow = flowing(gold, 0.035),
      honeyFlow = flowing(honeyMat, 0.074),
      fillFlow = flowing(pasteMat, 0.105);
    function updateFlow(flow, start, end, t, amplitude) {
      const pos = flow.mesh.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const v = 0.5 - flow.base[i * 3 + 1],
          y = lerp(start.y, end.y, v),
          wave = Math.sin(v * 6 + t * 2) * amplitude * Math.sin(v * Math.PI);
        pos.setXYZ(
          i,
          flow.base[i * 3] + lerp(start.x, end.x, v) + wave,
          y,
          flow.base[i * 3 + 2] + lerp(start.z, end.z, v),
        );
      }
      pos.needsUpdate = true;
      flow.mesh.geometry.computeVertexNormals();
    }
    const drops = [];
    for (let i = 0; i < 8; i++) {
      const m = new T.Mesh(
        new T.SphereGeometry(0.035 + (i % 3) * 0.012, 10, 8),
        i % 2 ? gold : honeyMat,
      );
      root.add(m);
      drops.push(m);
    }
    const ribbons = [];
    for (let j = 0; j < 3; j++) {
      const pts = [];
      for (let i = 0; i < 54; i++) {
        const t = i / 53,
          a = t * Math.PI * 3.6 + j * 0.6,
          r = lerp(1.06, 0.24, t);
        pts.push(
          new T.Vector3(
            Math.cos(a) * r,
            -0.67 + Math.sin(t * Math.PI) * (0.14 + j * 0.045),
            Math.sin(a) * r,
          ),
        );
      }
      const geo = new T.TubeGeometry(
        new T.CatmullRomCurve3(pts),
        software ? 44 : 88,
        0.055 + j * 0.012,
        software ? 5 : 9,
        false,
      );
      const m = new T.Mesh(geo, j === 0 ? honeyMat : j === 1 ? pasteMat : gold);
      bowl.add(m);
      ribbons.push(m);
    }
    const jar = new T.Group();
    root.add(jar);
    const jarProfile = [
      [0, -1.3],
      [0.55, -1.3],
      [0.73, -1.23],
      [0.77, -1.1],
      [0.77, 0.48],
      [0.74, 0.63],
      [0.7, 0.7],
      [0.7, 0.79],
      [0.74, 0.82],
    ].map(([x, y]) => new T.Vector2(x, y));
    const glass = new T.MeshPhysicalMaterial({
      color: "#e8dfbe",
      transparent: true,
      opacity: software ? 0.2 : 0.22,
      roughness: 0.04,
      metalness: 0.06,
      clearcoat: 1,
      side: T.DoubleSide,
      depthWrite: false,
    });
    const jarGlass = new T.Mesh(
      new T.LatheGeometry(jarProfile, software ? 32 : 64),
      glass,
    );
    jarGlass.renderOrder = 2;
    jar.add(jarGlass);
    const jarFood = new T.Mesh(
      new T.CylinderGeometry(0.69, 0.64, 1.86, software ? 32 : 64, 12),
      pasteMat,
    );
    jar.add(jarFood);
    const bottomRing = new T.Mesh(
      new T.TorusGeometry(0.66, 0.035, 8, 40),
      glass,
    );
    bottomRing.rotation.x = Math.PI / 2;
    bottomRing.position.y = -1.26;
    jar.add(bottomRing);
    const lid = new T.Group();
    jar.add(lid);
    const closingHand = createArtisanHand({
      radius: 0.095,
      software,
      contact: "lid",
    });
    closingHand.position.set(0.8, 0, 0);
    lid.add(closingHand);
    const jarHand = createArtisanHand({ radius: 0.77, software, left: true });
    jarHand.position.set(0, -0.65, 0);
    jar.add(jarHand);
    const lidMat = material("#c4a86b", { roughness: 0.3, metalness: 0.88 });
    lid.add(
      new T.Mesh(
        new T.CylinderGeometry(0.74, 0.74, 0.22, software ? 32 : 64),
        lidMat,
      ),
    );
    const lidTop = new T.Mesh(
      new T.CylinderGeometry(0.69, 0.73, 0.035, 32),
      lidMat,
    );
    lidTop.position.y = 0.125;
    lid.add(lidTop);
    const ridgeGeo = new T.BoxGeometry(0.012, 0.14, 0.012);
    for (let i = 0; i < 56; i++) {
      const a = (i / 56) * Math.PI * 2,
        m = new T.Mesh(ridgeGeo, lidMat);
      m.position.set(Math.sin(a) * 0.742, 0, Math.cos(a) * 0.742);
      m.rotation.y = a;
      lid.add(m);
    }
    const labelCanvas = document.createElement("canvas");
    labelCanvas.width = 768;
    labelCanvas.height = 512;
    const labelTex = new T.CanvasTexture(labelCanvas);
    labelTex.colorSpace = T.SRGBColorSpace;
    const labelMat = material("#ffffff", { map: labelTex, transparent: true });
    const label = new T.Mesh(
      software
        ? new T.PlaneGeometry(1.28, 0.9, 12, 6)
        : new T.CylinderGeometry(0.78, 0.78, 0.9, 32, 1, true, -0.95, 1.9),
      labelMat,
    );
    label.position.set(0, -0.35, software ? 0.79 : 0);
    label.renderOrder = 10;
    label.userData.label = labelCanvas;
    jar.add(label);
    let labelSize, labelLocale;
    const refreshLabelFonts = () => {
      if (input.current.locale === "ar") labelLocale = undefined;
    };
    document.fonts.addEventListener("loadingdone", refreshLabelFonts);
    function drawLabel(size, locale, packaging) {
      const c = labelCanvas.getContext("2d");
      const arabic = locale === "ar";
      c.fillStyle = "#ffe8c4";
      c.fillRect(0, 0, 768, 512);
      c.fillStyle = "#5c2709";
      c.fillRect(0, 0, 768, 9);
      c.fillRect(0, 503, 768, 9);
      c.textAlign = "center";
      c.direction = arabic ? "rtl" : "ltr";
      c.font = arabic ? '24px "Noto Sans Arabic Variable"' : "18px sans-serif";
      c.fillText(packaging.origin, 384, 68);
      c.font = "bold 142px Georgia";
      c.fillText(packaging.brand, 384, 247);
      c.font = arabic ? '25px "Noto Sans Arabic Variable"' : "17px sans-serif";
      c.fillText(packaging.ingredients, 384, 317);
      c.font = arabic
        ? '30px "Noto Naskh Arabic Variable"'
        : "italic 26px Georgia";
      c.fillText(packaging.tagline, 384, 393);
      c.font = arabic ? '24px "Noto Sans Arabic Variable"' : "19px sans-serif";
      c.fillText(formatWeight(locale, size), 384, 465);
      labelTex.needsUpdate = true;
    }
    let dragging = false,
      lastX = 0,
      lastY = 0,
      yaw = 0,
      pitch = 0,
      visible = true,
      width = 0,
      height = 0;
    const down = (e) => {
      dragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
      el.setPointerCapture(e.pointerId);
    };
    const move = (e) => {
      if (!dragging) return;
      yaw += (e.clientX - lastX) * 0.006;
      pitch = Math.max(
        -0.3,
        Math.min(0.3, pitch + (e.clientY - lastY) * 0.002),
      );
      lastX = e.clientX;
      lastY = e.clientY;
    };
    const up = () => {
      dragging = false;
    };
    const keyboard = (e) => {
      if (["ArrowLeft", "ArrowRight"].includes(e.key)) {
        e.preventDefault();
        yaw += e.key === "ArrowLeft" ? -0.15 : 0.15;
      }
    };
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    el.addEventListener("keydown", keyboard);
    const resize = new ResizeObserver(() => {
      width = el.clientWidth;
      height = el.clientHeight;
      if (!width || !height) return;
      renderer.setSize(width, height);
      needsFrame = true;
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    });
    resize.observe(el);
    const io = new IntersectionObserver(([v]) => {
      visible = v.isIntersecting;
    });
    io.observe(el);
    const handGroups = [
      almondHand,
      supportingHand,
      oilHand,
      honeyHand,
      grindingHand,
      stirringHand,
      closingHand,
      jarHand,
    ];
    const startVector = new T.Vector3(),
      endVector = new T.Vector3();
    let frame,
      last = 0,
      time = 0,
      needsFrame = true,
      rendered = false,
      currentP = input.current.progress;
    function animate(now) {
      frame = requestAnimationFrame(animate);
      if (!visible || document.hidden || !width || !height) return;
      // Warm up one frame behind the photo, then idle until interaction.
      if (!needsFrame && !input.current.playing && input.current.progress === 0) {
        currentP = 0;
        return;
      }
      if (now - last < (software ? 32 : 15)) return;
      const dt = Math.min(now - last, 80);
      last = now;
      const inputValue = input.current;
      const p = clamp(inputValue.progress);
      currentP = smoothSceneProgress(currentP, p, dt, inputValue.reduced);
      const q = currentP,
        outro = sampleOutro(q, p);
      for (const hand of handGroups) hand.visible = true;
      if (!inputValue.reduced) time += dt * 0.001;
      if (labelLocale !== inputValue.locale) {
        drawOilLabel(inputValue.locale, inputValue.packaging);
      }
      if (labelSize !== inputValue.size || labelLocale !== inputValue.locale) {
        drawLabel(inputValue.size, inputValue.locale, inputValue.packaging);
        labelSize = inputValue.size;
        labelLocale = inputValue.locale;
      }
      const shatter = between(q, 0.125, 0.165),
        gather = between(q, 0.145, 0.205),
        bowlIn = between(q, 0.045, 0.082),
        final = between(q, 0.79, 0.87),
        finish = between(q, 0.91, 0.97);
      root.rotation.y =
        yaw + (inputValue.reduced ? 0 : Math.sin(time * 0.12) * 0.045);
      root.rotation.x = pitch;
      almond.visible = q < 0.17;
      const reaching = between(q, 0, 0.018);
      const gripping = between(q, 0.008, 0.019);
      const lifting = between(q, 0.019, 0.038);
      const placing = between(q, 0.038, 0.094);
      const releasing = between(q, 0.094, 0.112);
      const dropping = between(q, 0.097, 0.116);
      almond.position.set(
        -placing * 0.15,
        lerp(0.55 + lifting * 0.23, -0.24, placing) - dropping * 0.52,
        0,
      );
      almond.scale.setScalar(
        lerp(1.05, 0.55, placing) * (1 - between(q, 0.13, 0.17)),
      );
      almond.rotation.set(
        0.15,
        lerp(-0.62, -0.48, placing),
        lerp(-0.35 + lifting * 0.14, 0.1, placing),
      );
      almondHand.visible = releasing < 1;
      almondHand.position.y = -0.45 + dropping * (0.52 / 0.55);
      almondHand.position.x = (1 - reaching) * 0.42 + releasing * 3;
      almondFingers.morphTargetInfluences[0] = 1 - gripping + releasing;
      const grindIn = between(q, 0.112, 0.128),
        grindOut = between(q, 0.163, 0.193),
        grindPhase = (q - 0.1) * Math.PI * 90;
      pestle.visible = q > 0.112 && q < 0.195;
      pestle.position.set(
        lerp(3, 0.08, grindIn) + grindOut * 3,
        -0.04 + Math.sin(grindPhase) * 0.13 + (1 - grindIn) * 1.6,
        Math.cos(grindPhase) * 0.06,
      );
      pestle.rotation.set(
        0.09 * Math.sin(grindPhase),
        0.05,
        0.08 * Math.cos(grindPhase),
      );
      orbitAlmonds.forEach(({ m, a, r }, i) => {
        m.visible = q < 0.19;
        m.position.set(
          Math.cos(a + time * 0.08) * r * (1 - gather),
          0.6 + Math.sin(a + time * 0.08) * 1.15 - gather * 1.5,
          Math.sin(a + time * 0.08) * 0.8,
        );
        m.rotation.set(a, q * 6 + time * 0.12, a * 0.5);
        m.scale.setScalar((0.23 + (i % 3) * 0.05) * (1 - gather));
      });
      chips.forEach(({ m, d, s, a, scale }) => {
        m.visible = q > 0.125 && q < 0.215;
        const expansion = shatter * s * (1 - gather);
        m.position.set(
          d.x * expansion * (1 - gather) +
            Math.cos(a + gather * 7) * 0.6 * gather,
          0.55 + d.y * expansion - gather * 1.35,
          d.z * expansion * (1 - gather) +
            Math.sin(a + gather * 7) * 0.6 * gather,
        );
        m.rotation.set(a + q * 18, a + shatter * 5, a + q * 14);
        m.scale.copy(scale).multiplyScalar((1 - gather * 0.92) * shatter);
      });
      dust.forEach(({ m, a, r, y }, i) => {
        m.visible = q < 0.8;
        m.position.set(
          Math.cos(a + time * 0.05) * r,
          y + Math.sin(time * 0.4 + i) * 0.09,
          Math.sin(a + time * 0.05) * r,
        );
      });
      glow.intensity =
        (1 - between(q, 0.17, 0.23)) * between(q, 0.025, 0.06) * 2;
      const bowlExit = between(q, 0.935, 0.955);
      bowl.visible = bowlIn > 0 && q < 0.955;
      bowl.scale.setScalar(Math.max(0.001, bowlIn));
      bowl.position.set(
        -final * 0.95 - bowlExit * 3.6,
        final * 2.2 + bowlExit * 1.8,
        -final * 0.15,
      );
      bowl.rotation.z = -final * 0.76 - bowlExit * 0.25;
      bowl.rotation.y = Math.sin((q - 0.6) * Math.PI * 20) * 0.018;
      supportingHand.visible = q > 0.08;
      const stirPhase = (q - 0.6) * Math.PI * 28,
        pose = stirringPose(q);
      spoon.visible = q > 0.598 && q < 0.798;
      spoon.position.set(pose.x, pose.y, pose.z);
      spoon.rotation.set(pose.rx, -0.1, pose.rz);
      paste.scale.y =
        (0.35 + 0.65 * between(q, 0.17, 0.59)) *
        Math.max(0.06, 1 - between(q, 0.835, 0.935));
      paste.position.y = -1.2 + paste.scale.y * 0.205;
      pasteTop.position.y = paste.position.y + paste.scale.y * 0.205;
      const mix = between(q, 0.59, 0.67) * (1 - between(q, 0.77, 0.83));
      ribbons.forEach((m, i) => {
        m.visible = mix > 0.001;
        m.scale.setScalar(Math.max(0.001, mix));
        m.rotation.y = -stirPhase + i * 0.5;
      });
      const topPos = topGeo.attributes.position;
      for (let i = 0; i < topPos.count; i++) {
        const x = topBase[i * 3],
          y = topBase[i * 3 + 1],
          r = Math.hypot(x, y);
        topPos.setZ(i, Math.sin(r * 13 - q * 80) * 0.03 * mix * (1 - r * 0.6));
      }
      topPos.needsUpdate = true;
      oilGroup.visible = q > 0.198 && q < 0.403;
      oilGroup.position.x =
        3.2 * (1 - between(q, 0.198, 0.23)) + 3.2 * between(q, 0.369, 0.403);
      bottle.rotation.z =
        lerp(0.05, 1.02, between(q, 0.185, 0.235)) -
        between(q, 0.365, 0.415) * 0.6;
      bottle.position.y = 0.85 + Math.sin(q * 18) * 0.015;
      bottle.updateMatrix();
      const oilOn = between(q, 0.23, 0.25) * (1 - between(q, 0.365, 0.398));
      oilFlow.mesh.visible = oilOn > 0.01;
      oilFlow.mesh.scale.set(1, 1, 1);
      gold.transparent = true;
      gold.opacity = oilOn > 0 ? Math.max(0.25, oilOn) : 1;
      if (oilFlow.mesh.visible) {
        startVector
          .set(0, 1.13, 0)
          .applyMatrix4(bottle.matrix)
          .add(oilGroup.position);
        endVector.set(-0.15, -0.74, 0);
        updateFlow(oilFlow, startVector, endVector, q * 48, 0.018);
      }
      honeyGroup.visible = q > 0.405 && q < 0.595;
      honeyGroup.position.x =
        3.1 * (1 - between(q, 0.405, 0.435)) + 3.1 * between(q, 0.56, 0.595);
      dipper.rotation.z = -0.65 + Math.sin(q * 22) * 0.035;
      dipper.position.y = 1.28 + Math.sin(q * 19) * 0.025;
      dipper.updateMatrix();
      const honeyOn = between(q, 0.435, 0.45) * (1 - between(q, 0.555, 0.59));
      honeyFlow.mesh.visible = honeyOn > 0.01;
      if (honeyFlow.mesh.visible) {
        startVector
          .set(0, -0.37, 0)
          .applyMatrix4(dipper.matrix)
          .add(honeyGroup.position);
        endVector.set(0.1, -0.69, 0.03);
        updateFlow(honeyFlow, startVector, endVector, q * 48, 0.04);
      }
      drops.forEach((m, i) => {
        const a = (q * 38 + i / 8) % 1;
        m.visible = (oilOn > 0.2 || honeyOn > 0.2) && i < 4;
        m.position.set(
          0.07 + Math.sin(i * 3) * 0.08,
          1.1 - a * 1.8,
          Math.cos(i) * 0.045,
        );
        m.scale.set(0.7, 1.4, 0.7);
      });
      jar.visible = q > 0.79;
      jar.scale.setScalar(1);
      jar.position.set(0.1 + (1 - final) * 3, -0.08, 0);
      jar.rotation.y = -0.1 + finish * 0.15;
      jar.rotation.z = -0.06 * (1 - finish);
      const fill = between(q, 0.835, 0.935);
      jarFood.scale.y = Math.max(0.001, fill);
      jarFood.position.y = -1.25 + fill * 0.93;
      const closing = outro.closing;
      lid.visible = q > 0.956;
      lid.position.set(
        3.2 * (1 - between(q, 0.956, 0.968)),
        lerp(1.9, 0.92, closing),
        0,
      );
      lid.rotation.y = (1 - closing) * 0.55;
      labelMat.opacity = between(q, 0.91, 0.96);
      const release = outro.release;
      closingHand.visible = outro.showClosingHand;
      closingHand.position.set(0.8 + release * 3, release * 0.45, 0);
      closingHand.rotation.z = -release * 0.2;
      jarHand.visible = outro.showJarHand;
      jarHand.position.x = -release * 3;
      const fillOn = between(q, 0.83, 0.85) * (1 - between(q, 0.925, 0.936));
      fillFlow.mesh.visible = fillOn > 0.01;
      if (fillFlow.mesh.visible) {
        bowl.updateMatrix();
        startVector.set(1.18, -0.6, 0).applyMatrix4(bowl.matrix);
        endVector.set(jar.position.x, -1.33 + fill * 1.86, 0);
        updateFlow(fillFlow, startVector, endVector, q * 48, 0.025);
      }
      const pourShot = between(q, 0.79, 0.86) * (1 - between(q, 0.945, 0.98));
      const targetY =
        lerp(0.45, -0.25, between(q, 0.07, 0.24)) + pourShot * 0.65;
      const angle = lerp(0.06, 0.12, between(q, 0.6, 0.8));
      const distance =
        width < 500
          ? 8.4
          : lerp(8.5, 7.8, between(q, 0.18, 0.28)) +
            between(q, 0.79, 0.96) * 0.7 +
            pourShot * 0.7;
      const cameraLift = Math.sin(between(q, 0.55, 0.85) * Math.PI) * 2.1;
      camera.position.set(
        Math.sin(angle) * distance,
        1.45 + cameraLift + pourShot * 0.5,
        Math.cos(angle) * distance,
      );
      camera.lookAt(0, targetY, 0);
      if (outro.hideAllHands)
        for (const hand of handGroups) hand.visible = false;
      renderer.render(scene, camera);
      needsFrame = false;
      if (!rendered) {
        rendered = true;
        inputValue.onFirstFrame?.();
      }
    }
    frame = requestAnimationFrame(animate);
    setReady(true);
    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      io.disconnect();
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
      el.removeEventListener("keydown", keyboard);
      const geos = new Set(),
        mats = new Set();
      scene.traverse((o) => {
        if (o.geometry) geos.add(o.geometry);
        if (o.material)
          (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) =>
            mats.add(m),
          );
      });
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
      skinTex.dispose();
      labelTex.dispose();
      oilLabelTex.dispose();
      environment?.dispose();
      renderer.dispose();
      canvas.remove();
      document.fonts.removeEventListener("loadingdone", refreshLabelFonts);
    };
  }, []);
  return (
    <div
      className="amlou-world"
      ref={host}
      tabIndex={0}
      role="region"
      aria-label={film.worldLabel}
    >
      {!ready && <span className="world-loading">{film.loading}</span>}
    </div>
  );
}
