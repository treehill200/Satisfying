import { useMemo, useState } from 'react';
import { TOYS, CATEGORY_LABELS } from '../../data/toys';
import type { ToyCategory } from '../../types';
import { useApp } from '../../stores/appStore';
import ToyCard from '../ToyCard/ToyCard';
import { hashString } from '../../engines/utils';

type Filter = 'all' | ToyCategory | 'calm-energy' | 'chaotic-energy' | 'favorites' | 'recent';
type Sort = 'name' | 'most-played' | 'recently-played' | 'calmness' | 'random';

const FILTERS: { id: Filter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'calm-energy', label: 'Calm' },
  { id: 'cleaning', label: 'Cleaning' },
  { id: 'organizing', label: 'Organizing' },
  { id: 'drawing', label: 'Drawing' },
  { id: 'physics', label: 'Physics' },
  { id: 'particles', label: 'Particles' },
  { id: 'tactile', label: 'Tactile' },
  { id: 'fluids', label: 'Fluids' },
  { id: 'cutting', label: 'Cutting' },
  { id: 'mechanical', label: 'Mechanical' },
  { id: 'nature', label: 'Nature' },
  { id: 'chaotic-energy', label: 'Chaotic' },
  { id: 'favorites', label: '❤️ Favorites' },
  { id: 'recent', label: '🕐 Recent' },
];

const ENERGY_ORDER = { calm: 0, focused: 1, playful: 2, chaotic: 3 };

export default function Library() {
  const app = useApp();
  const [filter, setFilter] = useState<Filter>('all');
  const [sort, setSort] = useState<Sort>('name');
  const [query, setQuery] = useState('');
  const [randomSeed, setRandomSeed] = useState(1);

  const toys = useMemo(() => {
    let list = [...TOYS];
    if (app.calmMode) list = list.filter((t) => t.energy === 'calm' || t.energy === 'focused');
    if (filter === 'favorites') list = list.filter((t) => app.favorites.includes(t.id));
    else if (filter === 'recent') list = list.filter((t) => app.recents.includes(t.id));
    else if (filter === 'calm-energy') list = list.filter((t) => t.energy === 'calm');
    else if (filter === 'chaotic-energy') list = list.filter((t) => t.energy === 'chaotic' || t.energy === 'playful');
    else if (filter !== 'all') list = list.filter((t) => t.category === filter);

    const q = query.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (t) =>
          t.name.toLowerCase().includes(q) ||
          t.description.toLowerCase().includes(q) ||
          CATEGORY_LABELS[t.category].toLowerCase().includes(q) ||
          t.energy.includes(q)
      );
    }

    switch (sort) {
      case 'name':
        list.sort((a, b) => a.name.localeCompare(b.name));
        break;
      case 'most-played':
        list.sort((a, b) => (app.playCounts[b.id] ?? 0) - (app.playCounts[a.id] ?? 0));
        break;
      case 'recently-played':
        list.sort((a, b) => {
          const ia = app.recents.indexOf(a.id);
          const ib = app.recents.indexOf(b.id);
          return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
        });
        break;
      case 'calmness':
        list.sort((a, b) => ENERGY_ORDER[a.energy] - ENERGY_ORDER[b.energy]);
        break;
      case 'random':
        list.sort((a, b) => hashString(a.id + randomSeed) - hashString(b.id + randomSeed));
        break;
    }
    return list;
  }, [filter, sort, query, randomSeed, app]);

  return (
    <main className="section">
      <div className="library-controls">
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
          <div className="search-bar" style={{ flex: 1 }}>
            <span aria-hidden>🔍</span>
            <input
              type="search"
              placeholder="Search 100 toys…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Search toys"
            />
          </div>
          <select
            className="sort-select"
            value={sort}
            onChange={(e) => {
              const v = e.target.value as Sort;
              setSort(v);
              if (v === 'random') setRandomSeed(Math.floor(Math.random() * 1e6));
            }}
            aria-label="Sort toys"
          >
            <option value="name">Sort: Name</option>
            <option value="most-played">Sort: Most played</option>
            <option value="recently-played">Sort: Recently played</option>
            <option value="calmness">Sort: Calmness</option>
            <option value="random">Sort: Random</option>
          </select>
        </div>
        <div className="filter-row" role="tablist" aria-label="Toy categories">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              role="tab"
              aria-selected={filter === f.id}
              className={`chip ${filter === f.id ? 'active' : ''}`}
              onClick={() => setFilter(f.id)}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {toys.length === 0 ? (
        <p style={{ color: 'var(--text-soft)', textAlign: 'center', padding: 60 }}>
          Nothing here yet — try a different search or filter.
        </p>
      ) : (
        <div className="toy-grid">
          {toys.map((toy) => (
            <ToyCard key={toy.id} toy={toy} />
          ))}
        </div>
      )}
    </main>
  );
}
