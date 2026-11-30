import { useEffect, useState } from 'react';
import { listRentals, returnRental } from './api.js';
import { Field, SortHeader, fmtDateTime, useFlash } from './ui.jsx';

export default function Rentals({ user }) {
  const isAdmin = user.role === 'admin';
  const [rentals, setRentals] = useState([]);
  const [query, setQuery] = useState({ q: '', movieId: '', title: '', date: '', status: '', sort: 'rentedAt', order: 'desc' });
  const [flash, showFlash] = useFlash();

  // id filmu wysyłamy dopiero, gdy jest kompletny (24 znaki), żeby nie pokazywać błędu w trakcie wpisywania
  const params = () => ({ ...query, movieId: /^[0-9a-f]{24}$/i.test(query.movieId.trim()) ? query.movieId.trim() : '' });
  const load = () => listRentals(params()).then(setRentals).catch((err) => showFlash('error', err.message));

  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
  }, [query]);

  const giveBack = async (r) => {
    if (!confirm(`Przyjąć zwrot „${r.movie.title}” od ${r.customer.firstName} ${r.customer.lastName}?`)) return;
    try {
      await returnRental(r._id);
      showFlash('ok', `Przyjęto zwrot „${r.movie.title}”`);
      load();
    } catch (err) {
      showFlash('error', err.message);
    }
  };

  const set = (name) => (e) => setQuery({ ...query, [name]: e.target.value });
  const sortProps = { query, setQuery };

  return (
    <div className="shelf">
      <aside className="card filters">
        <h2>Szukaj</h2>
        {isAdmin && <Field label="Klient (nazwisko, tel., id)" value={query.q} onChange={set('q')} />}
        <Field label="Tytuł filmu" value={query.title} onChange={set('title')} />
        {isAdmin && <Field label="Id filmu" value={query.movieId} onChange={set('movieId')} />}
        <Field label="Dzień wypożyczenia" type="date" value={query.date} onChange={set('date')} />
        <label>
          Status
          <select value={query.status} onChange={set('status')}>
            <option value="">wszystkie</option>
            <option value="active">aktywne</option>
            <option value="overdue">po terminie</option>
            <option value="returned">zwrócone</option>
          </select>
        </label>
        <p className="count">Pozycji: {rentals.length}</p>
      </aside>

      <section className="card">
        <h2>{isAdmin ? 'Wypożyczenia' : 'Moje wypożyczenia'}</h2>
        {flash}
        <table>
          <thead>
            <tr>
              {isAdmin && <SortHeader field="customer" label="Klient" {...sortProps} />}
              <SortHeader field="title" label="Tytuł" {...sortProps} />
              <SortHeader field="rentedAt" label="Wypożyczono" {...sortProps} />
              <SortHeader field="dueAt" label="Planowany zwrot" {...sortProps} />
              <th>Zwrócono</th>
              <th>Status</th>
              {isAdmin && <th />}
            </tr>
          </thead>
          <tbody>
            {rentals.map((r) => (
              <tr key={r._id} className="static">
                {isAdmin && (
                  <td className="title">
                    {r.customer.firstName} {r.customer.lastName}
                    <div className="muted small">{r.customer.phone}</div>
                  </td>
                )}
                <td className={isAdmin ? '' : 'title'}>{r.movie.title}</td>
                <td className="time">{fmtDateTime(r.rentedAt)}</td>
                <td className="time">{fmtDateTime(r.dueAt)}</td>
                <td className="time">{fmtDateTime(r.returnedAt)}</td>
                <td>
                  {!r.active ? (
                    <span className="stamp free">zwrócony</span>
                  ) : r.overdue ? (
                    <span className="stamp taken">po terminie</span>
                  ) : (
                    <span className="stamp out">wypożyczony</span>
                  )}
                </td>
                {isAdmin && (
                  <td>
                    {r.active && (
                      <button className="small" onClick={() => giveBack(r)}>
                        Zwrot
                      </button>
                    )}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
        {rentals.length === 0 && <p className="muted">Brak wypożyczeń.</p>}
      </section>
    </div>
  );
}
