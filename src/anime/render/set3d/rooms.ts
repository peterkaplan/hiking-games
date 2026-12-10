import type { SetCtx } from "../town";

/**
 * The 3D versions of the sets backgrounds.ts paints in screen space (the
 * doors, the god's white space, the rooms of the other series), built in
 * metres with town.ts's primitives so the port captures them as it captures
 * the street sets.
 */

type Room = (ctx: SetCtx, fx: string[], p: number) => void;

const ROOMS: Record<string, Room> = {};

export const isRoom = (location: string) => location in ROOMS;

export const buildRoom = (ctx: SetCtx, location: string, fx: string[], p: number) => {
  ROOMS[location]?.(ctx, fx, p);
};
