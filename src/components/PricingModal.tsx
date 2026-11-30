import { useState } from 'react';

interface PricingModalProps {
  onClose: () => void;
  onDeleteAllData: () => void;
}

export function PricingModal({ onClose, onDeleteAllData }: PricingModalProps) {
  const [annual, setAnnual] = useState(true);
  const [selectedPlan, setSelectedPlan] = useState<'free' | 'plus' | 'lifetime'>('plus');
  const [statusMsg, setStatusMsg] = useState('');
  const [legalDoc, setLegalDoc] = useState<'none' | 'privacy' | 'terms'>('none');
  const [confirmDelete, setConfirmDelete] = useState(false);

  const handleRestore = () => {
    setStatusMsg('Restore Purchases checked — all Plus features are unlocked in this preview build.');
  };

  return (
    <div className="modal-backdrop" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal-panel stack-md" style={{ maxWidth: 680 }}>
        <div className="row-between">
          <div>
            <h2 className="card-title" style={{ fontSize: '1.25rem' }}>
              Simple, Parent-Friendly Pricing
            </h2>
            <p className="muted">All 3 trimesters stay free forever — no ads, no surprise paywalls on basic logs.</p>
          </div>
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            ✕
          </button>
        </div>

        {/* Billing Cycle Toggle */}
        <div className="row-between">
          <div className="mode-switch" role="tablist" aria-label="Billing interval">
            <button
              type="button"
              className={`mode-btn ${annual ? 'active' : ''}`}
              onClick={() => setAnnual(true)}
            >
              Annual (Save 33%)
            </button>
            <button
              type="button"
              className={`mode-btn ${!annual ? 'active' : ''}`}
              onClick={() => setAnnual(false)}
            >
              Monthly
            </button>
          </div>
          <span className="badge badge-success">Preview Mode: All Plus features unlocked</span>
        </div>

        <div className="grid-3">
          {/* Free Forever */}
          <div
            className="card card-pad stack-md"
            style={{
              justifyContent: 'space-between',
              borderColor: selectedPlan === 'free' ? 'var(--primary)' : undefined
            }}
          >
            <div className="stack-sm">
              <span className="badge badge-success" style={{ alignSelf: 'flex-start' }}>
                Free Forever
              </span>
              <div>
                <strong className="tabular" style={{ fontSize: '1.5rem' }}>
                  $0
                </strong>
                <span className="muted"> / forever</span>
              </div>
              <p className="muted">Everything for pregnancy plus essential post-birth tracking.</p>
              <ul className="muted" style={{ paddingLeft: 16, margin: 0, display: 'grid', gap: 5 }}>
                <li>All 3 Trimesters (T1–T3 roadmaps &amp; nutrition)</li>
                <li>Kick Counter &amp; 5-1-1 Contraction Timer</li>
                <li>Post-Birth Live Nap Timer, feeds &amp; diapers</li>
                <li>1 partner sync &amp; baseline wake windows</li>
              </ul>
            </div>
            <button
              type="button"
              className={`btn ${selectedPlan === 'free' ? 'btn-primary' : ''}`}
              onClick={() => setSelectedPlan('free')}
            >
              {selectedPlan === 'free' ? 'Selected' : 'Choose Free'}
            </button>
          </div>

          {/* NurtureRhythm Plus */}
          <div
            className="card card-pad stack-md"
            style={{
              justifyContent: 'space-between',
              borderColor: selectedPlan === 'plus' ? 'var(--primary)' : undefined,
              boxShadow: selectedPlan === 'plus' ? '0 0 0 1px var(--primary)' : undefined
            }}
          >
            <div className="stack-sm">
              <span className="badge badge-sleep" style={{ alignSelf: 'flex-start' }}>
                Most Popular · Plus
              </span>
              <div>
                <strong className="tabular" style={{ fontSize: '1.5rem' }}>
                  {annual ? '$3.33' : '$4.99'}
                </strong>
                <span className="muted"> / mo {annual ? '($39.99/yr)' : ''}</span>
              </div>
              <p className="muted">~40% less than Huckleberry Plus ($68.99/yr) &amp; Napper ($69.99/yr).</p>
              <ul className="muted" style={{ paddingLeft: 16, margin: 0, display: 'grid', gap: 5 }}>
                <li>Real-time AI SweetSpot Nap &amp; Feed predictions</li>
                <li>Short-nap rescue &amp; live cue adjustments</li>
                <li>Unlimited AI Advisor chat &amp; NL logging</li>
                <li>First Foods &amp; Top-9 Allergen tracker</li>
                <li>Built-in sleep soundscapes &amp; doctor exports</li>
              </ul>
            </div>
            <button
              type="button"
              className={`btn ${selectedPlan === 'plus' ? 'btn-primary' : ''}`}
              onClick={() => setSelectedPlan('plus')}
            >
              {selectedPlan === 'plus' ? 'Active in Preview' : 'Select Plus'}
            </button>
          </div>

          {/* Family Lifetime */}
          <div
            className="card card-pad stack-md"
            style={{
              justifyContent: 'space-between',
              borderColor: selectedPlan === 'lifetime' ? 'var(--primary)' : undefined
            }}
          >
            <div className="stack-sm">
              <span className="badge badge-solids" style={{ alignSelf: 'flex-start' }}>
                One-Time · Lifetime
              </span>
              <div>
                <strong className="tabular" style={{ fontSize: '1.5rem' }}>
                  $69.99
                </strong>
                <span className="muted"> once</span>
              </div>
              <p className="muted">No recurring bills — $30 less than Nara Baby Lifetime ($99.99).</p>
              <ul className="muted" style={{ paddingLeft: 16, margin: 0, display: 'grid', gap: 5 }}>
                <li>Everything in NurtureRhythm Plus forever</li>
                <li>Unlimited children &amp; twins support</li>
                <li>Unlimited caregivers (partner, nanny, family)</li>
                <li>Giftable on baby registries</li>
              </ul>
            </div>
            <button
              type="button"
              className={`btn ${selectedPlan === 'lifetime' ? 'btn-primary' : ''}`}
              onClick={() => setSelectedPlan('lifetime')}
            >
              {selectedPlan === 'lifetime' ? 'Selected' : 'Select Lifetime'}
            </button>
          </div>
        </div>

        {/* App Store Guideline 3.1.1 & 5.1.1(v) Required Controls */}
        <div
          className="stack-sm"
          style={{ paddingTop: 12, borderTop: '1px solid var(--border)', fontSize: 12 }}
        >
          <p className="muted" style={{ lineHeight: 1.5 }}>
            Subscriptions renew automatically unless canceled at least 24 hours before the end of the current period in
            your Apple ID / Google Play account settings. Informational guidance grounded in ACOG, AAP, WHO, and AASM
            — not a substitute for medical advice.
          </p>

          {statusMsg && (
            <div className="badge badge-success" style={{ alignSelf: 'flex-start' }}>
              {statusMsg}
            </div>
          )}

          {legalDoc !== 'none' && (
            <div
              className="card card-pad stack-sm"
              style={{ background: 'var(--surface-subtle)', fontSize: 12 }}
            >
              <div className="row-between">
                <strong>{legalDoc === 'privacy' ? 'Privacy Policy Summary' : 'Terms of Use (EULA)'}</strong>
                <button type="button" className="btn-link" onClick={() => setLegalDoc('none')}>
                  Hide
                </button>
              </div>
              {legalDoc === 'privacy' ? (
                <p className="muted">
                  Your pregnancy checklists, kick counts, nap logs, feedings, and food history are stored locally on
                  your device by default. NurtureRhythm performs zero cross-app advertising tracking and never sells
                  family or maternal health data. You may erase all stored data at any time using the button below.
                </p>
              ) : (
                <p className="muted">
                  NurtureRhythm provides educational scheduling and developmental reference tools based on published
                  pediatric and obstetric guidelines. Always consult your OB-GYN, midwife, or pediatrician regarding
                  medical symptoms, fetal movement changes, feeding growth concerns, or safe sleep questions.
                </p>
              )}
            </div>
          )}

          <div className="row-between">
            <div className="row-wrap">
              <button type="button" className="btn-link" onClick={handleRestore}>
                Restore Purchases
              </button>
              <span className="muted">·</span>
              <button
                type="button"
                className="btn-link"
                onClick={() => setLegalDoc(d => (d === 'privacy' ? 'none' : 'privacy'))}
              >
                Privacy Policy
              </button>
              <span className="muted">·</span>
              <button
                type="button"
                className="btn-link"
                onClick={() => setLegalDoc(d => (d === 'terms' ? 'none' : 'terms'))}
              >
                Terms of Use
              </button>
            </div>

            {!confirmDelete ? (
              <button
                type="button"
                className="btn btn-ghost"
                style={{ color: 'var(--error)', fontSize: 12 }}
                onClick={() => setConfirmDelete(true)}
              >
                Delete Local Data
              </button>
            ) : (
              <div className="row-wrap">
                <button
                  type="button"
                  className="btn btn-danger"
                  style={{ fontSize: 12, padding: '5px 10px' }}
                  onClick={() => {
                    onDeleteAllData();
                    onClose();
                  }}
                >
                  Confirm Reset &amp; Erase
                </button>
                <button type="button" className="btn" style={{ fontSize: 12 }} onClick={() => setConfirmDelete(false)}>
                  Cancel
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
