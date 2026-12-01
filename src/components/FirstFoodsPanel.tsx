import { useState } from 'react';
import { FIRST_FOODS, TOP_9_ALLERGENS } from '../data/firstFoodsData';
import type { BabyProfile, FoodLogStatus } from '../types';

interface FirstFoodsPanelProps {
  baby: BabyProfile;
  triedFoods: Record<string, FoodLogStatus>;
  onToggleFood: (foodId: string) => void;
  onToggleReaction: (foodId: string) => void;
  onAskAI: (prompt: string) => void;
}

type FoodFilter = 'all' | 'iron' | 'allergens' | 'untried';

export function FirstFoodsPanel({
  baby,
  triedFoods,
  onToggleFood,
  onToggleReaction,
  onAskAI
}: FirstFoodsPanelProps) {
  const [filter, setFilter] = useState<FoodFilter>('all');

  const triedCount = FIRST_FOODS.filter(f => triedFoods[f.id]?.tried).length;
  const allergenFoods = FIRST_FOODS.filter(f => Boolean(f.allergen));
  const triedAllergens = new Set(
    allergenFoods.filter(f => triedFoods[f.id]?.tried && f.allergen).map(f => f.allergen as string)
  );

  const visible = FIRST_FOODS.filter(f => {
    if (filter === 'iron') return f.ironRich;
    if (filter === 'allergens') return Boolean(f.allergen);
    if (filter === 'untried') return !triedFoods[f.id]?.tried;
    return true;
  });

  const show9mGuide = baby.months >= 9;

  return (
    <div className="stack-md">
      {/* Progress & Top-9 Allergen Coverage Header */}
      <section className="card card-pad stack-md">
        <div className="row-between" style={{ alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, flex: 1, minWidth: 220 }}>
            <img
              src={`${import.meta.env.BASE_URL}illustrations/feeding-cozy.jpg`}
              alt="Watercolor ceramic baby bowl with avocado and berries"
              className="nursery-art"
            />
            <div>
              <h2 className="card-title">{baby.name}'s First Foods &amp; Allergens</h2>
              <p className="muted">
                Gentle iron-rich tastes &amp; early allergen introductions around 6 months (no honey under age 1).
              </p>
            </div>
          </div>
          <span className="badge badge-solids tabular">
            {triedCount} / {FIRST_FOODS.length} tried
          </span>
        </div>

        <div className="progress-track">
          <div className="progress-fill" style={{ width: `${Math.round((triedCount / FIRST_FOODS.length) * 100)}%` }} />
        </div>

        <div className="stack-sm">
          <div className="row-between">
            <strong style={{ fontSize: 12.5 }}>Top-9 Allergen Exposure ({triedAllergens.size} / 9)</strong>
            <button
              type="button"
              className="btn-link"
              onClick={() => onAskAI(`How should we safely introduce top allergens to ${baby.name}?`)}
            >
              Ask AI about allergens
            </button>
          </div>
          <div className="row-wrap">
            {TOP_9_ALLERGENS.map(a => {
              const exposed = triedAllergens.has(a);
              return (
                <span key={a} className={`badge ${exposed ? 'badge-success' : ''}`}>
                  {exposed ? '✓ ' : ''}
                  {a}
                </span>
              );
            })}
          </div>
        </div>
      </section>

      {/* Filter Bar + Food Cards */}
      <section className="card">
        <div className="card-header">
          <div className="row-wrap">
            {(
              [
                ['all', 'All Foods'],
                ['iron', 'Iron-Rich'],
                ['allergens', 'Top-9 Allergens'],
                ['untried', 'Untried']
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                className={`cue-pill ${filter === id ? 'active' : ''}`}
                onClick={() => setFilter(id)}
              >
                {label}
              </button>
            ))}
          </div>
          <span className="muted">Showing {show9mGuide ? '9m+ pincer grasp' : '6m+ palmar grasp'} serving prep</span>
        </div>

        <div className="list-divide">
          {visible.map(food => {
            const st = triedFoods[food.id] || { tried: false, reaction: 'none' };
            return (
              <div key={food.id} className="list-row">
                <label style={{ display: 'flex', alignItems: 'flex-start', gap: 10, cursor: 'pointer', flex: 1 }}>
                  <input
                    type="checkbox"
                    checked={st.tried}
                    onChange={() => onToggleFood(food.id)}
                    style={{ marginTop: 3, accentColor: 'var(--primary)' }}
                  />
                  <div className="stack-sm" style={{ gap: 4 }}>
                    <div className="row-wrap">
                      <strong
                        style={{
                          textDecoration: st.tried ? 'line-through' : 'none',
                          color: st.tried ? 'var(--ink-muted)' : 'var(--ink)'
                        }}
                      >
                        {food.name}
                      </strong>
                      {food.ironRich && <span className="badge badge-feed">Iron-Rich</span>}
                      {food.allergen && <span className="badge badge-warning">Allergen: {food.allergen}</span>}
                    </div>
                    <p className="muted">{show9mGuide ? food.serve9m : food.serve6m}</p>
                  </div>
                </label>

                <div className="row-wrap" style={{ flexShrink: 0 }}>
                  {st.tried && (
                    <button
                      type="button"
                      className={`btn ${st.reaction === 'watch' ? 'badge-warning' : ''}`}
                      onClick={() => onToggleReaction(food.id)}
                    >
                      {st.reaction === 'watch' ? '⚠ Watch Reaction' : '✓ No Reaction'}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
