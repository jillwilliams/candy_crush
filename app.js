// var candies = ["Blue", "Orange", "Green", "Yellow", "Red", "Purple", "Blue-Striped-Horizontal", "Blue-Striped-Vertical", "Blue-Wrapped", "Choco", "Green-Striped-Horizontal", "Green-Striped-Vertical", "Green-Wrapped", "Orange-Striped-Horizontal", "Orange-Striped-Vertical", "Orange-Wrapped", "Purple-Striped-Horizontal", "Purple-Striped-Vertical", "Purple-Wrapped", "Red-Striped-Horizontal", "Red-Striped-Vertical", "Red-Wrapped", "Yellow-Striped-Horizontal", "Yellow-Striped-Vertical", "Yellow-Wrapped"];
const candies = ["Blue", "Orange", "Green", "Yellow", "Red", "Purple", "Choco"];
let board = [];
const rows = 9;
const columns = 9;
let score = 0;

let selectedTile = null;
let dragStartTile = null;
let startX = 0;
let startY = 0;
let hasSwiped = false;

let gameInterval = null;
let isAnimating = false;

const startButton = document.getElementById("startButton");
startButton.addEventListener("click", startGame);

function randomCandy() {
  return candies[Math.floor(Math.random() * candies.length)];
}

function startGame() {
  const boardEl = document.getElementById("board");
  boardEl.innerHTML = "";
  boardEl.style.touchAction = "none"; // Prevents mobile screen scrolling while swiping
  boardEl.style.userSelect = "none";

  board = [];
  score = 0;
  selectedTile = null;
  dragStartTile = null;
  isAnimating = false;
  document.getElementById("score").innerText = score;

  if (gameInterval) clearInterval(gameInterval);

  for (let r = 0; r < rows; r++) {
    let row = [];
    for (let c = 0; c < columns; c++) {
      let tile = document.createElement("img");
      tile.id = `${r}-${c}`;
      tile.draggable = false; // Disable native browser image ghosting
      tile.style.touchAction = "none";

      let chosenCandy;
      do {
        chosenCandy = randomCandy();
      } while (
        (c >= 2 &&
          row[c - 1].dataset.candy === chosenCandy &&
          row[c - 2].dataset.candy === chosenCandy) ||
        (r >= 2 &&
          board[r - 1][c].dataset.candy === chosenCandy &&
          board[r - 2][c].dataset.candy === chosenCandy)
      );

      tile.dataset.candy = chosenCandy;
      tile.src = `./images/${chosenCandy}.png`;

      // Unified Pointer Events for mouse, touch, and stylus
      tile.addEventListener("pointerdown", handlePointerDown);

      boardEl.append(tile);
      row.push(tile);
    }
    board.push(row);
  }

  gameInterval = window.setInterval(function () {
    if (isAnimating) return;

    const didDrop = dropAndFillBoard();
    if (didDrop) return;

    crushCandy();
  }, 100);
}

// Listen globally for move/up so fast swipes outside the tile still register
window.addEventListener("pointermove", handlePointerMove);
window.addEventListener("pointerup", handlePointerUp);
window.addEventListener("pointercancel", resetPointerState);

function handlePointerDown(e) {
  if (isAnimating || this.dataset.candy === "blank") return;
  if (e.pointerType === "mouse" && e.button !== 0) return; // Left-click only

  dragStartTile = this;
  startX = e.clientX;
  startY = e.clientY;
  hasSwiped = false;
}

function handlePointerMove(e) {
  if (!dragStartTile || hasSwiped || isAnimating) return;

  const dx = e.clientX - startX;
  const dy = e.clientY - startY;
  const threshold = 20; // Minimum pixels to register a swipe

  if (Math.abs(dx) < threshold && Math.abs(dy) < threshold) return;

  hasSwiped = true;
  clearSelection();

  const [r, c] = dragStartTile.id.split("-").map(Number);
  let targetR = r;
  let targetC = c;

  // Determine dominant swipe direction
  if (Math.abs(dx) > Math.abs(dy)) {
    targetC += dx > 0 ? 1 : -1;
  } else {
    targetR += dy > 0 ? 1 : -1;
  }

  // Ensure target tile is inside board boundaries
  if (targetR >= 0 && targetR < rows && targetC >= 0 && targetC < columns) {
    const targetTile = board[targetR][targetC];
    attemptSwap(dragStartTile, targetTile);
  }

  dragStartTile = null;
}

function handlePointerUp() {
  if (!dragStartTile) return;

  // If user didn't drag past threshold, treat interaction as a tap/click
  if (!hasSwiped && !isAnimating) {
    handleTileTap(dragStartTile);
  }

  resetPointerState();
}

function resetPointerState() {
  dragStartTile = null;
  hasSwiped = false;
}

function handleTileTap(clickedTile) {
  if (clickedTile.dataset.candy === "blank") return;

  // 1. No tile selected yet -> select this tile
  if (!selectedTile) {
    selectTile(clickedTile);
    return;
  }

  // 2. Tapped the already-selected tile -> deselect it
  if (selectedTile === clickedTile) {
    clearSelection();
    return;
  }

  // 3. Tapped an adjacent tile -> swap them
  if (areAdjacent(selectedTile, clickedTile)) {
    const firstTile = selectedTile;
    clearSelection();
    attemptSwap(firstTile, clickedTile);
  } else {
    // 4. Tapped a distant tile -> move selection to the new tile
    selectTile(clickedTile);
  }
}

function selectTile(tile) {
  clearSelection();
  selectedTile = tile;
  tile.classList.add("selected");
}

function clearSelection() {
  if (selectedTile) {
    selectedTile.classList.remove("selected");
    selectedTile = null;
  }
}

function areAdjacent(tileA, tileB) {
  const [r, c] = tileA.id.split("-").map(Number);
  const [r2, c2] = tileB.id.split("-").map(Number);

  return (
    (c2 === c - 1 && r === r2) ||
    (c2 === c + 1 && r === r2) ||
    (r2 === r - 1 && c === c2) ||
    (r2 === r + 1 && c === c2)
  );
}

function attemptSwap(tileA, tileB) {
  if (
    isAnimating ||
    !tileA ||
    !tileB ||
    tileA === tileB ||
    tileA.dataset.candy === "blank" ||
    tileB.dataset.candy === "blank" ||
    !areAdjacent(tileA, tileB)
  ) {
    return;
  }

  isAnimating = true;

  const rectA = tileA.getBoundingClientRect();
  const rectB = tileB.getBoundingClientRect();
  const deltaX = rectB.left - rectA.left;
  const deltaY = rectB.top - rectA.top;

  swapTileData(tileA, tileB);

  tileA.classList.add("swapping");
  tileB.classList.add("swapping");
  tileA.style.transition = "none";
  tileB.style.transition = "none";
  tileA.style.transform = `translate(${deltaX}px, ${deltaY}px)`;
  tileB.style.transform = `translate(${-deltaX}px, ${-deltaY}px)`;

  void tileA.offsetWidth;

  tileA.style.transition = "transform 0.2s ease-in-out";
  tileB.style.transition = "transform 0.2s ease-in-out";
  tileA.style.transform = "translate(0, 0)";
  tileB.style.transform = "translate(0, 0)";

  setTimeout(() => {
    if (checkValid()) {
      cleanupSwapStyles(tileA, tileB);
      isAnimating = false;
      crushCandy();
    } else {
      swapTileData(tileA, tileB);

      tileA.style.transition = "none";
      tileB.style.transition = "none";
      tileA.style.transform = `translate(${deltaX}px, ${deltaY}px)`;
      tileB.style.transform = `translate(${-deltaX}px, ${-deltaY}px)`;

      void tileA.offsetWidth;

      tileA.style.transition = "transform 0.2s ease-in-out";
      tileB.style.transition = "transform 0.2s ease-in-out";
      tileA.style.transform = "translate(0, 0)";
      tileB.style.transform = "translate(0, 0)";

      setTimeout(() => {
        cleanupSwapStyles(tileA, tileB);
        isAnimating = false;
      }, 200);
    }
  }, 200);
}

function swapTileData(tileA, tileB) {
  const tempSrc = tileA.src;
  const tempCandy = tileA.dataset.candy;

  tileA.src = tileB.src;
  tileA.dataset.candy = tileB.dataset.candy;

  tileB.src = tempSrc;
  tileB.dataset.candy = tempCandy;
}

function cleanupSwapStyles(tileA, tileB) {
  [tileA, tileB].forEach((tile) => {
    tile.classList.remove("swapping");
    tile.style.transition = "";
    tile.style.transform = "";
  });
}

function crushCandy() {
  const tilesToCrush = new Set();

  findMatches(5, 50, tilesToCrush);
  findMatches(4, 40, tilesToCrush);
  findMatches(3, 30, tilesToCrush);

  if (tilesToCrush.size > 0) {
    isAnimating = true;
    clearSelection();
    document.getElementById("score").innerText = score;
    tilesToCrush.forEach((tile) => tile.classList.add("crushing"));

    setTimeout(() => {
      tilesToCrush.forEach((tile) => {
        tile.classList.remove("crushing");
        tile.src = "./images/blank.png";
        tile.dataset.candy = "blank";
      });
      isAnimating = false;
    }, 300);
  }
}

function findMatches(length, points, tilesToCrush) {
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c <= columns - length; c++) {
      let group = [];
      for (let i = 0; i < length; i++) {
        group.push(board[r][c + i]);
      }
      if (isMatch(group, tilesToCrush)) {
        group.forEach((tile) => tilesToCrush.add(tile));
        score += points;
        showScorePopup(group, points);
      }
    }
  }

  for (let c = 0; c < columns; c++) {
    for (let r = 0; r <= rows - length; r++) {
      let group = [];
      for (let i = 0; i < length; i++) {
        group.push(board[r + i][c]);
      }
      if (isMatch(group, tilesToCrush)) {
        group.forEach((tile) => tilesToCrush.add(tile));
        score += points;
        showScorePopup(group, points);
      }
    }
  }
}

function isMatch(group, tilesToCrush) {
  const firstCandy = group[0].dataset.candy;
  if (!firstCandy || firstCandy === "blank") return false;
  if (group.some((tile) => tilesToCrush.has(tile))) return false;

  return group.every((tile) => tile.dataset.candy === firstCandy);
}

function showScorePopup(group, points) {
  const middleTile = group[Math.floor(group.length / 2)];
  const rect = middleTile.getBoundingClientRect();

  const popup = document.createElement("span");
  popup.className = "score-popup";
  popup.innerText = `+${points}`;
  popup.style.left = `${rect.left + rect.width / 2}px`;
  popup.style.top = `${rect.top + rect.height / 2}px`;

  document.body.appendChild(popup);

  setTimeout(() => {
    popup.remove();
  }, 800);
}

function checkValid() {
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < columns - 2; c++) {
      let candy1 = board[r][c].dataset.candy;
      let candy2 = board[r][c + 1].dataset.candy;
      let candy3 = board[r][c + 2].dataset.candy;
      if (candy1 !== "blank" && candy1 === candy2 && candy2 === candy3) {
        return true;
      }
    }
  }

  for (let c = 0; c < columns; c++) {
    for (let r = 0; r < rows - 2; r++) {
      let candy1 = board[r][c].dataset.candy;
      let candy2 = board[r + 1][c].dataset.candy;
      let candy3 = board[r + 2][c].dataset.candy;
      if (candy1 !== "blank" && candy1 === candy2 && candy2 === candy3) {
        return true;
      }
    }
  }
}

function dropAndFillBoard() {
  const fallingTiles = [];

  const rowStep =
    board.length > 1
      ? board[1][0].getBoundingClientRect().top -
        board[0][0].getBoundingClientRect().top
      : board[0][0].offsetHeight || 50;

  for (let c = 0; c < columns; c++) {
    let existingCandies = [];
    for (let r = 0; r < rows; r++) {
      if (board[r][c].dataset.candy !== "blank") {
        existingCandies.push({
          candy: board[r][c].dataset.candy,
          fromRow: r,
        });
      }
    }

    const missingCount = rows - existingCandies.length;
    if (missingCount === 0) continue;

    let newCandies = [];
    for (let i = 0; i < missingCount; i++) {
      newCandies.push({
        candy: randomCandy(),
        fromRow: i - missingCount,
      });
    }

    const finalColumn = [...newCandies, ...existingCandies];

    for (let r = 0; r < rows; r++) {
      const tile = board[r][c];
      const item = finalColumn[r];
      const rowsDropped = r - item.fromRow;

      tile.dataset.candy = item.candy;
      tile.src = `./images/${item.candy}.png`;

      if (rowsDropped > 0) {
        tile.style.transition = "none";
        tile.style.transform = `translateY(${-rowsDropped * rowStep}px)`;
        fallingTiles.push(tile);
      }
    }
  }

  if (fallingTiles.length === 0) return false;

  isAnimating = true;
  void document.getElementById("board").offsetHeight;

  fallingTiles.forEach((tile) => {
    tile.style.transition = "";
    tile.style.transform = "translateY(0)";
  });

  setTimeout(() => {
    fallingTiles.forEach((tile) => {
      tile.style.transform = "";
    });
    isAnimating = false;
  }, 250);

  return true;
}
