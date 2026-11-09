import { useState } from 'react';

export const fmtDate = (d) => (d ? new Date(d).toLocaleDateString('pl-PL') : '—');
export const fmtDateTime = (d) =>
  d ? new Date(d).toLocaleString('pl-PL', { dateStyle: 'short', timeStyle: 'short' }) : '—';

export function Modal({ label, title, onClose, children }) {
  return (
    <div className="backdrop" onClick={onClose}>
      <div className="card modal" onClick={(e) => e.stopPropagation()}>
        <div className="vhs-spine">
          <span>{label}</span>
          <button className="link" onClick={onClose} aria-label="Zamknij">
            ✕
          </button>
        </div>
        <div className="vhs-body">
          {title && <h3>{title}</h3>}
          {children}
        </div>
      </div>
    </div>
  );
}

export function Field({ label, as, ...props }) {
  return (
    <label>
      {label}
      {as === 'textarea' ? <textarea {...props} /> : <input {...props} />}
    </label>
  );
}

// flash message shown above the content: { type: 'ok' | 'error', text }
export function useFlash() {
  const [flash, setFlash] = useState(null);
  const show = (type, text) => {
    setFlash({ type, text });
    setTimeout(() => setFlash((f) => (f?.text === text ? null : f)), 5000);
  };
  const view = flash && <p className={`flash ${flash.type}`}>{flash.text}</p>;
  return [view, show];
}

export function SortHeader({ field, label, query, setQuery }) {
  const active = query.sort === field;
  const toggle = () =>
    setQuery((q) => ({ ...q, sort: field, order: q.sort === field && q.order === 'asc' ? 'desc' : 'asc' }));
  return (
    <th onClick={toggle}>
      {label}
      {active && (query.order === 'asc' ? ' ▲' : ' ▼')}
    </th>
  );
}

export function useForm(initial) {
  const [form, setForm] = useState(initial);
  const bind = (name) => ({ name, value: form[name] ?? '', onChange: (e) => setForm({ ...form, [name]: e.target.value }) });
  return [form, bind, setForm];
}
