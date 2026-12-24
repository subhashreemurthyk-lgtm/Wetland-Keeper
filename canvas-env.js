(() => {
  const canvas = document.getElementById("wetland-canvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");

  let width = 0;
  let height = 0;
  let time = 0;

  // Deterministic pseudo-random helper for consistent scenery
  function seeded(seed) {
    const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
    return x - Math.floor(x);
  }

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function drawSky() {
    const skyGrad = ctx.createLinearGradient(0, 0, 0, height * 0.65);
    skyGrad.addColorStop(0, "#0b1f1a");
    skyGrad.addColorStop(0.55, "#193b2e");
    skyGrad.addColorStop(1, "#2a543f");
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, width, height);

    // Warm sun/moon glow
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

    // Distant rolling grass hill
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

    // Foreground lush grass bank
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
    const waterTop = height * 0.66;

    // Main wetland water body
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

    // Secondary calm pond on the left
    ctx.fillStyle = "rgba(38, 98, 114, 0.72)";
    ctx.beginPath();
    ctx.ellipse(width * 0.22, height * 0.78, width * 0.16, height * 0.075, -0.05, 0, Math.PI * 2);
    ctx.fill();

    // Secondary calm pond on the right
    ctx.beginPath();
    ctx.ellipse(width * 0.78, height * 0.82, width * 0.18, height * 0.08, 0.06, 0, Math.PI * 2);
    ctx.fill();

    // Animated water ripples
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
    // Trunk
    ctx.fillStyle = "#3b2c22";
    ctx.fillRect(x - 5 * scale, y - 48 * scale, 10 * scale, 52 * scale);

    // Layered foliage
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
    const rocks = [
      { x: width * 0.12, y: height * 0.72, rx: 18, ry: 11 },
      { x: width * 0.15, y: height * 0.73, rx: 11, ry: 7 },
      { x: width * 0.62, y: height * 0.71, rx: 22, ry: 12 },
      { x: width * 0.88, y: height * 0.76, rx: 16, ry: 10 },
    ];
    for (const r of rocks) {
      ctx.fillStyle = "#4b5550";
      ctx.beginPath();
      ctx.ellipse(r.x, r.y, r.rx, r.ry, 0, 0, Math.PI * 2);
      ctx.fill();

      // Subtle moss highlight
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

      // Lily pad with notch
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

  function render() {
    time += 0.016;
    drawSky();
    drawGrassBanks();
    drawTrees();
    drawWaterAndPonds();
    drawRocks();
    drawLilyPads();
    drawSwayingGrass();
    requestAnimationFrame(render);
  }

  window.addEventListener("resize", resize);
  resize();
  render();
})();
