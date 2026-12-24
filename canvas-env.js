(() => {
  const canvas = document.getElementById("wetland-canvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");

  let width = 0;
  let height = 0;
  let time = 0;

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
    const level = typeof window.wetlandWaterLevel === "number" ? window.wetlandWaterLevel : 60;
    const levelOffset = (60 - level) * 0.6;
    const waterTop = height * 0.66 + levelOffset;

    const waterGrad = ctx.createLinearGradient(0, waterTop, 0, height);
    waterGrad.addColorStop(0, "#1f5666");
    waterGrad.addColorStop(0.5, "#16404d");
    waterGrad.addColorStop(1, "#0d262f");
    ctx.fillStyle = waterGrad;
    ctx.beginPath();
    ctx.moveTo(0, waterTop + 12);
    for (let x = 0; x <= width; x += 35) {
      const y = waterTop + Math.sin(x * 0.006 + 0.5) * 12;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(width, height);
    ctx.lineTo(0, height);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "rgba(38, 98, 114, 0.72)";
    ctx.beginPath();
    ctx.ellipse(width * 0.22, height * 0.78, width * 0.16, height * 0.075, -0.05, 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    ctx.ellipse(width * 0.78, height * 0.82, width * 0.18, height * 0.08, 0.06, 0, Math.PI * 2);
    ctx.fill();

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
    drawLilyPads();
    drawCollectibles();
    drawPlayer();
    drawSwayingGrass();

    requestAnimationFrame(render);
  }

  window.addEventListener("resize", resize);
  resize();
  for (let i = 0; i < 4; i++) spawnCollectible();
  requestAnimationFrame(render);
})();
