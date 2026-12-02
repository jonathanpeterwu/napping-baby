import { useState, type ChangeEvent, type FormEvent } from 'react';
import { triggerHaptic } from '../engine/nativeBridge';
import type { BabyProfile, MilestoneEntry } from '../types';
import { formatFriendlyDate, toLocalDateInput } from '../utils/gestationCalendar';

const PRESET_TAGS = [
  'First smile',
  'Rolled over',
  'First laugh',
  'Sat up',
  'First puree',
  'First tooth',
  'First word',
  'Sweet moment'
];

interface MilestonesCardProps {
  baby: BabyProfile;
  milestones: MilestoneEntry[];
  onAdd: (entry: MilestoneEntry) => void;
  onDelete: (id: string) => void;
}

function ageAtDateLabel(birthDate: string | null | undefined, entryDate: string): string | null {
  if (!birthDate) return null;
  const b = new Date(`${birthDate}T12:00:00`);
  const e = new Date(`${entryDate}T12:00:00`);
  if (Number.isNaN(b.getTime()) || Number.isNaN(e.getTime())) return null;
  const days = Math.round((e.getTime() - b.getTime()) / 86_400_000);
  if (days < 0) return null;
  if (days < 7) return `${days}d old`;
  if (days < 60) return `${Math.floor(days / 7)} wk old`;
  const months = Math.floor(days / 30.4375);
  const remWeeks = Math.floor((days - months * 30.4375) / 7);
  return remWeeks > 0 ? `${months} mo ${remWeeks} wk` : `${months} mo`;
}

function compressPhotoFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read photo'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Could not decode photo'));
      img.onload = () => {
        const maxSide = 640;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.78));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function MilestonesCard({ baby, milestones, onAdd, onDelete }: MilestonesCardProps) {
  const [adding, setAdding] = useState(false);
  const [tag, setTag] = useState(PRESET_TAGS[0]);
  const [date, setDate] = useState(() => toLocalDateInput(new Date()));
  const [note, setNote] = useState('');
  const [photo, setPhoto] = useState<string | null>(null);
  const [photoBusy, setPhotoBusy] = useState(false);

  const sorted = [...milestones].sort((a, b) => b.date.localeCompare(a.date));

  const handlePhoto = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPhotoBusy(true);
    try {
      const compressed = await compressPhotoFile(file);
      setPhoto(compressed);
    } catch {
      // ignore failed decode
    } finally {
      setPhotoBusy(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleanNote = note.trim() || `${baby.name}'s ${tag.toLowerCase()}`;
    onAdd({
      id: `ms-${Date.now()}`,
      date,
      tag,
      note: cleanNote,
      photo
    });
    void triggerHaptic('light');
    setNote('');
    setPhoto(null);
    setAdding(false);
  };

  return (
    <section className="card stack-md">
      <div className="row-between">
        <div>
          <h3 className="card-title">Milestone Keepsakes</h3>
          <p className="muted" style={{ fontSize: 12.5 }}>
            Private on-device memory journal for {baby.name}
          </p>
        </div>
        <button
          type="button"
          className="btn"
          style={{ background: 'var(--tile-feed-bg)', color: 'var(--tile-feed-ink)' }}
          onClick={() => setAdding(v => !v)}
        >
          {adding ? 'Cancel' : '+ Memory'}
        </button>
      </div>

      {adding && (
        <form onSubmit={handleSubmit} className="stack-sm" style={{ padding: 14, borderRadius: 16, background: 'var(--surface-subtle)' }}>
          <div className="row-wrap" style={{ gap: 6 }}>
            {PRESET_TAGS.map(preset => (
              <button
                key={preset}
                type="button"
                className="soft-pill"
                aria-pressed={tag === preset}
                style={
                  tag === preset
                    ? { background: 'var(--primary)', color: 'var(--primary-ink)', borderColor: 'transparent' }
                    : undefined
                }
                onClick={() => setTag(preset)}
              >
                {preset}
              </button>
            ))}
          </div>

          <div className="row-wrap" style={{ gap: 10 }}>
            <label className="stack-xs" style={{ flex: '0 0 150px' }}>
              <span className="muted" style={{ fontSize: 12 }}>Date</span>
              <input
                type="date"
                className="input tabular"
                value={date}
                onChange={e => setDate(e.target.value)}
                required
              />
            </label>
            <label className="stack-xs" style={{ flex: '1 1 160px' }}>
              <span className="muted" style={{ fontSize: 12 }}>Photo (optional)</span>
              <input
                type="file"
                accept="image/*"
                className="input"
                style={{ padding: '7px 10px', fontSize: 12.5 }}
                onChange={e => void handlePhoto(e)}
              />
            </label>
          </div>

          {photo && (
            <div className="row-wrap" style={{ alignItems: 'center', gap: 10 }}>
              <img
                src={photo}
                alt="Milestone preview"
                style={{ width: 64, height: 64, borderRadius: 12, objectFit: 'cover' }}
              />
              <button type="button" className="btn-link" onClick={() => setPhoto(null)}>
                Remove photo
              </button>
            </div>
          )}

          <label className="stack-xs">
            <span className="muted" style={{ fontSize: 12 }}>Note</span>
            <input
              type="text"
              className="input"
              placeholder={`e.g. Big gummy grin right after morning nap`}
              value={note}
              onChange={e => setNote(e.target.value)}
            />
          </label>

          <div className="row-between" style={{ marginTop: 4 }}>
            <span className="muted" style={{ fontSize: 11.5 }}>
              {photoBusy ? 'Preparing photo…' : 'Saved locally on this device'}
            </span>
            <button type="submit" className="btn btn-primary" disabled={photoBusy}>
              Save memory
            </button>
          </div>
        </form>
      )}

      {sorted.length === 0 ? (
        <p className="muted" style={{ fontSize: 13 }}>
          Capture little firsts — smiles, rolls, first giggles — with a date, note, and optional photo.
        </p>
      ) : (
        <div className="list-divide">
          {sorted.map(entry => {
            const age = ageAtDateLabel(baby.birthDate, entry.date);
            return (
              <div key={entry.id} className="list-row" style={{ alignItems: 'flex-start', gap: 12 }}>
                {entry.photo && (
                  <img
                    src={entry.photo}
                    alt={entry.tag}
                    style={{ width: 56, height: 56, borderRadius: 12, objectFit: 'cover', flexShrink: 0 }}
                  />
                )}
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="row-wrap" style={{ gap: 6, alignItems: 'center' }}>
                    <span
                      className="soft-pill"
                      style={{
                        background: 'var(--tile-feed-bg)',
                        color: 'var(--tile-feed-ink)',
                        fontSize: 11.5,
                        padding: '2px 9px'
                      }}
                    >
                      {entry.tag}
                    </span>
                    <span className="muted tabular" style={{ fontSize: 12 }}>
                      {formatFriendlyDate(entry.date)}
                      {age ? ` · ${age}` : ''}
                    </span>
                  </div>
                  <div style={{ fontSize: 13.5, marginTop: 4 }}>{entry.note}</div>
                </div>
                <button
                  type="button"
                  className="btn btn-ghost"
                  style={{ padding: '4px 8px', fontSize: 12 }}
                  aria-label={`Delete ${entry.tag}`}
                  onClick={() => onDelete(entry.id)}
                >
                  ✕
                </button>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
