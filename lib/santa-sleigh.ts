import * as THREE from "three";

/**
 * Altitude of Santa's orbit above the surface, in globe radii. High enough
 * that most of the far side of each lap still shows around the globe's edge.
 */
const ORBIT_ALTITUDE = 0.45;
const LAP_SECONDS = 26;
const ORBIT_TILT_DEGREES = 28;
/** Slow turn of the orbit plane, so each lap crosses different latitudes. */
const PRECESSION_PER_SECOND = 0.035;
/** Sprite height as a share of the view; it keeps the same size on screen at any zoom. */
const SPRITE_HEIGHT = 0.06;
const SPRITE_ASPECT = 340 / 120;
/** Santa fades out below this camera altitude, so he never fills the screen up close. */
const FADE_OUT_BELOW = 0.95;
const FADE_IN_ABOVE = 1.25;
const TRAIL_POINTS = 80;
const TRAIL_SAMPLE_MS = 35;
/** Most the sleigh tilts to follow its path on screen, in radians. */
const MAX_TILT = 0.55;

// Santa, his sleigh and three reindeer, facing right. Rudolph leads.
const SLEIGH_SVG = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 340 120">
<defs>
  <radialGradient id="nose"><stop offset="0" stop-color="#ffe0e0"/><stop offset="0.3" stop-color="#ff3b3b"/><stop offset="1" stop-color="#ff3b3b" stop-opacity="0"/></radialGradient>
  <g id="deer">
    <path d="M-12 5 L-22 13 L-25 12" stroke="#4a2e16" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M10 5 L20 11 L22 9" stroke="#4a2e16" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
    <ellipse cx="0" cy="0" rx="17" ry="8" fill="#9a6232"/>
    <ellipse cx="2" cy="3.5" rx="12" ry="3.6" fill="#c08a52"/>
    <path d="M-9 5 L-17 16 L-20 16" stroke="#7a4a22" stroke-width="3.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M7 5 L15 15 L18 14" stroke="#7a4a22" stroke-width="3.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M-16 -4 q-6 -4 -7 1 q4 1 7 2z" fill="#f2e3c6"/>
    <path d="M9 -4 Q14 -12 17 -18 L24 -15 Q20 -6 15 3 Z" fill="#9a6232"/>
    <path d="M11 -7 L20 -4" stroke="#d93a43" stroke-width="3" stroke-linecap="round"/>
    <circle cx="16" cy="-3" r="2" fill="#f6c453"/>
    <ellipse cx="24" cy="-18" rx="7.5" ry="4.5" fill="#9a6232" transform="rotate(18 24 -18)"/>
    <path d="M18 -21 l-6 -3 l4 5z" fill="#7a4a22"/>
    <path d="M19 -22 Q16 -31 10 -35 M15 -29 l-6 0 M22 -22 Q25 -31 23 -38 M24 -31 l5 -3" stroke="#efdcb4" stroke-width="2" fill="none" stroke-linecap="round"/>
    <circle cx="25.5" cy="-19.5" r="1.1" fill="#1d1208"/>
    <circle cx="31" cy="-15.5" r="1.8" fill="#2a1a0e"/>
  </g>
</defs>
<path d="M111 52 Q150 60 186 61 L244 53 L302 47" stroke="#f6c453" stroke-width="1.4" fill="none"/>
<use href="#deer" xlink:href="#deer" x="170" y="64"/>
<use href="#deer" xlink:href="#deer" x="228" y="56"/>
<use href="#deer" xlink:href="#deer" x="286" y="50"/>
<circle cx="317" cy="34.5" r="8" fill="url(#nose)"/>
<circle cx="317" cy="34.5" r="2.4" fill="#ff3b3b"/>
<path d="M30 66 Q24 34 44 30 Q60 30 58 66Z" fill="#7a5532"/>
<rect x="34" y="36" width="12" height="11" rx="1" fill="#2f9e5b"/>
<path d="M40 36 v11 M34 41.5 h12" stroke="#f6c453" stroke-width="1.8"/>
<rect x="46" y="29" width="9" height="9" rx="1" fill="#4a7bd9"/>
<path d="M50.5 29 v9" stroke="#fbf7f0" stroke-width="1.5"/>
<path d="M64 68 Q62 42 78 38 Q94 40 94 68Z" fill="#d93a43"/>
<path d="M64 60 H94" stroke="#1d1d1d" stroke-width="5"/>
<rect x="75" y="57" width="6" height="6" fill="#f6c453"/>
<path d="M86 50 Q98 54 108 52" stroke="#d93a43" stroke-width="7" stroke-linecap="round" fill="none"/>
<circle cx="110" cy="52" r="3.6" fill="#1d1d1d"/>
<path d="M70 32 Q68 50 79 52 Q90 50 88 32Z" fill="#fbf7f0"/>
<circle cx="79" cy="28" r="7.5" fill="#f4c7a1"/>
<circle cx="83" cy="27" r="1" fill="#1d1208"/>
<path d="M79 33.5 q4 -2.4 8.5 0" stroke="#fbf7f0" stroke-width="2.6" fill="none" stroke-linecap="round"/>
<path d="M70 24 Q72 9 84 9 Q91 11 95 20 L87 22Z" fill="#d93a43"/>
<circle cx="96" cy="20" r="3.4" fill="#fbf7f0"/>
<rect x="68" y="21" width="22" height="5.5" rx="2.7" fill="#fbf7f0"/>
<path d="M18 62 Q14 92 40 92 H112 Q126 92 128 76 L130 64 Q118 70 104 66 L32 66 Q24 64 18 62Z" fill="#c62f3a"/>
<path d="M18 62 Q14 92 40 92 H112 Q126 92 128 76" stroke="#f6c453" stroke-width="3" fill="none"/>
<path d="M18 62 Q8 54 13 44 Q21 38 25 48" stroke="#f6c453" stroke-width="4" fill="none" stroke-linecap="round"/>
<path d="M58 80 q8 -8 16 0 q8 8 16 0" stroke="#f6c453" stroke-width="2" fill="none" opacity="0.85"/>
<path d="M14 104 H120 Q138 104 138 90" stroke="#f6c453" stroke-width="4" fill="none" stroke-linecap="round"/>
<path d="M40 92 V104 M100 92 V104" stroke="#f6c453" stroke-width="3"/>
</svg>`;

function canvasTexture(width: number, height: number, draw: (ctx: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (ctx) draw(ctx);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function sleighTexture() {
  const scale = 3;
  const texture = canvasTexture(340 * scale, 120 * scale, () => {});
  const image = new Image();
  image.onload = () => {
    const canvas = texture.image as HTMLCanvasElement;
    canvas.getContext("2d")?.drawImage(image, 0, 0, canvas.width, canvas.height);
    texture.needsUpdate = true;
  };
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(SLEIGH_SVG)}`;
  return texture;
}

/** Round glow that fades to nothing before the canvas edge; the sprite stretches it into an oval. */
function glowTexture() {
  return canvasTexture(128, 128, (ctx) => {
    const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 62);
    g.addColorStop(0, "rgba(255, 214, 140, 0.5)");
    g.addColorStop(0.5, "rgba(255, 214, 140, 0.18)");
    g.addColorStop(1, "rgba(255, 214, 140, 0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
  });
}

function sparkTexture() {
  return canvasTexture(32, 32, (ctx) => {
    const g = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
    g.addColorStop(0, "rgba(255,255,255,1)");
    g.addColorStop(0.4, "rgba(255,255,255,0.5)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 32, 32);
  });
}

function smoothstep(edge0: number, edge1: number, x: number) {
  const t = THREE.MathUtils.clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

export type SantaSleigh = { dispose: () => void };

/**
 * Adds Santa's sleigh to the globe scene, flying laps on a tilted orbit with
 * a sparkle trail. Passes behind the Earth (depth tested) and faces the way
 * it travels on screen. Call dispose() to remove it.
 */
export function addSantaSleigh(
  scene: THREE.Scene,
  camera: THREE.PerspectiveCamera,
  globeRadius: number,
): SantaSleigh {
  const orbitRadius = globeRadius * (1 + ORBIT_ALTITUDE);
  const tilt = new THREE.Quaternion().setFromAxisAngle(
    new THREE.Vector3(0, 0, 1),
    THREE.MathUtils.degToRad(ORBIT_TILT_DEGREES),
  );
  const precession = new THREE.Quaternion();
  const orbit = new THREE.Quaternion();
  const yAxis = new THREE.Vector3(0, 1, 0);

  const sleighMap = sleighTexture();
  const sleighMaterial = new THREE.SpriteMaterial({
    map: sleighMap,
    transparent: true,
    depthWrite: false,
    sizeAttenuation: false,
  });
  const sleigh = new THREE.Sprite(sleighMaterial);
  sleigh.scale.set(SPRITE_HEIGHT * SPRITE_ASPECT, SPRITE_HEIGHT, 1);
  sleigh.renderOrder = 10;

  const glowMap = glowTexture();
  const glowMaterial = new THREE.SpriteMaterial({
    map: glowMap,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    sizeAttenuation: false,
  });
  const glow = new THREE.Sprite(glowMaterial);
  glow.scale.set(SPRITE_HEIGHT * SPRITE_ASPECT * 1.25, SPRITE_HEIGHT * 2, 1);
  glow.renderOrder = 9;

  const positions = new Float32Array(TRAIL_POINTS * 3);
  const colors = new Float32Array(TRAIL_POINTS * 3);
  const trailGeometry = new THREE.BufferGeometry();
  trailGeometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  trailGeometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  const sparkMap = sparkTexture();
  const trailMaterial = new THREE.PointsMaterial({
    size: 2.6,
    map: sparkMap,
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const trail = new THREE.Points(trailGeometry, trailMaterial);
  trail.frustumCulled = false;
  trail.renderOrder = 8;

  scene.add(trail, glow, sleigh);

  const history: { p: THREE.Vector3; twinkle: number }[] = [];
  const here = new THREE.Vector3();
  const ahead = new THREE.Vector3();
  const screenHere = new THREE.Vector3();
  const screenAhead = new THREE.Vector3();
  let angle = Math.random() * Math.PI * 2;
  let precessionAngle = Math.random() * Math.PI * 2;
  let flipped = false;
  let last = performance.now();
  let lastSample = 0;
  let frame = 0;

  const pointOnOrbit = (target: THREE.Vector3, a: number, bob: number) =>
    target.set(orbitRadius * Math.cos(a), bob, -orbitRadius * Math.sin(a)).applyQuaternion(orbit);

  const tick = (now: number) => {
    frame = window.requestAnimationFrame(tick);
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;

    angle += (dt * Math.PI * 2) / LAP_SECONDS;
    precessionAngle += dt * PRECESSION_PER_SECOND;
    precession.setFromAxisAngle(yAxis, precessionAngle);
    orbit.copy(precession).multiply(tilt);

    const bob = Math.sin(now / 520) * 1.2;
    pointOnOrbit(here, angle, bob);
    pointOnOrbit(ahead, angle + 0.03, bob);
    sleigh.position.copy(here);
    glow.position.copy(here);

    // Face the direction of travel on screen, with a little hysteresis on the flip.
    screenHere.copy(here).project(camera);
    screenAhead.copy(ahead).project(camera);
    const dx = (screenAhead.x - screenHere.x) * (camera.aspect || 1);
    const dy = screenAhead.y - screenHere.y;
    const length = Math.hypot(dx, dy);
    if (length > 1e-6) {
      if (dx / length < -0.25) flipped = true;
      else if (dx / length > 0.25) flipped = false;
    }
    sleighMap.repeat.x = flipped ? -1 : 1;
    sleighMap.offset.x = flipped ? 1 : 0;
    const heading = flipped ? Math.atan2(-dy, -dx) : Math.atan2(dy, dx);
    sleighMaterial.rotation = THREE.MathUtils.clamp(heading, -MAX_TILT, MAX_TILT);
    glowMaterial.rotation = sleighMaterial.rotation;

    // Fade out when the camera is close, so Santa never fills the screen.
    const cameraAltitude = camera.position.length() / globeRadius - 1;
    const fade = smoothstep(FADE_OUT_BELOW, FADE_IN_ABOVE, cameraAltitude);
    sleigh.visible = glow.visible = trail.visible = fade > 0.01;
    sleighMaterial.opacity = fade;
    glowMaterial.opacity = fade * 0.9;
    trailMaterial.opacity = fade;

    // Sparkle trail: sample the path, jitter it a little and fade it out.
    if (now - lastSample > TRAIL_SAMPLE_MS) {
      lastSample = now;
      const jitter = 0.9;
      history.unshift({
        p: here.clone().add(
          new THREE.Vector3(
            (Math.random() - 0.5) * jitter,
            (Math.random() - 0.5) * jitter,
            (Math.random() - 0.5) * jitter,
          ),
        ),
        twinkle: 0.5 + Math.random() * 0.5,
      });
      if (history.length > TRAIL_POINTS) history.pop();
    }
    for (let i = 0; i < TRAIL_POINTS; i++) {
      const point = history[i];
      const k = point ? (1 - i / TRAIL_POINTS) * point.twinkle * (0.75 + 0.25 * Math.sin(now / 90 + i)) : 0;
      if (point) positions.set([point.p.x, point.p.y, point.p.z], i * 3);
      colors.set([1 * k, 0.84 * k, 0.5 * k], i * 3);
    }
    trailGeometry.attributes.position.needsUpdate = true;
    trailGeometry.attributes.color.needsUpdate = true;
  };
  frame = window.requestAnimationFrame(tick);

  return {
    dispose() {
      window.cancelAnimationFrame(frame);
      scene.remove(trail, glow, sleigh);
      trailGeometry.dispose();
      trailMaterial.dispose();
      sleighMaterial.dispose();
      glowMaterial.dispose();
      sleighMap.dispose();
      glowMap.dispose();
      sparkMap.dispose();
    },
  };
}
