/** Seat 0 is BLUE (key A), seat 1 is GOLD (key L). */
export type Seat = 0 | 1
export const other = (s: Seat): Seat => (s === 0 ? 1 : 0)
export const SEAT_NAME = ['BLUE', 'GOLD'] as const
export const SEAT_KEY = ['A', 'L'] as const
