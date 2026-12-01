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
      {/* Borderless Pastel First Tastes & Allergens Banner */}
      <section className="tile tile-solids stack-md">
        <div className="row-between" style={{ alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
            <img
              src={`${import.meta.env.BASE_URL}illustrations/feeding-cozy.jpg`}
              alt="First tastes bowl"
              className="nursery-art"
            />
            <div style={{ minWidth: 0 }}>
              <h2 style={{ fontSize: '1.15rem' }}>{baby.name}'s First Tastes</h2>
              <div style={{ fontSize: 12.5, opacity: 0.82 }}>
                LEAP / AAP: iron-rich tastes &amp; early allergens ~6m (no honey &lt;12m)
              </div>
            </div>
          </div>
          <span className="soft-pill tabular">
            {triedCount}/{FIRST_FOODS.length}
          </span>
        </div>

        <div className="row-wrap" style={{ gap: 6 }}>
          {TOP_9_ALLERGENS.map(a => {
            const exposed = triedAllergens.has(a);
            return (
              <span
                key={a}
                style={{
                  padding: '4px 10px',
                  borderRadius: 999,
                  fontSize: 11.5,
                  fontWeight: 700,
                  background: exposed ? 'var(--success)' : 'var(--tile-icon-bg)',
                  color: exposed ? '#ffffff' : 'inherit',
                  opacity: exposed ? 1 : 0.8
                }}
              >
                {exposed ? '✓ ' : ''}
                {a}
              </span>
            );
          })}
        </div>
      </section>

      {/* Filter Pills */}
      <div className="cue-strip">
        {(
          [
            ['all', 'All'],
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
        <button
          type="button"
          className="cue-pill"
          onClick={() => onAskAI(`How should we safely introduce top allergens to ${baby.name}?`)}
        >
          Ask Allergen Guide →
        </button>
      </div>

      {/* Clean Food Checklist Card */}
      <section className="tile-card">
        <div className="list-divide">
          {visible.map(food => {
            const st = triedFoods[food.id] || { tried: false, reaction: 'none' };
            return (
              <div key={food.id} className="list-row">
                <label style={{ display: 'flex', alignItems: 'flex-start', gap: 12, cursor: 'pointer', flex: 1 }}>
                  <input
                    type="checkbox"
                    checked={st.tried}
                    onChange={() => onToggleFood(food.id)}
                    style={{ width: 18, height: 18, marginTop: 2, accentColor: 'var(--primary)', flexShrink: 0 }}
                  />
                  <div style={{ minWidth: 0 }}>
                    <div className="row-wrap" style={{ gap: 6 }}>
                      <strong
                        style={{
                          fontSize: 14,
                          textDecoration: st.tried ? 'line-through' : 'none',
                          opacity: st.tried ? 0.55 : 1
                        }}
                      >
                        {food.name}
                      </strong>
                      {food.ironRich && <span className="badge badge-feed">Iron</span>}
                      {food.allergen && <span className="badge badge-warning">{food.allergen}</span>}
                    </div>
                    <div className="muted" style={{ fontSize: 12, marginTop: 2 }}>
                      {show9mGuide ? food.serve9m : food.serve6m}
                    </div>
                  </div>
                </label>

                {st.tried && (
                  <button
                    type="button"
                    className={`badge ${st.reaction === 'watch' ? 'badge-warning' : 'badge-success'}`}
                    style={{ border: 0, cursor: 'pointer', flexShrink: 0 }}
                    onClick={() => onToggleReaction(food.id)}
                  >
                    {st.reaction === 'watch' ? '⚠ Watch' : '✓ Fine'}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
