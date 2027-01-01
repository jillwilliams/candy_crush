// var candies = ["Blue", "Orange", "Green", "Yellow", "Red", "Purple", "Blue-Striped-Horizontal", "Blue-Striped-Vertical", "Blue-Wrapped", "Choco", "Green-Striped-Horizontal", "Green-Striped-Vertical", "Green-Wrapped", "Orange-Striped-Horizontal", "Orange-Striped-Vertical", "Orange-Wrapped", "Purple-Striped-Horizontal", "Purple-Striped-Vertical", "Purple-Wrapped", "Red-Striped-Horizontal", "Red-Striped-Vertical", "Red-Wrapped", "Yellow-Striped-Horizontal", "Yellow-Striped-Vertical", "Yellow-Wrapped"];
const candies = ["Blue", "Orange", "Green", "Yellow", "Red", "Purple", "Choco"];
let board = [];
const rows = 9;
const columns = 9;
let score = 0;
let currTile = null;
let otherTile = null;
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
    board = [];
    score = 0;
    isAnimating = false;
    document.getElementById("score").innerText = score;

    if (gameInterval) clearInterval(gameInterval);

    for (let r = 0; r < rows; r++) {
        let row = [];
        for (let c = 0; c < columns; c++) {
            let tile = document.createElement("img");
            tile.id = `${r}-${c}`;
            tile.src = `./images/${randomCandy()}.png`;

            tile.addEventListener("dragstart", dragStart);
            tile.addEventListener("dragover", dragOver);
            tile.addEventListener("dragenter", dragEnter);
            tile.addEventListener("dragleave", dragLeave);
            tile.addEventListener("drop", dragDrop);
            tile.addEventListener("dragend", dragEnd);

            boardEl.append(tile);
            row.push(tile);
        }
        board.push(row);
    }

    gameInterval = window.setInterval(function () {
        if (isAnimating) return;

        // First drop any empty spaces (e.g., right after a crush finishes)
        const didDrop = dropAndFillBoard();
        if (didDrop) return;

        // Once board is settled, check for new matches
        crushCandy();
    }, 100);
}

function dragStart() {
    if (isAnimating) return;
    currTile = this;
}

function dragOver(e) {
    e.preventDefault();
}

function dragEnter(e) {
    e.preventDefault();
}

function dragLeave() {}

function dragDrop() {
    otherTile = this;
}

function dragEnd() {
    if (isAnimating || !currTile || !otherTile) return;

    const tileA = currTile;
    const tileB = otherTile;
    currTile = null;
    otherTile = null;

    if (tileA === tileB || tileA.src.includes("blank") || tileB.src.includes("blank")) {
        return;
    }

    let [r, c] = tileA.id.split("-").map(Number);
    let [r2, c2] = tileB.id.split("-").map(Number);

    let isAdjacent =
        (c2 === c - 1 && r === r2) ||
        (c2 === c + 1 && r === r2) ||
        (r2 === r - 1 && c === c2) ||
        (r2 === r + 1 && c === c2);

    if (!isAdjacent) return;

    // Lock game loop while tiles animate
    isAnimating = true;

    // Measure exact pixel distance between the two tiles (accounts for grid gaps/borders)
    const rectA = tileA.getBoundingClientRect();
    const rectB = tileB.getBoundingClientRect();
    const deltaX = rectB.left - rectA.left;
    const deltaY = rectB.top - rectA.top;

    // 1. Swap image sources immediately
    const imgA = tileA.src;
    const imgB = tileB.src;
    tileA.src = imgB;
    tileB.src = imgA;

    // 2. Offset each tile back to its partner's starting spot without transition
    tileA.classList.add("swapping");
    tileB.classList.add("swapping");
    tileA.style.transition = "none";
    tileB.style.transition = "none";
    tileA.style.transform = `translate(${deltaX}px, ${deltaY}px)`;
    tileB.style.transform = `translate(${-deltaX}px, ${-deltaY}px)`;

    // Force browser reflow so starting offsets register
    void tileA.offsetWidth;

    // 3. Slide both tiles smoothly to their new positions (0, 0)
    tileA.style.transition = "transform 0.2s ease-in-out";
    tileB.style.transition = "transform 0.2s ease-in-out";
    tileA.style.transform = "translate(0, 0)";
    tileB.style.transform = "translate(0, 0)";

    // 4. Wait 200ms for the swap animation to finish, then validate
    setTimeout(() => {
        if (checkValid()) {
            // Valid move: clean up inline styles and immediately crush
            cleanupSwapStyles(tileA, tileB);
            isAnimating = false;
            crushCandy();
        } else {
            // Invalid move: swap images back and slide them to their original spots
            tileA.src = imgA;
            tileB.src = imgB;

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
        document.getElementById("score").innerText = score;

        tilesToCrush.forEach((tile) => tile.classList.add("crushing"));

        setTimeout(() => {
            tilesToCrush.forEach((tile) => {
                tile.classList.remove("crushing");
                tile.src = "./images/blank.png";
            });
            isAnimating = false;
        }, 300);
    }
}

function findMatches(length, points, tilesToCrush) {
    // Check rows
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

    // Check columns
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

function showScorePopup(group, points) {
    // Target the center tile of the matched group
    const middleTile = group[Math.floor(group.length / 2)];
    const rect = middleTile.getBoundingClientRect();

    const popup = document.createElement("span");
    popup.className = "score-popup";
    popup.innerText = `+${points}`;

    // Position directly over the center of that tile
    popup.style.left = `${rect.left + rect.width / 2}px`;
    popup.style.top = `${rect.top + rect.height / 2}px`;

    document.body.appendChild(popup);

    // Clean up DOM element once the 800ms animation finishes
    setTimeout(() => {
        popup.remove();
    }, 800);
}



function isMatch(group, tilesToCrush) {
    const firstSrc = group[0].src;
    if (firstSrc.includes("blank")) return false;
    if (group.every((tile) => tilesToCrush.has(tile))) return false;
    return group.every((tile) => tile.src === firstSrc);
}

function checkValid() {
    for (let r = 0; r < rows; r++) {
        for (let c = 0; c < columns - 2; c++) {
            let candy1 = board[r][c];
            let candy2 = board[r][c + 1];
            let candy3 = board[r][c + 2];
            if (candy1.src === candy2.src && candy2.src === candy3.src && !candy1.src.includes("blank")) {
                return true;
            }
        }
    }
    for (let c = 0; c < columns; c++) {
        for (let r = 0; r < rows - 2; r++) {
            let candy1 = board[r][c];
            let candy2 = board[r + 1][c];
            let candy3 = board[r + 2][c];
            if (candy1.src === candy2.src && candy2.src === candy3.src && !candy1.src.includes("blank")) {
                return true;
            }
        }
    }
    return false;
}

function dropAndFillBoard() {
    const fallingTiles = [];
    const tileHeight = board[0][0].offsetHeight || 50;

    for (let c = 0; c < columns; c++) {
        // 1. Collect all non-blank candies in this column with their original row
        let existingCandies = [];
        for (let r = 0; r < rows; r++) {
            if (!board[r][c].src.includes("blank")) {
                existingCandies.push({
                    src: board[r][c].src,
                    fromRow: r
                });
            }
        }

        const missingCount = rows - existingCandies.length;
        if (missingCount === 0) continue; // Column is already full

        // 2. Generate new candies above the top of the board (negative fromRow)
        let newCandies = [];
        for (let i = 0; i < missingCount; i++) {
            newCandies.push({
                src: `./images/${randomCandy()}.png`,
                fromRow: i - missingCount
            });
        }

        // 3. Combine new candies (top) + existing candies (bottom)
        const finalColumn = [...newCandies, ...existingCandies];

        for (let r = 0; r < rows; r++) {
            const tile = board[r][c];
            const item = finalColumn[r];
            const rowsDropped = r - item.fromRow;

            tile.src = item.src;

            if (rowsDropped > 0) {
                // Instantly offset tile upward without transition
                tile.style.transition = "none";
                tile.style.transform = `translateY(${-rowsDropped * tileHeight}px)`;
                fallingTiles.push(tile);
            }
        }
    }

    if (fallingTiles.length === 0) return false;

    // Lock game loop while candies fall
    isAnimating = true;

    // Force browser reflow so the starting translateY is registered
    void document.getElementById("board").offsetHeight;

    // Re-enable CSS transition and slide all tiles to translateY(0)
    fallingTiles.forEach((tile) => {
        tile.style.transition = "";
        tile.style.transform = "translateY(0)";
    });

    // Unlock after the 250ms CSS transition completes
    setTimeout(() => {
        fallingTiles.forEach((tile) => {
            tile.style.transform = "";
        });
        isAnimating = false;
    }, 250);

    return true;
}
