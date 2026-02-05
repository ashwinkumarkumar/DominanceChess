import { Board, Move, Position, Piece, Color, BOARD_SIZE } from './types';
import { canFriendlyCapture } from './dominanceRules';
import { cloneBoard } from './board';

function isWithinBounds(r: number, c: number): boolean {
  return r >= 0 && r < BOARD_SIZE && c >= 0 && c < BOARD_SIZE;
}

export function getPseudoLegalMoves(board: Board, color: Color): Move[] {
  const moves: Move[] = [];

  for (let r = 0; r < BOARD_SIZE; r++) {
    for (let c = 0; c < BOARD_SIZE; c++) {
      const piece = board[r][c];
      if (piece && piece.color === color) {
        const pieceMoves = generateMovesForPiece(board, piece, { row: r, col: c });
        moves.push(...pieceMoves);
      }
    }
  }

  return moves;
}

function generateMovesForPiece(board: Board, piece: Piece, pos: Position): Move[] {
  const moves: Move[] = [];
  const { row, col } = pos;
  const forward = piece.color === 'w' ? -1 : 1;

  // Helper to add move if valid
  const tryAddMove = (r: number, c: number) => {
    if (!isWithinBounds(r, c)) return;
    const target = board[r][c];
    
    // Empty square: valid move (except pawn diagonal, handled separately)
    if (!target) {
      // Pawns handle non-captures separately. Other pieces can move to empty squares.
      if (piece.type !== 'P') {
        moves.push({ from: pos, to: { row: r, col: c } });
      }
      return; 
    }

    // Occupied square
    if (target.color !== piece.color) {
      // Enemy: standard capture
       moves.push({ from: pos, to: { row: r, col: c } });
    } else {
      // Friendly: check dominance
      if (canFriendlyCapture(piece, target)) {
         moves.push({ from: pos, to: { row: r, col: c } });
      }
    }
  };

  const traverseDirection = (dr: number, dc: number) => {
    let r = row + dr;
    let c = col + dc;
    while (isWithinBounds(r, c)) {
      const target = board[r][c];
      if (!target) {
        moves.push({ from: pos, to: { row: r, col: c } });
      } else {
        // Blocked by piece
        if (target.color !== piece.color) {
          moves.push({ from: pos, to: { row: r, col: c } }); // Capture enemy
        } else {
          // Blocked by friendly
          if (canFriendlyCapture(piece, target)) {
            moves.push({ from: pos, to: { row: r, col: c } }); // Friendly capture
          }
        }
        break; // Cannot go further
      }
      r += dr;
      c += dc;
    }
  };

  switch (piece.type) {
    case 'P':
      // Forward move 1
      if (isWithinBounds(row + forward, col) && !board[row + forward][col]) {
        // Check promotion
        if (row + forward === 0 || row + forward === 7) {
            ['Q', 'R', 'B', 'N'].forEach(p => moves.push({ from: pos, to: { row: row+forward, col }, promotion: p as any }));
        } else {
            moves.push({ from: pos, to: { row: row + forward, col } });
        }
        
        // Forward move 2 (initial)
        const startRow = piece.color === 'w' ? 6 : 1;
        if (row === startRow && isWithinBounds(row + 2 * forward, col) && !board[row + 2 * forward][col]) {
          moves.push({ from: pos, to: { row: row + 2 * forward, col } });
        }
      }
      // Diagonal Captures
      [[forward, -1], [forward, 1]].forEach(([dr, dc]) => {
        const r = row + dr;
        const c = col + dc;
        if (isWithinBounds(r, c)) {
          const target = board[r][c];
          if (target) {
            if (target.color !== piece.color || canFriendlyCapture(piece, target)) {
                // Check promotion
                if (r === 0 || r === 7) {
                    ['Q', 'R', 'B', 'N'].forEach(p => moves.push({ from: pos, to: { row: r, col: c }, promotion: p as any }));
                } else {
                    moves.push({ from: pos, to: { row: r, col: c } });
                }
            }
          }
        }
      });
      break;

    case 'N':
      const knightMoves = [
        [-2, -1], [-2, 1], [-1, -2], [-1, 2],
        [1, -2], [1, 2], [2, -1], [2, 1]
      ];
      knightMoves.forEach(([dr, dc]) => tryAddMove(row + dr, col + dc));
      break;

    case 'B':
      [[-1, -1], [-1, 1], [1, -1], [1, 1]].forEach(([dr, dc]) => traverseDirection(dr, dc));
      break;

    case 'R':
      [[-1, 0], [1, 0], [0, -1], [0, 1]].forEach(([dr, dc]) => traverseDirection(dr, dc));
      break;

    case 'Q':
      [[-1, -1], [-1, 1], [1, -1], [1, 1], [-1, 0], [1, 0], [0, -1], [0, 1]].forEach(([dr, dc]) => traverseDirection(dr, dc));
      break;

    case 'K':
      [[-1, -1], [-1, 1], [1, -1], [1, 1], [-1, 0], [1, 0], [0, -1], [0, 1]].forEach(([dr, dc]) => tryAddMove(row + dr, col + dc));
      break;
  }

  return moves;
}

export function makeMove(board: Board, move: Move): Board {
  const newBoard = cloneBoard(board);
  const { from, to } = move;
  
  const piece = newBoard[from.row][from.col];
  if (!piece) return board; // Should not happen in valid flow

  newBoard[to.row][to.col] = move.promotion ? { type: move.promotion, color: piece.color } : piece;
  newBoard[from.row][from.col] = null;
  
  return newBoard;
}

export function isCheck(board: Board, color: Color): boolean {
    // Find King
    let kingPos: Position | null = null;
    for (let r=0; r<8; r++) {
        for(let c=0; c<8; c++) {
            const p = board[r][c];
            if (p && p.type === 'K' && p.color === color) {
                kingPos = { row: r, col: c };
                break;
            }
        }
        if (kingPos) break;
    }
    
    if (!kingPos) return true; // No king? Lost.

    // Check if any enemy piece attacks kingPos
    const enemyColor = color === 'w' ? 'b' : 'w';
    
    // Minimal optimization: we generate all enemy moves and see if one hits the king. 
    // This handles sliding pieces correctly.
    // NOTE: Friendly capture logic inside `getPseudoLegalMoves` ensures enemies check friendly capture on THEIR turn, 
    // but here we just want to know if they *attack* the square.
    // Standard chess "attack" ignores whether the square is occupied or empty for sliding pieces (until blocked),
    // but `getPseudoLegalMoves` handles this naturally as "capture enemy" (our King).
    
    const enemyMoves = getPseudoLegalMoves(board, enemyColor);
    return enemyMoves.some(m => m.to.row === kingPos!.row && m.to.col === kingPos!.col);
}

export function getLegalMoves(board: Board, color: Color): Move[] {
    const pseudo = getPseudoLegalMoves(board, color);
    const legal = pseudo.filter(move => {
        const nextBoard = makeMove(board, move);
        return !isCheck(nextBoard, color);
    });
    return legal;
}
