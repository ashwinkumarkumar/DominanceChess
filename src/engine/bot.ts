import { Board, Move, Color, PieceType } from './types';
import { getLegalMoves, makeMove, isCheck } from './moveGenerator';
import { getPieceValue } from './dominanceRules';
import { getRepetitionCount } from './board';

const PIECE_VALUES: Record<PieceType, number> = {
  'P': 100,
  'N': 320,
  'B': 330,
  'R': 500,
  'Q': 900,
  'K': 20000
};

// Piece-Square Tables (Simple versions favoring center and advancement)
// Defined from White's perspective (Row 0 = Top/Black side, Row 7 = Bottom/White side)
// But to make it standard-like: usually tables are 64 values. 
// We will define them as 8x8 arrays matching the board[r][c] structure for White, 
// meaning row 0 is "far away" (promotion for pawns) and row 7 is "home".

const PST: Record<PieceType, number[][]> = {
  'P': [
    [0,  0,  0,  0,  0,  0,  0,  0],
    [50, 50, 50, 50, 50, 50, 50, 50],
    [10, 10, 20, 30, 30, 20, 10, 10],
    [5,  5, 10, 25, 25, 10,  5,  5],
    [0,  0,  0, 20, 20,  0,  0,  0],
    [5, -5,-10,  0,  0,-10, -5,  5],
    [5, 10, 10,-20,-20, 10, 10,  5],
    [0,  0,  0,  0,  0,  0,  0,  0]
  ],
  'N': [
    [-50,-40,-30,-30,-30,-30,-40,-50],
    [-40,-20,  0,  0,  0,  0,-20,-40],
    [-30,  0, 10, 15, 15, 10,  0,-30],
    [-30,  5, 15, 20, 20, 15,  5,-30],
    [-30,  0, 15, 20, 20, 15,  0,-30],
    [-30,  5, 10, 15, 15, 10,  5,-30],
    [-40,-20,  0,  5,  5,  0,-20,-40],
    [-50,-40,-30,-30,-30,-30,-40,-50]
  ],
  'B': [
    [-20,-10,-10,-10,-10,-10,-10,-20],
    [-10,  0,  0,  0,  0,  0,  0,-10],
    [-10,  0,  5, 10, 10,  5,  0,-10],
    [-10,  5,  5, 10, 10,  5,  5,-10],
    [-10,  0, 10, 10, 10, 10,  0,-10],
    [-10, 10, 10, 10, 10, 10, 10,-10],
    [-10,  5,  0,  0,  0,  0,  5,-10],
    [-20,-10,-10,-10,-10,-10,-10,-20]
  ],
  'R': [
    [0,  0,  0,  0,  0,  0,  0,  0],
    [5, 10, 10, 10, 10, 10, 10,  5],
    [-5,  0,  0,  0,  0,  0,  0, -5],
    [-5,  0,  0,  0,  0,  0,  0, -5],
    [-5,  0,  0,  0,  0,  0,  0, -5],
    [-5,  0,  0,  0,  0,  0,  0, -5],
    [-5,  0,  0,  0,  0,  0,  0, -5],
    [0,  0,  0,  5,  5,  0,  0,  0]
  ],
  'Q': [
    [-20,-10,-10, -5, -5,-10,-10,-20],
    [-10,  0,  0,  0,  0,  0,  0,-10],
    [-10,  0,  5,  5,  5,  5,  0,-10],
    [ -5,  0,  5,  5,  5,  5,  0, -5],
    [  0,  0,  5,  5,  5,  5,  0, -5],
    [-10,  5,  5,  5,  5,  5,  0,-10],
    [-10,  0,  5,  0,  0,  0,  0,-10],
    [-20,-10,-10, -5, -5,-10,-10,-20]
  ],
  'K': [
    [-30,-40,-40,-50,-50,-40,-40,-30],
    [-30,-40,-40,-50,-50,-40,-40,-30],
    [-30,-40,-40,-50,-50,-40,-40,-30],
    [-30,-40,-40,-50,-50,-40,-40,-30],
    [-20,-30,-30,-40,-40,-30,-30,-20],
    [-10,-20,-20,-20,-20,-20,-20,-10],
    [ 20, 20,  0,  0,  0,  0, 20, 20],
    [ 20, 30, 10,  0,  0, 10, 30, 20]
  ]
};

function evaluateBoard(board: Board, color: Color): number {
  let score = 0;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (p) {
        const material = PIECE_VALUES[p.type];
        
        // Positional score
        // If white, use r, c directly.
        // If black, mirror r (7-r) to access the table correctly from black's perspective.
        let positional = 0;
        if (p.color === 'w') {
             positional = PST[p.type][r][c];
        } else {
             positional = PST[p.type][7-r][c];
        }

        if (p.color === color) {
          score += (material + positional);
        } else {
          score -= (material + positional);
        }
      }
    }
  }
  return score;
}

export function getBestMove(board: Board, color: Color, history: Board[] = [], depth: number = 2): Move | null {
  let bestMove: Move | null = null;
  let bestValue = -Infinity;
  const alpha = -Infinity;
  const beta = Infinity;

  const moves = getLegalMoves(board, color);
  
  // Sort moves to improve alpha-beta (captures first)
  // Simple heuristic: capture move has target piece
  moves.sort((a, b) => {
      const targetA = board[a.to.row][a.to.col];
      const targetB = board[b.to.row][b.to.col];
      const valA = targetA ? PIECE_VALUES[targetA.type] : 0;
      const valB = targetB ? PIECE_VALUES[targetB.type] : 0;
      return valB - valA;
  });

  if (moves.length === 0) return null; // Checkmate or Stalemate handled outside or just return null

  let bestMoves: Move[] = [];

  for (const move of moves) {
    const nextBoard = makeMove(board, move);
    
    // Check for repetition
    // If nextBoard + history causes 3-fold repetition
    let value: number;
    if (getRepetitionCount(history, nextBoard) >= 2) {
         // Already appeared 2 times (or more? should be < 3 if valid). 
         // If it's already there 2 times, this creates the 3rd.
         // Treat as Draw with Contempt.
         // We penalize the draw slightly (-50) to prefer playing on in equal positions.
         // But if we are losing badly (e.g. -500), -50 is better, so we accepts the draw.
         value = -50;
    } else {
        value = minimax(nextBoard, depth - 1, alpha, beta, false, color);
    }

    if (value > bestValue) {
      bestValue = value;
      bestMoves = [move];
    } else if (value === bestValue) {
      bestMoves.push(move);
    }
  }

  if (bestMoves.length === 0) return null;
  return bestMoves[Math.floor(Math.random() * bestMoves.length)];
}

function minimax(board: Board, depth: number, alpha: number, beta: number, isMaximizing: boolean, myColor: Color): number {
  if (depth === 0) {
    return evaluateBoard(board, myColor);
  }

  const moves = getLegalMoves(board, isMaximizing ? myColor : (myColor === 'w' ? 'b' : 'w'));

  if (moves.length === 0) {
    if (isCheck(board, isMaximizing ? myColor : (myColor === 'w' ? 'b' : 'w'))) {
      return isMaximizing ? -Infinity : Infinity; // I am checkmated vs Enemy is checkmated
    }
    return 0; // Stalemate
  }

  if (isMaximizing) {
    let maxEval = -Infinity;
    for (const move of moves) {
      const nextBoard = makeMove(board, move);
      const evalVal = minimax(nextBoard, depth - 1, alpha, beta, false, myColor);
      maxEval = Math.max(maxEval, evalVal);
      alpha = Math.max(alpha, evalVal);
      if (beta <= alpha) break;
    }
    return maxEval;
  } else {
    let minEval = Infinity;
    for (const move of moves) {
      const nextBoard = makeMove(board, move);
      const evalVal = minimax(nextBoard, depth - 1, alpha, beta, true, myColor);
      minEval = Math.min(minEval, evalVal);
      beta = Math.min(beta, evalVal);
      if (beta <= alpha) break;
    }
    return minEval;
  }
}
