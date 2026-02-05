import { Board, Piece, PieceType, Color, BOARD_SIZE } from './types';

export function createInitialBoard(): Board {
  const board: Board = Array(BOARD_SIZE).fill(null).map(() => Array(BOARD_SIZE).fill(null));

  const setupRow = (row: number, color: Color, pieces: PieceType[]) => {
    pieces.forEach((type, col) => {
      board[row][col] = { type, color };
    });
  };

  const backRow: PieceType[] = ['R', 'N', 'B', 'Q', 'K', 'B', 'N', 'R'];
  const pawnRow: PieceType[] = Array(8).fill('P');

  setupRow(0, 'b', backRow);
  setupRow(1, 'b', pawnRow);
  setupRow(6, 'w', pawnRow);
  setupRow(7, 'w', backRow);

  return board;
}

export function cloneBoard(board: Board): Board {
  return board.map(row => row.map(piece => piece ? { ...piece } : null));
}

export function printBoard(board: Board): string {
    return board.map(row => 
        row.map(p => p ? (p.color === 'w' ? p.type.toUpperCase() : p.type.toLowerCase()) : '.').join(' ')
    ).join('\n');
}

export function boardsEqual(b1: Board, b2: Board): boolean {
    if (b1.length !== 8 || b2.length !== 8) return false;
    for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
            const p1 = b1[r][c];
            const p2 = b2[r][c];
            if (!p1 && !p2) continue;
            if (!p1 || !p2) return false;
            if (p1.type !== p2.type || p1.color !== p2.color) return false;
        }
    }
    return true;
}

export function getRepetitionCount(history: Board[], board: Board): number {
    let count = 0;
    for (const historicBoard of history) {
        if (boardsEqual(historicBoard, board)) {
            count++;
        }
    }
    return count;
}
