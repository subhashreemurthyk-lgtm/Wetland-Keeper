(() => {
  const canvas = document.getElementById("wetland-canvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");

  let width = 0;
  let height = 0;
  let time = 0;
  let displayWaterLevel = 60;

  // Player (Wetland Keeper) state
  const player = {
    x: 200,
    y: 420,
    radius: 14,
    speed: 210, // px per second
    targetX: null,
    targetY: null,
    facing: 1,
    score: 0,
  };

  const keys = {
    up: false,
    down: false,
    left: false,
    right: false,
  };

  // Interactive collectibles (floating debris to clean & wild seeds to gather)
  const collectibles = [];

  // Moving blockers (drifting logs)
  const movingBlockers = [
    { x: 180, yRatio: 0.70, w: 46, h: 14, speed: 75, dir: 1 },
    { x: 420, yRatio: 0.76, w: 50, h: 14, speed: 90, dir: -1 },
    { x: 640, yRatio: 0.82, w: 52, h: 14, speed: 85, dir: 1 },
    { x: 820, yRatio: 0.88, w: 48, h: 14, speed: 95, dir: -1 },
  ];

  // Animated wetland species sprites
  const species = {
    fish: [
      { x: 140, y: 0.78, speed: 32, dir: 1, color: "#f4a261", phase: 0 },
      { x: 520, y: 0.84, speed: 24, dir: -1, color: "#e9c46a", phase: 2 },
      { x: 860, y: 0.8, speed: 28, dir: 1, color: "#f4a261", phase: 4 },
    ],
    ducks: [
      { x: 260, y: 0.74, speed: 20, dir: 1, phase: 0.5 },
      { x: 740, y: 0.77, speed: 16, dir: -1, phase: 2.1 },
    ],
    frogs: [
      { xRatio: 0.2, yRatio: 0.79, phase: 0 },
      { xRatio: 0.75, yRatio: 0.83, phase: 2.4 },
    ],
    birds: [
      { x: 100, y: 0.16, speed: 46, dir: 1, phase: 0 },
      { x: 420, y: 0.22, speed: 38, dir: 1, phase: 1.7 },
      { x: 780, y: 0.13, speed: 52, dir: -1, phase: 3.1 },
    ],
  };

  function seeded(seed) {
    const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
    return x - Math.floor(x);
  }

  function getRocks() {
    return [
      { x: width * 0.12, y: height * 0.72, rx: 18, ry: 11 },
      { x: width * 0.15, y: height * 0.73, rx: 11, ry: 7 },
      { x: width * 0.62, y: height * 0.71, rx: 22, ry: 12 },
      { x: width * 0.88, y: height * 0.76, rx: 16, ry: 10 },
    ];
  }

  function spawnCollectible() {
    if (collectibles.length >= 6 || width === 0) return;
    const isSeed = Math.random() < 0.6;
    collectibles.push({
      x: 40 + Math.random() * (width - 80),
      y: height * 0.64 + Math.random() * (height * 0.3),
      radius: 10,
      type: isSeed ? "seed" : "debris",
      bobOffset: Math.random() * Math.PI * 2,
    });
  }

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Keep player within new bounds
    player.x = Math.max(player.radius, Math.min(width - player.radius, player.x));
    player.y = Math.max(height * 0.58, Math.min(height - player.radius, player.y));
  }

  // Keyboard controls (WASD / Arrow keys)
  window.addEventListener("keydown", (e) => {
    const k = e.key.toLowerCase();
    if (k === "w" || e.key === "ArrowUp") keys.up = true;
    if (k === "s" || e.key === "ArrowDown") keys.down = true;
    if (k === "a" || e.key === "ArrowLeft") keys.left = true;
    if (k === "d" || e.key === "ArrowRight") keys.right = true;
  });

  window.addEventListener("keyup", (e) => {
    const k = e.key.toLowerCase();
    if (k === "w" || e.key === "ArrowUp") keys.up = false;
    if (k === "s" || e.key === "ArrowDown") keys.down = false;
    if (k === "a" || e.key === "ArrowLeft") keys.left = false;
    if (k === "d" || e.key === "ArrowRight") keys.right = false;
  });

  // Click/tap on canvas to move player
  window.addEventListener("pointerdown", (e) => {
    if (e.target.closest("button, .modal-card, .wetland-grid, .toolbelt, .panel")) return;
    player.targetX = e.clientX;
    player.targetY = Math.max(height * 0.58, e.clientY);
  });

  function updatePlayer(dt) {
    let dx = 0;
    let dy = 0;

    if (keys.left) dx -= 1;
    if (keys.right) dx += 1;
    if (keys.up) dy -= 1;
    if (keys.down) dy += 1;

    if (dx !== 0 || dy !== 0) {
      player.targetX = null;
      player.targetY = null;
    } else if (player.targetX !== null && player.targetY !== null) {
      const tx = player.targetX - player.x;
      const ty = player.targetY - player.y;
      const dist = Math.hypot(tx, ty);
      if (dist > 6) {
        dx = tx / dist;
        dy = ty / dist;
      } else {
        player.targetX = null;
        player.targetY = null;
      }
    }

    // Normalize diagonal movement
    const len = Math.hypot(dx, dy);
    if (len > 0) {
      dx /= len;
      dy /= len;
      if (dx !== 0) player.facing = dx > 0 ? 1 : -1;
    }

    // Slow down slightly when wading in deep water
    const inWater = player.y > height * 0.68;
    const currentSpeed = inWater ? player.speed * 0.78 : player.speed;

    player.x += dx * currentSpeed * dt;
    player.y += dy * currentSpeed * dt;

    // Boundary collision
    const minY = height * 0.58;
    player.x = Math.max(player.radius, Math.min(width - player.radius, player.x));
    player.y = Math.max(minY, Math.min(height - player.radius, player.y));

    // Rock collision detection (circle vs ellipse approximation)
    for (const r of getRocks()) {
      const rx = player.x - r.x;
      const ry = player.y - r.y;
      const hitRadius = Math.max(r.rx, r.ry) + player.radius;
      const dist = Math.hypot(rx, ry);
      if (dist < hitRadius && dist > 0.001) {
        const push = hitRadius - dist;
        player.x += (rx / dist) * push;
        player.y += (ry / dist) * push;
      }
    }

    // Moving obstacles collision (active in all levels, faster in Level 2)
    for (const b of movingBlockers) {
      const by = height * b.yRatio;
      const nearX = Math.max(b.x - b.w / 2, Math.min(player.x, b.x + b.w / 2));
      const nearY = Math.max(by - b.h / 2, Math.min(player.y, by + b.h / 2));
      const dxB = player.x - nearX;
      const dyB = player.y - nearY;
      const distB = Math.hypot(dxB, dyB);
      if (distB < player.radius && distB > 0.001) {
        const push = player.radius - distB;
        player.x += (dxB / distB) * push;
        player.y += (dyB / distB) * push;
      }
    }

    // Collectible pickup collision
    for (let i = collectibles.length - 1; i >= 0; i--) {
      const c = collectibles[i];
      const dist = Math.hypot(player.x - c.x, player.y - c.y);
      if (dist < player.radius + c.radius + 4) {
        collectibles.splice(i, 1);
        player.score += 1;
        if (window.onWetlandCollect) {
          window.onWetlandCollect(c.type);
        }
      }
    }
  }

  function drawSky() {
    const skyGrad = ctx.createLinearGradient(0, 0, 0, height * 0.65);
    skyGrad.addColorStop(0, "#0b1f1a");
    skyGrad.addColorStop(0.55, "#193b2e");
    skyGrad.addColorStop(1, "#2a543f");
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, width, height);

    const sunX = width * 0.8;
    const sunY = height * 0.18;
    const sunGrad = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 130);
    sunGrad.addColorStop(0, "rgba(233, 196, 106, 0.55)");
    sunGrad.addColorStop(0.45, "rgba(233, 196, 106, 0.15)");
    sunGrad.addColorStop(1, "rgba(233, 196, 106, 0)");
    ctx.fillStyle = sunGrad;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 130, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawGrassBanks() {
    const horizon = height * 0.52;

    ctx.fillStyle = "#1d3d2b";
    ctx.beginPath();
    ctx.moveTo(0, horizon + 20);
    for (let x = 0; x <= width; x += 40) {
      const y = horizon - 18 + Math.sin(x * 0.004) * 22;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(width, height);
    ctx.lineTo(0, height);
    ctx.closePath();
    ctx.fill();

    const bankGrad = ctx.createLinearGradient(0, horizon, 0, height);
    bankGrad.addColorStop(0, "#2b5336");
    bankGrad.addColorStop(1, "#14291c");
    ctx.fillStyle = bankGrad;
    ctx.beginPath();
    ctx.moveTo(0, horizon + 55);
    for (let x = 0; x <= width; x += 40) {
      const y = horizon + 45 + Math.cos(x * 0.005 + 1.2) * 16;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(width, height);
    ctx.lineTo(0, height);
    ctx.closePath();
    ctx.fill();
  }

  function drawWaterAndPonds() {
    const targetLevel = typeof window.wetlandWaterLevel === "number" ? window.wetlandWaterLevel : 60;
    displayWaterLevel += (targetLevel - displayWaterLevel) * 0.14;
    const levelOffset = (60 - displayWaterLevel) * 0.6;
    const waterTop = height * 0.66 + levelOffset;

    const waterGrad = ctx.createLinearGradient(0, waterTop, 0, height);
    waterGrad.addColorStop(0, "#236477");
    waterGrad.addColorStop(0.5, "#16404d");
    waterGrad.addColorStop(1, "#0d262f");
    ctx.fillStyle = waterGrad;
    ctx.beginPath();
    ctx.moveTo(0, waterTop + 12);
    for (let x = 0; x <= width; x += 25) {
      const wave = Math.sin(x * 0.012 + time * 2.2) * 4 + Math.cos(x * 0.006 - time * 1.4) * 3;
      ctx.lineTo(x, waterTop + wave);
    }
    ctx.lineTo(width, height);
    ctx.lineTo(0, height);
    ctx.closePath();
    ctx.fill();

    // Animated surface highlight line
    ctx.strokeStyle = "rgba(168, 218, 220, 0.38)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = 0; x <= width; x += 25) {
      const wave = Math.sin(x * 0.012 + time * 2.2) * 4 + Math.cos(x * 0.006 - time * 1.4) * 3;
      if (x === 0) ctx.moveTo(x, waterTop + wave);
      else ctx.lineTo(x, waterTop + wave);
    }
    ctx.stroke();

    ctx.fillStyle = "rgba(38, 98, 114, 0.72)";
    ctx.beginPath();
    ctx.ellipse(width * 0.22, height * 0.78, width * 0.16, height * 0.075, -0.05, 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    ctx.ellipse(width * 0.78, height * 0.82, width * 0.18, height * 0.08, 0.06, 0, Math.PI * 2);
    ctx.fill();

    // Expanding circular pond ripples
    for (let i = 0; i < 3; i++) {
      const progress = (time * 0.35 + i * 0.33) % 1;
      const rx = i === 0 ? width * 0.22 : i === 1 ? width * 0.78 : width * 0.5;
      const ry = i === 0 ? height * 0.78 : i === 1 ? height * 0.82 : height * 0.76;
      ctx.strokeStyle = `rgba(168, 218, 220, ${(1 - progress) * 0.3})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(rx, ry, 10 + progress * 48, 4 + progress * 18, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.strokeStyle = "rgba(168, 218, 220, 0.22)";
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 8; i++) {
      const rx = ((seeded(i + 1) * width + time * 14 * (i % 2 === 0 ? 1 : -1)) % (width + 120)) - 60;
      const ry = waterTop + 25 + seeded(i + 10) * (height - waterTop - 35);
      const len = 35 + seeded(i + 20) * 55;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx + len, ry);
      ctx.stroke();
    }

    // Shoreline Water-Level Gauge Post
    const gaugeX = width * 0.05;
    const gaugeBottom = height * 0.74;
    const gaugeHeight = 70;
    ctx.fillStyle = "#3b2c22";
    ctx.fillRect(gaugeX - 3, gaugeBottom - gaugeHeight, 6, gaugeHeight);
    ctx.fillStyle = "#edf5ea";
    for (let t = 0; t <= 4; t++) {
      const ty = gaugeBottom - (t / 4) * gaugeHeight;
      ctx.fillRect(gaugeX - 6, ty, 12, 1.5);
    }
    const markerY = gaugeBottom - (displayWaterLevel / 100) * gaugeHeight;
    ctx.fillStyle = displayWaterLevel < 30 ? "#e07a5f" : displayWaterLevel > 80 ? "#e9c46a" : "#4ea8de";
    ctx.beginPath();
    ctx.arc(gaugeX, markerY, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawTree(x, y, scale) {
    ctx.fillStyle = "#3b2c22";
    ctx.fillRect(x - 5 * scale, y - 48 * scale, 10 * scale, 52 * scale);

    const clusters = [
      { dx: 0, dy: -64, r: 28, color: "#2d5a36" },
      { dx: -18, dy: -48, r: 22, color: "#244a2c" },
      { dx: 18, dy: -46, r: 23, color: "#36693f" },
      { dx: 0, dy: -82, r: 20, color: "#3e7847" },
    ];
    for (const c of clusters) {
      ctx.fillStyle = c.color;
      ctx.beginPath();
      ctx.arc(x + c.dx * scale, y + c.dy * scale, c.r * scale, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawTrees() {
    const bankY = height * 0.62;
    drawTree(width * 0.08, bankY, 1.05);
    drawTree(width * 0.16, bankY + 8, 0.8);
    drawTree(width * 0.86, bankY + 4, 1.1);
    drawTree(width * 0.93, bankY + 14, 0.85);
  }

  function drawRocks() {
    for (const r of getRocks()) {
      ctx.fillStyle = "#4b5550";
      ctx.beginPath();
      ctx.ellipse(r.x, r.y, r.rx, r.ry, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "rgba(106, 153, 78, 0.55)";
      ctx.beginPath();
      ctx.ellipse(r.x - r.rx * 0.2, r.y - r.ry * 0.25, r.rx * 0.55, r.ry * 0.4, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawLilyPads() {
    const pads = [
      { x: width * 0.2, y: height * 0.79, r: 15, flower: true },
      { x: width * 0.25, y: height * 0.81, r: 12, flower: false },
      { x: width * 0.45, y: height * 0.86, r: 14, flower: false },
      { x: width * 0.75, y: height * 0.83, r: 16, flower: true },
      { x: width * 0.81, y: height * 0.85, r: 11, flower: false },
    ];

    for (let i = 0; i < pads.length; i++) {
      const p = pads[i];
      const bob = Math.sin(time * 1.5 + i) * 2;
      const py = p.y + bob;

      ctx.fillStyle = "#4f8a4b";
      ctx.beginPath();
      ctx.moveTo(p.x, py);
      ctx.arc(p.x, py, p.r, 0.25, Math.PI * 2 - 0.25);
      ctx.closePath();
      ctx.fill();

      if (p.flower) {
        ctx.fillStyle = "#f4a261";
        ctx.beginPath();
        ctx.arc(p.x - 2, py - 2, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#ffe8d6";
        ctx.beginPath();
        ctx.arc(p.x - 2, py - 2, 2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function drawCollectibles() {
    for (const c of collectibles) {
      const bob = Math.sin(time * 2.5 + c.bobOffset) * 3;
      const cy = c.y + bob;
      ctx.fillStyle = c.type === "seed" ? "#e9c46a" : "#e07a5f";
      ctx.beginPath();
      ctx.arc(c.x, cy, c.radius, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = "rgba(255,255,255,0.6)";
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }

  function drawPlayer() {
    // Shadow
    ctx.fillStyle = "rgba(0, 0, 0, 0.35)";
    ctx.beginPath();
    ctx.ellipse(player.x, player.y + player.radius - 2, player.radius * 0.9, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Keeper Cloak / Body
    ctx.fillStyle = "#8ab156";
    ctx.beginPath();
    ctx.arc(player.x, player.y, player.radius, 0, Math.PI * 2);
    ctx.fill();

    // Keeper Hat
    ctx.fillStyle = "#3a5a40";
    ctx.beginPath();
    ctx.ellipse(player.x, player.y - 6, player.radius * 1.05, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Eyes
    ctx.fillStyle = "#0b1911";
    ctx.beginPath();
    ctx.arc(player.x + player.facing * 4, player.y - 1, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawSwayingGrass() {
    const count = Math.floor(width / 22);
    ctx.strokeStyle = "#6a994e";
    ctx.lineWidth = 2;

    for (let i = 0; i < count; i++) {
      const gx = i * 22 + seeded(i + 50) * 12;
      const gy = height * 0.66 + seeded(i + 90) * 14;
      const sway = Math.sin(time * 1.8 + i * 0.6) * 5;
      const h = 14 + seeded(i + 120) * 16;

      ctx.beginPath();
      ctx.moveTo(gx, gy);
      ctx.quadraticCurveTo(gx + sway * 0.5, gy - h * 0.6, gx + sway, gy - h);
      ctx.stroke();
    }
  }

  function drawSpecies(dt) {
    const status = window.wetlandSpeciesStatus || { frogs: true, fish: true, ducks: true, birds: true };

    // 1. Fish swimming underwater
    if (status.fish) for (const f of species.fish) {
      f.x += f.speed * f.dir * dt;
      if (f.x > width + 30) f.x = -30;
      if (f.x < -30) f.x = width + 30;
      const fy = height * f.y + Math.sin(time * 2 + f.phase) * 4;
      const tailWag = Math.sin(time * 8 + f.phase) * 4;

      ctx.save();
      ctx.translate(f.x, fy);
      ctx.scale(f.dir, 1);
      ctx.fillStyle = f.color;
      ctx.beginPath();
      ctx.ellipse(0, 0, 9, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-8, 0);
      ctx.lineTo(-15, -4 + tailWag * 0.4);
      ctx.lineTo(-15, 4 + tailWag * 0.4);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // 2. Ducks paddling on water surface
    if (status.ducks) for (const d of species.ducks) {
      d.x += d.speed * d.dir * dt;
      if (d.x > width + 40) d.x = -40;
      if (d.x < -40) d.x = width + 40;
      const dy = height * d.y + Math.sin(time * 2.5 + d.phase) * 2;

      ctx.save();
      ctx.translate(d.x, dy);
      ctx.scale(d.dir, 1);
      // Body
      ctx.fillStyle = "#d8c3a5";
      ctx.beginPath();
      ctx.ellipse(0, 0, 12, 6.5, 0, 0, Math.PI * 2);
      ctx.fill();
      // Head
      ctx.fillStyle = "#2d6a4f";
      ctx.beginPath();
      ctx.arc(9, -6, 5, 0, Math.PI * 2);
      ctx.fill();
      // Beak
      ctx.fillStyle = "#e9c46a";
      ctx.beginPath();
      ctx.moveTo(13, -6);
      ctx.lineTo(18, -5);
      ctx.lineTo(13, -3.5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // 3. Frogs hopping on lily pads
    if (status.frogs) for (const fr of species.frogs) {
      const hopCycle = (time * 0.8 + fr.phase) % 3;
      const hopArc = hopCycle < 0.5 ? Math.sin((hopCycle / 0.5) * Math.PI) * 10 : 0;
      const fx = width * fr.xRatio;
      const fy = height * fr.yRatio - 4 - hopArc;

      ctx.fillStyle = "#70e000";
      ctx.beginPath();
      ctx.ellipse(fx, fy, 6, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#0b1911";
      ctx.beginPath();
      ctx.arc(fx - 2.5, fy - 3.5, 1.5, 0, Math.PI * 2);
      ctx.arc(fx + 2.5, fy - 3.5, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // 4. Birds flying in the sky with flapping wings
    if (status.birds) for (const b of species.birds) {
      b.x += b.speed * b.dir * dt;
      if (b.x > width + 40) b.x = -40;
      if (b.x < -40) b.x = width + 40;
      const by = height * b.y + Math.sin(time * 1.5 + b.phase) * 8;
      const flap = Math.sin(time * 7 + b.phase) * 6;

      ctx.strokeStyle = "#edf5ea";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(b.x - 10, by - flap);
      ctx.quadraticCurveTo(b.x - 4, by - 4, b.x, by);
      ctx.quadraticCurveTo(b.x + 4, by - 4, b.x + 10, by - flap);
      ctx.stroke();
    }
  }

  let lastTime = performance.now();
  function render(now) {
    const dt = Math.min((now - lastTime) / 1000, 0.05);
    lastTime = now;
    time += dt;

    updatePlayer(dt);
    if (Math.random() < 0.015) spawnCollectible();

    drawSky();
    drawGrassBanks();
    drawTrees();
    drawWaterAndPonds();
    drawRocks();
    const diffMult = typeof window.wetlandDifficulty === "number" ? window.wetlandDifficulty : 1;
    const speedMult = (window.wetlandLevel === 2 ? 1.45 : 0.85) * diffMult;
    for (const b of movingBlockers) {
      b.x += b.speed * speedMult * b.dir * dt;
      if (b.x > width - 30) b.dir = -1;
      if (b.x < 30) b.dir = 1;
      const by = height * b.yRatio;
      ctx.fillStyle = "#5c3d2e";
      ctx.fillRect(b.x - b.w / 2, by - b.h / 2, b.w, b.h);
      ctx.strokeStyle = "#3a251c";
      ctx.lineWidth = 2;
      ctx.strokeRect(b.x - b.w / 2, by - b.h / 2, b.w, b.h);
    }
    drawLilyPads();
    drawSpecies(dt);
    drawCollectibles();
    drawPlayer();
    drawSwayingGrass();

    // Final Mission (Level 4) atmospheric fireflies
    if (window.wetlandLevel === 4) {
      for (let i = 0; i < 14; i++) {
        const fx = (seeded(i + 200) * width + Math.sin(time * 0.8 + i) * 35) % width;
        const fy = height * 0.45 + seeded(i + 220) * (height * 0.35) + Math.cos(time * 1.1 + i) * 15;
        const alpha = 0.35 + 0.45 * Math.sin(time * 3 + i * 1.7);
        ctx.fillStyle = `rgba(233, 196, 106, ${Math.max(0.1, alpha)})`;
        ctx.beginPath();
        ctx.arc(fx, fy, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Animated Rainfall
    if (window.wetlandRaining) {
      ctx.strokeStyle = "rgba(168, 218, 220, 0.45)";
      ctx.lineWidth = 1.2;
      for (let i = 0; i < 45; i++) {
        const rx = (seeded(i + 300) * width + time * 120) % width;
        const ry = (seeded(i + 350) * height + time * 420) % height;
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - 5, ry + 14);
        ctx.stroke();
      }
    }

    requestAnimationFrame(render);
  }

  window.addEventListener("resize", resize);
  resize();
  for (let i = 0; i < 4; i++) spawnCollectible();
  requestAnimationFrame(render);
})();
