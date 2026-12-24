(() => {
  const GRID_COLS = 5;
  const GRID_ROWS = 4;
  const TOTAL_TILES = GRID_COLS * GRID_ROWS;
  const SEASONS = ["Spring", "Summer", "Autumn", "Winter"];
  const WIN_SEASONS = 12;
  const WIN_BIODIVERSITY = 100;

  const WILDLIFE_SPECIES = ["🐸 Frog", "🦢 Heron", "🦋 Dragonfly", "🐢 Turtle"];

  let state = {};
  let soundEnabled = true;
  let audioCtx = null;
  let timerInterval = null;

  // DOM Elements
  const mainMenuEl = document.getElementById("main-menu");
  const gameShellEl = document.getElementById("game-shell");
  const gridEl = document.getElementById("wetland-grid");
  const hudSeason = document.getElementById("hud-season");
  const hudScore = document.getElementById("hud-score");
  const hudTimer = document.getElementById("hud-timer");
  const hudSpeciesSummary = document.getElementById("hud-species-summary");
  const hudProgress = document.getElementById("hud-progress");
  const hudProgressFill = document.getElementById("hud-progress-fill");
  const hudAp = document.getElementById("hud-ap");
  const hudSeeds = document.getElementById("hud-seeds");
  const hudWater = document.getElementById("hud-water");
  const hudWaterFill = document.getElementById("hud-water-fill");
  const hudWaterStatus = document.getElementById("hud-water-status");
  const hudBio = document.getElementById("hud-bio");
  const hudHealthText = document.getElementById("hud-health-text");
  const hudHealthFill = document.getElementById("hud-health-fill");
  const inspectorEl = document.getElementById("tile-inspector");
  const puzzleDescEl = document.getElementById("puzzle-desc");
  const puzzleStatusEl = document.getElementById("puzzle-status");
  const tutorialBannerEl = document.getElementById("tutorial-banner");
  const tutorialTextEl = document.getElementById("tutorial-text");
  const objectivesTitleEl = document.getElementById("objectives-title");
  const objBioEl = document.getElementById("obj-bio");
  const objHealthEl = document.getElementById("obj-health");
  const objPuzzleEl = document.getElementById("obj-puzzle");
  const spFrogsEl = document.getElementById("sp-frogs");
  const spFishEl = document.getElementById("sp-fish");
  const spDucksEl = document.getElementById("sp-ducks");
  const spBirdsEl = document.getElementById("sp-birds");
  const logEl = document.getElementById("field-log");
  const toolBtns = document.querySelectorAll(".tool-btn");
  const helpModal = document.getElementById("help-modal");
  const endModal = document.getElementById("end-modal");
  const endTitle = document.getElementById("end-title");
  const endMessage = document.getElementById("end-message");
  const btnNextLevel = document.getElementById("btn-next-level");
  const btnEndContinue = document.getElementById("btn-end-continue");

  function playTone(freq, duration = 0.08, type = "sine") {
    if (!soundEnabled) return;
    try {
      if (!audioCtx) {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      }
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
      gain.gain.setValueAtTime(0.06, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + duration);
    } catch {
      // Ignore audio errors if blocked by browser policy
    }
  }

  function createInitialGrid() {
    const tiles = [];
    for (let i = 0; i < TOTAL_TILES; i++) {
      const rand = Math.random();
      let type = "dry";
      let moisture = 25;
      let reeds = false;
      let algae = false;
      let wildlife = null;
      let gateOpen = false;

      if (i === 6 || i === 13) {
        type = "gate";
        moisture = 60;
        gateOpen = i === 6;
      } else if (i === 8 || i === 16) {
        type = "drainage";
        moisture = 40;
      } else if (rand < 0.25) {
        type = "shallow";
        moisture = 75;
      } else if (rand < 0.4) {
        type = "reeds";
        moisture = 65;
        reeds = true;
      } else if (rand < 0.5) {
        type = "algae";
        moisture = 60;
        algae = true;
      }

      tiles.push({
        id: i,
        row: Math.floor(i / GRID_COLS) + 1,
        col: (i % GRID_COLS) + 1,
        type,
        moisture,
        reeds,
        algae,
        wildlife,
        gateOpen,
      });
    }
    return tiles;
  }

  function initGame(level = 1) {
    const isHard = level >= 2;
    const maxTurnsMap = { 1: 12, 2: 8, 3: 8, 4: 7 };
    state = {
      level,
      turn: 1,
      maxTurns: maxTurnsMap[level] || 8,
      score: level > 1 && state.score ? state.score : 0,
      timeLeft: level >= 4 ? 25 : isHard ? 30 : 45,
      ap: isHard ? 2 : 3,
      maxAp: isHard ? 2 : 3,
      seeds: level >= 4 ? 30 : isHard ? 35 : 40,
      water: 60,
      health: level >= 4 ? 70 : isHard ? 75 : 80,
      selectedTool: "reeds",
      selectedTileId: null,
      tutorialStep: level > 1 ? 4 : 1,
      puzzleSolvedOnce: false,
      level1Complete: level > 1,
      level2Complete: level > 2,
      level3Complete: level > 3,
      level4Complete: false,
      speciesHealth: { frogs: 80, fish: 80, ducks: 80, birds: 80 },
      endless: false,
      gameOver: false,
      tiles: createInitialGrid(),
      logs: [],
    };
    window.wetlandLevel = level;
    window.wetlandDifficulty = 1 + (level - 1) * 0.25;
    startTimer();
    btnNextLevel.classList.add("hidden");
    if (level > 1) {
      tutorialBannerEl.classList.add("hidden");
      addLog(`Level ${level}: Advanced challenges, faster blockers, and stricter water targets!`, "warn");
    } else {
      tutorialBannerEl.classList.remove("hidden");
      addLog("Welcome, Keeper! Restore the marshland and reach 100 Biodiversity.", "info");
    }
    endModal.classList.add("hidden");
    renderAll();
  }

  function getSeasonInfo() {
    const idx = (state.turn - 1) % 4;
    const year = Math.floor((state.turn - 1) / 4) + 1;
    return { name: SEASONS[idx], year };
  }

  function calculateBiodiversity() {
    let bio = 0;
    for (const t of state.tiles) {
      if (t.type === "shallow") bio += 2;
      if (t.reeds) bio += 4;
      if (t.wildlife) bio += 8;
      if (t.algae) bio -= 3;
    }
    return Math.max(0, bio);
  }

  function addLog(message, level = "normal") {
    const { name, year } = getSeasonInfo();
    state.logs.unshift({
      text: `[${name} Y${year}] ${message}`,
      level,
    });
    if (state.logs.length > 25) state.logs.pop();
  }

  function getTileVisual(tile) {
    if (tile.type === "gate") {
      return {
        cls: "tile-gate",
        icon: tile.gateOpen ? "🔓" : "🔒",
        label: tile.gateOpen ? "Gate: OPEN" : "Gate: CLOSED",
      };
    }
    if (tile.type === "drainage") {
      return { cls: "tile-drainage", icon: "🕳️", label: "Drainage" };
    }
    if (tile.algae) return { cls: "tile-algae", icon: "🦠", label: "Algae Bloom" };
    if (tile.wildlife && tile.reeds) return { cls: "tile-thriving", icon: tile.wildlife.split(" ")[0], label: tile.wildlife.split(" ")[1] };
    if (tile.reeds) return { cls: "tile-reeds", icon: "🌾", label: "Reed Bed" };
    if (tile.moisture >= 55) return { cls: "tile-shallow", icon: "💧", label: "Shallow Marsh" };
    return { cls: "tile-dry", icon: "🏜️", label: "Dry Peat" };
  }

  function applyTool(tile) {
    if (state.gameOver) return;

    // Clicking a Water Gate toggles it for free (0 AP)
    if (tile.type === "gate") {
      tile.gateOpen = !tile.gateOpen;
      if (state.tutorialStep === 2) state.tutorialStep = 3;
      addLog(`Water Gate at (${tile.row},${tile.col}) ${tile.gateOpen ? "OPENED" : "CLOSED"}.`, "info");
      playTone(tile.gateOpen ? 480 : 320, 0.08);
      state.selectedTileId = tile.id;
      renderAll();
      return;
    }

    if (tile.type === "drainage") {
      addLog(`Drainage Area (${tile.row},${tile.col}) channels excess water away.`, "info");
      state.selectedTileId = tile.id;
      renderAll();
      return;
    }

    if (state.ap <= 0) {
      addLog("No Action Points left this season. Advance to Next Season.", "warn");
      playTone(180, 0.1, "sawtooth");
      renderLog();
      return;
    }

    const tool = state.selectedTool;

    if (tool === "reeds") {
      if (tile.algae) {
        addLog("Clear the algae bloom before planting reeds here.", "warn");
        playTone(180, 0.1);
        renderLog();
        return;
      }
      if (tile.reeds) {
        addLog("Reeds are already established on this plot.", "info");
        renderLog();
        return;
      }
      if (state.seeds < 10) {
        addLog("Not enough Seeds (need 10).", "warn");
        renderLog();
        return;
      }
      state.ap -= 1;
      state.seeds -= 10;
      state.score += 10;
      if (state.tutorialStep === 1) state.tutorialStep = 2;
      tile.reeds = true;
      tile.type = "reeds";
      tile.moisture = Math.min(100, tile.moisture + 10);
      addLog(`Planted reeds at Plot (${tile.row},${tile.col}).`);
      playTone(440, 0.08);
    } else if (tool === "water") {
      if (state.water < 15) {
        addLog("Not enough Water Reserve (need 15).", "warn");
        renderLog();
        return;
      }
      state.ap -= 1;
      state.water -= 15;
      tile.moisture = Math.min(100, tile.moisture + 40);
      if (!tile.reeds && !tile.algae) tile.type = "shallow";
      addLog(`Restored water to Plot (${tile.row},${tile.col}).`, "info");
      if (window.wetlandAudio) window.wetlandAudio.playWaterSound();
    } else if (tool === "clear") {
      if (!tile.algae) {
        addLog("This plot has no algae to clear.", "info");
        renderLog();
        return;
      }
      state.ap -= 1;
      tile.algae = false;
      state.score += 15;
      tile.type = tile.reeds ? "reeds" : tile.moisture >= 55 ? "shallow" : "dry";
      state.health = Math.min(100, state.health + 3);
      addLog(`Cleared algae bloom at Plot (${tile.row},${tile.col}).`);
      playTone(360, 0.08);
    } else if (tool === "wildlife") {
      if (state.ap < 2) {
        addLog("Need 2 Action Points to release wildlife.", "warn");
        renderLog();
        return;
      }
      if (state.seeds < 20) {
        addLog("Need 20 Seeds to support wildlife release.", "warn");
        renderLog();
        return;
      }
      if (!tile.reeds || tile.algae || tile.moisture < 45) {
        addLog("Wildlife requires a healthy, hydrated Reed Bed.", "warn");
        renderLog();
        return;
      }
      if (tile.wildlife) {
        addLog("Wildlife already inhabits this plot.", "info");
        renderLog();
        return;
      }
      state.ap -= 2;
      state.seeds -= 20;
      state.score += 30;
      tile.wildlife = WILDLIFE_SPECIES[Math.floor(Math.random() * WILDLIFE_SPECIES.length)];
      addLog(`Released ${tile.wildlife} at Plot (${tile.row},${tile.col})!`, "info");
      if (window.wetlandAudio) {
        const sType = tile.wildlife.includes("Frog") ? "frog" : tile.wildlife.includes("Heron") ? "bird" : "duck";
        window.wetlandAudio.playAnimalSound(sType);
      }
    }

    state.selectedTileId = tile.id;
    renderAll();
  }

  function getNeighbors(id) {
    const r = Math.floor(id / GRID_COLS);
    const c = id % GRID_COLS;
    const dirs = [
      [r - 1, c],
      [r + 1, c],
      [r, c - 1],
      [r, c + 1],
    ];
    return dirs
      .filter(([nr, nc]) => nr >= 0 && nr < GRID_ROWS && nc >= 0 && nc < GRID_COLS)
      .map(([nr, nc]) => state.tiles[nr * GRID_COLS + nc]);
  }

  function startTimer() {
    if (timerInterval) clearInterval(timerInterval);
    timerInterval = setInterval(() => {
      if (state.gameOver || mainMenuEl && !mainMenuEl.classList.contains("hidden") || !helpModal.classList.contains("hidden")) {
        return;
      }
      state.timeLeft -= 1;
      if (state.timeLeft <= 0) {
        addLog("Season timer expired! Advancing to next season.", "warn");
        nextSeason(true);
      } else {
        hudTimer.textContent = `${state.timeLeft}s`;
      }
    }, 1000);
  }

  function nextSeason(fromTimer = false) {
    if (state.gameOver) return;

    // Speed Bonus if ended before timer ran out
    if (!fromTimer && state.timeLeft >= 5) {
      const speedBonus = Math.floor(state.timeLeft / 5) * 2;
      state.score += speedBonus;
      addLog(`Speed Bonus: +${speedBonus} Score (${state.timeLeft}s remaining)!`, "info");
    }

    state.turn += 1;
    state.ap = state.maxAp;
    const baseTime = state.level === 2 ? 30 : 45;
    state.timeLeft = Math.max(15, baseTime - (state.turn - 1) * 2);
    window.wetlandDifficulty = 1 + (state.turn - 1) * 0.08;
    const { name } = getSeasonInfo();

    // Seasonal weather effects + increasing difficulty
    let evap = 8 + Math.floor((state.turn - 1) * 0.75);
    if (name === "Spring") {
      state.water = Math.min(100, state.water + 25);
      state.seeds += 10;
      evap = 2;
      addLog("Spring rains replenished water reserves (+25 Water, +10 Seeds).", "info");
    } else if (name === "Summer") {
      evap = 12;
      addLog("Summer heat increased evaporation across the marsh.", "warn");
    } else if (name === "Autumn") {
      const wildlifeCount = state.tiles.filter((t) => t.wildlife).length;
      const bonusSeeds = 8 + wildlifeCount * 4;
      state.seeds += bonusSeeds;
      addLog(`Autumn harvest yielded +${bonusSeeds} Seeds from thriving habitats.`, "info");
    } else if (name === "Winter") {
      state.water = Math.min(100, state.water + 10);
      evap = 4;
      addLog("Winter frost slowed growth; water reserves gained +10.");
    }

    // Water leakage mechanic (faster water changes)
    const openGates = state.tiles.filter((t) => t.type === "gate" && t.gateOpen).length;
    if (state.water > 65 || openGates > 0) {
      const leak = (state.water > 65 ? 8 : 0) + openGates * 5;
      state.water = Math.max(0, state.water - leak);
      addLog(`Water leakage drained -${leak}% water through open gates/overflow.`, "warn");
    }

    // Random Environmental Challenge & Rainfall
    const challengeRoll = Math.random();
    window.wetlandRaining = name === "Spring" || (state.level === 4 && challengeRoll < 0.55);
    if (window.wetlandRaining && name !== "Spring") {
      const rainBoost = 12 + Math.floor(Math.random() * 7);
      state.water = Math.min(100, state.water + rainBoost);
      addLog(`Rainfall Surge! +${rainBoost}% Water Level — manage your gates!`, "info");
    } else if (challengeRoll < 0.28) {
      evap += 6;
      addLog("Environmental Challenge: Heatwave! Extra evaporation this season.", "warn");
    } else if (challengeRoll < 0.5) {
      state.health = Math.max(0, state.health - 4);
      addLog("Environmental Challenge: Runoff Pollution reduced Ecosystem Health by 4%.", "warn");
    }

    // Simulate each tile
    const newAlgaeTargets = [];
    let algaeCount = 0;
    let thrivingCount = 0;

    for (const tile of state.tiles) {
      tile.moisture = Math.max(0, tile.moisture - evap);

      // Reeds retain moisture
      if (tile.reeds) {
        tile.moisture = Math.min(100, tile.moisture + 4);
      }

      // Water Gate channels moisture to neighbors when open
      if (tile.type === "gate" && tile.gateOpen) {
        for (const n of getNeighbors(tile.id)) {
          n.moisture = Math.min(100, n.moisture + 12);
        }
      }

      // Drainage Area drains excess moisture from neighbors
      if (tile.type === "drainage") {
        for (const n of getNeighbors(tile.id)) {
          n.moisture = Math.max(0, n.moisture - 8);
        }
      }

      // Update type based on moisture
      if (!tile.algae && !tile.reeds) {
        tile.type = tile.moisture >= 55 ? "shallow" : "dry";
      }

      // Wildlife leaves if plot dries out
      if (tile.wildlife && tile.moisture < 30) {
        addLog(`${tile.wildlife} migrated away from dry Plot (${tile.row},${tile.col}).`, "warn");
        tile.wildlife = null;
      }

      if (tile.wildlife) thrivingCount++;

      // Algae spread chance
      if (tile.algae) {
        algaeCount++;
        const neighbors = getNeighbors(tile.id);
        for (const n of neighbors) {
          if (!n.algae && !n.reeds && Math.random() < 0.18) {
            newAlgaeTargets.push(n);
          }
        }
      }
    }

    for (const target of newAlgaeTargets) {
      target.algae = true;
      target.type = "algae";
      target.wildlife = null;
    }
    if (newAlgaeTargets.length > 0) {
      addLog(`Algae spread to ${newAlgaeTargets.length} neighboring plot(s)!`, "warn");
    }

    // Health calculation & Species Survival update
    const sp = getSpeciesProtection();
    let protectedCount = 0;
    for (const key of ["frogs", "fish", "ducks", "birds"]) {
      if (sp[key].ok) {
        protectedCount++;
        state.speciesHealth[key] = Math.min(100, state.speciesHealth[key] + 15);
      } else {
        state.speciesHealth[key] = Math.max(0, state.speciesHealth[key] - 20);
      }
    }
    const atRiskCount = 4 - protectedCount;
    const healthDelta = thrivingCount * 2 - algaeCount * 3 + protectedCount - atRiskCount;
    state.health = Math.max(0, Math.min(100, state.health + healthDelta));
    state.score += protectedCount * 5;

    // Check Water-Management Puzzle
    if (isPuzzleSolved()) {
      state.puzzleSolvedOnce = true;
      state.seeds += 15;
      state.score += 50;
      state.health = Math.min(100, state.health + 8);
      addLog("Water-Management Puzzle solved! (+15 Seeds, +8% Health, +50 Score)", "info");
    }

    if (state.tutorialStep === 3) {
      state.tutorialStep = 4;
      tutorialBannerEl.classList.add("hidden");
    }

    playTone(320, 0.1);
    checkEndConditions();
    renderAll();
  }

  function checkEndConditions() {
    const bio = calculateBiodiversity();
    if (state.health <= 0) {
      state.gameOver = true;
      endTitle.textContent = "Wetland Collapsed";
      endMessage.textContent = `Ecosystem Health reached 0% in ${getSeasonInfo().name} Year ${getSeasonInfo().year}. Final Biodiversity: ${bio}.`;
      btnEndContinue.classList.add("hidden");
      endModal.classList.remove("hidden");
      return;
    }

    const allExtinct = Object.values(state.speciesHealth).every((hp) => hp <= 0);
    if (allExtinct) {
      state.gameOver = true;
      endTitle.textContent = "Ecological Collapse";
      endMessage.textContent = `All wetland species went extinct in ${getSeasonInfo().name} Year ${getSeasonInfo().year}. Final Score: ${state.score}.`;
      btnNextLevel.classList.add("hidden");
      btnEndContinue.classList.add("hidden");
      endModal.classList.remove("hidden");
      return;
    }

    if (!state.endless && !state.level1Complete) {
      const level1Done = bio >= 30 && state.health >= 70 && state.puzzleSolvedOnce;
      if (level1Done) {
        state.level1Complete = true;
        state.gameOver = true;
        const consBonus = state.health >= 90 ? 100 : 0;
        state.score += consBonus;
        endTitle.textContent = "Level 1 Complete!";
        endMessage.textContent = `Congratulations, Keeper! Score: ${state.score}${consBonus ? " (includes +100 Conservation Bonus!)" : ""}, Biodiversity: ${bio}, Health: ${state.health}%.`;
        btnNextLevel.classList.remove("hidden");
        btnEndContinue.classList.remove("hidden");
        endModal.classList.remove("hidden");
        return;
      }
      if (state.turn > state.maxTurns) {
        state.gameOver = true;
        endTitle.textContent = "Time's Up — Level 1";
        endMessage.textContent = `You ran out of seasons (${state.maxTurns}) in Level 1. Final Score: ${state.score}, Biodiversity: ${bio}.`;
        btnNextLevel.classList.add("hidden");
        btnEndContinue.classList.add("hidden");
        endModal.classList.remove("hidden");
        return;
      }
    }

    if (!state.endless && state.level >= 2) {
      const targetBio = state.level === 4 ? 70 : state.level === 3 ? 60 : 50;
      const targetHealth = state.level === 4 ? 80 : 75;
      const sp = getSpeciesProtection();
      const allSpeciesOk = state.level < 4 || (sp.frogs.ok && sp.fish.ok && sp.ducks.ok && sp.birds.ok);
      const levelDone = bio >= targetBio && state.health >= targetHealth && state.puzzleSolvedOnce && allSpeciesOk;
      if (levelDone) {
        state.gameOver = true;
        const grandBonus = state.level === 4 ? 250 : 100;
        const consBonus = state.health >= 90 ? 100 : 0;
        state.score += grandBonus + consBonus;
        endTitle.textContent = state.level === 4 ? "Final Wetland Mission Complete!" : `Level ${state.level} Complete!`;
        endMessage.textContent = `Outstanding! Score: ${state.score} (+${grandBonus} Level Bonus${consBonus ? ", +100 Conservation Bonus" : ""}), Biodiversity: ${bio}, Health: ${state.health}%.`;
        if (state.level < 4) {
          btnNextLevel.textContent = `Next: Level ${state.level + 1}`;
          btnNextLevel.classList.remove("hidden");
        } else {
          btnNextLevel.classList.add("hidden");
        }
        btnEndContinue.classList.remove("hidden");
        endModal.classList.remove("hidden");
        return;
      }
      if (state.turn > state.maxTurns) {
        state.gameOver = true;
        endTitle.textContent = `Time's Up — Level ${state.level}`;
        endMessage.textContent = `You ran out of seasons (${state.maxTurns}) in Level ${state.level}. Final Score: ${state.score}, Biodiversity: ${bio}.`;
        btnNextLevel.classList.add("hidden");
        btnEndContinue.classList.add("hidden");
        endModal.classList.remove("hidden");
        return;
      }
    }

    if (!state.endless && (state.turn > WIN_SEASONS || bio >= WIN_BIODIVERSITY)) {
      state.gameOver = true;
      endTitle.textContent = "Wetland Restored!";
      endMessage.textContent = `You achieved ${bio} Biodiversity with ${state.health}% Ecosystem Health by ${getSeasonInfo().name} Year ${getSeasonInfo().year}!`;
      btnEndContinue.classList.remove("hidden");
      endModal.classList.remove("hidden");
    }
  }

  function renderGrid() {
    gridEl.innerHTML = "";
    for (const tile of state.tiles) {
      const vis = getTileVisual(tile);
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `tile ${vis.cls}${state.selectedTileId === tile.id ? " selected" : ""}`;
      btn.setAttribute("aria-label", `Plot ${tile.row},${tile.col}: ${vis.label}, ${tile.moisture}% moisture`);
      btn.innerHTML = `
        <div class="tile-top">
          <span>${tile.row},${tile.col}</span>
          <span>${tile.moisture}%💧</span>
        </div>
        <div class="tile-center">${vis.icon}</div>
        <div class="tile-bottom">${vis.label}</div>
      `;
      btn.addEventListener("click", () => applyTool(tile));
      gridEl.appendChild(btn);
    }
  }

  function renderHud() {
    const { name, year } = getSeasonInfo();
    const bio = calculateBiodiversity();
    hudSeason.textContent = `L${state.level} • ${name} Y${year}`;
    hudScore.textContent = state.score;
    hudTimer.textContent = `${state.timeLeft}s`;
    hudAp.textContent = `${state.ap} / ${state.maxAp}`;
    hudSeeds.textContent = state.seeds;
    hudWater.textContent = `${state.water}%`;
    hudWaterFill.style.width = `${state.water}%`;
    if (state.water < 30) {
      hudWaterStatus.textContent = "Low • Drought";
      hudWaterStatus.className = "water-status status-low";
    } else if (state.water > 80) {
      hudWaterStatus.textContent = "High • Flood";
      hudWaterStatus.className = "water-status status-high";
    } else {
      hudWaterStatus.textContent = "Optimal";
      hudWaterStatus.className = "water-status status-optimal";
    }
    window.wetlandWaterLevel = state.water;
    hudBio.textContent = `${bio} / ${WIN_BIODIVERSITY}`;
    const sp = getSpeciesProtection();
    const okCount = [sp.frogs.ok, sp.fish.ok, sp.ducks.ok, sp.birds.ok].filter(Boolean).length;
    hudSpeciesSummary.textContent = `${okCount} / 4 OK`;

    const targetBio = state.level === 2 ? 50 : 30;
    const targetHealth = state.level === 2 ? 75 : 70;
    const doneCount = [bio >= targetBio, state.health >= targetHealth, state.puzzleSolvedOnce].filter(Boolean).length;
    hudProgress.textContent = `${doneCount} / 3`;
    hudProgressFill.style.width = `${Math.round((doneCount / 3) * 100)}%`;

    hudHealthText.textContent = `${state.health}%`;
    hudHealthFill.style.width = `${state.health}%`;
  }

  function renderInspector() {
    if (state.selectedTileId === null) {
      inspectorEl.innerHTML = `<p class="muted">Select any wetland plot to inspect its soil, water, and wildlife status.</p>`;
      return;
    }
    const tile = state.tiles[state.selectedTileId];
    const vis = getTileVisual(tile);
    inspectorEl.innerHTML = `
      <div class="inspector-stat"><span>Plot</span><strong>(${tile.row}, ${tile.col})</strong></div>
      <div class="inspector-stat"><span>Habitat</span><strong>${vis.label}</strong></div>
      <div class="inspector-stat"><span>Moisture</span><strong>${tile.moisture}%</strong></div>
      <div class="inspector-stat"><span>Reeds</span><strong>${tile.reeds ? "Established" : "None"}</strong></div>
      <div class="inspector-stat"><span>Wildlife</span><strong>${tile.wildlife || "None"}</strong></div>
      <div class="inspector-stat"><span>Algae</span><strong>${tile.algae ? "Active Bloom" : "Clear"}</strong></div>
    `;
  }

  function renderLog() {
    logEl.innerHTML = "";
    for (const entry of state.logs) {
      const li = document.createElement("li");
      if (entry.level === "warn") li.className = "warn";
      if (entry.level === "info") li.className = "info";
      li.textContent = entry.text;
      logEl.appendChild(li);
    }
  }

  function isPuzzleSolved() {
    const openGates = state.tiles.filter((t) => t.type === "gate" && t.gateOpen).length;
    if (state.level === 4) {
      return state.water >= 52 && state.water <= 62 && openGates >= 2;
    }
    if (state.level >= 2) {
      return state.water >= 50 && state.water <= 65 && openGates >= 2;
    }
    return state.water >= 40 && state.water <= 75 && openGates >= 1;
  }

  function renderPuzzle() {
    const solved = isPuzzleSolved();
    puzzleDescEl.textContent =
      state.level === 4
        ? "Level 4 Puzzle: Keep Water Level between 52%–62% and have BOTH Water Gates OPEN."
        : state.level >= 2
          ? `Level ${state.level} Puzzle: Keep Water Level between 50%–65% and have BOTH Water Gates OPEN.`
          : "Keep Water Level between 40%–75% and have at least 1 Water Gate OPEN.";
    puzzleStatusEl.textContent = solved ? "Solved! (+15 Seeds, +8% Health on Next Season)" : "In Progress";
    puzzleStatusEl.className = `puzzle-status${solved ? " solved" : ""}`;
  }

  function renderObjectivesAndTutorial() {
    const bio = calculateBiodiversity();
    const targetBio = state.level === 4 ? 70 : state.level === 3 ? 60 : state.level === 2 ? 50 : 30;
    const targetHealth = state.level === 4 ? 80 : state.level >= 2 ? 75 : 70;
    const bioDone = bio >= targetBio;
    const healthDone = state.health >= targetHealth;
    const puzzleDone = state.puzzleSolvedOnce;

    objectivesTitleEl.textContent = `Level ${state.level} Objectives`;
    objBioEl.textContent = `${bioDone ? "✅" : "⬜"} Reach ${targetBio}+ Biodiversity (${bio}/${targetBio})`;
    objBioEl.className = bioDone ? "done" : "";

    objHealthEl.textContent = `${healthDone ? "✅" : "⬜"} Keep Health ≥ ${targetHealth}% (${state.health}%)`;
    objHealthEl.className = healthDone ? "done" : "";

    objPuzzleEl.textContent = `${puzzleDone ? "✅" : "⬜"} Solve Water Puzzle`;
    objPuzzleEl.className = puzzleDone ? "done" : "";

    if (state.tutorialStep === 1) {
      tutorialTextEl.innerHTML = "<strong>Tutorial (1/3):</strong> Select <strong>Plant Reeds (1)</strong> and click any Dry Peat plot.";
    } else if (state.tutorialStep === 2) {
      tutorialTextEl.innerHTML = "<strong>Tutorial (2/3):</strong> Toggle a <strong>Water Gate (🔓/🔒)</strong> or adjust <strong>Water Level</strong> (40%–75%).";
    } else if (state.tutorialStep === 3) {
      tutorialTextEl.innerHTML = "<strong>Tutorial (3/3):</strong> Click <strong>Next Season (Space)</strong> to advance and complete the puzzle!";
    }
  }

  function getSpeciesProtection() {
    const reedCount = state.tiles.filter((t) => t.reeds).length;
    const w = state.water;
    return {
      frogs: {
        ok: w >= 50 && w <= 70 && reedCount >= 2,
        reason: w < 50 ? "Too dry (need ≥50% water)" : w > 70 ? "Flooded (need ≤70% water)" : reedCount < 2 ? "Need 2+ Reed Beds" : "Optimal marsh habitat",
      },
      fish: {
        ok: w >= 45 && w <= 78,
        reason: w < 45 ? "Low water stress (need ≥45%)" : w > 78 ? "Overflow risk (need ≤78%)" : "Clear, oxygenated water",
      },
      ducks: {
        ok: w >= 42 && w <= 74,
        reason: w < 42 ? "Ponds too shallow (need ≥42%)" : w > 74 ? "High current (need ≤74%)" : "Calm paddling ponds",
      },
      birds: {
        ok: state.health >= 65 && reedCount >= 3,
        reason: state.health < 65 ? "Ecosystem health < 65%" : reedCount < 3 ? "Need 3+ Reed Beds for nesting" : "Thriving nesting grounds",
      },
    };
  }

  function renderSpeciesProtection() {
    const sp = getSpeciesProtection();
    window.wetlandSpeciesStatus = {
      frogs: sp.frogs.ok && state.speciesHealth.frogs > 0,
      fish: sp.fish.ok && state.speciesHealth.fish > 0,
      ducks: sp.ducks.ok && state.speciesHealth.ducks > 0,
      birds: sp.birds.ok && state.speciesHealth.birds > 0,
    };

    const updateItem = (el, label, key, info) => {
      const hp = state.speciesHealth[key];
      let statusText = "Thriving";
      let statusCls = "thriving";
      if (hp <= 0) {
        statusText = "Extinct";
        statusCls = "extinct";
      } else if (hp < 30) {
        statusText = "Endangered";
        statusCls = "endangered";
      } else if (hp < 70 || !info.ok) {
        statusText = "Stressed";
        statusCls = "stressed";
      }

      el.className = "species-item";
      el.innerHTML = `
        <div class="species-row">
          <span>${label} (${hp}%)</span>
          <span class="species-badge ${statusCls}">${statusText}</span>
        </div>
        <div class="species-bar-track"><div class="species-bar-fill" style="width: ${hp}%;"></div></div>
        <div class="species-feedback">${info.reason}</div>
      `;
    };

    updateItem(spFrogsEl, "🐸 Frogs", "frogs", sp.frogs);
    updateItem(spFishEl, "🐟 Fish", "fish", sp.fish);
    updateItem(spDucksEl, "🦆 Ducks", "ducks", sp.ducks);
    updateItem(spBirdsEl, "🐦 Birds", "birds", sp.birds);
  }

  function renderAll() {
    renderHud();
    renderGrid();
    renderInspector();
    renderPuzzle();
    renderSpeciesProtection();
    renderObjectivesAndTutorial();
    renderLog();
  }

  function selectTool(toolName) {
    state.selectedTool = toolName;
    toolBtns.forEach((b) => {
      b.classList.toggle("active", b.dataset.tool === toolName);
    });
  }

  // Event Listeners
  toolBtns.forEach((btn) => {
    btn.addEventListener("click", () => selectTool(btn.dataset.tool));
  });

  function showGame() {
    mainMenuEl.classList.add("hidden");
    gameShellEl.classList.remove("hidden");
    window.onWetlandCollect = (type) => {
    if (!state || state.gameOver) return;
    state.score += 10;
    if (type === "seed") {
      state.seeds += 5;
      addLog("Keeper gathered +5 wild seeds from the marsh.", "info");
      playTone(540, 0.07);
    } else {
      state.health = Math.min(100, state.health + 3);
      addLog("Keeper cleared floating debris (+3% Ecosystem Health).", "info");
      playTone(420, 0.07);
    }
    renderHud();
    renderLog();
  };

  initGame();
  }

  function showMenu() {
    gameShellEl.classList.add("hidden");
    mainMenuEl.classList.remove("hidden");
  }

  document.getElementById("btn-start-game").addEventListener("click", showGame);
  document.getElementById("btn-menu-instructions").addEventListener("click", () => helpModal.classList.remove("hidden"));
  document.getElementById("btn-main-menu").addEventListener("click", showMenu);

  document.getElementById("btn-dismiss-tutorial").addEventListener("click", () => {
    tutorialBannerEl.classList.add("hidden");
  });

  document.getElementById("btn-water-inc").addEventListener("click", () => {
    if (state.gameOver) return;
    state.water = Math.min(100, state.water + 10);
    addLog(`Water level raised to ${state.water}%.`, "info");
    if (window.wetlandAudio) window.wetlandAudio.playWaterSound();
    renderHud();
    renderLog();
  });

  document.getElementById("btn-water-dec").addEventListener("click", () => {
    if (state.gameOver) return;
    state.water = Math.max(0, state.water - 10);
    addLog(`Water level lowered to ${state.water}%.`, "warn");
    if (window.wetlandAudio) window.wetlandAudio.playWaterSound();
    renderHud();
    renderLog();
  });

  document.getElementById("btn-end-turn").addEventListener("click", nextSeason);
  document.getElementById("btn-next-level").addEventListener("click", () => initGame((state.level || 1) + 1));
  document.getElementById("btn-restart").addEventListener("click", () => initGame(state.level || 1));
  document.getElementById("btn-end-restart").addEventListener("click", () => initGame(state.level || 1));
  btnEndContinue.addEventListener("click", () => {
    state.endless = true;
    state.gameOver = false;
    endModal.classList.add("hidden");
    addLog("Entered Endless Keeper Mode!", "info");
    renderAll();
  });

  document.getElementById("btn-help").addEventListener("click", () => helpModal.classList.remove("hidden"));
  document.getElementById("btn-close-help").addEventListener("click", () => helpModal.classList.add("hidden"));
  helpModal.addEventListener("click", (e) => {
    if (e.target === helpModal) helpModal.classList.add("hidden");
  });

  document.getElementById("btn-sound").addEventListener("click", () => {
    soundEnabled = !soundEnabled;
    if (window.wetlandAudio) window.wetlandAudio.setEnabled(soundEnabled);
    document.getElementById("sound-icon").textContent = soundEnabled ? "🔊" : "🔇";
  });

  document.addEventListener("keydown", (e) => {
    if (!helpModal.classList.contains("hidden") || !endModal.classList.contains("hidden")) return;
    if (e.key === "1") selectTool("reeds");
    else if (e.key === "2") selectTool("water");
    else if (e.key === "3") selectTool("clear");
    else if (e.key === "4") selectTool("wildlife");
    else if (e.key === " " || e.key === "Enter") {
      e.preventDefault();
      nextSeason();
    }
  });

  window.onWetlandCollect = (type) => {
    if (!state || state.gameOver) return;
    state.score += 10;
    if (type === "seed") {
      state.seeds += 5;
      addLog("Keeper gathered +5 wild seeds from the marsh.", "info");
      playTone(540, 0.07);
    } else {
      state.health = Math.min(100, state.health + 3);
      addLog("Keeper cleared floating debris (+3% Ecosystem Health).", "info");
      playTone(420, 0.07);
    }
    renderHud();
    renderLog();
  };

  initGame();
})();
