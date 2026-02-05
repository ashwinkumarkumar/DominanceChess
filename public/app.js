const PIECES = {
    w: { 'P': '♟', 'N': '♞', 'B': '♝', 'R': '♜', 'Q': '♛', 'K': '♚' },
    b: { 'P': '♟', 'N': '♞', 'B': '♝', 'R': '♜', 'Q': '♛', 'K': '♚' }
};

const boardEl = document.getElementById('chessboard');
const statusEl = document.getElementById('status');
const btnPrev = document.getElementById('btn-prev');
const btnNext = document.getElementById('btn-next');
const moveCountEl = document.getElementById('move-count');
const btnBot = document.getElementById('btn-bot');
const btnReset = document.getElementById('btn-reset');
const btnBotVsBot = document.getElementById('btn-bot-vs-bot');

let gameState = {
    board: [],
    history: [],
    turn: 'w',
    gameOver: false,
    winner: null
};

let currentViewIndex = -1; // -1 means latest


let selectedSquare = null;
let legalMoves = [];

async function fetchState() {
    const res = await fetch('/api/state');
    const data = await res.json();
    gameState = data;
    currentViewIndex = gameState.history ? gameState.history.length - 1 : 0;
    render();
}

async function fetchLegalMoves(row, col) {
    const res = await fetch('/api/legal-moves', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ row, col })
    });
    const data = await res.json();
    return data.moves || [];
}

async function makeMove(move) {
    const res = await fetch('/api/move', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ move })
    });
    if (res.ok) {
        const data = await res.json();
        gameState = data;
        selectedSquare = null;
        legalMoves = [];
        currentViewIndex = gameState.history.length - 1;
        render();
        if (!gameState.gameOver) {
            makeBotMove();
        }
    } else {
        alert("Invalid Move");
    }
}

async function makeBotMove() {
    const res = await fetch('/api/bot-move', { method: 'POST' });
    if (res.ok) {
        const data = await res.json();
        gameState = data;
        currentViewIndex = gameState.history.length - 1;
        render();
    } else {
        alert("Bot failed or game over");
    }
}

async function resetGame() {
    await fetch('/api/reset', { method: 'POST' });
    selectedSquare = null;
    legalMoves = [];
    fetchState();
}

function render() {
    boardEl.innerHTML = '';
    
    // Determine which board to show
    let displayBoard = gameState.board;
    let isLatest = true;
    
    if (gameState.history && currentViewIndex >= 0 && currentViewIndex < gameState.history.length) {
        displayBoard = gameState.history[currentViewIndex];
        isLatest = currentViewIndex === gameState.history.length - 1;
    }

    // Update controls
    moveCountEl.textContent = `${currentViewIndex + 1}/${gameState.history ? gameState.history.length : 1}`;
    btnPrev.disabled = currentViewIndex <= 0;
    btnNext.disabled = !gameState.history || currentViewIndex >= gameState.history.length - 1;

    // Status
    if (gameState.gameOver && isLatest) {
        statusEl.textContent = `Game Over! ${gameState.winner ? gameState.winner + ' wins!' : 'Draw'}`;
        statusEl.style.color = 'red';
    } else {
        statusEl.textContent = `Turn: ${gameState.turn === 'w' ? 'White' : 'Black'}`;
        statusEl.style.color = '#e0e0e0';
    }

    displayBoard.forEach((row, rIndex) => {
        row.forEach((piece, cIndex) => {
            const square = document.createElement('div');
            square.className = `square ${(rIndex + cIndex) % 2 === 0 ? 'light' : 'dark'}`;
            square.dataset.row = rIndex;
            square.dataset.col = cIndex;

            // Highlight selected
            if (selectedSquare && selectedSquare.row === rIndex && selectedSquare.col === cIndex && isLatest) {
                square.classList.add('selected');
            }

            // Highlight legal moves
            const move = legalMoves.find(m => m.to.row === rIndex && m.to.col === cIndex);
            if (move) {
                square.classList.add('valid-move');
                // Check capture type
                const targetPiece = displayBoard[rIndex][cIndex];
                if (targetPiece) {
                    if (targetPiece.color !== gameState.turn) {
                        square.classList.add('capture-move');
                    } else {
                        square.classList.add('friendly-capture');
                    }
                }
            }

            // Render Piece
            if (piece) {
                const pDiv = document.createElement('div');
                pDiv.className = 'piece';
                pDiv.textContent = PIECES[piece.color][piece.type];
                // Color correction for dark theme if needed, but standard unicode is B&W.
                // We might want to force colors via CSS if unicode allows or just use font color.
                // Light square + White Piece (Outline) -> Black text? 
                // Dark square + White Piece -> White text.
                // Actually unicode pieces are solid.
                // ♔ is white outline, ♚ is black solid.
                // On a dark board, black pieces might be hard to see.
                // Let's force colors.
                pDiv.style.color = piece.color === 'w' ? '#fff' : '#000';
                // High contrast styling
                if (piece.color === 'w') {
                    pDiv.style.color = '#fff';
                    // Strong black shadow for white pieces to pop
                    pDiv.style.textShadow = '0 0 2px #000, 0 0 4px #000';
                } else {
                    pDiv.style.color = '#000';
                    // White glow for black pieces (dark squares)
                    pDiv.style.textShadow = '0 0 2px #fff';
                }
                square.appendChild(pDiv);
            }

            if (isLatest) {
                square.addEventListener('click', () => handleSquareClick(rIndex, cIndex));
            } else {
                square.style.cursor = 'default';
            }
            boardEl.appendChild(square);
        });
    });
}

function handleSquareClick(row, col) {
    if (gameState.gameOver) return;

    const clickedPiece = gameState.board[row][col];
    const isMyPiece = clickedPiece && clickedPiece.color === gameState.turn;

    // Move to square?
    const move = legalMoves.find(m => m.to.row === row && m.to.col === col);
    if (move) {
        makeMove(move);
        return;
    }

    // Select piece
    if (isMyPiece) {
        // Optimistic UI update could happen here, but we fetch from server
        selectedSquare = { row, col };
        fetchLegalMoves(row, col).then(moves => {
            legalMoves = moves;
            render();
        });
    } else {
        // Deselect
        selectedSquare = null;
        legalMoves = [];
        render();
    }
}

btnPrev.addEventListener('click', () => {
    if (currentViewIndex > 0) {
        currentViewIndex--;
        render();
    }
});

btnNext.addEventListener('click', () => {
    if (gameState.history && currentViewIndex < gameState.history.length - 1) {
        currentViewIndex++;
        render();
    }
});

btnBot.addEventListener('click', makeBotMove);
btnReset.addEventListener('click', resetGame);

let isAutoPlaying = false;

async function playBotVsBot() {
    if (isAutoPlaying) return; // Prevent multiple clicks
    
    isAutoPlaying = true;
    if (gameState.gameOver) await resetGame();
    
    let moveLimit = 100;
    while (!gameState.gameOver && moveLimit-- > 0 && isAutoPlaying) {
        // Wait a bit to visualize
        await new Promise(r => setTimeout(r, 500));
        if (!isAutoPlaying) break; // Check again after wait
        await makeBotMove();
    }
    isAutoPlaying = false;
}

btnBotVsBot.addEventListener('click', playBotVsBot);

// Update reset to stop auto play
const originalResetGame = resetGame;
resetGame = async function() {
    isAutoPlaying = false; // Stop any running bot loop
    await originalResetGame();
};

// Init
fetchState();
