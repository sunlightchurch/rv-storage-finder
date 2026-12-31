import { filterGroups, stateSlug, type FilterPage } from './data';

export interface StorageStateNode {
  slug: string;
  name: string;
  code: string;
  pages: FilterPage[];
}

export interface StorageTypeNode {
  id: string;
  label: string;
  states: StorageStateNode[];
}

export interface StorageTypeGroup {
  label: string;
  items: StorageTypeNode[];
}

const typeGroups: { label: string; ids: string[] }[] = [
  { label: 'Cover', ids: ['covered-rv', 'enclosed-rv', 'outdoor-rv'] },
  { label: 'Boat', ids: ['boat', 'covered-boat', 'boat-power'] },
  { label: 'Power, dump, and wash', ids: ['rv-power', 'rv-dump', 'wash'] },
  { label: 'Access and security', ids: ['access-24h', 'gated', 'cameras'] },
  { label: 'Price and term', ids: ['prices', 'short-term'] },
];

export const storageAlso = [
  { href: '/boat-storage/', label: 'Boat storage by state' },
  { href: '/guides/covered-vs-uncovered-vs-indoor/', label: 'Covered vs indoor vs outdoor' },
  { href: '/costs/', label: 'Cheapest posted RV storage prices' },
] as const;

export function storageTypeNodes(): StorageTypeNode[] {
  return filterGroups().map((group) => {
    const byState = new Map<string, StorageStateNode>();
    for (const page of group.pages) {
      const slug = stateSlug(page.city.state);
      let bucket = byState.get(slug);
      if (!bucket) {
        bucket = { slug, name: page.city.state, code: page.city.state_code, pages: [] };
        byState.set(slug, bucket);
      }
      bucket.pages.push(page);
    }
    const states = [...byState.values()].sort((a, b) => a.name.localeCompare(b.name));
    for (const state of states) {
      state.pages.sort((a, b) => a.city.city.localeCompare(b.city.city));
    }
    return { id: group.filter.id, label: group.filter.label, states };
  });
}

export function groupStorageTypes(): StorageTypeGroup[] {
  const nodes = storageTypeNodes();
  const byId = new Map(nodes.map((node) => [node.id, node]));
  const used = new Set<string>();
  const groups = typeGroups
    .map((group) => {
      const items = group.ids.flatMap((id) => {
        const node = byId.get(id);
        if (!node) return [];
        used.add(id);
        return [node];
      });
      return { label: group.label, items };
    })
    .filter((group) => group.items.length > 0);
  const rest = nodes.filter((node) => !used.has(node.id));
  if (rest.length) groups.push({ label: 'More', items: rest });
  return groups;
}

export function storageMenuPayload() {
  return {
    types: storageTypeNodes().map((node) => ({
      id: node.id,
      label: node.label,
      states: node.states.map((state) => ({
        slug: state.slug,
        name: state.name,
        pages: state.pages.map((page) => ({
          city: page.city.city,
          path: page.path,
          count: page.matches.length,
        })),
      })),
    })),
  };
}
