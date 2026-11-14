import { useState } from 'react';
import { Search, ArrowUpRight, Plus, BookOpen, SlidersHorizontal } from 'lucide-react';
import { recommendations, type Recommendation } from '../recommendations/library';
import { QuickAdd } from './QuickAdd';
import { Modal, External } from './components';
import { useSteward } from './context';
export function Discover() {
  const { data } = useSteward();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All');
  const [selected, setSelected] = useState<Recommendation>();
  const [accept, setAccept] = useState<Recommendation>();
  const filtered = recommendations.filter(
    (r) =>
      (category === 'All' || r.category === category) &&
      `${r.title} ${r.description} ${r.category}`.toLowerCase().includes(query.toLowerCase()),
  );
  return (
    <>
      <div className="page-title">
        <div>
          <span className="eyebrow">A LITTLE HELP ALONG THE WAY</span>
          <h1>Good things to consider.</h1>
          <p>Thoughtful suggestions. Yours to take or leave.</p>
        </div>
        <BookOpen size={28} strokeWidth={1} />
      </div>
      <div className="discover-intro">
        <div className="leaf-art" aria-hidden="true">
          ❧
        </div>
        <div>
          <span className="eyebrow">CARE STARTS SMALL</span>
          <h2>Small acts. Lasting care.</h2>
          <p>A few practical ways to care for your home, your people, and yourself.</p>
        </div>
      </div>
      <label className="search-box">
        <Search size={18} />
        <input
          type="search"
          aria-label="Search recommendations"
          placeholder="What would you like to care for?"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </label>
      <div className="filter-pills">
        {['All', 'Home', 'Vehicles', 'Pets', 'Family', 'Marriage', 'Personal', 'Prayer'].map(
          (c) => (
            <button
              key={c}
              className={c === category ? 'selected' : ''}
              onClick={() => setCategory(c)}
            >
              {c}
            </button>
          ),
        )}
      </div>
      <div className="recommendations-grid">
        {filtered.map((r, i) => (
          <button className="recommendation" key={r.id} onClick={() => setSelected(r)}>
            <div className={`recommendation-top art-${i % 4}`}>
              <span>
                {
                  (
                    {
                      Home: '⌂',
                      Vehicles: '↗',
                      Pets: '♡',
                      Family: '☀',
                      Marriage: '❦',
                      Prayer: '✧',
                      Personal: '◈',
                    } as Record<string, string>
                  )[r.category]
                }
              </span>
              <small>{r.category}</small>
            </div>
            <div className="recommendation-copy">
              <span className="eyebrow">{r.frequency}</span>
              <h3>{r.title}</h3>
              <p>{r.description}</p>
              <span className="read-more">
                Consider this <ArrowUpRight size={16} />
              </span>
            </div>
          </button>
        ))}
      </div>
      {!filtered.length && <p className="muted">No suggestions match that search.</p>}
      <div className="library-note">
        <SlidersHorizontal size={16} />
        <p>
          Curated and available offline. Nothing becomes a task until you choose it. Always follow
          your manufacturer’s instructions.
        </p>
      </div>
      {selected && (
        <Modal title={selected.title} onClose={() => setSelected(undefined)}>
          <div className="stack">
            <span className="eyebrow">
              {selected.category} · {selected.frequency}
            </span>
            <p>{selected.description}</p>
            <h3>Why it may help</h3>
            <p>{selected.reason}</p>
            <h3>What to keep in mind</h3>
            <p>{selected.conditions}</p>
            <p className="small muted">
              Source: {selected.source}
              <br />
              Reviewed {selected.reviewedAt}
            </p>
            {selected.url && <External href={selected.url}>Read the source</External>}
            <button
              className="primary"
              onClick={() => {
                setAccept(selected);
                setSelected(undefined);
              }}
            >
              <Plus size={17} /> Make it my own
            </button>
            <small>You’ll review the task and schedule before saving.</small>
          </div>
        </Modal>
      )}
      {accept && (
        <QuickAdd
          initialTitle={accept.title}
          initialCategory={data.categories.find((c) => c.name.startsWith(accept.category))?.id}
          onClose={() => setAccept(undefined)}
        />
      )}
    </>
  );
}
