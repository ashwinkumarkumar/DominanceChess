import { serve } from "bun";
import { createInitialBoard, printBoard, getRepetitionCount } from "../engine/board";
import { getLegalMoves, makeMove, isCheck } from "../engine/moveGenerator";
import { getBestMove } from "../engine/bot";
import { Board, Color, Move } from "../engine/types";

let currentBoard: Board = createInitialBoard();
let history: Board[] = [currentBoard];
let currentTurn: Color = 'w';
let gameOver = false;
let winner: string | null = null;

function checkGameOver(board: Board, turn: Color, gameHistory: Board[]) {
    // Check Repetition first
    // Note: 'gameHistory' includes the current 'board' just pushed
    if (getRepetitionCount(gameHistory, board) >= 3) {
        gameOver = true;
        winner = 'Draw (Threefold Repetition)';
        return;
    }

    const moves = getLegalMoves(board, turn);
    if (moves.length === 0) {
        gameOver = true;
        if (isCheck(board, turn)) {
            winner = turn === 'w' ? 'Black' : 'White';
        } else {
            winner = 'Draw (Stalemate)';
        }
    } else {
        gameOver = false;
        winner = null;
    }
}

const server = serve({
  port: 3000,
  async fetch(req) {
    const url = new URL(req.url);

    // Static Files
    if (url.pathname === "/" || url.pathname === "/index.html") {
      return new Response(Bun.file("public/index.html"));
    }
    if (url.pathname === "/styles.css") {
      return new Response(Bun.file("public/styles.css"));
    }
    if (url.pathname === "/app.js") {
      return new Response(Bun.file("public/app.js"));
    }

    // API
    if (url.pathname === "/api/state") {
        return Response.json({ board: currentBoard, history, turn: currentTurn, gameOver, winner });
    }

    if (url.pathname === "/api/reset" && req.method === "POST") {
        currentBoard = createInitialBoard();
        history = [currentBoard];
        currentTurn = 'w';
        gameOver = false;
        winner = null;
        return Response.json({ message: "Game reset" });
    }

    if (url.pathname === "/api/legal-moves" && req.method === "POST") {
        const body = await req.json();
        const { row, col } = body; // Expect { row, col }
        
        // Find moves for this specific piece
        const allMoves = getLegalMoves(currentBoard, currentTurn);
        const pieceMoves = allMoves.filter(m => m.from.row === row && m.from.col === col);
        
        return Response.json({ moves: pieceMoves });
    }

    if (url.pathname === "/api/move" && req.method === "POST") {
        if (gameOver) return Response.json({ error: "Game Over" }, { status: 400 });

        const body = await req.json();
        const move: Move = body.move; // Expect { from: {row, col}, to: {row, col}, promotion? }

        // Validate move
        // We re-generate legal moves to ensure validity
        const legalMoves = getLegalMoves(currentBoard, currentTurn);
        const validMove = legalMoves.find(m => 
            m.from.row === move.from.row && m.from.col === move.from.col &&
            m.to.row === move.to.row && m.to.col === move.to.col
        );

        if (!validMove) {
            return Response.json({ error: "Invalid move" }, { status: 400 });
        }

        currentBoard = makeMove(currentBoard, validMove);
        history.push(currentBoard);
        currentTurn = currentTurn === 'w' ? 'b' : 'w';
        checkGameOver(currentBoard, currentTurn, history);

        return Response.json({ board: currentBoard, history, turn: currentTurn, gameOver, winner });
    }

    if (url.pathname === "/api/bot-move" && req.method === "POST") {
        if (gameOver) return Response.json({ error: "Game Over" }, { status: 400 });

        const bestMove = getBestMove(currentBoard, currentTurn, history, 3);
        if (bestMove) {
            currentBoard = makeMove(currentBoard, bestMove);
            history.push(currentBoard);
            currentTurn = currentTurn === 'w' ? 'b' : 'w';
            checkGameOver(currentBoard, currentTurn, history);
            return Response.json({ board: currentBoard, history, turn: currentTurn, gameOver, winner, move: bestMove });
        } else {
            // Should be covered by checkGameOver, but just in case
            checkGameOver(currentBoard, currentTurn, history);
            return Response.json({ error: "No moves available", gameOver, winner }, { status: 400 });
        }
    }

    return new Response("Not Found", { status: 404 });
  },
});

console.log(`Listening on http://localhost:${server.port}`);
