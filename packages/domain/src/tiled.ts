// Towns as maps for the Tiled editor (mapeditor.org): one tile is one step, the middle of the map is the middle
// of the town, and everything is a point object of type "place" or "prop".
import { RuleError } from './pet.ts';
import { townFile, type TownFile } from './townfile.ts';

const TILE = 32;
const SIZE = 30;

interface Property { name: string; type: string; value: unknown }
interface TiledObject { name?: unknown; type?: unknown; class?: unknown; x?: unknown; y?: unknown; properties?: Property[] }
interface Layer { type?: unknown; objects?: TiledObject[] }

const extras = (o: TiledObject): Record<string, unknown> => {
  const found: Record<string, unknown> = {};
  for (const p of o.properties ?? []) found[p.name] = p.value;
  return found;
};
const step = (pixels: unknown, tile: unknown, tiles: unknown) => Number(pixels) / Number(tile) - Number(tiles) / 2;

export function fromTiled(input: unknown): TownFile {
  const map = (input ?? {}) as { width?: unknown; height?: unknown; tilewidth?: unknown; tileheight?: unknown; layers?: Layer[]; properties?: Property[] };
  if (!Array.isArray(map.layers)) throw new RuleError('this is not a Tiled map');
  const objects: TiledObject[] = [];
  for (const l of map.layers) if (l.type === 'objectgroup') objects.push(...(l.objects ?? []));
  const entry = (o: TiledObject) => ({ ...extras(o), x: step(o.x, map.tilewidth, map.width), z: step(o.y, map.tileheight, map.height) });
  // Tiled 1.9 called the type "class".
  const of = (kind: string) => objects.filter((o) => [o.type, o.class].includes(kind));
  return townFile({
    ...extras(map),
    places: of('place').map((o) => ({ ...entry(o), name: o.name })),
    scenery: of('prop').map((o) => ({ ...entry(o), model: o.name })),
  });
}

const properties = (values: Record<string, unknown>): Property[] =>
  Object.entries(values).filter(([, v]) => v !== undefined).map(([name, value]) => ({ name, type: typeof value === 'number' ? 'float' : 'string', value }));

export function toTiled(town: TownFile): object {
  const point = (id: number, type: string, name: string, { x, z, ...values }: { x: number; z: number }) => ({
    id, name, type, point: true, visible: true, width: 0, height: 0, rotation: 0,
    x: (x + SIZE / 2) * TILE, y: (z + SIZE / 2) * TILE, properties: properties(values),
  });
  const places = town.places.map(({ name, ...rest }, i) => point(i + 1, 'place', name, rest));
  const props = town.scenery.map(({ model, ...rest }, i) => point(places.length + i + 1, 'prop', model, rest));
  const objects = [...places, ...props];
  return {
    type: 'map', version: '1.10', orientation: 'orthogonal', renderorder: 'right-down', infinite: false,
    width: SIZE, height: SIZE, tilewidth: TILE, tileheight: TILE, tilesets: [], nextlayerid: 2, nextobjectid: objects.length + 1,
    properties: properties({ ground: town.ground }),
    layers: [{ id: 1, name: 'town', type: 'objectgroup', draworder: 'topdown', visible: true, opacity: 1, x: 0, y: 0, objects }],
  };
}
