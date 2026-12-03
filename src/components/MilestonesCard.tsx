import { useRef, useState, type ChangeEvent, type FormEvent } from 'react';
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
  onImport: (entries: MilestoneEntry[]) => void;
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

export function MilestonesCard({ baby, milestones, onAdd, onDelete, onImport }: MilestonesCardProps) {
  const [adding, setAdding] = useState(false);
  const [tag, setTag] = useState(PRESET_TAGS[0]);
  const [date, setDate] = useState(() => toLocalDateInput(new Date()));
  const [note, setNote] = useState('');
  const [photo, setPhoto] = useState<string | null>(null);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [cloudMsg, setCloudMsg] = useState('');
  const importInputRef = useRef<HTMLInputElement | null>(null);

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

  const handleSaveToICloud = async () => {
    if (sorted.length === 0) {
      setCloudMsg('Add at least one keepsake before backing up to iCloud Drive.');
      return;
    }
    const payload = {
      app: 'Little Lull',
      version: 1,
      babyName: baby.name,
      exportedAt: new Date().toISOString(),
      milestones: sorted
    };
    const json = JSON.stringify(payload, null, 2);
    const filename = `little-lull-keepsakes-${toLocalDateInput(new Date())}.json`;
    const file = new File([json], filename, { type: 'application/json' });

    try {
      if (typeof navigator !== 'undefined' && navigator.canShare?.({ files: [file] })) {
        await navigator.share({
          title: `${baby.name}'s Little Lull Keepsakes`,
          files: [file]
        });
        setCloudMsg('Choose "Save to Files → iCloud Drive" in the sheet to back up.');
        return;
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
    }

    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setCloudMsg('Downloaded keepsakes backup — save it to your iCloud Drive folder.');
  };

  const handleRestoreFromICloud = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as { milestones?: MilestoneEntry[] } | MilestoneEntry[];
      const incoming = Array.isArray(parsed) ? parsed : parsed.milestones;
      if (!Array.isArray(incoming)) {
        setCloudMsg('That file does not look like a Little Lull keepsakes backup.');
        return;
      }
      const valid = incoming.filter(
        m => m && typeof m.id === 'string' && typeof m.date === 'string' && typeof m.tag === 'string'
      );
      if (valid.length === 0) {
        setCloudMsg('No keepsakes found in that file.');
        return;
      }
      onImport(valid);
      void triggerHaptic('light');
      setCloudMsg(`Restored ${valid.length} keepsake${valid.length === 1 ? '' : 's'} from iCloud Drive.`);
    } catch {
      setCloudMsg('Could not read that backup file.');
    }
  };

  return (
    <section className="tile-card card-pad stack-md">
      <div className="row-between">
        <div>
          <h3 className="card-title">Milestone Keepsakes</h3>
          <p className="muted" style={{ fontSize: 12.5 }}>
            Private memory journal for {baby.name}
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

      {/* iCloud Drive Backup & Restore strip */}
      <div
        className="row-between"
        style={{
          padding: '12px 14px',
          borderRadius: 16,
          background: 'var(--surface-subtle)',
          flexWrap: 'wrap',
          gap: 10
        }}
      >
        <div style={{ minWidth: 0 }}>
          <strong style={{ fontSize: 13 }}>☁️ iCloud Drive Backup</strong>
          <div className="muted" style={{ fontSize: 12 }}>
            Save or restore {baby.name}&apos;s keepsakes &amp; photos via Apple Files / iCloud Drive
          </div>
        </div>
        <div className="row-wrap" style={{ gap: 8 }}>
          <button
            type="button"
            className="soft-pill"
            style={{ background: 'var(--surface)' }}
            onClick={() => void handleSaveToICloud()}
          >
            Save to iCloud
          </button>
          <button
            type="button"
            className="soft-pill"
            style={{ background: 'var(--surface)' }}
            onClick={() => importInputRef.current?.click()}
          >
            Restore
          </button>
          <input
            ref={importInputRef}
            type="file"
            accept=".json,application/json"
            style={{ display: 'none' }}
            onChange={e => void handleRestoreFromICloud(e)}
          />
        </div>
      </div>

      {cloudMsg && (
        <div className="muted" style={{ fontSize: 12.5, padding: '0 2px' }}>
          {cloudMsg}
        </div>
      )}

      {adding && (
        <form onSubmit={handleSubmit} className="stack-sm" style={{ padding: 16, borderRadius: 16, background: 'var(--surface-subtle)' }}>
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
              placeholder="e.g. Big gummy grin right after morning nap"
              value={note}
              onChange={e => setNote(e.target.value)}
            />
          </label>

          <div className="row-between" style={{ marginTop: 4 }}>
            <span className="muted" style={{ fontSize: 11.5 }}>
              {photoBusy ? 'Preparing photo…' : 'Saved locally · back up to iCloud anytime'}
            </span>
            <button type="submit" className="btn btn-primary" disabled={photoBusy}>
              Save memory
            </button>
          </div>
        </form>
      )}

      {sorted.length === 0 ? (
        <p className="muted" style={{ fontSize: 13.5, padding: '6px 0' }}>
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
                    style={{ width: 58, height: 58, borderRadius: 14, objectFit: 'cover', flexShrink: 0 }}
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
                  <div style={{ fontSize: 14, marginTop: 5 }}>{entry.note}</div>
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
