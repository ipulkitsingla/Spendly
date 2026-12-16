import { useState } from 'react';
import { ArrowUp, ArrowDown, GripVertical, Settings2 } from 'lucide-react';
import { Dialog } from './ReviewTools.jsx';

const labels = {
  insights: 'Monthly insights',
  flow: 'Cash flow',
  spending: 'Spending and budget',
  activity: 'Recent activity',
  wallets: 'Accounts and repayments',
};
const defaults = Object.keys(labels).map((id) => ({ id, show: true }));

function readLayout(key) {
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    if (
      Array.isArray(saved) &&
      saved.length === defaults.length &&
      new Set(saved.map((s) => s.id)).size === defaults.length &&
      saved.every((s) => Object.hasOwn(labels, s.id) && typeof s.show === 'boolean') &&
      saved.some((s) => s.show)
    )
      return saved;
  } catch {
    /* Browser storage may be disabled. */
  }
  return defaults;
}

export function useDashboardLayout(userId) {
  const key = 'spendly_layout_v3_' + userId;
  const [layout, setLayout] = useState(() => readLayout(key));
  const [draft, setDraft] = useState(null);
  const [drag, setDrag] = useState(null);
  const [notice, setNotice] = useState('');
  const move = (from, to) => {
    if (from == null || from === to || to < 0 || to >= draft.length) return;
    const next = [...draft];
    next.splice(to, 0, ...next.splice(from, 1));
    setDraft(next);
  };
  const close = () => {
    setDraft(null);
    setDrag(null);
  };
  const save = () => {
    try {
      localStorage.setItem(key, JSON.stringify(draft));
      setNotice('');
    } catch {
      setNotice('Storage unavailable. Layout changes only apply to this session.');
    }
    setLayout(draft);
    close();
  };
  const button = (
    <button
      className="btn btn-ghost customize"
      title="Customize dashboard"
      aria-label="Customize dashboard"
      onClick={() => setDraft(layout)}
    >
      <Settings2 size={18} />
      <span>Customize</span>
    </button>
  );
  const modal = draft && (
    <Dialog title="Customize dashboard" close={close}>
      <p className="hint">
        Drag sections or use the arrows to reorder them. Uncheck a section to hide it on this device.
      </p>
      <div className="layout-items">
        {draft.map(({ id, show }, index) => (
          <div
            className={drag === index ? 'dragging' : ''}
            key={id}
            draggable
            onDragStart={(e) => {
              e.dataTransfer.setData('text/plain', id);
              setDrag(index);
            }}
            onDragOver={(e) => e.preventDefault()}
            onDragEnd={() => setDrag(null)}
            onDrop={(e) => {
              e.preventDefault();
              move(drag, index);
              setDrag(null);
            }}
          >
            <GripVertical size={16} />
            <label>
              <input
                type="checkbox"
                checked={show}
                onChange={() =>
                  setDraft(draft.map((it) => (it.id === id ? { ...it, show: !show } : it)))
                }
              />
              {labels[id]}
            </label>
            <button
              aria-label={'Move ' + labels[id] + ' up'}
              disabled={index === 0}
              onClick={() => move(index, index - 1)}
            >
              <ArrowUp size={16} />
            </button>
            <button
              aria-label={'Move ' + labels[id] + ' down'}
              disabled={index === draft.length - 1}
              onClick={() => move(index, index + 1)}
            >
              <ArrowDown size={16} />
            </button>
          </div>
        ))}
      </div>
      <div className="modal-actions">
        <button className="btn btn-ghost" onClick={() => setDraft(defaults)}>
          Reset
        </button>
        <button className="btn btn-primary" disabled={!draft.some((it) => it.show)} onClick={save}>
          Save layout
        </button>
      </div>
    </Dialog>
  );
  return { layout, modal, button, notice };
}

export function DashboardLayout({ layout, widgets }) {
  const items = layout.filter((it) => it.show && widgets[it.id]);
  const rows = [];
  for (let i = 0; i < items.length; i++) {
    const id = items[i].id;
    if (id === 'insights' || !items[i + 1] || items[i + 1].id === 'insights') {
      rows.push(
        <div key={id} className="single-widget">
          {widgets[id]}
        </div>,
      );
    } else {
      const next = items[++i].id;
      const flip = ['wallets', 'spending'].includes(id) && !['wallets', 'spending'].includes(next);
      rows.push(
        <div className={'overview-grid' + (flip ? ' reverse-grid' : '')} key={id + '-' + next}>
          {widgets[id]}
          {widgets[next]}
        </div>,
      );
    }
  }
  return <div className="widget-stack">{rows}</div>;
}
