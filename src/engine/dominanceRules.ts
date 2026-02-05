import { Piece, PieceType, Color } from './types';

export const PIECE_HIERARCHY: Record<PieceType, number> = {
  'Q': 5,
  'R': 4,
  'B': 3,
  'N': 2,
  'P': 1,
  'K': 0 // King cannot capture friendly pieces (usually), or is special. 
         // Rules say "Standard Chess rules apply except... Friendly Capture".
         // Typically King is not "stronger" in a way that allows convenient friendly capture cannibalism, 
         // but if hierarchy is strictly Q>R>B>N>P, King is not mentioned. 
         // "Piece Power Hierarchy (strongest → weakest): Queen, Rook, Bishop, Knight, Pawn".
         // King is excluded from this list in the prompt. 
         // "A piece may capture a friendly piece only if it is strictly higher in the hierarchy."
         // So King cannot capture friendly pieces, and nothing can capture King (friendly).
};

export function getPieceValue(type: PieceType): number {
  return PIECE_HIERARCHY[type] || 0;
}

export function canFriendlyCapture(attacker: Piece, victim: Piece): boolean {
  if (attacker.color !== victim.color) return false; // Not a friendly capture
  
  // "Strictly higher in the hierarchy"
  // King has value 0, so it can't capture anything friendly.
  // Nothing lists King as captureable friendly-wise in the prompt ("Strong pieces can capture weaker friendly pieces").
  // Safe to assume King is immutable regarding friendly fire.
  
  const attackerVal = getPieceValue(attacker.type);
  const victimVal = getPieceValue(victim.type);
  
  // Pawns cannot capture pawns (explicit rule)
  if (attacker.type === 'P' && victim.type === 'P') return false;

  return attackerVal > victimVal;
}
