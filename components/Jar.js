"use client";
import { useEffect, useRef, useState } from "react";
import * as THREE from "three";

export default function Jar({ size = 250, exploded = false, fill = 1 }) {
  const host = useRef(null);
  const controls = useRef({ size, exploded, fill });
  const [fallback, setFallback] = useState(false);
  const [fallbackRotation, setFallbackRotation] = useState(-10);
  const fallbackDrag = useRef(null);
  useEffect(() => {
    controls.current = { size, exploded, fill };
  }, [size, exploded, fill]);
  useEffect(() => {
    const el = host.current;
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: true,
        powerPreference: "low-power",
      });
    } catch {
      setFallback(true);
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.5;
    el.appendChild(renderer.domElement);
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 60);
    camera.position.set(0, 1, 10.2);
    camera.lookAt(0, 0.15, 0);
    scene.add(new THREE.HemisphereLight(0xfff6de, 0x473b20, 3));
    const key = new THREE.DirectionalLight(0xfff7dc, 4.5);
    key.position.set(-3, 5, 6);
    scene.add(key);
    const rim = new THREE.DirectionalLight(0xffffff, 3);
    rim.position.set(4, 2, -3);
    scene.add(rim);
    const fill = new THREE.DirectionalLight(0xd5edce, 1);
    fill.position.set(2, 1, 5);
    scene.add(fill);
    const studio = new THREE.Scene();
    studio.background = new THREE.Color("#ada592");
    [
      [-4, 3, 2, 3, 6],
      [4, 2, 0, 2, 5],
      [0, 5, -3, 6, 2],
    ].forEach(([x, y, z, w, h]) => {
      const panel = new THREE.Mesh(
        new THREE.PlaneGeometry(w, h),
        new THREE.MeshBasicMaterial({
          color: new THREE.Color("#fff8df").multiplyScalar(3),
          side: THREE.DoubleSide,
        }),
      );
      panel.position.set(x, y, z);
      panel.lookAt(0, 0, 0);
      studio.add(panel);
    });
    const pmrem = new THREE.PMREMGenerator(renderer);
    const env = pmrem.fromScene(studio, 0.08);
    scene.environment = env.texture;
    pmrem.dispose();
    studio.traverse((o) => {
      o.geometry?.dispose();
      if (o.material) o.material.dispose();
    });
    const root = new THREE.Group();
    scene.add(root);
    const jar = new THREE.Group();
    root.add(jar);
    jar.rotation.z = -0.09;
    jar.rotation.y = -0.22;
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: "#e5d3a5",
      metalness: 0,
      roughness: 0.08,
      transparent: true,
      opacity: 0.28,
      clearcoat: 1,
      envMapIntensity: 1.6,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const profile = [
      [0, -1.23],
      [0.72, -1.23],
      [0.92, -1.18],
      [0.99, -1.07],
      [1, -0.8],
      [1, 0.62],
      [0.97, 0.83],
      [0.86, 0.98],
      [0.86, 1.16],
      [0.9, 1.2],
    ].map(([x, y]) => new THREE.Vector2(x, y));
    const glass = new THREE.Mesh(
      new THREE.LatheGeometry(profile, 80),
      glassMat,
    );
    glass.renderOrder = 2;
    jar.add(glass);
    const foodMat = new THREE.MeshStandardMaterial({
      color: "#ad753c",
      roughness: 0.54,
      envMapIntensity: 0.35,
    });
    const food = new THREE.Mesh(
      new THREE.CylinderGeometry(0.94, 0.91, 1.96, 80),
      foodMat,
    );
    food.position.y = -0.18;
    jar.add(food);
    const surface = new THREE.Mesh(
      new THREE.SphereGeometry(0.945, 64, 24),
      foodMat,
    );
    surface.scale.y = 0.065;
    surface.position.y = 0.79;
    jar.add(surface);
    const glassBottom = new THREE.Mesh(
      new THREE.TorusGeometry(0.88, 0.065, 12, 64),
      glassMat,
    );
    glassBottom.rotation.x = Math.PI / 2;
    glassBottom.position.y = -1.18;
    jar.add(glassBottom);
    const lid = new THREE.Group();
    jar.add(lid);
    lid.position.y = 1.24;
    const gold = new THREE.MeshStandardMaterial({
      color: "#bfa369",
      metalness: 0.88,
      roughness: 0.32,
    });
    const lidBody = new THREE.Mesh(
      new THREE.CylinderGeometry(0.98, 0.98, 0.32, 80),
      gold,
    );
    lid.add(lidBody);
    const top = new THREE.Mesh(
      new THREE.CylinderGeometry(0.91, 0.96, 0.06, 80),
      gold,
    );
    top.position.y = 0.18;
    lid.add(top);
    const ridgeGeo = new THREE.BoxGeometry(0.018, 0.19, 0.018);
    for (let i = 0; i < 100; i++) {
      const a = (i / 100) * Math.PI * 2;
      const ridge = new THREE.Mesh(ridgeGeo, gold);
      ridge.position.set(Math.sin(a) * 0.983, -0.02, Math.cos(a) * 0.983);
      ridge.rotation.y = a;
      lid.add(ridge);
    }
    const capCanvas = document.createElement("canvas");
    capCanvas.width = 512;
    capCanvas.height = 512;
    const cx = capCanvas.getContext("2d");
    cx.fillStyle = "#c3ac77";
    cx.fillRect(0, 0, 512, 512);
    cx.strokeStyle = "#6e643d";
    cx.lineWidth = 2;
    cx.beginPath();
    cx.arc(256, 256, 215, 0, Math.PI * 2);
    cx.stroke();
    cx.fillStyle = "#775338";
    cx.textAlign = "center";
    cx.font = "italic 100px Georgia";
    cx.fillText("a.", 256, 285);
    const capTex = new THREE.CanvasTexture(capCanvas);
    capTex.colorSpace = THREE.SRGBColorSpace;
    const capSeal = new THREE.Mesh(
      new THREE.CircleGeometry(0.88, 64),
      new THREE.MeshStandardMaterial({
        map: capTex,
        roughness: 0.55,
        metalness: 0.35,
      }),
    );
    capSeal.rotation.x = -Math.PI / 2;
    capSeal.position.y = 0.215;
    lid.add(capSeal);
    const labelCanvas = document.createElement("canvas");
    labelCanvas.width = 1536;
    labelCanvas.height = 768;
    const labelTex = new THREE.CanvasTexture(labelCanvas);
    labelTex.colorSpace = THREE.SRGBColorSpace;
    labelTex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    const label = new THREE.Mesh(
      new THREE.CylinderGeometry(1.008, 1.008, 1.39, 96, 1, true, -1.45, 2.9),
      new THREE.MeshStandardMaterial({
        map: labelTex,
        roughness: 0.93,
        side: THREE.DoubleSide,
      }),
    );
    label.position.y = -0.24;
    label.renderOrder = 3;
    jar.add(label);
    let previousSize = 0;
    function drawLabel(weight) {
      const x = labelCanvas.getContext("2d");
      x.fillStyle = "#f7efdc";
      x.fillRect(0, 0, 1536, 768);
      x.fillStyle = "#5c2709";
      x.fillRect(0, 0, 1536, 17);
      x.fillRect(0, 751, 1536, 17);
      x.textAlign = "center";
      x.font = "23px sans-serif";
      x.fillText("L’ O R   D U   M A R O C", 768, 105);
      x.font = "italic 212px Georgia";
      x.fillText("AMLY", 768, 350);
      x.font = "28px sans-serif";
      x.fillText("A M A N D E S  ·  A R G A N  ·  M I E L", 768, 427);
      x.strokeStyle = "#a38e5e";
      x.lineWidth = 2;
      x.beginPath();
      x.moveTo(370, 485);
      x.lineTo(1166, 485);
      x.stroke();
      x.font = "italic 36px Georgia";
      x.fillText("Le goût des choses simples.", 768, 560);
      x.font = "25px sans-serif";
      x.fillText("RECETTE TRADITIONNELLE     •     " + weight + " g", 768, 671);
      labelTex.needsUpdate = true;
    }
    // Individually shaped almonds surround the jar without requiring a model download.
    const almondGeo = new THREE.SphereGeometry(1, 24, 20);
    const pos = almondGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i),
        y = pos.getY(i),
        z = pos.getZ(i);
      const taper = 1 - 0.48 * Math.pow((y + 1) / 2, 2);
      pos.setXYZ(i, x * 0.43 * taper, y * 0.78, z * 0.29 * taper);
    }
    almondGeo.computeVertexNormals();
    const skin = document.createElement("canvas");
    skin.width = skin.height = 256;
    const sx = skin.getContext("2d");
    sx.fillStyle = "#aa6d35";
    sx.fillRect(0, 0, 256, 256);
    let seed = 42;
    const random = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    for (let i = 0; i < 260; i++) {
      const xx = random() * 256;
      sx.strokeStyle = `rgba(66,31,12,${0.08 + random() * 0.2})`;
      sx.lineWidth = 0.4 + random() * 2;
      sx.beginPath();
      sx.moveTo(xx, 0);
      sx.bezierCurveTo(
        xx + random() * 30,
        80,
        xx - random() * 24,
        170,
        xx + random() * 8,
        256,
      );
      sx.stroke();
    }
    const skinTex = new THREE.CanvasTexture(skin);
    skinTex.colorSpace = THREE.SRGBColorSpace;
    const almondMat = new THREE.MeshStandardMaterial({
      map: skinTex,
      bumpMap: skinTex,
      bumpScale: 0.04,
      roughness: 0.78,
    });
    const almonds = [];
    [
      [-1.65, 1.1, 0.2, 0.62],
      [1.65, -0.6, 0.8, 0.7],
      [1.45, 1.95, -0.6, 0.38],
      [-1.6, -1.4, 0.6, 0.44],
      [-0.9, 2.05, -0.8, 0.3],
    ].forEach(([x, y, z, s], i) => {
      const m = new THREE.Mesh(almondGeo, almondMat);
      m.position.set(x, y, z);
      m.scale.setScalar(s);
      m.rotation.set(0.3 + i * 0.4, 0.5, i * 0.9);
      root.add(m);
      almonds.push({ m, y });
    });
    const shadowCanvas = document.createElement("canvas");
    shadowCanvas.width = shadowCanvas.height = 128;
    const sc = shadowCanvas.getContext("2d");
    const gr = sc.createRadialGradient(64, 64, 3, 64, 64, 64);
    gr.addColorStop(0, "rgba(58,45,20,.35)");
    gr.addColorStop(1, "rgba(58,45,20,0)");
    sc.fillStyle = gr;
    sc.fillRect(0, 0, 128, 128);
    const shadowTex = new THREE.CanvasTexture(shadowCanvas);
    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(4.4, 1.15),
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        depthWrite: false,
      }),
    );
    shadow.position.set(0, -1.83, -0.3);
    scene.add(shadow);
    let width = 0,
      height = 0;
    const resize = () => {
      width = el.clientWidth;
      height = el.clientHeight;
      renderer.setSize(width, height);
      camera.aspect = width / height;
      camera.position.z = width < 400 ? 11.5 : 10.2;
      camera.updateProjectionMatrix();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(el);
    resize();
    const reduce = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    let visible = true;
    const intersection = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
    });
    intersection.observe(el);
    let dragging = false,
      lastX = 0,
      rotation = -0.22,
      lastTouch = 0;
    const down = (e) => {
      dragging = true;
      lastX = e.clientX;
      lastTouch = performance.now();
      el.setPointerCapture(e.pointerId);
      el.style.cursor = "grabbing";
    };
    const move = (e) => {
      if (!dragging) return;
      rotation += (e.clientX - lastX) * 0.009;
      lastX = e.clientX;
    };
    const up = () => {
      dragging = false;
      lastTouch = performance.now();
      el.style.cursor = "grab";
    };
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    const keyboard = (e) => {
      if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
        e.preventDefault();
        rotation += e.key === "ArrowLeft" ? -0.25 : 0.25;
        lastTouch = performance.now();
      }
    };
    el.addEventListener("keydown", keyboard);
    let frameId;
    const clock = new THREE.Clock();
    let separation = 0;
    function tick() {
      frameId = requestAnimationFrame(tick);
      if (!visible || document.hidden) return;
      const t = clock.getElapsedTime();
      const { size, exploded, fill } = controls.current;
      food.scale.y = Math.max(0.001, fill);
      food.position.y = -1.16 + fill * 0.98;
      surface.position.y = -1.16 + fill * 1.96;
      surface.visible = fill > 0.02;
      label.material.transparent = true;
      label.material.opacity = Math.max(0, (fill - 0.65) / 0.35);
      if (previousSize !== size) {
        drawLabel(size);
        previousSize = size;
      }
      separation += (Number(exploded) - separation) * 0.08;
      lid.position.y = 1.24 + separation * 0.96;
      lid.rotation.y = separation * 0.7;
      if (!reduce && !dragging && performance.now() - lastTouch > 2500)
        rotation += 0.0015;
      jar.rotation.y += (rotation - jar.rotation.y) * 0.1;
      root.position.y = reduce ? 0 : Math.sin(t * 0.85) * 0.055;
      jar.rotation.z = -0.09 + (reduce ? 0 : Math.sin(t * 0.6) * 0.025);
      almonds.forEach(({ m, y }, i) => {
        m.position.y = y + (reduce ? 0 : Math.sin(t * 0.7 + i) * 0.11);
        if (!reduce) m.rotation.y += 0.002;
      });
      renderer.render(scene, camera);
    }
    tick();
    return () => {
      cancelAnimationFrame(frameId);
      observer.disconnect();
      intersection.disconnect();
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
      el.removeEventListener("keydown", keyboard);
      const geometries = new Set(),
        materials = new Set();
      scene.traverse((o) => {
        if (o.geometry) geometries.add(o.geometry);
        if (o.material)
          (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) =>
            materials.add(m),
          );
      });
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      [labelTex, capTex, skinTex, shadowTex].forEach((t) => t.dispose());
      env.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);
  return (
    <div
      className="jar-view"
      ref={host}
      onPointerDown={(e) => {
        if (!fallback) return;
        fallbackDrag.current = e.clientX;
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        if (!fallback || fallbackDrag.current === null) return;
        const delta = e.clientX - fallbackDrag.current;
        setFallbackRotation((v) =>
          Math.max(-40, Math.min(40, v + delta * 0.25)),
        );
        fallbackDrag.current = e.clientX;
      }}
      onPointerUp={() => {
        fallbackDrag.current = null;
      }}
      onPointerCancel={() => {
        fallbackDrag.current = null;
      }}
      onKeyDown={(e) => {
        if (fallback && (e.key === "ArrowLeft" || e.key === "ArrowRight")) {
          e.preventDefault();
          setFallbackRotation((v) =>
            Math.max(-40, Math.min(40, v + (e.key === "ArrowLeft" ? -5 : 5))),
          );
        }
      }}
      tabIndex={0}
      role="img"
      aria-label={`Bocal d’amlou de ${size} g en 3D. Faites glisser ou utilisez les flèches du clavier pour tourner.`}
    >
      {fallback && (
        <div
          className="mini-jar fallback-jar"
          style={{
            transform: `rotate(${fallbackRotation}deg) scale(1.6)`,
            background: `linear-gradient(to top,#ac7c43 0%,#b9884c ${fill * 100}%,#ffffff06 ${fill * 100}%,#ffffff06 100%)`,
          }}
        >
          <div
            className="mini-lid"
            style={{
              translate: exploded ? "0 -45px" : "0 0",
              rotate: exploded ? "8deg" : "0deg",
            }}
          />
          <div
            className="mini-label"
            style={{ opacity: Math.max(0, (fill - 0.65) / 0.35) }}
          >
            <small>L’OR DU MAROC</small>
            <b>AMLY</b>
            <span>AMANDES · ARGAN · MIEL</span>
            <i>Le goût des choses simples.</i>
            <small>{size} g</small>
          </div>
        </div>
      )}
    </div>
  );
}
