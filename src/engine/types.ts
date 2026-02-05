export type Color = "w" | "b";

export type PieceType = "P" | "N" | "B" | "R" | "Q" | "K";

export interface Piece {
  type: PieceType;
  color: Color;
}

export type Board = (Piece | null)[][]; // 8x8 grid

export interface Position {
  row: number;
  col: number;
}

export interface Move {
  from: Position;
  to: Position;
  promotion?: PieceType;
}

export const BOARD_SIZE = 8;
