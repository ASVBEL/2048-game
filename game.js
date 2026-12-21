(() => {
  const SIZE = 4;
  const GAP = 10;

  const tileLayer = document.getElementById("tile-layer");
  const boardContainer = document.getElementById("board-container");
  const scoreEl = document.getElementById("score");
  const bestEl = document.getElementById("best");
  const btnNew = document.getElementById("btn-new");
  const btnUndo = document.getElementById("btn-undo");
  const btnTheme = document.getElementById("btn-theme");
  const overlayEl = document.getElementById("overlay");
  const overlayTitle = document.getElementById("overlay-title");
  const overlayText = document.getElementById("overlay-text");
  const btnContinue = document.getElementById("btn-continue");
  const btnTryAgain = document.getElementById("btn-try-again");

  let grid = [];
  let score = 0;
  let best = Number(localStorage.getItem("g2048_best") || "0");
  let won = false;
  let keepPlaying = false;
  let over = false;
  let prevState = null;
  let nextTileId = 1;
  let lightTheme = localStorage.getItem("g2048_theme") === "light";

  function applyTheme() {
    document.body.classList.toggle("light", lightTheme);
    btnTheme.textContent = lightTheme ? "Theme: Light" : "Theme: Dark";
  }

  function emptyGrid() {
    return Array.from({ length: SIZE }, () => Array(SIZE).fill(null));
  }

  function cloneGrid(g) {
    return g.map((row) => row.map((cell) => (cell ? { id: cell.id, value: cell.value } : null)));
  }

  function saveProgress() {
    localStorage.setItem("g2048_best", String(best));
    localStorage.setItem("g2048_state", JSON.stringify({
      grid: grid.map((r) => r.map((c) => (c ? c.value : 0))),
      score,
      won,
      keepPlaying,
      over,
    }));
  }

  function loadProgress() {
    try {
      const raw = localStorage.getItem("g2048_state");
      if (!raw) return false;
      const data = JSON.parse(raw);
      if (!Array.isArray(data.grid) || data.grid.length !== SIZE) return false;
      grid = emptyGrid();
      let count = 0;
      for (let r = 0; r < SIZE; r++) {
        for (let c = 0; c < SIZE; c++) {
          const val = Number(data.grid[r][c] || 0);
          if (val > 0) {
            grid[r][c] = { id: nextTileId++, value: val, isNew: false, merged: false };
            count++;
          }
        }
      }
      if (count === 0) return false;
      score = Number(data.score || 0);
      won = Boolean(data.won);
      keepPlaying = Boolean(data.keepPlaying);
      over = Boolean(data.over);
      prevState = null;
      return true;
    } catch {
      return false;
    }
  }

  function spawnRandomTile() {
    const empty = [];
    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        if (!grid[r][c]) empty.push({ r, c });
      }
    }
    if (!empty.length) return;
    const spot = empty[Math.floor(Math.random() * empty.length)];
    grid[spot.r][spot.c] = {
      id: nextTileId++,
      value: Math.random() < 0.9 ? 2 : 4,
      isNew: true,
      merged: false,
    };
  }

  function newGame() {
    grid = emptyGrid();
    score = 0;
    won = false;
    keepPlaying = false;
    over = false;
    prevState = null;
    spawnRandomTile();
    spawnRandomTile();
    saveProgress();
    render();
  }

  function canMove() {
    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        if (!grid[r][c]) return true;
        const v = grid[r][c].value;
        if (r + 1 < SIZE && grid[r + 1][c] && grid[r + 1][c].value === v) return true;
        if (c + 1 < SIZE && grid[r][c + 1] && grid[r][c + 1].value === v) return true;
      }
    }
    return false;
  }

  function move(direction) {
    if (over || (won && !keepPlaying)) return;

    const snapshot = {
      grid: cloneGrid(grid),
      score,
      won,
      keepPlaying,
      over,
    };

    // Clear flags
    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        if (grid[r][c]) {
          grid[r][c].isNew = false;
          grid[r][c].merged = false;
        }
      }
    }

    let moved = false;

    const getLine = (index) => {
      const cells = [];
      for (let i = 0; i < SIZE; i++) {
        if (direction === "left") cells.push({ r: index, c: i });
        else if (direction === "right") cells.push({ r: index, c: SIZE - 1 - i });
        else if (direction === "up") cells.push({ r: i, c: index });
        else if (direction === "down") cells.push({ r: SIZE - 1 - i, c: index });
      }
      return cells;
    };

    for (let idx = 0; idx < SIZE; idx++) {
      const coords = getLine(idx);
      const tiles = coords.map((p) => grid[p.r][p.c]).filter(Boolean);
      const result = [];
      let i = 0;
      while (i < tiles.length) {
        if (i + 1 < tiles.length && tiles[i].value === tiles[i + 1].value) {
          const mergedVal = tiles[i].value * 2;
          score += mergedVal;
          if (score > best) best = score;
          if (mergedVal === 2048) won = true;
          result.push({
            id: nextTileId++,
            value: mergedVal,
            isNew: false,
            merged: true,
          });
          i += 2;
        } else {
          result.push(tiles[i]);
          i += 1;
        }
      }
      for (let pos = 0; pos < SIZE; pos++) {
        const coord = coords[pos];
        const nextTile = result[pos] || null;
        const oldTile = grid[coord.r][coord.c];
        if ((oldTile?.id ?? null) !== (nextTile?.id ?? null) || (oldTile?.value ?? 0) !== (nextTile?.value ?? 0)) {
          moved = true;
        }
        grid[coord.r][coord.c] = nextTile;
      }
    }

    if (!moved) return;

    prevState = snapshot;
    spawnRandomTile();
    if (!canMove()) {
      over = true;
    }
    saveProgress();
    render();
  }

  function undo() {
    if (!prevState) return;
    grid = cloneGrid(prevState.grid);
    score = prevState.score;
    won = prevState.won;
    keepPlaying = prevState.keepPlaying;
    over = prevState.over;
    prevState = null;
    saveProgress();
    render();
  }

  function render() {
    scoreEl.textContent = String(score);
    bestEl.textContent = String(best);
    btnUndo.disabled = !prevState;

    const layerSize = tileLayer.clientWidth;
    const tileSize = (layerSize - GAP * (SIZE - 1)) / SIZE;

    tileLayer.innerHTML = "";
    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        const tile = grid[r][c];
        if (!tile) continue;
        const el = document.createElement("div");
        const valClass = tile.value <= 2048 ? "v" + tile.value : "vsuper";
        el.className = "tile " + valClass + (tile.isNew ? " new" : "") + (tile.merged ? " merged" : "");
        el.style.width = tileSize + "px";
        el.style.height = tileSize + "px";
        const x = c * (tileSize + GAP);
        const y = r * (tileSize + GAP);
        el.style.transform = "translate(" + x + "px, " + y + "px)";

        const inner = document.createElement("div");
        inner.className = "tile-inner";
        inner.textContent = String(tile.value);
        el.appendChild(inner);
        tileLayer.appendChild(el);
      }
    }

    if (won && !keepPlaying) {
      overlayTitle.textContent = "You reached 2048!";
      overlayText.textContent = "Score: " + score + ". Keep going or start a new board.";
      btnContinue.style.display = "";
      overlayEl.classList.add("visible");
    } else if (over) {
      overlayTitle.textContent = "Game Over";
      overlayText.textContent = "No moves left. Final score: " + score + ".";
      btnContinue.style.display = "none";
      overlayEl.classList.add("visible");
    } else {
      overlayEl.classList.remove("visible");
    }
  }

  window.addEventListener("keydown", (e) => {
    const key = e.key.toLowerCase();
    if (["arrowup", "arrowdown", "arrowleft", "arrowright"].includes(key)) {
      e.preventDefault();
    }
    if (key === "arrowleft" || key === "a") move("left");
    else if (key === "arrowright" || key === "d") move("right");
    else if (key === "arrowup" || key === "w") move("up");
    else if (key === "arrowdown" || key === "s") move("down");
    else if (key === "z") undo();
    else if (key === "r") newGame();
  });

  let touchStart = null;
  boardContainer.addEventListener("touchstart", (e) => {
    if (e.touches.length !== 1) return;
    touchStart = { x: e.touches[0].clientX, y: e.touches[0].clientY };
  }, { passive: true });

  boardContainer.addEventListener("touchend", (e) => {
    if (!touchStart || !e.changedTouches.length) return;
    const dx = e.changedTouches[0].clientX - touchStart.x;
    const dy = e.changedTouches[0].clientY - touchStart.y;
    touchStart = null;
    if (Math.hypot(dx, dy) < 22) return;
    if (Math.abs(dx) > Math.abs(dy)) move(dx > 0 ? "right" : "left");
    else move(dy > 0 ? "down" : "up");
  }, { passive: true });

  btnNew.addEventListener("click", newGame);
  btnTryAgain.addEventListener("click", newGame);
  btnUndo.addEventListener("click", undo);
  btnContinue.addEventListener("click", () => {
    keepPlaying = true;
    saveProgress();
    render();
  });
  btnTheme.addEventListener("click", () => {
    lightTheme = !lightTheme;
    localStorage.setItem("g2048_theme", lightTheme ? "light" : "dark");
    applyTheme();
  });

  window.addEventListener("resize", render);

  applyTheme();
  if (!loadProgress()) {
    newGame();
  } else {
    render();
  }
})();
