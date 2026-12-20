(() => {
  const canvas = document.getElementById('stage');
  const blackout = document.getElementById('stage-blackout');
  if (!canvas || typeof THREE === 'undefined' || !THREE.RoundedBoxGeometry) {
    if (canvas) canvas.style.display = 'none';
    return;
  }

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
  } catch (err) {
    canvas.style.display = 'none';
    return;
  }

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  renderer.setPixelRatio(dpr);
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setClearColor(0x000000, 0);
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.localClippingEnabled = true;

  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const col = (hex) => new THREE.Color(hex).convertSRGBToLinear();
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const ss = (a, b, x) => {
    const t = clamp((x - a) / (b - a));
    return t * t * (3 - 2 * t);
  };
  const eio = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
  const eout = (t) => 1 - Math.pow(1 - t, 3);
  const back = (t) => {
    const c1 = 1.70158;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
  };

  // Deterministic PRNG for procedural textures
  let seed = 4821;
  const rnd = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  // Shared environment map
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = THREE.RoomEnvironment
    ? pmrem.fromScene(new THREE.RoomEnvironment(), 0.04).texture
    : null;

  // Canvas & texture helpers
  const cv = (w, h) => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return [c, c.getContext('2d')];
  };

  const toTex = (c, opts = {}) => {
    const t = new THREE.CanvasTexture(c);
    if (!opts.linear) t.encoding = THREE.sRGBEncoding;
    t.anisotropy = aniso;
    if (opts.rep) {
      t.wrapS = THREE.RepeatWrapping;
      t.wrapT = THREE.RepeatWrapping;
    }
    return t;
  };

  const tex = (w, h, fn, opts = {}) => {
    const [c, g] = cv(w, h);
    fn(g, w, h);
    return toTex(c, opts);
  };

  const rr = (g, x, y, w, h, r) => {
    g.beginPath();
    g.roundRect(x, y, w, h, r);
  };

  const SPEDEX_LOGO_D = "M 398 32.817 L 398 58.635 390.931 55.126 C 374.016 46.729, 354.865 52.616, 346.611 68.750 C 344.518 72.842, 342.609 72.884, 340.948 68.874 C 340.236 67.155, 337.499 63.594, 334.865 60.961 C 319.202 45.297, 289.287 49.332, 276.934 68.774 L 274.218 73.048 271.680 68.716 C 265.363 57.938, 254.967 51.737, 243 51.611 C 234.183 51.518, 229.548 52.935, 223.456 57.585 L 219 60.987 219 56.993 L 219 53 208 53 L 197 53 197 105 L 197 157 208 157 L 219 157 219 136.458 L 219 115.916 223.250 118.406 C 227.960 121.165, 237.728 124, 242.529 124 C 252.146 124, 262.342 118.095, 269.457 108.405 C 273.764 102.539, 274.530 101.906, 275.448 103.450 C 278.658 108.852, 282.474 113.331, 286.109 115.964 C 302.896 128.125, 330.294 125.225, 340.508 110.206 C 343.447 105.884, 343.411 105.834, 333.879 100.970 L 328.259 98.102 323.212 101.635 C 317.008 105.978, 311.619 106.890, 305.643 104.608 C 299.906 102.417, 296.958 99.105, 296.286 94.098 L 295.737 90 318.730 90 L 341.724 90 342.868 95.697 C 344.549 104.066, 347.479 109.323, 353.561 114.882 C 364.690 125.053, 379.275 126.421, 392.388 118.525 L 398 115.146 398 118.573 L 398 122 409.500 122 L 421 122 421.030 107.250 L 421.060 92.500 424.336 99.858 C 430.010 112.601, 440.209 120.515, 454.306 123.112 C 466.759 125.407, 480.962 121.091, 489.696 112.357 C 492.063 109.990, 494 107.685, 494 107.237 C 494 106.620, 483.594 100.389, 478.959 98.230 C 478.641 98.081, 476.202 99.656, 473.541 101.730 C 469.148 105.152, 468.138 105.499, 462.601 105.494 C 453.254 105.485, 447.951 101.586, 446.457 93.623 L 445.777 90 471.023 90 L 496.269 90 495.771 83.039 C 494.228 61.476, 472.820 46.831, 451.009 52.419 C 438.401 55.649, 429.443 63.321, 424.500 75.120 L 421.500 82.282 421.238 44.641 L 420.976 7 409.488 7 L 398 7 398 32.817 M 57.348 35.356 C 49.762 37.290, 41.703 41.537, 36.284 46.457 L 31.500 50.800 34 51.910 C 92.803 78.039, 120.582 89.616, 121.339 88.309 C 122.696 85.965, 120.215 71.149, 117.455 65.121 C 109.126 46.928, 91.436 35.225, 71 34.390 C 66.062 34.189, 60.341 34.593, 57.348 35.356 M 6 47.765 C 6 48.321, 8.020 51.639, 10.490 55.138 C 12.959 58.637, 16.107 63.335, 17.485 65.579 L 19.989 69.657 18.397 81.079 C 17.120 90.235, 17.032 93.523, 17.953 97.659 C 19.366 104.002, 25.734 117.360, 29.437 121.750 C 34.255 127.462, 35.294 126.710, 47.874 108.403 C 54.129 99.299, 59.304 91.275, 59.374 90.571 C 59.474 89.551, 42.909 75.940, 7.250 47.744 C 6.423 47.089, 6 47.097, 6 47.765 M 161 52.327 C 149.578 54.999, 143.039 60.419, 141.163 68.772 C 138.749 79.514, 143.779 86.367, 159.252 93.419 C 169.100 97.907, 171.380 100.072, 169.832 103.469 C 167.621 108.322, 158.403 107.805, 149.748 102.341 C 145.102 99.408, 143.831 100.073, 139.894 107.494 C 138.019 111.029, 137.759 112.413, 138.551 114.665 C 141.146 122.043, 160.234 126.174, 174.530 122.450 C 191.138 118.124, 199.437 104.614, 193.106 92.210 C 190.154 86.425, 185.971 83.580, 173.629 78.962 C 167.418 76.639, 163 73.516, 163 71.450 C 163 70.678, 164.184 69.270, 165.631 68.322 C 168.091 66.710, 168.757 66.703, 175.881 68.203 C 180.071 69.085, 184.265 70.115, 185.200 70.491 C 187.591 71.454, 193.738 58.279, 191.774 56.402 C 187.609 52.424, 170.355 50.139, 161 52.327 M 495 53.611 C 495 53.947, 500.167 61.368, 506.481 70.102 L 517.962 85.981 503.948 103.741 L 489.933 121.500 502.974 121.779 L 516.014 122.058 521.842 115.779 C 525.047 112.326, 528.994 107.996, 530.613 106.157 L 533.556 102.813 540.356 112.407 L 547.157 122 561.699 122 L 576.241 122 572.803 117.750 C 557.267 98.544, 548 86.643, 548 85.895 C 548 85.407, 552.419 79.039, 557.819 71.744 C 563.220 64.450, 568.446 57.249, 569.434 55.741 L 571.230 53 558.155 53 L 545.080 53 538.597 61.029 L 532.115 69.058 525.807 61.084 L 519.500 53.111 507.250 53.055 C 500.512 53.025, 495 53.275, 495 53.611 M 302.304 67.897 C 297.479 70.929, 295.555 74.315, 297.180 76.917 C 298.385 78.846, 299.399 79, 310.866 79 L 323.250 79 322.602 75.750 C 320.978 67.603, 309.710 63.244, 302.304 67.897 M 452.695 67.863 C 448.155 70.856, 446.564 73.747, 447.873 76.621 C 448.975 79.039, 449.097 79.059, 461.243 78.781 L 473.500 78.500 473.157 76.073 C 471.965 67.636, 460.199 62.915, 452.695 67.863 M 227.500 71.954 C 220.020 75.048, 216.493 87.813, 220.852 96.016 C 226.656 106.938, 243.754 106.916, 249.248 95.980 C 253.077 88.359, 250.649 77.643, 244.102 73.270 C 240.540 70.890, 231.755 70.194, 227.500 71.954 M 373.742 73.224 C 366.435 77.459, 363.949 87.808, 368.275 95.987 C 371.490 102.068, 375.808 104.217, 383.878 103.755 C 389.720 103.420, 390.534 103.086, 393.568 99.775 C 401.647 90.958, 399.810 77.613, 389.800 72.405 C 385.728 70.286, 378.143 70.673, 373.742 73.224 M 79 109.860 C 56.175 118.898, 37.275 126.493, 37 126.736 C 36.128 127.509, 42.280 131.948, 48.500 135.036 C 74.845 148.113, 110.417 132.387, 119.120 103.814 C 122.769 91.833, 125.602 91.406, 79 109.860";
  const SPEDEX_MARK_D = "M 57.348 7.356 C 49.762 9.290, 41.703 13.537, 36.284 18.457 L 31.500 22.800 34 23.910 C 92.803 50.039, 120.582 61.616, 121.339 60.309 C 122.696 57.965, 120.215 43.149, 117.455 37.121 C 109.126 18.928, 91.436 7.225, 71 6.390 C 66.062 6.189, 60.341 6.593, 57.348 7.356 M 6 19.765 C 6 20.321, 8.020 23.639, 10.490 27.138 C 12.959 30.637, 16.107 35.335, 17.485 37.579 L 19.989 41.657 18.397 53.079 C 17.120 62.235, 17.032 65.523, 17.953 69.659 C 19.366 76.002, 25.734 89.360, 29.437 93.750 C 34.255 99.462, 35.294 98.710, 47.874 80.403 C 54.129 71.299, 59.304 63.275, 59.374 62.571 C 59.474 61.551, 42.909 47.940, 7.250 19.744 C 6.423 19.089, 6 19.097, 6 19.765 M 79 81.860 C 56.175 90.898, 37.275 98.493, 37 98.736 C 36.128 99.509, 42.280 103.948, 48.500 107.036 C 74.845 120.113, 110.417 104.387, 119.120 75.814 C 122.769 63.833, 125.602 63.406, 79 81.860";
  const LOGO_PATH = new Path2D(SPEDEX_LOGO_D);
  const MARK_PATH = new Path2D(SPEDEX_MARK_D);

  function drawSpedexLogo(g, x, y, w, fill) {
    const s = w / 582;
    g.save();
    g.translate(x, y);
    g.scale(s, s);
    g.fillStyle = fill;
    g.fill(LOGO_PATH, 'evenodd');
    g.restore();
  }

  function drawSpedexMark(g, cx, cy, size, fill) {
    const s = size / 128;
    g.save();
    g.translate(cx - 64 * s, cy - 59 * s);
    g.scale(s, s);
    g.fillStyle = fill;
    g.fill(MARK_PATH, 'evenodd');
    g.restore();
  }

  function RB(w, h, d, r = 0.02, s = 2) {
    const rrVal = Math.max(0.002, Math.min(r, w / 2 - 0.002, h / 2 - 0.002, d / 2 - 0.002));
    return new THREE.RoundedBoxGeometry(w, h, d, s, rrVal);
  }

  function mk(geo, mat, x, y, z, parent, opts = {}) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = opts.cast !== false;
    m.receiveShadow = opts.recv !== false;
    parent.add(m);
    return m;
  }

  // Shared radial glow sprite texture
  const tGlow = tex(128, 128, (g, w, h) => {
    const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(0.18, 'rgba(255,255,255,0.55)');
    gr.addColorStop(0.5, 'rgba(255,255,255,0.12)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
  });

  const glowSprite = (color, x, y, z, s, parent, opacity = 0.7) => {
    const sp = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: tGlow,
        color: col(color),
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        transparent: true,
        opacity,
        fog: false,
      })
    );
    sp.position.set(x, y, z);
    sp.scale.set(s, s, s);
    parent.add(sp);
    return sp;
  };

  // Floor roughness & alpha maps
  const tFloorR = tex(
    512,
    512,
    (g, w, h) => {
      g.fillStyle = 'rgb(196,196,196)';
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 90; i++) {
        const x = rnd() * w;
        const y = rnd() * h;
        const r = 20 + rnd() * 90;
        const gr = g.createRadialGradient(x, y, 0, x, y, r);
        const v = rnd() < 0.5 ? 150 : 235;
        gr.addColorStop(0, `rgba(${v},${v},${v},0.3)`);
        gr.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = gr;
        g.fillRect(x - r, y - r, 2 * r, 2 * r);
      }
    },
    { rep: true, linear: true }
  );

  const tFloorA = tex(
    512,
    512,
    (g, w, h) => {
      const r = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
      r.addColorStop(0, '#fff');
      r.addColorStop(0.55, '#fff');
      r.addColorStop(1, '#000');
      g.fillStyle = r;
      g.fillRect(0, 0, w, h);
    },
    { linear: true }
  );

  // =========================================================================
  // SCENE A: SPEDEX CONTAINER TRUCK
  // =========================================================================
  const truckScene = new THREE.Scene();
  truckScene.fog = new THREE.Fog(col('#050A06'), 15, 44);
  if (envTex) truckScene.environment = envTex;

  const cam = new THREE.PerspectiveCamera(34, window.innerWidth / window.innerHeight, 0.05, 200);

  truckScene.add(new THREE.HemisphereLight(col('#2F4F35'), col('#050A06'), 0.36));

  const keyLight = new THREE.SpotLight(col('#FFF0DE'), 2.45, 0, 0.4, 0.85);
  keyLight.position.set(-8.5, 9, 3.5);
  keyLight.target.position.set(1.6, 1.9, 0.2);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(2048, 2048);
  keyLight.shadow.bias = -0.00025;
  keyLight.shadow.normalBias = 0.02;
  keyLight.shadow.camera.near = 4;
  keyLight.shadow.camera.far = 30;
  truckScene.add(keyLight, keyLight.target);

  const rim1 = new THREE.SpotLight(col('#5EFF75'), 3.2, 0, 0.44, 0.85);
  rim1.position.set(5, 6.8, -7.5);
  rim1.target.position.set(0.5, 2.2, 0);
  truckScene.add(rim1, rim1.target);

  const rim2 = new THREE.SpotLight(col('#B8F5C4'), 1.45, 0, 0.5, 0.9);
  rim2.position.set(-9, 4.5, -6);
  rim2.target.position.set(0, 2.4, 0);
  truckScene.add(rim2, rim2.target);

  const sweep = new THREE.SpotLight(col('#FFFFFF'), 1.05, 0, 0.14, 1);
  sweep.position.set(0, 7.5, 5);
  truckScene.add(sweep, sweep.target);

  const tailLight = new THREE.PointLight(col('#FF2820'), 1.3, 3.8, 2);
  tailLight.position.set(-0.5, 1.0, 0);
  truckScene.add(tailLight);

  // Corrugation geometry helper (trapezoidal wave)
  const prof = (t, P) => {
    const f = ((t % P) + P) % P / P;
    if (f < 0.18) return f / 0.18;
    if (f < 0.5) return 1;
    if (f < 0.68) return 1 - (f - 0.5) / 0.18;
    return 0;
  };

  function corr(w, h, sw, sh, depth, P, axis, u0 = 0, u1 = 1) {
    const g = new THREE.PlaneGeometry(w, h, sw, sh);
    const p = g.attributes.position;
    const uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      const t = axis === 'x' ? p.getX(i) + w / 2 : p.getY(i) + h / 2;
      p.setZ(i, prof(t, P) * depth);
      uv.setX(i, lerp(u0, u1, uv.getX(i)));
    }
    g.computeVertexNormals();
    return g;
  }

  function fadeGeo(g, x0, span) {
    const pa = g.attributes.position;
    const c = new Float32Array(pa.count * 3);
    for (let i = 0; i < pa.count; i++) {
      const k = Math.pow(clamp(1 - (pa.getX(i) - x0) / span), 1.85);
      c[i * 3] = c[i * 3 + 1] = c[i * 3 + 2] = k;
    }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    return g;
  }

  // Textures for SpedEx container
  const SPEDEX_GREEN = '#1B8A2A';
  function paintBase(g, w, h, base) {
    g.fillStyle = base;
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < Math.min(8000, w * 3); i++) {
      g.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,0.018)' : 'rgba(0,0,0,0.028)';
      g.fillRect(rnd() * w, rnd() * h, 3, 2);
    }
  }

  const tRough = tex(
    512,
    512,
    (g, w, h) => {
      g.fillStyle = 'rgb(108,108,108)';
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 60; i++) {
        const x = rnd() * w;
        const y = rnd() * h;
        const r = 20 + rnd() * 120;
        const gr = g.createRadialGradient(x, y, 0, x, y, r);
        const v = rnd() < 0.5 ? 60 : 200;
        gr.addColorStop(0, `rgba(${v},${v},${v},0.25)`);
        gr.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = gr;
        g.fillRect(0, 0, w, h);
      }
      for (let i = 0; i < w / 2; i++) {
        g.fillStyle = `rgba(170,170,170,${(rnd() * 0.25).toFixed(2)})`;
        g.fillRect(rnd() * w, 0, 1, h * rnd() * 0.4);
      }
    },
    { rep: true, linear: true }
  );

  const tPaint = tex(1024, 1024, (g, w, h) => paintBase(g, w, h, SPEDEX_GREEN), { rep: true });
  tPaint.repeat.set(2, 2);

  const tSide = tex(2048, 768, (g, w, h) => {
    paintBase(g, w, h, SPEDEX_GREEN);
    drawSpedexLogo(g, 240, 210, 1280, '#F3F7F3');
    g.font = '700 42px "IBM Plex Mono", monospace';
    g.fillStyle = 'rgba(243,247,243,0.9)';
    g.fillText('spedex.mv', 258, 600);
    g.textAlign = 'right';
    g.font = '700 32px "IBM Plex Mono", monospace';
    g.fillText('SPXU 482173 0', w - 85, 96);
    g.fillText('22G1', w - 85, 138);
  });

  const tDoors = tex(1536, 1568, (g, w, h) => {
    paintBase(g, w, h, SPEDEX_GREEN);
    const m = w / 2.08;
    g.fillStyle = '#F3F7F3';
    drawSpedexLogo(g, w * 0.5 - 0.58 * m, 0.58 * m, 1.16 * m, '#F3F7F3');
    g.font = `800 ${Math.round(0.095 * m)}px "IBM Plex Mono", monospace`;
    g.fillText('SPXU 482173 0', w / 2 + 0.12 * m, 0.24 * m);
    g.font = `700 ${Math.round(0.08 * m)}px "IBM Plex Mono", monospace`;
    g.fillText('22G1', w / 2 + 0.12 * m, 0.36 * m);
    g.font = `600 ${Math.round(0.048 * m)}px "IBM Plex Mono", monospace`;
    [
      'MAX. GROSS  30,480 KG',
      'TARE         3,750 KG',
      'NET         26,730 KG',
      'CU. CAP.      33.2 CU.M',
    ].forEach((t, i) => g.fillText(t, 0.1 * m, 0.2 * m + i * 0.072 * m));
    g.globalAlpha = 0.86;
    g.fillText('spedex.mv', w / 2 + 0.12 * m, h - 0.16 * m);
    g.globalAlpha = 1;
  });

  const tCSC = tex(256, 160, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, w, h);
    gr.addColorStop(0, '#D7DBE0');
    gr.addColorStop(1, '#9EA4AC');
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#222';
    g.font = '800 18px Archivo, Arial, sans-serif';
    g.fillText('CSC SAFETY APPROVAL', 14, 30);
    g.font = '500 12px "IBM Plex Mono", monospace';
    ['MV / SX-4821 / 2026', 'MAX GROSS WT 30,480 KG', 'ALLOW. STACK 192,000 KG'].forEach((t, i) =>
      g.fillText(t, 14, 58 + i * 24)
    );
  });

  const tAO = tex(
    256,
    128,
    (g, w, h) => {
      g.fillStyle = '#000';
      g.fillRect(0, 0, w, h);
      g.shadowColor = 'rgba(255,255,255,1)';
      g.shadowBlur = 26;
      g.shadowOffsetX = 1000;
      g.fillStyle = '#000';
      g.fillRect(28 - 1000, 30, w - 56, h - 60);
    },
    { linear: true }
  );

  const tBeam = tex(
    8,
    256,
    (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0, 'rgb(255,255,255)');
      gr.addColorStop(0.6, 'rgb(90,90,90)');
      gr.addColorStop(1, 'rgb(0,0,0)');
      g.fillStyle = gr;
      g.fillRect(0, 0, w, h);
    },
    { linear: true }
  );

  const tPly = tex(
    1024,
    512,
    (g, w, h) => {
      for (let y = 0; y < h; y += 48) {
        g.fillStyle = `hsl(28, ${28 + ((rnd() * 8) | 0)}%, ${26 + ((rnd() * 6) | 0)}%)`;
        g.fillRect(0, y, w, 48);
        g.fillStyle = 'rgba(0,0,0,0.38)';
        g.fillRect(0, y, w, 2);
      }
    },
    { rep: true }
  );
  tPly.repeat.set(3, 1);

  const tTape = tex(
    256,
    16,
    (g, w, h) => {
      g.fillStyle = '#D91A2A';
      g.fillRect(0, 0, w / 2, h);
      g.fillStyle = '#F2F4F2';
      g.fillRect(w / 2, 0, w / 2, h);
    },
    { rep: true }
  );

  const tFlap = tex(256, 300, (g, w, h) => {
    g.fillStyle = '#121513';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 2000; i++) {
      g.fillStyle = `rgba(255,255,255,${(rnd() * 0.035).toFixed(3)})`;
      g.fillRect(rnd() * w, rnd() * h, 2, 2);
    }
    drawSpedexLogo(g, 28, 112, 200, '#EEF5EF');
  });

  const tPlate = tex(256, 84, (g, w, h) => {
    g.fillStyle = '#EEF2EE';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#161B17';
    g.lineWidth = 5;
    g.strokeRect(4, 4, w - 8, h - 8);
    g.fillStyle = '#161B17';
    g.font = '800 40px "IBM Plex Mono", monospace';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('MV 4821', w / 2, h / 2 + 2);
  });

  const tTread = tex(
    256,
    64,
    (g, w, h) => {
      g.fillStyle = 'rgb(128,128,255)';
      g.fillRect(0, 0, w, h);
      for (let x = 0; x < w; x += 16) {
        g.fillStyle = 'rgb(96,128,255)';
        g.fillRect(x, 0, 6, h);
      }
    },
    { rep: true, linear: true }
  );
  tTread.repeat.set(8, 1);

  // Materials
  const paintM = (map) =>
    new THREE.MeshPhysicalMaterial({
      map,
      roughnessMap: tRough,
      roughness: 0.72,
      metalness: 0.28,
      clearcoat: 0.6,
      clearcoatRoughness: 0.16,
      envMapIntensity: 0.95,
    });
  const mPaint = paintM(tPaint);
  const mSide = paintM(tSide);
  const mDoors = paintM(tDoors);
  const mInnerP = new THREE.MeshPhysicalMaterial({
    map: tPaint,
    roughnessMap: tRough,
    roughness: 0.8,
    metalness: 0.25,
    clearcoat: 0.35,
    clearcoatRoughness: 0.3,
    color: col('#9ED9A6'),
    envMapIntensity: 0.7,
  });
  const mSteel = new THREE.MeshStandardMaterial({ color: col('#A9B0BA'), roughness: 0.3, metalness: 0.92, envMapIntensity: 1.1 });
  const mDark = new THREE.MeshStandardMaterial({ color: col('#22262D'), roughness: 0.55, metalness: 0.6 });
  const mPlastic = new THREE.MeshStandardMaterial({ color: col('#16181C'), roughness: 0.5, metalness: 0.1 });
  const mChrome = new THREE.MeshStandardMaterial({ color: col('#E9ECF1'), roughness: 0.08, metalness: 1, envMapIntensity: 1.3 });
  const mRubber = new THREE.MeshStandardMaterial({ color: col('#0F1012'), roughness: 0.9 });
  const mFlap = new THREE.MeshStandardMaterial({ map: tFlap, roughness: 0.75 });
  const mCSC = new THREE.MeshStandardMaterial({ map: tCSC, roughness: 0.3, metalness: 0.8 });
  const mCab = new THREE.MeshPhysicalMaterial({ color: col('#E7EAEE'), roughness: 0.32, metalness: 0.15, clearcoat: 0.9, clearcoatRoughness: 0.1 });
  const mGlass = new THREE.MeshPhysicalMaterial({ color: col('#0A0F18'), roughness: 0.04, metalness: 0.2, clearcoat: 1, envMapIntensity: 1.4 });
  const mInt = new THREE.MeshLambertMaterial({ color: col('#1B6D26'), vertexColors: true });
  const mIntF = new THREE.MeshLambertMaterial({ map: tPly, vertexColors: true });
  const mVoid = new THREE.MeshBasicMaterial({ color: 0x000000 });
  const mHole = new THREE.MeshBasicMaterial({ color: 0x050608 });
  const lens = (c, e, ei) =>
    new THREE.MeshPhysicalMaterial({
      color: col(c),
      emissive: col(e),
      emissiveIntensity: ei,
      roughness: 0.12,
      metalness: 0,
      clearcoat: 1,
      clearcoatRoughness: 0.05,
    });
  const mRed = lens('#4A0609', '#FF1E1E', 2.4);
  const mAmber = lens('#4A2A04', '#FF8C12', 1.4);
  const mWhite = lens('#3A3A3C', '#FFF2DC', 0.1);
  const mHead = lens('#9AA2AE', '#FFF4E2', 1.6);
  const mTape = new THREE.MeshStandardMaterial({
    map: tTape,
    roughness: 0.35,
    emissive: col('#FFFFFF'),
    emissiveMap: tTape,
    emissiveIntensity: 0.14,
  });

  // Build Truck Group
  const truck = new THREE.Group();
  truckScene.add(truck);
  const box = new THREE.Group();
  truck.add(box);

  const L = 7;
  const Y0 = 1.22;
  const HH = 2.75;
  const Y1 = Y0 + HH;
  const HW = 1.25;

  // Corrugated outer walls & roof
  const gSide = corr(L - 0.3, HH - 0.3, 280, 1, 0.036, 0.278, 'x');
  mk(gSide, mSide, L / 2, Y0 + HH / 2, HW - 0.004, box);
  const sl = mk(gSide, mSide, L / 2, Y0 + HH / 2, -(HW - 0.004), box);
  sl.rotation.y = Math.PI;

  const fw = mk(corr(2 * HW - 0.3, HH - 0.3, 70, 1, 0.03, 0.278, 'x'), mPaint, L - 0.004, Y0 + HH / 2, 0, box);
  fw.rotation.y = Math.PI / 2;
  const roof = mk(new THREE.PlaneGeometry(L, 2 * HW), mPaint, L / 2, Y1 - 0.012, 0, box);
  roof.rotation.x = -Math.PI / 2;

  // Interior walls, plank floor, and black depth bulkhead
  const IL = L - 0.26;
  const IH = HH - 0.39;
  const IY = Y0 + 0.23 + IH / 2;
  {
    const g = corr(IL, IH, 220, 1, 0.03, 0.278, 'x');
    g.rotateY(Math.PI);
    g.translate(IL / 2 + 0.02, IY, HW - 0.055);
    mk(fadeGeo(g, 0.15, 4.4), mInt, 0, 0, 0, box, { cast: false });
  }
  {
    const g = corr(IL, IH, 220, 1, 0.03, 0.278, 'x');
    g.translate(IL / 2 + 0.02, IY, -(HW - 0.055));
    mk(fadeGeo(g, 0.15, 4.4), mInt, 0, 0, 0, box, { cast: false });
  }
  {
    const g = new THREE.PlaneGeometry(IL, 2 * HW - 0.02, 24, 1);
    g.rotateX(Math.PI / 2);
    g.translate(IL / 2 + 0.02, Y1 - 0.19, 0);
    mk(fadeGeo(g, 0.15, 4.4), mInt, 0, 0, 0, box, { cast: false });
  }
  {
    const g = new THREE.PlaneGeometry(IL, 2 * HW - 0.02, 24, 1);
    g.rotateX(-Math.PI / 2);
    g.translate(IL / 2 + 0.02, Y0 + 0.235, 0);
    mk(fadeGeo(g, 0.15, 4.4), mIntF, 0, 0, 0, box, { cast: false });
  }
  const backVoid = mk(new THREE.PlaneGeometry(2 * HW, HH), mVoid, IL + 0.02, Y0 + HH / 2, 0, box, { cast: false });
  backVoid.rotation.y = -Math.PI / 2;

  // ISO Structural Frame + Corner Castings + Cross-Members + Rivets
  for (const x of [0.085, L - 0.085]) {
    for (const s of [-1, 1]) {
      mk(RB(0.17, HH, 0.17, 0.025), mPaint, x, Y0 + HH / 2, s * (HW - 0.085), box);
    }
  }
  for (const s of [-1, 1]) {
    mk(RB(L - 0.1, 0.17, 0.12, 0.025), mPaint, L / 2, Y1 - 0.085, s * (HW - 0.045), box);
    mk(RB(L - 0.1, 0.2, 0.15, 0.03), mPaint, L / 2, Y0 + 0.1, s * (HW - 0.05), box);
  }
  mk(RB(0.22, 0.26, 2 * HW, 0.03), mPaint, 0.11, Y1 - 0.13, 0, box);
  mk(RB(0.24, 0.23, 2 * HW, 0.03), mPaint, 0.12, Y0 + 0.115, 0, box);
  mk(RB(L, 0.16, 2 * HW - 0.06, 0.02), mDark, L / 2, Y0 - 0.06, 0, box);

  const dum = new THREE.Object3D();
  const cm = new THREE.InstancedMesh(RB(0.1, 0.16, 2 * HW - 0.2, 0.015), mDark, 14);
  for (let i = 0; i < 14; i++) {
    dum.position.set(0.3 + i * 0.5, Y0 - 0.2, 0);
    dum.updateMatrix();
    cm.setMatrixAt(i, dum.matrix);
  }
  cm.castShadow = true;
  box.add(cm);

  for (const y of [Y1 - 0.065, Y0 + 0.065]) {
    for (const s of [-1, 1]) {
      mk(RB(0.2, 0.13, 0.2, 0.02), mPaint, 0.1, y, s * (HW - 0.1), box);
      mk(RB(0.01, 0.05, 0.1, 0.004), mHole, -0.001, y, s * (HW - 0.1), box, { cast: false });
    }
  }

  const rv = new THREE.InstancedMesh(new THREE.SphereGeometry(0.011, 8, 6), mPaint, 56);
  let rvk = 0;
  for (const s of [-1, 1]) {
    for (let i = 0; i < 28; i++) {
      dum.position.set(0.3 + i * 0.24, Y0 + 0.1, s * (HW + 0.026));
      dum.updateMatrix();
      rv.setMatrixAt(rvk++, dum.matrix);
    }
  }
  box.add(rv);

  // Conspicuity tape + Clearance lights
  const tapeAt = (w, h, x, y, z, ry, rep) => {
    const m = mk(new THREE.PlaneGeometry(w, h), mTape.clone(), x, y, z, box, { cast: false });
    const tt = tTape.clone();
    tt.needsUpdate = true;
    tt.repeat.set(rep, 1);
    m.material.map = tt;
    m.material.emissiveMap = tt;
    m.rotation.y = ry;
    return m;
  };
  tapeAt(2 * HW - 0.12, 0.055, -0.002, Y0 + 0.07, 0, -Math.PI / 2, 2.4);
  for (const s of [-1, 1]) {
    tapeAt(0.04, 0.5, -0.002, Y1 - 0.42, s * (HW - 0.02), -Math.PI / 2, 0.5);
    tapeAt(0.3, 0.05, -0.002, Y1 - 0.07, s * (HW - 0.2), -Math.PI / 2, 0.3);
  }
  tapeAt(L - 0.3, 0.055, L / 2, Y0 + 0.05, HW + 0.028, 0, L - 0.3);
  tapeAt(L - 0.3, 0.055, L / 2, Y0 + 0.05, -(HW + 0.028), Math.PI, L - 0.3);

  for (const x of [1.0, 2.8, 4.6, 6.4]) {
    for (const s of [-1, 1]) {
      mk(RB(0.1, 0.05, 0.03, 0.01), mAmber, x, Y0 + 0.2, s * (HW + 0.03), box, { cast: false });
      glowSprite('#FFA53A', x, Y0 + 0.2, s * (HW + 0.07), 0.32, box, 0.5);
    }
  }
  for (const s of [-1, 1]) {
    mk(RB(0.03, 0.06, 0.12, 0.01), mRed, -0.01, Y1 - 0.12, s * 0.6, box, { cast: false });
    glowSprite('#FF2A2A', -0.05, Y1 - 0.12, s * 0.6, 0.38, box, 0.75);
    mk(RB(0.03, 0.06, 0.12, 0.01), mAmber, 0.25, Y1 - 0.04, s * (HW + 0.02), box, { cast: false });
  }
  // Center 3 top clearance lights
  for (const z of [-0.18, 0, 0.18]) {
    mk(RB(0.03, 0.06, 0.1, 0.01), mRed, -0.01, Y1 - 0.12, z, box, { cast: false });
  }

  // Articulated Corrugated Rear Doors
  const DY = Y0 + 0.215 + (Y1 - 0.255 - (Y0 + 0.215)) / 2;
  const DWd = 1.205;
  const DHt = Y1 - 0.24 - (Y0 + 0.2);
  const doors = [];

  function makeDoor(side) {
    const s = -side;
    const dg = new THREE.Group();
    dg.name = side < 0 ? 'doorL' : 'doorR';
    dg.position.set(-0.045, DY, side * 1.237);
    box.add(dg);

    const cz = s * (0.03 + DWd / 2);
    mk(RB(0.075, 0.13, DWd, 0.018), mPaint, 0, DHt / 2 - 0.065, cz, dg);
    mk(RB(0.075, 0.15, DWd, 0.018), mPaint, 0, -DHt / 2 + 0.075, cz, dg);
    mk(RB(0.075, DHt, 0.08, 0.018), mPaint, 0, 0, s * 0.07, dg);
    mk(RB(0.075, DHt, 0.08, 0.018), mPaint, 0, 0, s * (0.03 + DWd - 0.04), dg);

    const pg = corr(DWd - 0.16, DHt - 0.28, 1, 110, 0.03, 0.33, 'y', side < 0 ? 0 : 0.5, side < 0 ? 0.5 : 1);
    pg.rotateY(-Math.PI / 2);
    mk(pg, mDoors, 0.012, 0, cz, dg);

    const ig = corr(DWd - 0.1, DHt - 0.16, 1, 90, 0.024, 0.33, 'y');
    ig.rotateY(Math.PI / 2);
    mk(ig, mInnerP, 0.03, 0, cz, dg, { cast: false });

    mk(RB(0.02, DHt, 0.025, 0.006), mRubber, 0.03, 0, s * (0.03 + DWd - 0.005), dg, { cast: false });

    for (const y of [0.98, 0.33, -0.33, -0.98]) {
      mk(new THREE.CylinderGeometry(0.04, 0.04, 0.15, 14), mSteel, 0, y, 0, dg);
      mk(RB(0.03, 0.1, 0.36, 0.01), mDark, -0.05, y, s * 0.17, dg);
      mk(RB(0.05, 0.04, 0.06, 0.008), mSteel, -0.01, y + 0.09, 0, dg);
    }

    const rods = [];
    for (const f of [0.3, 0.84]) {
      const zr = s * (0.03 + DWd * f);
      const rg = new THREE.Group();
      rg.position.set(-0.088, 0, zr);
      dg.add(rg);
      mk(new THREE.CylinderGeometry(0.021, 0.021, DHt + 0.3, 14), mSteel, 0, 0, 0, rg);
      for (const y of [1, -1]) {
        mk(RB(0.045, 0.08, 0.1, 0.012), mSteel, 0, y * (DHt / 2 + 0.11), s * 0.03, rg);
      }
      const HY = -0.42;
      mk(RB(0.06, 0.1, 0.07, 0.012), mDark, 0, HY, 0, rg);
      mk(RB(0.03, 0.035, 0.36, 0.012), mSteel, -0.03, HY, -s * 0.2, rg);
      mk(new THREE.CylinderGeometry(0.018, 0.018, 0.1, 10), mRubber, -0.03, HY, -s * 0.38, rg).rotation.x = Math.PI / 2;
      for (const y of [0.95, 0.38, -0.15, -0.85]) {
        mk(RB(0.06, 0.06, 0.1, 0.012), mSteel, -0.06, y, zr, dg);
      }
      mk(RB(0.04, 0.11, 0.05, 0.01), mDark, -0.07, HY, zr - s * 0.4, dg);
      for (const y of [1, -1]) {
        mk(RB(0.07, 0.09, 0.12, 0.015), mDark, -0.12, DY + y * (DHt / 2 + 0.13), side * 1.237 + zr, box);
      }
      rods.push({ g: rg, s: -side });
    }
    if (side < 0) {
      const csc = mk(new THREE.PlaneGeometry(0.17, 0.105), mCSC, -0.006, 0.5, s * 0.62, dg, { cast: false });
      csc.rotation.y = -Math.PI / 2;
    }

    doors.push({ g: dg, side, rods });
  }
  makeDoor(-1);
  makeDoor(1);

  // Chassis, Bumper, Underride Bar, Tail Lights, Plate, Mudflaps
  const ch = new THREE.Group();
  truck.add(ch);
  for (const s of [-1, 1]) {
    mk(RB(9.9, 0.27, 0.12, 0.02), mDark, 4.85, 0.84, s * 0.46, ch);
    mk(RB(0.08, 0.42, 0.08, 0.015), mDark, 0.04, 0.74, s * 0.55, ch);
  }
  mk(RB(0.14, 0.16, 2.32, 0.03), mDark, -0.07, 0.52, 0, ch);
  {
    const t = mk(new THREE.PlaneGeometry(2.28, 0.06), mTape, -0.141, 0.52, 0, ch, { cast: false });
    t.rotation.y = -Math.PI / 2;
    const tt = tTape.clone();
    tt.needsUpdate = true;
    tt.repeat.set(4.5, 1);
    t.material = mTape.clone();
    t.material.map = tt;
    t.material.emissiveMap = tt;
  }

  mk(RB(0.12, 0.17, 2.34, 0.03), mPlastic, 0.04, 1.02, 0, ch);
  for (const s of [-1, 1]) {
    mk(RB(0.07, 0.17, 0.44, 0.03), mPlastic, -0.03, 1.02, s * 0.86, ch);
    mk(RB(0.02, 0.12, 0.16, 0.02), mRed, -0.066, 1.02, s * 0.97, ch, { cast: false });
    mk(RB(0.02, 0.12, 0.1, 0.02), mAmber, -0.066, 1.02, s * 0.8, ch, { cast: false });
    mk(RB(0.02, 0.12, 0.08, 0.02), mWhite, -0.066, 1.02, s * 0.69, ch, { cast: false });
    glowSprite('#FF2A2A', -0.11, 1.02, s * 0.97, 0.75, ch, 0.85);
    glowSprite('#FF9A2A', -0.11, 1.02, s * 0.8, 0.9, ch, 0.5);
    const rf = mk(new THREE.CylinderGeometry(0.045, 0.045, 0.012, 20), mRed, -0.03, 0.88, s * 0.95, ch, { cast: false });
    rf.rotation.z = Math.PI / 2;
  }

  // License plate + frame
  const plate = mk(new THREE.PlaneGeometry(0.52, 0.13), new THREE.MeshStandardMaterial({ map: tPlate, roughness: 0.35, metalness: 0.2 }), -0.012, 0.86, 0, ch, { cast: false });
  plate.rotation.y = -Math.PI / 2;
  mk(RB(0.04, 0.16, 0.56, 0.01), mPlastic, 0.012, 0.86, 0, ch);

  // Sculpted Dual Wheels (LatheGeometry) + Rim Holes + Lug Nuts
  const tireProfile = [
    [0.3, -0.125],
    [0.37, -0.14],
    [0.45, -0.146],
    [0.495, -0.138],
    [0.516, -0.118],
    [0.522, -0.085],
    [0.522, 0.085],
    [0.516, 0.118],
    [0.495, 0.138],
    [0.45, 0.146],
    [0.37, 0.14],
    [0.3, 0.125],
  ].map((p) => new THREE.Vector2(p[0], p[1]));

  const tireG = new THREE.LatheGeometry(tireProfile, 36);
  tireG.rotateX(Math.PI / 2);
  const rimG = new THREE.CylinderGeometry(0.3, 0.3, 0.25, 32, 1, true);
  rimG.rotateX(Math.PI / 2);
  const discG = new THREE.CircleGeometry(0.29, 36);
  const hubG = new THREE.CylinderGeometry(0.11, 0.12, 0.09, 24);
  hubG.rotateX(Math.PI / 2);
  const nutG = new THREE.CylinderGeometry(0.016, 0.016, 0.04, 8);
  nutG.rotateX(Math.PI / 2);
  const holeG = new THREE.CircleGeometry(0.034, 16);

  const mTire = new THREE.MeshStandardMaterial({
    color: col('#141517'),
    roughness: 0.86,
    normalMap: tTread,
    normalScale: new THREE.Vector2(0.9, 0.9),
    side: THREE.DoubleSide,
  });
  const mRim = new THREE.MeshStandardMaterial({ color: col('#C8CDD4'), roughness: 0.38, metalness: 0.65 });
  const mHub = new THREE.MeshStandardMaterial({ color: col('#7C838D'), roughness: 0.4, metalness: 0.8 });

  const nuts = new THREE.InstancedMesh(nutG, mChrome, 10 * 10);
  const holes = new THREE.InstancedMesh(holeG, new THREE.MeshBasicMaterial({ color: 0x07080a }), 10 * 8);
  let ni = 0;
  let hi = 0;

  function wheel(x, z, outer) {
    const w = new THREE.Group();
    w.position.set(x, 0.522, z);
    ch.add(w);
    const s = Math.sign(z);
    mk(tireG, mTire, 0, 0, 0, w);
    mk(rimG, mRim, 0, 0, 0, w, { cast: false });
    if (outer) {
      const d = mk(discG, mRim, 0, 0, s * 0.07, w, { cast: false });
      if (s < 0) d.rotation.y = Math.PI;
      mk(hubG, mHub, 0, 0, s * 0.1, w);
      for (let k = 0; k < 10; k++) {
        const a = (k / 10) * Math.PI * 2;
        dum.position.set(x + Math.cos(a) * 0.082, 0.522 + Math.sin(a) * 0.082, z + s * 0.15);
        dum.rotation.set(0, 0, 0);
        dum.updateMatrix();
        nuts.setMatrixAt(ni++, dum.matrix);
      }
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2 + 0.2;
        dum.position.set(x + Math.cos(a) * 0.2, 0.522 + Math.sin(a) * 0.2, z + s * 0.072);
        dum.rotation.set(0, s < 0 ? Math.PI : 0, 0);
        dum.updateMatrix();
        holes.setMatrixAt(hi++, dum.matrix);
      }
    }
  }

  for (const x of [1.45, 2.75]) {
    for (const s of [-1, 1]) {
      wheel(x, s * 0.95, true);
      wheel(x, s * 0.63, false);
    }
    mk(new THREE.CylinderGeometry(0.075, 0.075, 1.6, 16), mDark, x, 0.522, 0, ch).rotation.x = Math.PI / 2;
  }
  for (const s of [-1, 1]) wheel(8.4, s * 1.0, true);
  nuts.count = ni;
  holes.count = hi;
  ch.add(nuts, holes);

  // Fenders, Mudflaps, Side Underrun Guards, Tanks
  for (const s of [-1, 1]) {
    mk(RB(2.55, 0.05, 0.74, 0.02), mPlastic, 2.1, 1.12, s * 0.79, ch);
    mk(RB(0.05, 0.3, 0.74, 0.02), mPlastic, 0.82, 0.98, s * 0.79, ch);
    mk(RB(0.05, 0.3, 0.74, 0.02), mPlastic, 3.38, 0.98, s * 0.79, ch);
    mk(RB(0.014, 0.6, 0.6, 0.01), [mRubber, mFlap, mRubber, mRubber, mRubber, mRubber], 0.79, 0.53, s * 0.79, ch);
    for (const y of [0.5, 0.78]) mk(RB(3.6, 0.06, 0.04, 0.015), mSteel, 5.55, y, s * 1.2, ch);
    for (const x of [3.9, 5.5, 7.2]) mk(RB(0.05, 0.42, 0.05, 0.01), mDark, x, 0.66, s * 1.16, ch);
    mk(new THREE.CylinderGeometry(0.15, 0.15, 1.1, 20), mSteel, 4.6, 0.8, s * 0.72, ch).rotation.z = Math.PI / 2;
  }
  mk(RB(0.9, 0.48, 0.42, 0.03), mDark, 4.3, 0.92, 1.0, ch);
  mk(new THREE.CylinderGeometry(0.27, 0.27, 1.2, 24), mChrome, 6.6, 0.8, -0.98, ch).rotation.z = Math.PI / 2;

  // Front Cab
  const cab = new THREE.Group();
  truck.add(cab);
  mk(RB(2.28, 2.36, 2.42, 0.16, 4), mCab, 8.3, 2.24, 0, cab);
  mk(RB(1.75, 0.55, 2.32, 0.2, 4), mPaint, 8.0, 3.66, 0, cab);
  mk(RB(0.05, 1.02, 2.18, 0.03), mGlass, 9.44, 2.74, 0, cab);
  for (const s of [-1, 1]) {
    mk(RB(1.05, 0.78, 0.03, 0.02), mGlass, 8.72, 2.72, s * 1.215, cab);
    mk(RB(2.05, 0.17, 0.02, 0.01), mPaint, 8.3, 1.62, s * 1.214, cab);
    mk(RB(0.06, 0.42, 0.2, 0.02), mDark, 9.15, 2.6, s * 1.48, cab);
    mk(RB(0.44, 0.035, 0.035, 0.01), mDark, 8.98, 2.82, s * 1.33, cab);
    mk(RB(0.04, 0.2, 0.4, 0.03), mHead, 9.445, 1.26, s * 0.85, cab, { cast: false });
    glowSprite('#FFF1DA', 9.52, 1.26, s * 0.85, 0.8, cab, 0.5);
  }
  mk(RB(0.06, 0.62, 1.3, 0.03), mDark, 9.43, 1.68, 0, cab);
  mk(RB(0.32, 0.4, 2.46, 0.06), mPlastic, 9.36, 0.88, 0, cab);

  // Studio floor + contact shadow + volumetric light beam + mirror reflection
  const floorM = new THREE.MeshStandardMaterial({
    color: col('#0C140E'),
    roughness: 1,
    roughnessMap: tFloorR,
    metalness: 0.15,
    transparent: true,
    opacity: 0.93,
    alphaMap: tFloorA,
    envMapIntensity: 0.3,
  });
  const floor = mk(new THREE.PlaneGeometry(46, 46), floorM, 3.5, 0, 0, truckScene, { cast: false });
  floor.rotation.x = -Math.PI / 2;

  const ao = mk(
    new THREE.PlaneGeometry(L + 3.6, 3.6),
    new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      color: 0x000000,
      alphaMap: tAO,
    }),
    4.9,
    0.004,
    0,
    truckScene,
    { cast: false, recv: false }
  );
  ao.rotation.x = -Math.PI / 2;

  {
    const kp = keyLight.position.clone();
    const tp = keyLight.target.position.clone();
    const dir = kp.clone().sub(tp);
    const len = dir.length();
    const bg = new THREE.CylinderGeometry(0.22, 3.6, len, 36, 1, true);
    const bm = new THREE.MeshBasicMaterial({
      color: col('#8BFF9B'),
      transparent: true,
      opacity: 0.04,
      alphaMap: tBeam,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: false,
    });
    const beam = new THREE.Mesh(bg, bm);
    beam.position.copy(tp).addScaledVector(dir, 0.5);
    beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    truckScene.add(beam);
  }

  const mirror = truck.clone(true);
  mirror.scale.y = -1;
  mirror.traverse((o) => {
    o.castShadow = false;
    o.receiveShadow = false;
  });
  truckScene.add(mirror);

  const mirrorDoors = [];
  mirror.traverse((o) => {
    if (o.name === 'doorL' || o.name === 'doorR') {
      const side = o.name === 'doorL' ? -1 : 1;
      const rods = o.children.filter((c) => c.isGroup).map((g) => ({ g, s: -side }));
      mirrorDoors.push({ g: o, side, rods });
    }
  });
  const doorSets = [{ doors }, { doors: mirrorDoors }];

  // Atmospheric dust motes
  const DN = 110;
  const dp = new Float32Array(DN * 3);
  const db = [];
  for (let i = 0; i < DN; i++) {
    const bx = lerp(-8, 8, rnd());
    const by = lerp(0.4, 5.2, rnd());
    const bz = lerp(-6, 6, rnd());
    db.push([bx, by, bz, rnd() * 6.28]);
    dp[i * 3] = bx;
    dp[i * 3 + 1] = by;
    dp[i * 3 + 2] = bz;
  }
  const dGeo = new THREE.BufferGeometry();
  dGeo.setAttribute('position', new THREE.BufferAttribute(dp, 3));
  const dust = new THREE.Points(
    dGeo,
    new THREE.PointsMaterial({
      map: tGlow,
      size: 0.036,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      color: col('#D8F5DD'),
    })
  );
  truckScene.add(dust);

  // Exact Manzil Camera Path for Scene A
  const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
  const HERO = { p: v3(-7.4, 1.5, 8.8), t: v3(1.3, 2.05, 0.9) };
  const BEH = { p: v3(-10.6, 2.55, 0), t: v3(0, 2.55, 0) };
  const NEAR = { p: v3(-7.4, 2.6, 0), t: v3(0, 2.58, 0) };
  const IN = { p: v3(3.2, 2.6, 0), t: v3(9, 2.6, 0) };
  const cP = new THREE.Vector3();
  const cT = new THREE.Vector3();

  function camAt(p) {
    if (p < 0.4) {
      const k = eio(clamp((p - 0.06) / 0.34));
      const a1 = Math.atan2(HERO.p.z, HERO.p.x);
      const a2 = Math.PI;
      const r1 = Math.hypot(HERO.p.x, HERO.p.z);
      const r2 = -BEH.p.x;
      const a = lerp(a1, a2, k);
      const r = lerp(r1, r2, k);
      cP.set(Math.cos(a) * r, lerp(HERO.p.y, BEH.p.y, k), Math.sin(a) * r);
      cT.lerpVectors(HERO.t, BEH.t, k);
    } else if (p < 0.56) {
      const k = eio(clamp((p - 0.4) / 0.16));
      cP.lerpVectors(BEH.p, NEAR.p, k);
      cT.lerpVectors(BEH.t, NEAR.t, k);
    } else {
      const k = clamp((p - 0.56) / 0.32);
      const e = k * k * (1.6 - 0.6 * k);
      cP.lerpVectors(NEAR.p, IN.p, e);
      cT.lerpVectors(NEAR.t, IN.t, e);
    }
  }

  // =========================================================================
  // SCENE B: SPEDEX HOLLOW KRAFT CARDBOARD BOX
  // =========================================================================
  const boxScene = new THREE.Scene();
  boxScene.fog = new THREE.FogExp2(0x000000, 0.06);
  if (envTex) boxScene.environment = envTex;

  const camP = new THREE.PerspectiveCamera(30, window.innerWidth / window.innerHeight, 0.05, 80);
  const FT = 16;
  const TANT = Math.tan((FT * Math.PI) / 360);

  boxScene.add(new THREE.HemisphereLight(col('#88A08D'), col('#0A0E0B'), 0.46));

  const kPB = v3(-2.6, 3.1, 2.4);
  const kB = new THREE.SpotLight(col('#FFE6CC'), 2.2, 0, 0.5, 0.75);
  kB.position.copy(kPB);
  kB.target.position.set(0, 0.4, 0);
  kB.castShadow = true;
  kB.shadow.mapSize.set(2048, 2048);
  kB.shadow.bias = -0.0003;
  boxScene.add(kB, kB.target);

  const rB = new THREE.SpotLight(col('#5CE870'), 2.9, 0, 0.55, 0.85);
  rB.position.set(2.8, 3.1, -3.6);
  rB.target.position.set(0, 0.4, 0);
  boxScene.add(rB, rB.target);

  const fB2 = new THREE.SpotLight(col('#FFF3E6'), 0.55, 0, 0.7, 1);
  fB2.position.set(4.2, 2.0, 3.8);
  fB2.target.position.set(0, 0.35, 0);
  boxScene.add(fB2, fB2.target);

  // Kraft cardboard procedural generators
  const KR = '#B98A53';
  const INK = '#1D7A27';
  const BROWN = '#2E1C0B';

  function fibres(g, w, h, dens, a0) {
    g.lineCap = 'round';
    const n = (w * h) / dens;
    const k = w / 1024;
    for (let i = 0; i < n; i++) {
      const x = rnd() * w;
      const y = rnd() * h;
      const an = rnd() * Math.PI;
      const l = (2 + rnd() * 10) * k;
      g.strokeStyle =
        rnd() < 0.5
          ? `rgba(255,238,205,${(a0 + rnd() * a0 * 1.5).toFixed(3)})`
          : `rgba(55,32,10,${(a0 + rnd() * a0 * 1.7).toFixed(3)})`;
      g.lineWidth = (0.5 + rnd() * 0.9) * k;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + Math.cos(an) * l, y + Math.sin(an) * l);
      g.stroke();
    }
  }

  function mottle(g, w, h, n, a) {
    for (let i = 0; i < n; i++) {
      const x = rnd() * w;
      const y = rnd() * h;
      const r = (0.04 + rnd() * 0.22) * Math.max(w, h);
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      const lt = rnd() < 0.5;
      gr.addColorStop(0, lt ? `rgba(255,235,200,${a})` : `rgba(70,40,12,${a})`);
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr;
      g.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
  }

  function flutes(g, w, h, n, a) {
    const p = w / n;
    for (let i = 0; i < n; i++) {
      const x = i * p;
      const gr = g.createLinearGradient(x, 0, x + p, 0);
      gr.addColorStop(0, `rgba(255,240,215,${a})`);
      gr.addColorStop(0.5, `rgba(50,30,10,${a})`);
      gr.addColorStop(1, `rgba(255,240,215,${a})`);
      g.fillStyle = gr;
      g.fillRect(x, 0, p + 1, h);
    }
  }

  function wear(g, w, h, a) {
    const e = Math.min(w, h) * 0.06;
    [
      [0, 0, e, 0, 0, 0, e, h],
      [w, 0, w - e, 0, w - e, 0, e, h],
      [0, 0, 0, e, 0, 0, w, e],
      [0, h, 0, h - e, 0, h - e, w, e],
    ].forEach(([x0, y0, x1, y1, rx, ry, rw, rh]) => {
      const gr = g.createLinearGradient(x0, y0, x1, y1);
      gr.addColorStop(0, `rgba(58,34,12,${a})`);
      gr.addColorStop(1, 'rgba(58,34,12,0)');
      g.fillStyle = gr;
      g.fillRect(rx, ry, rw, rh);
    });
  }

  function kraftC(w, h, base, opts = {}) {
    const [c, g] = cv(w, h);
    g.fillStyle = base;
    g.fillRect(0, 0, w, h);
    mottle(g, w, h, 55, 0.07);
    fibres(g, w, h, opts.dens || 70, 0.05);
    if (opts.fl) flutes(g, w, h, opts.fl, 0.032);
    if (opts.wear !== 0) wear(g, w, h, opts.wear || 0.18);
    return [c, g];
  }

  function inkDraw(g, w, h, draw, alpha = 0.86) {
    const [c2, g2] = cv(w, h);
    draw(g2);
    g2.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < (w * h) / 750; i++) {
      g2.fillStyle = `rgba(0,0,0,${(0.2 + rnd() * 0.55).toFixed(2)})`;
      const s = 1 + rnd() * 2.2;
      g2.fillRect(rnd() * w, rnd() * h, s, s);
    }
    g.save();
    g.globalAlpha = 0.28;
    g.globalCompositeOperation = 'multiply';
    g.drawImage(c2, 0, 0);
    g.restore();
    g.save();
    g.globalAlpha = alpha;
    g.drawImage(c2, 0, 0);
    g.restore();
  }

  const barcode = (g, x, y, w, h) => {
    let cx = x;
    while (cx < x + w - 4) {
      const bw = 1.5 + Math.floor(rnd() * 4) * 1.5;
      g.fillRect(cx, y, bw, h);
      cx += bw + 2 + rnd() * 4;
    }
  };

  function labelCard(g, x, y, w, h, rot, draw) {
    g.save();
    g.translate(x, y);
    g.rotate(rot);
    g.save();
    g.shadowColor = 'rgba(40,22,6,0.35)';
    g.shadowBlur = 10;
    g.shadowOffsetY = 3;
    g.fillStyle = '#F7F5EF';
    rr(g, 0, 0, w, h, 6);
    g.fill();
    g.restore();
    g.fillStyle = '#141A15';
    draw(g);
    g.fillStyle = 'rgba(255,255,255,0.16)';
    g.fillRect(-10, h * 0.06, w + 20, h * 0.22);
    g.restore();
  }

  function stampFragile(g, x, y, rot, c) {
    g.save();
    g.translate(x, y);
    g.rotate(rot);
    g.strokeStyle = c;
    g.fillStyle = c;
    g.lineWidth = 5;
    rr(g, 0, 0, 270, 112, 10);
    g.stroke();
    g.lineWidth = 2;
    rr(g, 9, 9, 252, 94, 6);
    g.stroke();
    g.font = '900 54px Archivo, Arial, sans-serif';
    g.textAlign = 'center';
    g.fillText('FRAGILE', 135, 68);
    g.font = '700 17px Archivo, Arial, sans-serif';
    g.fillText('HANDLE WITH CARE', 135, 92);
    g.restore();
  }

  // Kraft bump map
  const tKBump = tex(
    512,
    512,
    (g, w, h) => {
      g.fillStyle = '#808080';
      g.fillRect(0, 0, w, h);
      flutes(g, w, h, 48, 0.22);
      fibres(g, w, h, 45, 0.14);
    },
    { rep: true, linear: true }
  );

  // Front kraft texture (logo, arrows, fragile stamp, shipping label)
  const tBF = (() => {
    const w = 1024;
    const h = 716;
    const [c, g] = kraftC(w, h, KR, { fl: 64 });
    inkDraw(g, w, h, (q) => {
      drawSpedexLogo(q, 54, 46, 420, INK);
      q.fillStyle = BROWN;
      q.font = '600 28px Archivo, Arial, sans-serif';
      q.textBaseline = 'alphabetic';
      q.fillText('Packed with care in Malé', 60, 204);

      q.strokeStyle = BROWN;
      q.lineWidth = 9;
      q.lineCap = 'round';
      q.lineJoin = 'round';
      for (const ax of [90, 160]) {
        q.beginPath();
        q.moveTo(ax, 610);
        q.lineTo(ax, 510);
        q.moveTo(ax - 26, 536);
        q.lineTo(ax, 510);
        q.lineTo(ax + 26, 536);
        q.stroke();
      }
      q.fillStyle = BROWN;
      q.fillRect(60, 628, 130, 9);
      q.font = '700 24px Archivo, Arial, sans-serif';
      q.fillText('THIS WAY UP', 58, 676);
    });
    inkDraw(g, w, h, (q) => stampFragile(q, 62, 262, -0.07, '#B3261E'), 0.8);
    labelCard(g, 600, 292, 382, 346, -0.014, (q) => {
      q.textBaseline = 'alphabetic';
      q.font = '700 20px Archivo, Arial, sans-serif';
      q.fillText('SHIP TO', 24, 38);
      q.font = '800 36px Archivo, Arial, sans-serif';
      q.fillText('Aishath N.', 24, 82);
      q.font = '500 23px Archivo, Arial, sans-serif';
      q.fillText('Hulhumalé Phase 2', 24, 118);
      q.fillText('Maldives · Zone A', 24, 148);
      q.fillRect(24, 166, 334, 3);
      barcode(q, 24, 184, 334, 86);
      q.font = '500 24px "IBM Plex Mono", monospace';
      q.fillText('SX 4821 7730', 24, 304);
      q.fillStyle = '#2DA938';
      q.fillRect(282, 282, 76, 30);
      q.fillStyle = '#fff';
      q.font = '800 18px Archivo, Arial, sans-serif';
      q.fillText('NEXT', 292, 304);
    });
    return toTex(c);
  })();

  // Side kraft texture (die-cut handle + branding)
  const tBS = (() => {
    const w = 1024;
    const h = 930;
    const [c, g] = kraftC(w, h, KR, { fl: 50 });
    const x = 397;
    const y = 82;
    const ww = 230;
    const hh = 62;
    g.fillStyle = '#140C05';
    rr(g, x, y, ww, hh, 31);
    g.fill();
    g.strokeStyle = 'rgba(235,205,160,0.55)';
    g.lineWidth = 3;
    rr(g, x - 2, y - 2, ww + 4, hh + 4, 33);
    g.stroke();

    inkDraw(g, w, h, (q) => {
      drawSpedexLogo(q, w / 2 - 270, 410, 540, INK);
      q.fillStyle = BROWN;
      q.font = '600 28px "IBM Plex Mono", monospace';
      q.textAlign = 'center';
      q.fillText('spedex.mv', w / 2, 615);
      q.font = '500 22px "IBM Plex Mono", monospace';
      q.fillText('SX-BOX-04 · 40 × 30 × 28 CM · MAX 15 KG', w / 2, 855);
    });
    return toTex(c);
  })();

  const tBPlain = toTex(kraftC(512, 512, KR, { fl: 36 })[0]);
  const tBIn = toTex(kraftC(512, 512, '#9A7143', { fl: 28, wear: 0.08 })[0]);

  const mKraftF = new THREE.MeshStandardMaterial({ map: tBF, bumpMap: tKBump, bumpScale: 0.008, roughness: 0.88 });
  const mKraftS = new THREE.MeshStandardMaterial({ map: tBS, bumpMap: tKBump, bumpScale: 0.008, roughness: 0.88 });
  const mKraftP = new THREE.MeshStandardMaterial({ map: tBPlain, bumpMap: tKBump, bumpScale: 0.008, roughness: 0.88 });
  const mKraftIn = new THREE.MeshStandardMaterial({ map: tBIn, roughness: 0.92 });

  // Hollow 5-wall Box Group
  const boxRoot = new THREE.Group();
  boxScene.add(boxRoot);

  const BW = 1.04;
  const BH = 0.72;
  const BD = 0.88;
  const TH = 0.022;
  const TOP = BH / 2;

  // Front, Back, Left, Right walls + Bottom
  mk(RB(BW, BH, TH, 0.006), [mKraftP, mKraftP, mKraftP, mKraftP, mKraftF, mKraftIn], 0, 0, BD / 2 - TH / 2, boxRoot);
  mk(RB(BW, BH, TH, 0.006), [mKraftP, mKraftP, mKraftP, mKraftP, mKraftIn, mKraftF], 0, 0, -(BD / 2 - TH / 2), boxRoot);
  mk(RB(TH, BH, BD - 2 * TH, 0.006), [mKraftIn, mKraftS, mKraftP, mKraftP, mKraftP, mKraftP], -(BW / 2 - TH / 2), 0, 0, boxRoot);
  mk(RB(TH, BH, BD - 2 * TH, 0.006), [mKraftS, mKraftIn, mKraftP, mKraftP, mKraftP, mKraftP], BW / 2 - TH / 2, 0, 0, boxRoot);
  mk(RB(BW - 2 * TH, TH, BD - 2 * TH, 0.004), mKraftIn, 0, -(BH / 2 - TH / 2), 0, boxRoot);

  // Interior SpedEx inner parcel + soft packing cushions
  const prod = new THREE.Group();
  const innerTex = tex(256, 256, (g, w, h) => {
    g.fillStyle = '#2DA938';
    g.fillRect(0, 0, w, h);
    drawSpedexLogo(g, 24, 98, 208, '#FFFFFF');
  });
  mk(RB(0.46, 0.24, 0.38, 0.025), new THREE.MeshStandardMaterial({ map: innerTex, roughness: 0.45 }), 0, 0, 0, prod);
  prod.position.set(0, -0.08, 0);
  boxRoot.add(prod);

  const wadG = RB(0.14, 0.08, 0.11, 0.03);
  const fillMat = new THREE.MeshPhysicalMaterial({ color: col('#F4F2EC'), roughness: 0.62, sheen: 0.4 });
  const fillM = new THREE.InstancedMesh(wadG, fillMat, 28);
  fillM.castShadow = true;
  fillM.receiveShadow = true;
  const fd = new THREE.Object3D();
  for (let i = 0; i < 28; i++) {
    fd.position.set((rnd() - 0.5) * 0.66, -0.18 + (i % 3) * 0.07, (rnd() - 0.5) * 0.54);
    fd.rotation.set(rnd() * 1.2, rnd() * 3.1, rnd() * 1.2);
    fd.updateMatrix();
    fillM.setMatrixAt(i, fd.matrix);
  }
  boxRoot.add(fillM);

  // Top-flap artwork for closed 3D box (visible when camera goes overhead in #seal)
  const tFlapTopBack = (() => {
    const w = 1024;
    const h = 440;
    const [c, g] = kraftC(w, h, KR, { fl: 64 });
    inkDraw(g, w, h, (q) => {
      drawSpedexLogo(q, 72, 118, 380, INK);
      q.strokeStyle = BROWN;
      q.lineWidth = 8;
      q.lineCap = 'round';
      q.lineJoin = 'round';
      for (const ax of [860, 916]) {
        q.beginPath();
        q.moveTo(ax, 250);
        q.lineTo(ax, 148);
        q.moveTo(ax - 22, 172);
        q.lineTo(ax, 148);
        q.lineTo(ax + 22, 172);
        q.stroke();
      }
      q.fillStyle = BROWN;
      q.fillRect(834, 268, 108, 8);
      q.font = '700 22px Archivo, Arial, sans-serif';
      q.textAlign = 'center';
      q.fillText('THIS WAY UP', 888, 310);
    });
    return toTex(c);
  })();

  const tFlapTopFront = (() => {
    const w = 1024;
    const h = 440;
    const [c, g] = kraftC(w, h, KR, { fl: 64 });
    inkDraw(g, w, h, (q) => stampFragile(q, 92, 168, -0.05, '#B3261E'), 0.8);
    labelCard(g, 668, 148, 286, 164, 0.012, (q) => {
      q.textBaseline = 'alphabetic';
      barcode(q, 24, 24, 238, 84);
      q.font = '500 22px "IBM Plex Mono", monospace';
      q.fillText('SX 4821 7730', 24, 138);
    });
    return toTex(c);
  })();

  const mTopBack = new THREE.MeshStandardMaterial({ map: tFlapTopBack, bumpMap: tKBump, bumpScale: 0.008, roughness: 0.88 });
  const mTopFront = new THREE.MeshStandardMaterial({ map: tFlapTopFront, bumpMap: tKBump, bumpScale: 0.008, roughness: 0.88 });

  // 4 Articulated Top Flaps
  function makeHingedFlap(w, d, px, py, pz, ox, oy, oz, topMat) {
    const p = new THREE.Group();
    p.position.set(px, py, pz);
    const mats = [mKraftP, mKraftP, topMat || mKraftP, mKraftIn, mKraftP, mKraftP];
    const m = mk(new THREE.BoxGeometry(w, 0.016, d), mats, ox, oy, oz, p);
    m.castShadow = true;
    m.receiveShadow = true;
    boxRoot.add(p);
    return p;
  }

  const fF = makeHingedFlap(BW, BD / 2, 0, TOP, BD / 2 - 0.006, 0, 0, -BD / 4, mTopFront);
  const fB = makeHingedFlap(BW, BD / 2, 0, TOP, -(BD / 2 - 0.006), 0, 0, BD / 4, mTopBack);
  const fL = makeHingedFlap(BW / 2, BD - 0.02, -(BW / 2 - 0.006), TOP, 0, BW / 4, 0, 0, mKraftP);
  const fR = makeHingedFlap(BW / 2, BD - 0.02, BW / 2 - 0.006, TOP, 0, -BW / 4, 0, 0, mKraftP);

  // -------------------------------------------------------------------------
  // 3D SPEDEX PACKING TAPE + SHADOW-CASTING TAPE DISPENSER GUN
  // -------------------------------------------------------------------------
  const TW = 0.14;
  const TL = BW;
  const TX0 = -BW / 2;
  const TAPE_GREEN = '#2DA938';

  const tapeCanvas = (() => {
    const w = 2048;
    const h = Math.round((w * TW) / TL);
    const [c, g] = cv(w, h);
    const px = w / TL;
    const sb = 0.032 * px;
    g.fillStyle = TAPE_GREEN;
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#FFFFFF';
    for (const y0 of [0, h - sb]) {
      g.save();
      g.beginPath();
      g.rect(0, y0, w, sb);
      g.clip();
      for (let x = -sb * 2; x < w + sb; x += sb * 1.15) {
        g.beginPath();
        g.moveTo(x, y0 + sb);
        g.lineTo(x + sb * 0.45, y0 + sb);
        g.lineTo(x + sb * 1.45, y0);
        g.lineTo(x + sb, y0);
        g.closePath();
        g.fill();
      }
      g.restore();
    }
    const logoW = 0.24 * px;
    const logoH = (logoW * 164) / 582;
    for (const wx of [-0.33, 0.33]) {
      drawSpedexLogo(g, (wx + 0.52) * px - logoW / 2, h / 2 - logoH / 2, logoW, '#FFFFFF');
    }
    return c;
  })();

  const tTapeC = toTex(tapeCanvas);
  const tTapeB = tex(
    512,
    64,
    (g, w, h) => {
      g.fillStyle = '#808080';
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 45; i++) {
        const y = rnd() * h;
        g.fillStyle = `rgba(${rnd() < 0.5 ? 255 : 0},${rnd() < 0.5 ? 255 : 0},${rnd() < 0.5 ? 255 : 0},0.12)`;
        g.fillRect(0, y, w, 1 + rnd() * 2);
      }
    },
    { linear: true }
  );

  const tapeMat = new THREE.MeshStandardMaterial({
    map: tTapeC,
    bumpMap: tTapeB,
    bumpScale: 0.004,
    roughness: 0.42,
    metalness: 0,
    envMapIntensity: 0.25,
  });

  const tg = new THREE.PlaneGeometry(1, TW);
  tg.translate(0.5, 0, 0);
  tg.rotateX(-Math.PI / 2);
  const tapeMesh = new THREE.Mesh(tg, tapeMat);
  tapeMesh.position.set(TX0, TOP + 0.009, 0);
  tapeMesh.receiveShadow = true;
  tapeMesh.visible = false;
  boxRoot.add(tapeMesh);

  // 3D Tape Gun
  const disp = new THREE.Group();
  disp.position.y = TOP + 0.009;
  disp.visible = false;
  boxRoot.add(disp);

  const RR = 0.056;
  const roll = new THREE.Group();
  roll.position.y = RR + 0.004;
  disp.add(roll);

  {
    const tRoll = new THREE.CanvasTexture(tapeCanvas);
    tRoll.encoding = THREE.sRGBEncoding;
    tRoll.anisotropy = aniso;
    tRoll.wrapS = THREE.RepeatWrapping;
    tRoll.wrapT = THREE.RepeatWrapping;
    tRoll.repeat.set((-2 * Math.PI * RR) / TL, -1);

    const rc = new THREE.Mesh(
      new THREE.CylinderGeometry(RR, RR, TW, 40, 1, true),
      new THREE.MeshPhysicalMaterial({
        map: tRoll,
        roughness: 0.25,
        clearcoat: 0.8,
        clearcoatRoughness: 0.15,
        envMapIntensity: 0.5,
        toneMapped: false,
      })
    );
    rc.rotation.x = Math.PI / 2;
    rc.castShadow = true;
    roll.add(rc);

    const tRing = tex(256, 256, (g, w, h) => {
      g.fillStyle = '#1D7A27';
      g.fillRect(0, 0, w, h);
      for (let r = 60; r < 128; r += 1.6) {
        g.strokeStyle = `rgba(${rnd() < 0.5 ? '255,255,255' : '0,35,0'},${(0.05 + rnd() * 0.1).toFixed(2)})`;
        g.lineWidth = 1;
        g.beginPath();
        g.arc(128, 128, r, 0, Math.PI * 2);
        g.stroke();
      }
    });

    for (const sd of [-1, 1]) {
      const an = new THREE.Mesh(
        new THREE.RingGeometry(0.034, RR, 40),
        new THREE.MeshStandardMaterial({ map: tRing, roughness: 0.45 })
      );
      an.position.z = (sd * TW) / 2;
      if (sd < 0) an.rotation.y = Math.PI;
      roll.add(an);
    }

    const core = new THREE.Mesh(
      new THREE.CylinderGeometry(0.034, 0.034, TW + 0.004, 40, 1, true),
      new THREE.MeshStandardMaterial({ map: tBPlain, roughness: 0.9, side: THREE.DoubleSide })
    );
    core.rotation.x = Math.PI / 2;
    roll.add(core);
  }

  {
    const gm = new THREE.MeshStandardMaterial({ color: col('#B7BDC5'), roughness: 0.32, metalness: 0.8 });
    const dk = new THREE.MeshStandardMaterial({ color: col('#202329'), roughness: 0.6, metalness: 0.3 });
    const rub = new THREE.MeshStandardMaterial({ color: col('#16171A'), roughness: 0.85 });

    for (const sd of [-1, 1]) {
      mk(RB(0.19, 0.15, 0.007, 0.004, 2), gm, -0.012, 0.08, sd * (TW / 2 + 0.01), disp);
      mk(new THREE.CylinderGeometry(0.016, 0.016, 0.012, 24), dk, 0, RR + 0.004, sd * (TW / 2 + 0.016), disp).rotation.x = Math.PI / 2;
    }
    mk(RB(0.06, 0.012, TW + 0.03, 0.004, 2), gm, -0.075, 0.156, 0, disp);
    mk(RB(0.24, 0.034, 0.042, 0.016, 3), rub, -0.19, 0.17, 0, disp);
    mk(RB(0.06, 0.1, 0.04, 0.014, 3), rub, -0.1, 0.12, 0, disp);

    for (let i = 0; i < 9; i++) {
      const x = -0.29 + i * 0.024;
      if (Math.abs(x + 0.19) > 0.06) {
        mk(RB(0.006, 0.006, 0.044, 0.002, 1), dk, x, 0.188, 0, disp, { cast: false });
      }
    }

    const tt = tex(256, 64, (g, w, h) => {
      g.fillStyle = '#16171A';
      g.fillRect(0, 0, w, h);
      drawSpedexLogo(g, 38, 6, 180, '#EEF5EF');
    });
    const pl = mk(new THREE.PlaneGeometry(0.11, 0.026), new THREE.MeshStandardMaterial({ map: tt, roughness: 0.6 }), -0.19, 0.1875, 0, disp, { cast: false });
    pl.rotation.x = -Math.PI / 2;

    mk(new THREE.CylinderGeometry(0.013, 0.013, TW + 0.01, 24), rub, 0.07, 0.016, 0, disp).rotation.x = Math.PI / 2;

    const bl = tex(256, 32, (g, w, h) => {
      g.fillStyle = '#9AA1AA';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#3A3E45';
      for (let x = 0; x < w; x += 10) {
        g.beginPath();
        g.moveTo(x, h);
        g.lineTo(x + 5, 10);
        g.lineTo(x + 10, h);
        g.fill();
      }
    });
    mk(RB(0.014, 0.026, TW + 0.02, 0.003, 1), new THREE.MeshStandardMaterial({ map: bl, roughness: 0.3, metalness: 0.9 }), 0.1, 0.02, 0, disp);
  }

  // -------------------------------------------------------------------------
  // SLIDE 4 + SERVICES: 3D SPEDEX WORDMARK, CONTAINER, REACH-STACKER CRANE,
  // ARTICULATED TRACTOR-TRAILER & CURVED HIGHWAY
  // -------------------------------------------------------------------------
  const U = 0.024;
  const glossM = (o) =>
    new THREE.MeshStandardMaterial(
      Object.assign({ roughness: 0.52, metalness: 0, envMapIntensity: 0.2, toneMapped: false }, o)
    );

  const greenPlaneM = glossM({ color: col('#2DA938'), transparent: true, opacity: 0, depthWrite: false });
  const greenPlane = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), greenPlaneM);
  greenPlane.rotation.x = -Math.PI / 2;
  greenPlane.position.y = TOP + 0.011;
  greenPlane.renderOrder = 1;
  greenPlane.receiveShadow = true;
  greenPlane.visible = false;
  boxRoot.add(greenPlane);

  // Extruded Beveled 3D Traced SpedEx Logo (matches spedex-logo.svg)
  const WORDW = 5.8;
  const LOGO_SCALE = WORDW / 570.2;
  const LOGO_OX = 291.1;
  const LOGO_OY = 87.5;

  const LR = new THREE.Group();
  LR.position.set(0, TOP + 0.012, 0);
  LR.scale.setScalar(U);
  LR.visible = false;
  boxRoot.add(LR);

  const clipX = new THREE.Plane(new THREE.Vector3(-1, 0, 0), 99);
  const mLet = glossM({ color: 0xffffff, roughness: 0.45, emissive: 0xffffff, emissiveIntensity: 0.22, clippingPlanes: [clipX], clipShadows: true });
  const mLetX = glossM({ color: 0xffffff, roughness: 0.45, emissive: 0xffffff, emissiveIntensity: 0.22, clippingPlanes: [clipX], clipShadows: true, transparent: true });

  const parseSubpath = (sub, Ctor, cx) => {
    const tokens = sub.match(/[A-Za-z]|-?\d+(?:\.\d+)?/g) || [];
    const path = new Ctor();
    const tx = (x) => (x - LOGO_OX) * LOGO_SCALE - cx;
    const ty = (y) => (LOGO_OY - y) * LOGO_SCALE;
    let i = 0;
    let cmd = 'M';
    while (i < tokens.length) {
      if (/^[A-Za-z]$/.test(tokens[i])) {
        cmd = tokens[i++];
        continue;
      }
      if (cmd === 'M') {
        path.moveTo(tx(parseFloat(tokens[i++])), ty(parseFloat(tokens[i++])));
        cmd = 'L';
      } else if (cmd === 'L') {
        path.lineTo(tx(parseFloat(tokens[i++])), ty(parseFloat(tokens[i++])));
      } else if (cmd === 'C') {
        const x1 = parseFloat(tokens[i++]);
        const y1 = parseFloat(tokens[i++]);
        const x2 = parseFloat(tokens[i++]);
        const y2 = parseFloat(tokens[i++]);
        const x = parseFloat(tokens[i++]);
        const y = parseFloat(tokens[i++]);
        path.bezierCurveTo(tx(x1), ty(y1), tx(x2), ty(y2), tx(x), ty(y));
      } else {
        i++;
      }
    }
    path.closePath();
    return path;
  };

  const letters = {};
  {
    const subs = SPEDEX_LOGO_D.trim().split(/(?=M\s)/);
    const pieces = [
      { key: 'MARK', outers: [1, 2, 9], holes: [], cx: (65.8 - LOGO_OX) * LOGO_SCALE },
      { key: 'S', outers: [3], holes: [], cx: (168.6 - LOGO_OX) * LOGO_SCALE },
      { key: 'PEDE', outers: [0], holes: [5, 6, 7, 8], cx: (346.6 - LOGO_OX) * LOGO_SCALE },
      { key: 'X', outers: [4], holes: [], cx: (533.1 - LOGO_OX) * LOGO_SCALE },
    ];
    for (const p of pieces) {
      const shapes = p.outers.map((idx) => parseSubpath(subs[idx], THREE.Shape, p.cx));
      if (p.holes.length) {
        p.holes.forEach((hIdx) => shapes[0].holes.push(parseSubpath(subs[hIdx], THREE.Path, p.cx)));
      }
      const geo = new THREE.ExtrudeGeometry(shapes, {
        depth: 0.03,
        curveSegments: 16,
        bevelEnabled: true,
        bevelThickness: 0.006,
        bevelSize: 0.003,
        bevelSegments: 2,
      });
      const m = new THREE.Mesh(geo, p.key === 'X' ? mLetX : mLet);
      m.rotation.x = -Math.PI / 2;
      m.position.set(p.cx, 0, 0);
      m.castShadow = true;
      m.receiveShadow = true;
      LR.add(m);
      letters[p.key] = m;
    }
  }
  const IX = letters.X.position.x;

  // Shared industrial textures for crane & truck
  const tGrime = tex(512, 512, (g, w, h) => {
    g.fillStyle = '#FFFFFF';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 45; i++) {
      const x = rnd() * w;
      const y = rnd() * h;
      const r = 20 + rnd() * 90;
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, `rgba(60,45,30,${(0.04 + rnd() * 0.06).toFixed(3)})`);
      gr.addColorStop(1, 'rgba(60,45,30,0)');
      g.fillStyle = gr;
      g.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
    for (let i = 0; i < 65; i++) {
      const x = rnd() * w;
      const y = rnd() * h;
      const l = 30 + rnd() * 150;
      const gr = g.createLinearGradient(0, y, 0, y + l);
      gr.addColorStop(0, `rgba(50,38,26,${(0.05 + rnd() * 0.1).toFixed(3)})`);
      gr.addColorStop(1, 'rgba(50,38,26,0)');
      g.fillStyle = gr;
      g.fillRect(x, y, 1 + rnd() * 4, l);
    }
    const e = g.createRadialGradient(256, 256, 180, 256, 256, 380);
    e.addColorStop(0, 'rgba(0,0,0,0)');
    e.addColorStop(1, 'rgba(45,35,25,0.22)');
    g.fillStyle = e;
    g.fillRect(0, 0, w, h);
  });

  const tIndTread = tex(
    512,
    128,
    (g, w, h) => {
      g.fillStyle = '#202125';
      g.fillRect(0, 0, w, h);
      g.strokeStyle = '#0B0B0D';
      g.lineWidth = 11;
      g.lineCap = 'square';
      for (let x = -64; x < 576; x += 42) {
        g.beginPath();
        g.moveTo(x, 6);
        g.lineTo(x + 30, 60);
        g.lineTo(x, 122);
        g.stroke();
      }
      g.fillStyle = '#0B0B0D';
      g.fillRect(0, 60, w, 7);
    },
    { rep: true }
  );
  tIndTread.repeat.set(4, 1);

  const tChev = tex(
    256,
    64,
    (g, w, h) => {
      g.fillStyle = '#F2B21A';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#16171A';
      for (let x = -64; x < 300; x += 40) {
        g.beginPath();
        g.moveTo(x, h);
        g.lineTo(x + 20, h);
        g.lineTo(x + 52, 0);
        g.lineTo(x + 32, 0);
        g.fill();
      }
    },
    { rep: true }
  );

  const blobM = (o) =>
    new THREE.MeshBasicMaterial({
      map: tGlow,
      color: 0x060c08,
      transparent: true,
      opacity: o,
      depthWrite: false,
    });
  const blob = (w, h, o, x, y, z, p) => {
    const b = new THREE.Mesh(new THREE.PlaneGeometry(w, h), blobM(o));
    b.rotation.x = -Math.PI / 2;
    b.position.set(x, y, z);
    b.renderOrder = 2;
    p.add(b);
    return b;
  };

  const paintInd = (c, o) =>
    new THREE.MeshPhysicalMaterial(
      Object.assign({ color: col(c), map: tGrime, roughness: 0.5, metalness: 0.1, clearcoat: 0.35, clearcoatRoughness: 0.35, envMapIntensity: 0.55 }, o || {})
    );
  const MInd = (c, r = 0.6, m = 0, x = {}) => new THREE.MeshStandardMaterial(Object.assign({ color: col(c), roughness: r, metalness: m }, x));

  const mOr = paintInd('#E8710F');
  const mOrD = paintInd('#C95A0B', { clearcoat: 0.15 });
  const mYe = paintInd('#F1B11A');
  const mBk = MInd('#1E2126', 0.55, 0.35, { map: tGrime });
  const mSt = MInd('#5D636B', 0.42, 0.65, { map: tGrime });
  const mCh = MInd('#DCE1E6', 0.12, 1);
  const mAl = MInd('#C7CCD2', 0.28, 0.85);
  const mTy = new THREE.MeshStandardMaterial({ map: tIndTread, roughness: 0.88, color: 0xffffff });
  const mTyS = MInd('#191A1D', 0.85);
  const mHubInd = MInd('#7E848C', 0.4, 0.6);
  const mGl = new THREE.MeshPhysicalMaterial({ color: col('#0B121C'), roughness: 0.05, metalness: 0.1, clearcoat: 1, envMapIntensity: 0.75 });
  const mWl = new THREE.MeshBasicMaterial({ color: col('#FFF5E0'), toneMapped: false });
  const mChevM = new THREE.MeshStandardMaterial({ map: tChev, roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -2 });
  const lockM = new THREE.MeshBasicMaterial({ color: col('#FFB020'), toneMapped: false });
  const beaconM = new THREE.MeshBasicMaterial({ color: col('#FFA21A'), toneMapped: false });
  const tailM = new THREE.MeshBasicMaterial({ color: col('#5A0A0A'), toneMapped: false });
  const revM = new THREE.MeshBasicMaterial({ color: col('#3A3A3A'), toneMapped: false });

  const bx = (w, h, d, m, x, y, z, p, r, o) => mk(RB(w, h, d, r == null ? 0.006 : r, 2), m, x, y, z, p, o);
  const decal = (w, h, m, x, y, z, p, ry) => {
    const pl = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
    pl.rotation.set(-Math.PI / 2, 0, ry || 0);
    pl.position.set(x, y, z);
    pl.receiveShadow = true;
    p.add(pl);
    return pl;
  };
  const tyre = (r, w, x, y, z, p, axis) => {
    const t = mk(new THREE.CylinderGeometry(r, r, w, 28), [mTy, mTyS, mTyS], x, y, z, p);
    if (axis === 'z') t.rotation.x = Math.PI / 2;
    else t.rotation.z = Math.PI / 2;
    mk(new THREE.CylinderGeometry(r * 0.55, r * 0.55, w + 0.004, 20), mHubInd, 0, 0, 0, t, { cast: false });
    return t;
  };

  // X morphs into 3D White Corrugated Container
  const cont = new THREE.Group();
  cont.position.set(IX, 0, 0);
  LR.add(cont);
  letters.X.position.set(0, 0, 0);
  cont.add(letters.X);

  const cg = new THREE.Group();
  cont.add(cg);
  const cW = (x) =>
    new THREE.MeshStandardMaterial(
      Object.assign({ color: col('#F3F4F6'), map: tGrime, roughness: 0.5, metalness: 0.1, emissive: 0xffffff, emissiveIntensity: 0.12, toneMapped: false, transparent: true, opacity: 0, envMapIntensity: 0.3 }, x || {})
    );
  const mCW = cW();
  const mCW2 = cW({ color: col('#E3E6EA') });
  const mCast = cW({ color: col('#D2D6DC'), roughness: 0.4 });
  const mCHole = new THREE.MeshBasicMaterial({ color: 0x101114, transparent: true, opacity: 0 });
  const contMats = [mCW, mCW2, mCast, mCHole];
  const CH = 0.24;
  const CL = 1;
  const CWd = 0.22;

  {
    const g = new THREE.PlaneGeometry(CWd - 0.012, CL - 0.02, 1, 180);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const t = (p.getY(i) + CL / 2) / (CL / 34);
      const f = t - Math.floor(t);
      p.setZ(i, (f < 0.18 ? f / 0.18 : f < 0.5 ? 1 : f < 0.68 ? 1 - (f - 0.5) / 0.18 : 0) * 0.006);
    }
    g.computeVertexNormals();
    g.rotateX(-Math.PI / 2);
    const rf = new THREE.Mesh(g, mCW);
    rf.position.y = CH - 0.007;
    rf.castShadow = rf.receiveShadow = true;
    cg.add(rf);
  }
  for (const sd of [-1, 1]) {
    const g = new THREE.PlaneGeometry(CL - 0.02, CH - 0.03, 220, 1);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const t = (p.getX(i) + CL / 2) / (CL / 58);
      const f = t - Math.floor(t);
      p.setZ(i, (f < 0.2 ? f / 0.2 : f < 0.5 ? 1 : f < 0.7 ? 1 - (f - 0.5) / 0.2 : 0) * 0.008);
    }
    g.computeVertexNormals();
    const s = new THREE.Mesh(g, mCW2);
    s.rotation.y = (sd * Math.PI) / 2;
    s.position.set(sd * (CWd / 2 - 0.008), CH / 2, 0);
    s.castShadow = true;
    cg.add(s);
  }
  bx(CWd - 0.01, CH - 0.02, CL - 0.03, mCW2, 0, CH / 2, 0, cg, 0.004);
  for (const sd of [-1, 1]) {
    bx(0.012, 0.014, CL, mCW, sd * (CWd / 2 - 0.006), CH - 0.007, 0, cg, 0.003);
    bx(0.012, 0.02, CL, mCW2, sd * (CWd / 2 - 0.006), 0.01, 0, cg, 0.003);
    bx(CWd, 0.014, 0.014, mCW, 0, CH - 0.007, sd * (CL / 2 - 0.007), cg, 0.003);
    bx(CWd, 0.02, 0.016, mCW2, 0, 0.01, sd * (CL / 2 - 0.008), cg, 0.003);
  }
  for (const x of [-1, 1]) {
    for (const z of [-1, 1]) {
      bx(0.016, CH, 0.016, mCW2, x * (CWd / 2 - 0.008), CH / 2, z * (CL / 2 - 0.008), cg, 0.003);
      bx(0.026, 0.022, 0.028, mCast, x * (CWd / 2 - 0.013), CH - 0.011, z * (CL / 2 - 0.014), cg, 0.004);
      mk(new THREE.BoxGeometry(0.012, 0.002, 0.006), mCHole, x * (CWd / 2 - 0.013), CH + 0.0005, z * (CL / 2 - 0.014), cg, { cast: false });
    }
  }
  cg.traverse((o) => {
    if (o.isMesh) o.castShadow = true;
  });

  // 3D Reach-Stacker Container Crane
  const crane = new THREE.Group();
  LR.add(crane);
  const spr = new THREE.Group();
  crane.add(spr);
  bx(0.12, 0.07, 0.5, mYe, 0, 0.035, 0, spr, 0.01);
  for (const sd of [-1, 1]) {
    bx(0.075, 0.05, 0.24, mYe, 0, 0.03, sd * 0.345, spr, 0.008);
    bx(0.25, 0.065, 0.05, mYe, 0, 0.0325, sd * 0.48, spr, 0.01);
    decal(0.22, 0.03, mChevM, 0, 0.0662, sd * 0.48, spr);
    for (const x of [-0.1, 0.1]) {
      bx(0.036, 0.032, 0.036, mBk, x, 0.04, sd * 0.49, spr, 0.005);
      mk(RB(0.018, 0.008, 0.018, 0.003, 1), lockM, x, 0.06, sd * 0.49, spr, { cast: false });
    }
    for (const x of [-0.045, 0.045]) {
      mk(new THREE.CylinderGeometry(0.008, 0.008, 0.3, 10), mCh, x, 0.072, sd * 0.27, spr).rotation.x = Math.PI / 2;
    }
    bx(0.02, 0.012, 0.42, mBk, sd * 0.03, 0.074, 0, spr, 0.004);
  }
  bx(0.15, 0.06, 0.17, mBk, 0, 0.1, 0, spr, 0.012);
  mk(new THREE.CylinderGeometry(0.072, 0.072, 0.024, 32), mSt, 0, 0.076, 0, spr);
  for (const sd of [-1, 1]) {
    mk(new THREE.CylinderGeometry(0.009, 0.009, 0.09, 10), mCh, 0.03, 0.14, sd * 0.05, spr).rotation.z = 0.5;
  }

  const boomG = new THREE.Group();
  crane.add(boomG);
  const PVX = 1.73;
  const PVY = 0.27;
  boomG.position.set(PVX, PVY, 0);
  bx(0.95, 0.11, 0.12, mOr, -0.475, 0, 0, boomG, 0.014);
  const boomIn = bx(0.95, 0.085, 0.092, mOr, -0.9, 0, 0, boomG, 0.012);
  {
    const tb = tex(512, 96, (g, w, h) => {
      g.clearRect(0, 0, w, h);
      drawSpedexLogo(g, 96, 6, 320, 'rgba(255,255,255,0.94)');
    });
    decal(0.5, 0.078, new THREE.MeshStandardMaterial({ map: tb, transparent: true, roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -2 }), -0.5, 0.0558, 0, boomG);
  }
  for (const sd of [-1, 1]) {
    mk(new THREE.CylinderGeometry(0.0055, 0.0055, 0.92, 8), mBk, -0.48, 0.058, sd * 0.047, boomG).rotation.z = Math.PI / 2;
    mk(new THREE.CylinderGeometry(0.016, 0.016, 0.34, 14), mCh, -0.66, -0.05, sd * 0.07, boomG).rotation.z = Math.PI / 2;
    bx(0.14, 0.042, 0.042, mBk, -0.42, -0.05, sd * 0.07, boomG, 0.01);
  }
  decal(0.08, 0.07, mChevM, -0.41, 0.0436, 0, boomIn);

  const cbody = new THREE.Group();
  crane.add(cbody);
  bx(0.64, 0.12, 0.42, mOrD, 1.46, 0.13, 0, cbody, 0.02);
  bx(0.1, 0.11, 0.47, mBk, 1.13, 0.12, 0, cbody, 0.015);
  const cw = [];
  for (const sd of [-1, 1]) {
    for (const zz of [0.212, 0.268]) cw.push(tyre(0.078, 0.05, 1.13, 0.078, sd * zz, cbody, 'z'));
    cw.push(tyre(0.066, 0.058, 1.74, 0.066, sd * 0.2, cbody, 'z'));
    bx(0.2, 0.012, 0.06, mOr, 1.13, 0.168, sd * 0.21, cbody, 0.005);
    bx(0.012, 0.022, 0.05, mWl, 1.07, 0.17, sd * 0.12, cbody, 0.003, { cast: false });
  }
  const cabG = new THREE.Group();
  cabG.position.set(1.23, 0, -0.165);
  cbody.add(cabG);
  bx(0.25, 0.05, 0.17, mBk, 0, 0.2, 0, cabG, 0.01);
  for (const [x, z] of [[-0.112, -0.077], [0.112, -0.077], [-0.112, 0.077], [0.112, 0.077]]) {
    bx(0.016, 0.17, 0.016, mBk, x, 0.31, z, cabG, 0.004);
  }
  bx(0.004, 0.15, 0.14, mGl, -0.118, 0.31, 0, cabG, 0.001);
  bx(0.004, 0.15, 0.14, mGl, 0.118, 0.31, 0, cabG, 0.001);
  bx(0.22, 0.15, 0.004, mGl, 0, 0.31, -0.082, cabG, 0.001);
  bx(0.22, 0.15, 0.004, mGl, 0, 0.31, 0.082, cabG, 0.001);
  bx(0.26, 0.022, 0.185, mOr, 0, 0.402, 0, cabG, 0.01);
  bx(0.13, 0.004, 0.1, mGl, -0.025, 0.415, 0, cabG, 0.002);
  mk(new THREE.CylinderGeometry(0.013, 0.016, 0.03, 16), beaconM, 0.085, 0.428, 0.055, cabG, { cast: false });
  const beaconG = glowSprite('#FFA21A', 0.085, 0.44, 0.055, 0.34, cabG, 0);
  for (const z of [-0.06, 0.06]) bx(0.012, 0.016, 0.032, mWl, -0.125, 0.402, z, cabG, 0.002, { cast: false });
  for (const sd of [-1, 1]) {
    bx(0.04, 0.004, 0.004, mBk, -0.14, 0.36, sd * 0.09, cabG, 0.001);
    bx(0.008, 0.045, 0.026, mBk, -0.16, 0.35, sd * 0.1, cabG, 0.002);
  }
  bx(0.4, 0.16, 0.14, mOr, 1.6, 0.2, 0.155, cbody, 0.02);
  for (let i = 0; i < 7; i++) bx(0.026, 0.006, 0.1, mBk, 1.45 + i * 0.05, 0.282, 0.155, cbody, 0.002, { cast: false });
  mk(new THREE.CylinderGeometry(0.012, 0.012, 0.11, 14), mCh, 1.47, 0.33, 0.205, cbody);
  mk(new THREE.CylinderGeometry(0.0125, 0.0125, 0.004, 14), mBk, 1.47, 0.386, 0.205, cbody, { cast: false });
  bx(0.13, 0.22, 0.44, mOrD, 1.88, 0.15, 0, cbody, 0.03);
  decal(0.1, 0.4, mChevM, 1.88, 0.2605, 0, cbody);
  for (const sd of [-1, 1]) {
    bx(0.006, 0.03, 0.06, tailM, 1.948, 0.22, sd * 0.17, cbody, 0.002, { cast: false });
    bx(0.38, 0.008, 0.008, mYe, 1.6, 0.31, sd > 0 ? 0.232 : 0.078, cbody, 0.003);
  }
  for (const x of [1.43, 1.6, 1.77]) bx(0.008, 0.03, 0.008, mYe, x, 0.295, 0.232, cbody, 0.002);
  bx(0.11, 0.13, 0.17, mBk, 1.73, 0.2, 0, cbody, 0.01);
  bx(0.16, 0.1, 0.1, mOrD, 1.5, 0.18, -0.16, cbody, 0.012);
  bx(0.14, 0.08, 0.1, mBk, 1.76, 0.17, -0.165, cbody, 0.01);
  blob(1.05, 0.7, 0.55, 1.45, 0.004, 0, cbody);

  // 3D Articulated Tractor-Trailer
  const trk = new THREE.Group();
  LR.add(trk);
  trk.position.set(IX, 0, 6.5);
  const DECK = 0.135;
  const KP = 0.56;
  const tractor = new THREE.Group();
  tractor.position.z = KP;
  trk.add(tractor);

  for (const x of [-0.055, 0.055]) bx(0.022, 0.04, 1.08, mBk, x, 0.1, 0.02, trk, 0.004);
  for (let i = 0; i < 9; i++) bx(0.2, 0.018, 0.016, mBk, 0, 0.108, -0.48 + i * 0.12, trk, 0.003);
  for (const z of [-0.49, 0.49]) {
    bx(0.215, 0.03, 0.035, mBk, 0, 0.12, z, trk, 0.006);
    for (const x of [-0.095, 0.095]) bx(0.02, 0.016, 0.022, mYe, x, 0.136, z, trk, 0.003);
  }
  for (const x of [-0.1, 0.1]) bx(0.01, 0.02, 1.0, mSt, x, 0.112, 0, trk, 0.003);
  bx(0.2, 0.024, 0.018, mBk, 0, 0.062, -0.535, trk, 0.004);
  for (const x of [-0.075, 0.075]) {
    bx(0.04, 0.016, 0.006, tailM, x, 0.062, -0.546, trk, 0.002, { cast: false });
    bx(0.016, 0.016, 0.006, revM, x * 0.55, 0.062, -0.546, trk, 0.002, { cast: false });
  }
  bx(0.13, 0.03, 0.12, mBk, 0, 0.118, 0.54, trk, 0.006);
  const tw = [];
  for (const z of [-0.21, -0.3, -0.39]) {
    for (const sd of [-1, 1]) {
      for (const x of [0.07, 0.093]) tw.push(tyre(0.05, 0.022, sd * x, 0.05, z, trk, 'x'));
    }
  }
  for (const sd of [-1, 1]) {
    bx(0.05, 0.006, 0.3, mBk, sd * 0.074, 0.108, -0.3, trk, 0.002);
    bx(0.014, 0.09, 0.014, mSt, sd * 0.07, 0.06, 0.32, trk, 0.003);
  }
  blob(0.3, 1.15, 0.42, 0, 0.004, -0.02, trk);

  {
    const T = tractor;
    const o = -KP;
    for (const x of [-0.045, 0.045]) bx(0.02, 0.04, 0.5, mBk, x, 0.088, 0.72 + o, T, 0.004);
    bx(0.13, 0.016, 0.12, mBk, 0, 0.115, 0.56 + o, T, 0.02);
    for (const z of [0.6, 0.7]) {
      for (const sd of [-1, 1]) {
        for (const x of [0.07, 0.093]) tw.push(tyre(0.05, 0.022, sd * x, 0.05, z + o, T, 'x'));
      }
    }
    for (const sd of [-1, 1]) tw.push(tyre(0.05, 0.024, sd * 0.075, 0.05, 0.93 + o, T, 'x'));
    for (const sd of [-1, 1]) {
      bx(0.056, 0.008, 0.24, mBk, sd * 0.074, 0.112, 0.65 + o, T, 0.002);
      mk(new THREE.CylinderGeometry(0.024, 0.024, 0.11, 20), mAl, sd * 0.092, 0.07, 0.795 + o, T).rotation.x = Math.PI / 2;
      mk(new THREE.CylinderGeometry(0.008, 0.008, 0.2, 12), mCh, sd * 0.082, 0.22, 0.83 + o, T);
    }
    bx(0.205, 0.21, 0.17, mOr, 0, 0.205, 0.918 + o, T, 0.025);
    bx(0.192, 0.055, 0.12, mOr, 0, 0.335, 0.9 + o, T, 0.03);
    bx(0.15, 0.004, 0.07, mBk, 0, 0.364, 0.9 + o, T, 0.002, { cast: false });
    bx(0.18, 0.085, 0.004, mGl, 0, 0.25, 1.003 + o, T, 0.001);
    bx(0.19, 0.012, 0.02, mBk, 0, 0.298, 1.0 + o, T, 0.003);
    bx(0.212, 0.04, 0.02, mBk, 0, 0.062, 1.006 + o, T, 0.006);
    for (const x of [-0.07, 0.07]) bx(0.034, 0.016, 0.004, mWl, x, 0.09, 1.017 + o, T, 0.002, { cast: false });
    for (const sd of [-1, 1]) {
      bx(0.03, 0.004, 0.004, mBk, sd * 0.115, 0.27, 0.99 + o, T, 0.001);
      bx(0.01, 0.05, 0.022, mBk, sd * 0.134, 0.26, 0.99 + o, T, 0.002);
      bx(0.012, 0.05, 0.04, mSt, sd * 0.105, 0.07, 0.9 + o, T, 0.002);
    }
    bx(0.12, 0.012, 0.018, beaconM, 0, 0.369, 0.85 + o, T, 0.003, { cast: false });
    blob(0.3, 0.62, 0.42, 0, 0.004, 0.24, T);
  }
  crane.visible = trk.visible = false;

  // 3D Curved SpedEx Green Highway for #services
  const roadG = new THREE.Group();
  roadG.visible = false;
  LR.add(roadG);
  {
    const g = new THREE.Mesh(
      new THREE.PlaneGeometry(6000, 6000),
      new THREE.MeshBasicMaterial({ color: col('#F4F7F4'), toneMapped: false })
    );
    g.rotation.x = -Math.PI / 2;
    g.position.y = -0.06;
    roadG.add(g);
  }
  const catchT = new THREE.Mesh(
    new THREE.PlaneGeometry(4, 5),
    new THREE.ShadowMaterial({ color: col('#0B2A12'), opacity: 0.24, depthWrite: false })
  );
  catchT.rotation.x = -Math.PI / 2;
  catchT.position.set(0, -0.04, 0.2);
  catchT.receiveShadow = true;
  catchT.visible = false;
  trk.add(catchT);

  const roadM = glossM({ color: col('#2DA938') });
  const dashM = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, toneMapped: false, depthWrite: false });
  let bandMesh = null;
  let ribbon = null;
  let dashes = null;
  let PATH = null;
  let ROAD = null;
  let roadKey = '';

  const segL = (a, b) => ({ len: Math.hypot(b[0] - a[0], b[1] - a[1]), at: (t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)] });
  const segA = (c, r, a0, a1) => ({
    len: Math.abs(a1 - a0) * r,
    at: (t) => {
      const q = lerp(a0, a1, t);
      return [c[0] + r * Math.cos(q), c[1] + r * Math.sin(q)];
    },
  });

  function mkPath(segs, step) {
    const pts = [];
    const segS = [];
    let s = 0;
    let prev = null;
    for (const sg of segs) {
      segS.push(s);
      const n = Math.max(2, Math.ceil(sg.len / step));
      for (let i = prev ? 1 : 0; i <= n; i++) {
        const p = sg.at(i / n);
        if (prev) s += Math.hypot(p[0] - prev[0], p[1] - prev[1]);
        pts.push([p[0], p[1], s]);
        prev = p;
      }
    }
    segS.push(s);
    return { pts, segS, len: s };
  }

  function pathAt(s) {
    const P = PATH.pts;
    const n = P.length;
    let a;
    let b;
    if (s <= 0) {
      a = P[0];
      b = P[1];
    } else if (s >= PATH.len) {
      a = P[n - 2];
      b = P[n - 1];
    } else {
      let lo = 0;
      let hi = n - 1;
      while (hi - lo > 1) {
        const m = (lo + hi) >> 1;
        if (P[m][2] <= s) lo = m;
        else hi = m;
      }
      a = P[lo];
      b = P[hi];
    }
    const len = Math.max(1e-6, b[2] - a[2]);
    const tx = (b[0] - a[0]) / len;
    const tz = (b[1] - a[1]) / len;
    const e = s - a[2];
    return { x: a[0] + tx * e, z: a[1] + tz * e, tx, tz };
  }

  function buildRoad(L) {
    const { Xt, Zb, zH, zB2, XL, R, RW, XE, rf } = L;
    const big = 900;
    [bandMesh, ribbon, dashes].forEach((m) => {
      if (m) {
        roadG.remove(m);
        m.geometry.dispose();
      }
    });
    const P2 = [
      [-big, -big],
      [big, -big],
      [big, Zb],
      [Xt + RW / 2 + rf, Zb],
    ];
    for (let i = 1; i <= 16; i++) {
      const q = -Math.PI / 2 - (Math.PI / 2) * (i / 16);
      P2.push([Xt + RW / 2 + rf + rf * Math.cos(q), Zb + rf + rf * Math.sin(q)]);
    }
    for (let i = 0; i <= 16; i++) {
      const q = (-Math.PI / 2) * (i / 16);
      P2.push([Xt - RW / 2 - rf + rf * Math.cos(q), Zb + rf + rf * Math.sin(q)]);
    }
    P2.push([-big, Zb]);
    const bgm = new THREE.ShapeGeometry(new THREE.Shape(P2.map((p) => new THREE.Vector2(p[0], -p[1]))));
    bgm.rotateX(-Math.PI / 2);
    bandMesh = new THREE.Mesh(bgm, roadM);
    bandMesh.position.y = -0.02;
    bandMesh.receiveShadow = true;
    roadG.add(bandMesh);

    PATH = mkPath(
      [
        segL([Xt, -4], [Xt, zH - R]),
        segA([Xt - R, zH - R], R, 0, Math.PI / 2),
        segL([Xt - R, zH], [XL + R, zH]),
        segA([XL + R, zH + R], R, -Math.PI / 2, -Math.PI),
        segL([XL, zH + R], [XL, zB2 - R]),
        segA([XL + R, zB2 - R], R, Math.PI, Math.PI / 2),
        segL([XL + R, zB2], [XE, zB2]),
      ],
      0.04
    );

    const s0 = 4 + Zb - 0.3;
    const pos = [];
    const idx = [];
    let k = 0;
    for (const p of PATH.pts) {
      if (p[2] < s0) continue;
      const q = pathAt(p[2]);
      const nx = -q.tz;
      const nz = q.tx;
      pos.push(p[0] + (nx * RW) / 2, 0, p[1] + (nz * RW) / 2, p[0] - (nx * RW) / 2, 0, p[1] - (nz * RW) / 2);
      if (k) {
        const b = (k - 1) * 2;
        idx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3);
      }
      k++;
    }
    const rg = new THREE.BufferGeometry();
    rg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    rg.setIndex(idx);
    rg.computeVertexNormals();
    ribbon = new THREE.Mesh(rg, roadM);
    ribbon.position.y = 0.004;
    ribbon.receiveShadow = true;
    roadG.add(ribbon);

    const dp = [];
    const di = [];
    let dn = 0;
    const dl = 0.34;
    const dg = 0.36;
    const dw = 0.05;
    for (let s = s0 + 1.3; s < PATH.len - 0.4; s += dl + dg) {
      const a = pathAt(s);
      const b = pathAt(s + dl);
      const n1 = [(-a.tz * dw) / 2, (a.tx * dw) / 2];
      const n2 = [(-b.tz * dw) / 2, (b.tx * dw) / 2];
      dp.push(
        a.x + n1[0], 0, a.z + n1[1],
        a.x - n1[0], 0, a.z - n1[1],
        b.x + n2[0], 0, b.z + n2[1],
        b.x - n2[0], 0, b.z - n2[1]
      );
      const o = dn * 4;
      di.push(o, o + 2, o + 1, o + 1, o + 2, o + 3);
      dn++;
    }
    const dgm = new THREE.BufferGeometry();
    dgm.setAttribute('position', new THREE.Float32BufferAttribute(dp, 3));
    dgm.setIndex(di);
    dgm.computeVertexNormals();
    dashes = new THREE.Mesh(dgm, dashM);
    dashes.position.y = 0.012;
    dashes.renderOrder = 3;
    roadG.add(dashes);
  }

  function ensureRoad(r, D) {
    const L = {
      Xt: D.Xt,
      Zb: D.hF + 0.3,
      zH: r.zH,
      zB2: r.zB2,
      XL: -0.75 * D.wF,
      R: D.portrait ? 1.3 : 1.2,
      RW: D.portrait ? 0.95 : 0.75,
      XE: D.wF + 16,
      rf: 0.6,
    };
    const av = L.zH - L.Zb - 0.15;
    const nd = L.R + L.rf;
    if (av < nd) {
      const k = Math.max(0.3, av / nd);
      L.R *= k;
      L.rf *= k;
    }
    L.R = Math.min(L.R, (L.Xt - L.XL) / 2 - 0.05);
    if (!(L.zH > L.Zb + 0.4 && L.zB2 > L.zH + 3 * L.R)) return null;
    const key = [L.Xt, L.Zb, L.zH, L.zB2, L.XL, L.R, L.rf].map((v) => v.toFixed(3)).join();
    if (key !== roadKey) {
      roadKey = key;
      buildRoad(L);
      ROAD = L;
    }
    return ROAD;
  }

  function truckOnRoad(sK) {
    const K = pathAt(sK);
    const F = pathAt(sK + 0.24);
    const A = pathAt(sK - 0.86);
    const hr = Math.atan2(K.x - A.x, K.z - A.z);
    const ht = Math.atan2(F.tx, F.tz);
    const ox = K.x - Math.sin(hr) * KP;
    const oz = K.z - Math.cos(hr) * KP;
    trk.position.set(ox, 0, oz);
    trk.rotation.y = hr;
    const rl = ht - hr;
    tractor.rotation.y = Math.atan2(Math.sin(rl), Math.cos(rl));
    cont.position.set(ox, DECK, oz);
    cont.rotation.y = hr;
  }

  function dims() {
    const a = window.innerWidth / window.innerHeight;
    const portrait = a < 1;
    const hWord = (WORDW * U) / (portrait ? 0.64 : 0.6) / a;
    const hF = hWord / U / 2;
    const d = hWord / (2 * TANT);
    const camH = (d - 0.0022) / U;
    return { a, portrait, hF, wF: hF * a, ppu: window.innerHeight / (2 * hF), d, Xt: (IX * (camH - (DECK + CH))) / (camH - 0.04) };
  }

  // =========================================================================
  // SCROLL & RENDER LOOP
  // =========================================================================
  const state = {
    truckProg: 0,
    heroToDrive: 0,
    driveOpen: 0,
    numbersProg: 0,
    sealFold: 0,
    sealProg: 0,
    road: null,
    visible: true,
  };

  let time = 0;
  let lastT = performance.now();
  let mx = 0;
  let my = 0;
  let smx = 0;
  let smy = 0;
  let rafId = null;

  window.addEventListener(
    'pointermove',
    (e) => {
      mx = e.clientX / window.innerWidth - 0.5;
      my = e.clientY / window.innerHeight - 0.5;
    },
    { passive: true }
  );

  const qB = new THREE.Quaternion();
  const qT = new THREE.Quaternion();
  const pB = new THREE.Vector3();
  const pT2 = new THREE.Vector3();
  const tB = new THREE.Vector3(0, 0.42, 0);
  const tmp = new THREE.Vector3();

  function renderFrame(now) {
    if (!state.visible) {
      rafId = null;
      return;
    }

    const dt = Math.min(0.05, (now - lastT) / 1000);
    lastT = now;
    time += dt;

    const inB = state.numbersProg > 0.01;
    const asp = window.innerWidth / window.innerHeight;
    const portrait = asp < 1;

    if (!inB) {
      // Scene A: Container Truck
      const p = state.truckProg;
      const uk = eio(clamp((p - 0.42) / 0.08));
      const open = clamp((p - 0.5) / 0.2);

      for (const S of doorSets) {
        for (const d of S.doors) {
          const delay = d.side < 0 ? 0 : 0.06;
          const k = clamp((open - delay) / (1 - delay));
          d.g.rotation.y = (d.side < 0 ? -1 : 1) * 2.18 * back(k);
          d.rods.forEach((r, i) => {
            r.g.rotation.y = r.s * 1.42 * eio(clamp(uk * 1.25 - i * 0.25));
          });
        }
      }

      if (!reduce) {
        const sw = Math.sin(time * 0.38);
        sweep.position.set(1.5 + sw * 4.5, 6.5, 7.5);
        sweep.target.position.set(1.8 + sw * 4.5, 2.6, 1.2);

        for (let i = 0; i < DN; i++) {
          const b = db[i];
          dp[i * 3] = b[0] + Math.sin(time * 0.12 + b[3]) * 0.4;
          dp[i * 3 + 1] = b[1] + Math.sin(time * 0.09 + b[3] * 1.7) * 0.3;
          dp[i * 3 + 2] = b[2] + Math.cos(time * 0.1 + b[3]) * 0.4;
        }
        dGeo.attributes.position.needsUpdate = true;

        const vib = Math.sin(time * 31) * 0.0012;
        truck.position.y = vib;
        mirror.position.y = -vib;
      }

      camAt(p);
      const heroW = 1 - ss(0.04, 0.3, p);
      smx += (mx - smx) * 0.05;
      smy += (my - smy) * 0.05;
      if (!reduce) {
        cP.x += Math.sin(time * 0.3) * 0.08 * heroW + smx * 0.5 * heroW;
        cP.y += Math.sin(time * 0.43) * 0.05 - smy * 0.3 * heroW;
        cP.z += -smx * 0.4 * heroW;
      }

      const mul = portrait ? lerp(1.25, 1.6, clamp((1 - asp) / 0.5)) : 1;
      cam.position.copy(cT).addScaledVector(cP.clone().sub(cT), lerp(mul, 1, ss(0.3, 0.5, p)));
      cam.lookAt(cT);

      const fovB = portrait ? 50 : 34;
      cam.fov = lerp(fovB, fovB + 10, ss(0.6, 0.9, p));
      const sx = portrait ? 0.1 : 0.245;
      const sy = portrait ? -0.15 : 0;
      const f = 1 - ss(0.06, 0.36, p);
      cam.setViewOffset(window.innerWidth, window.innerHeight, -sx * f * window.innerWidth, sy * f * window.innerHeight, window.innerWidth, window.innerHeight);
      cam.updateProjectionMatrix();

      if (blackout) {
        blackout.style.opacity = ss(0.8, 0.92, p).toFixed(3);
      }

      renderer.render(truckScene, cam);
    } else {
      // Scene B: SpedEx Kraft Box -> 3D Tape -> 3D SPEDEX Crane -> Curved Services Highway
      if (blackout) blackout.style.opacity = '0';

      const sB = state.numbersProg;
      const sC = state.sealProg;
      const road = state.road;
      const tr = eio(clamp(sC / 0.14));
      const D0 = dims();
      const RL = road && road.P > 0 ? ensureRoad(road, D0) : null;
      const RD = !!RL;
      const Pz = RD ? road.P * U : 0;

      const fk = clamp((sB - 0.02) / 0.18);
      const yaw = lerp(lerp(-1.1, -0.42, eout(fk)), 0, tr);
      const by = lerp((1 - eout(fk)) * 1.4, 0.3, tr);

      boxRoot.position.set(0, BH / 2 + by, 0);
      boxRoot.rotation.set(0, yaw, 0);

      // Sequential inner/outer flap closure
      const sk = eio(clamp((sB - 0.58) / 0.14));
      const lk = eio(clamp((sB - 0.68) / 0.15));
      const closeAll = Math.max(sk, tr);
      const closeOuter = Math.max(lk, tr);
      fL.rotation.z = lerp(2.15, 0, closeAll);
      fR.rotation.z = lerp(-2.15, 0, closeAll);
      fF.rotation.x = lerp(2.25, 0, closeOuter);
      fB.rotation.x = lerp(-2.25, 0, closeOuter);
      [fF, fB, fL, fR].forEach((f) => {
        f.visible = !RD;
      });

      const hTop = Math.min(0.76, 0.96 / asp) * 0.9;
      const hWord = (WORDW * U) / (portrait ? 0.64 : 0.6) / asp;
      const zk = eio(clamp((sC - 0.45) / 0.17));
      const hv = hTop * Math.pow(hWord / hTop, zk);
      const mul = portrait ? 1.75 : 1.08;
      pB.set(2.25, 1.85, 3.3).sub(tB).multiplyScalar(mul).add(tB);
      if (!reduce && tr < 1) {
        pB.x += Math.sin(time * 0.3) * 0.06 * (1 - tr);
        pB.y += Math.sin(time * 0.45) * 0.04 * (1 - tr);
      }

      const topW = by + BH + 0.012;
      const d = hv / (2 * TANT);
      pT2.set(0, topW + d, Pz);

      if (tr < 1) {
        camP.up.set(0, 1, 0);
        camP.position.copy(pB);
        camP.lookAt(tB);
        qB.copy(camP.quaternion);

        camP.up.set(0, 0, -1);
        camP.position.copy(pT2);
        camP.lookAt(0, topW, Pz);
        qT.copy(camP.quaternion);

        camP.up.set(0, 1, 0);
        camP.position.lerpVectors(pB, pT2, tr);
        camP.position.y += Math.sin(Math.PI * tr) * 0.35;
        camP.quaternion.slerpQuaternions(qB, qT, tr);
      } else {
        camP.up.set(0, 0, -1);
        camP.position.copy(pT2);
        camP.lookAt(0, topW, Pz);
      }

      camP.fov = lerp(30, FT, tr);
      camP.aspect = asp;
      camP.near = lerp(0.05, Math.max(0.004, d * 0.2), tr);
      camP.far = lerp(80, d * 6 + 2, tr);
      const sx = (portrait ? 0 : -0.235) * (1 - tr);
      const sy = (portrait ? 0.2 : 0) * (1 - tr);
      camP.setViewOffset(window.innerWidth, window.innerHeight, -sx * window.innerWidth, sy * window.innerHeight, window.innerWidth, window.innerHeight);
      camP.updateProjectionMatrix();

      // Overhead studio spotlight
      const bl = ss(0.53, 0.63, sC);
      const S = hv * 1.4;
      tmp.set(-0.45 * S, topW + 1.5 * S, Pz - 0.7 * S);
      kB.position.lerpVectors(kPB, tmp, tr);
      kB.target.position.set(0, lerp(0.4, topW, tr), Pz);
      kB.angle = lerp(0.5, 0.75, tr);
      kB.intensity = lerp(2.2, lerp(0.95, 0.65, bl), tr);
      rB.intensity = 2.9 * (1 - tr);
      fB2.intensity = 0.55 * (1 - tr);
      kB.shadow.camera.near = lerp(2.5, 0.25 * S, tr);
      kB.shadow.camera.far = lerp(12, 4 * S, tr);
      kB.shadow.normalBias = lerp(0.005, 0.0005 * S, tr);
      kB.shadow.camera.updateProjectionMatrix();

      // 3D Tape Gun Roll
      const inC = sC > 0.12;
      LR.visible = inC;
      greenPlane.visible = inC && !RD;
      greenPlaneM.opacity = bl;
      roadG.visible = RD;

      const hwT = (hTop * asp) / 2;
      const tk = clamp((sC - 0.155) / 0.285);
      const dk = lerp(tk, eio(tk), 0.4);
      const dx = lerp(-(hwT + 0.11), Math.max(hwT + 0.34, 0.62), dk);
      disp.visible = inC && tk > 0 && tk < 1 && !RD;
      disp.position.x = dx;
      roll.rotation.z = -dx / RR;

      const len = clamp(dx - TX0, 0, TL);
      tapeMesh.visible = inC && len > 0.0005 && !RD;
      tapeMesh.scale.x = Math.max(0.0005, len);
      tTapeC.repeat.x = Math.max(0.0005, len) / TL;
      clipX.constant = TX0 + len;

      // 3D Reach-Stacker Crane + Container Load + Tractor-Trailer
      const cin = eout(clamp((sC - 0.64) / 0.08));
      const sdn = eio(clamp((sC - 0.72) / 0.03));
      const lift = eio(clamp((sC - 0.76) / 0.06));
      const morph = eio(clamp((sC - 0.765) / 0.05));
      const tin = eout(clamp((sC - 0.82) / 0.09));
      const lower = eio(clamp((sC - 0.91) / 0.04));
      const sup = eio(clamp((sC - 0.955) / 0.03));
      const cout = eio(clamp((sC - 0.965) / 0.035));

      crane.visible = sC > 0.632 && cout < 1 && !RD;
      trk.visible = sC > 0.815;

      const camH = (d - 0.0022) / U;
      const comp = (y) => (camH - y) / (camH - 0.04);
      const th = lerp(0.04, CH, morph);
      let ly = lerp(0, 0.5, lift);
      ly = lerp(ly, DECK, lower);
      const cx = IX * comp(ly + th);
      cont.position.set(cx, ly, 0);
      cont.rotation.y = 0;
      cg.position.y = th - CH;

      const hF = hWord / U / 2;
      const wF = hF * asp;
      const cOff = wF + 0.35 - cx;
      const cxp = cx + lerp(cOff, 0, cin) + cOff * cout;
      const spin = crane.userData.px != null ? cxp - crane.userData.px : 0;
      crane.userData.px = cxp;
      crane.position.x = cxp;
      cw.forEach((w) => {
        w.rotation.y += spin / 0.075;
      });
      spr.position.y = lerp(0.6, ly + th, sdn) + 0.45 * sup;
      {
        const tipY = spr.position.y + 0.13;
        const dyb = tipY - PVY;
        const Lb = Math.hypot(PVX, dyb);
        boomG.rotation.z = Math.atan2(-dyb, PVX);
        boomIn.position.x = -(Lb - 0.475);
      }
      const locked = sC > 0.752 && sC < 0.952;
      lockM.color.copy(col(locked ? '#2BE07A' : '#FFB020'));

      const ca = ss(0.765, 0.79, sC);
      contMats.forEach((m) => {
        m.opacity = ca;
        m.transparent = ca < 1;
        m.depthWrite = ca > 0.5;
      });
      mLetX.opacity = 1 - ss(0.77, 0.8, sC);
      letters.X.visible = mLetX.opacity > 0.01 && !RD;
      cg.visible = ca > 0.001;

      const outZ = hF + 0.8;
      [
        ['MARK', 2],
        ['S', 1],
        ['PEDE', 0],
      ].forEach(([c, dd], i) => {
        const m = letters[c];
        const k = clamp((sC - (0.776 + dd * 0.011)) / 0.07);
        const up = eout(clamp(k / 0.35));
        const fly = Math.pow(clamp((k - 0.12) / 0.88), 2.2);
        m.position.z = -outZ * fly;
        m.position.y = 0.5 * up;
        m.rotation.z = (i % 2 ? 1 : -1) * (0.08 * up + 0.35 * fly);
        m.rotation.y = (i % 2 ? -1 : 1) * 0.5 * fly;
        m.visible = k < 1 && !RD;
      });

      const tz = lerp(hF + 0.9, 0, tin);
      const tsp = trk.userData.pz != null ? tz - trk.userData.pz : 0;
      trk.userData.pz = tz;
      trk.position.set(IX * comp(DECK + CH), 0, tz);
      trk.rotation.y = 0;
      tractor.rotation.y = 0;
      tw.forEach((w) => {
        w.rotation.x -= tsp / 0.05;
      });
      const moving = sC > 0.82 && sC < 0.905;
      revM.color.copy(col(moving ? '#FFF4DC' : '#3A3A3A'));
      tailM.color.copy(col(sC > 0.88 && sC < 0.93 ? '#FF2A2A' : '#5A0A0A'));

      // Curved #services highway driving
      if (RD) {
        const L = RL;
        const P = road.P;
        const zS = -D0.hF * 0.16;
        const sV0 = PATH.segS[4];
        const sV1 = PATH.segS[5];
        const sA = 4 + KP;
        const lock = (p) => sV0 + (p + zS - (L.zH + L.R));
        const P1 = L.zH + L.R + 0.7 - zS;
        const dS = Math.max(0.01, lock(P1) - sA);
        const m = Math.min(2.6, P1 / dS);
        const P2 = sV1 - sV0 + (L.zH + L.R) - zS - 0.05;
        let sK;
        if (P < P1) {
          const u = P / P1;
          sK = sA + dS * (u * u * (3 - 2 * u) + m * u * u * (u - 1));
        } else {
          sK = lock(Math.min(P, P2));
          if (P > P2) {
            const xp = ((P - P2) * D0.ppu) / 300;
            sK += P - P2 + 6 * xp * xp;
          }
        }
        const ds = trk.userData.sK != null ? sK - trk.userData.sK : 0;
        trk.userData.sK = sK;
        tw.forEach((w) => {
          w.rotation.x -= ds / 0.05;
        });
        truckOnRoad(sK);
        cg.position.y = 0;
        cg.visible = true;
        letters.X.visible = false;
        contMats.forEach((mat) => {
          mat.opacity = 1;
          mat.transparent = false;
          mat.depthWrite = true;
        });
        const gone = trk.position.x > D0.wF + 3;
        trk.visible = cont.visible = !gone;
        catchT.visible = true;
        revM.color.copy(col('#3A3A3A'));
        tailM.color.copy(col('#5A0A0A'));
      } else {
        trk.userData.sK = null;
        cont.visible = true;
        catchT.visible = false;
      }

      const bk = reduce ? 1 : time % 1.1 < 0.55 ? 1 : 0.25;
      beaconM.color.copy(col('#FFA21A')).multiplyScalar(bk);
      beaconG.material.opacity = crane.visible ? 0.8 * bk : 0;

      renderer.render(boxScene, camP);
    }

    rafId = requestAnimationFrame(renderFrame);
  }

  function ensureRunning() {
    if (state.visible && rafId === null) {
      lastT = performance.now();
      rafId = requestAnimationFrame(renderFrame);
    }
  }

  window.addEventListener('resize', () => {
    renderer.setSize(window.innerWidth, window.innerHeight);
    cam.aspect = window.innerWidth / window.innerHeight;
    camP.aspect = window.innerWidth / window.innerHeight;
  });

  window.SpedexScene = {
    dims,
    setScroll(next) {
      Object.assign(state, next);
      canvas.style.opacity = state.visible ? '1' : '0';
      if (!state.visible && blackout) blackout.style.opacity = '0';
      ensureRunning();
    },
  };

  ensureRunning();
})();
