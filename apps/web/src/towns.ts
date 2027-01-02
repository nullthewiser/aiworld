// Which town is shown on this device: the standard one, one shipped with the game, or one the player loaded.
import { townFile, type TownFile } from '@creature/domain';

const KEY = 'aiworld.town';

/** Towns shipped with the game, checked the same way as one a player loads. */
export const readyTowns = ['square', 'garden', 'harbour'];

/** Anything wrong with a saved town means the standard one. */
export function chosenTown(): TownFile | undefined {
  try {
    const saved = localStorage.getItem(KEY);
    return saved ? townFile(JSON.parse(saved)) : undefined;
  } catch {
    return undefined;
  }
}

/** Keeps a town that has been checked, and draws it. */
export function showTown(town: TownFile | undefined): void {
  if (town) localStorage.setItem(KEY, JSON.stringify(town));
  else localStorage.removeItem(KEY);
  location.reload();
}

/** A town someone shared as text, if it is one the game can draw. */
export function sharedTown(text: string): TownFile | undefined {
  try {
    return townFile(JSON.parse(text));
  } catch {
    return undefined;
  }
}

export async function visitTown(id: string): Promise<void> {
  const file = await (await fetch(`${import.meta.env.BASE_URL}towns/${id}.json`)).json() as object;
  showTown(townFile(file));
}
