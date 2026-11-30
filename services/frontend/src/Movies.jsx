import { useEffect, useState } from 'react';
import { createMovie, deleteMovie, getMovie, listCustomers, listMovies, rentMovie, updateMovie } from './api.js';
import { Field, Modal, SortHeader, fmtDate, useFlash, useForm } from './ui.jsx';

export default function Movies({ user }) {
  const isAdmin = user.role === 'admin';
  const [movies, setMovies] = useState([]);
  const [query, setQuery] = useState({ q: '', genre: '', sort: 'title', order: 'asc' });
  const [selected, setSelected] = useState(null);
  const [editing, setEditing] = useState(null); // {} = nowy film
  const [flash, showFlash] = useFlash();

  const load = () => listMovies(query).then(setMovies).catch((err) => showFlash('error', err.message));

  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
  }, [query]);

  const done = (text) => {
    showFlash('ok', text);
    setSelected(null);
    setEditing(null);
    load();
  };

  const available = movies.filter((m) => m.available).length;
  const sortProps = { query, setQuery };

  return (
    <div className="shelf">
      <aside className="card filters">
        <h2>Szukaj</h2>
        <Field label="Tytuł" value={query.q} onChange={(e) => setQuery({ ...query, q: e.target.value })} />
        <Field label="Gatunek" value={query.genre} onChange={(e) => setQuery({ ...query, genre: e.target.value })} />
        <p className="count">
          Na półce: {available} / {movies.length}
        </p>
        {isAdmin && <button onClick={() => setEditing({})}>Dodaj film</button>}
      </aside>

      <section className="card">
        <h2>Katalog filmów</h2>
        {flash}
        <table>
          <thead>
            <tr>
              <th>Lp.</th>
              <SortHeader field="title" label="Tytuł" {...sortProps} />
              <SortHeader field="genre" label="Gatunek" {...sortProps} />
              <SortHeader field="director" label="Reżyser" {...sortProps} />
              <SortHeader field="durationMin" label="Czas" {...sortProps} />
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {movies.map((m) => (
              <tr key={m._id} className={m.available ? '' : 'unavailable'} onClick={() => getMovie(m._id).then(setSelected)}>
                <td className="lp">{String(m.lp).padStart(2, '0')}</td>
                <td className="title">{m.title}</td>
                <td>{m.genre}</td>
                <td>{m.director}</td>
                <td className="time">{m.durationMin} min</td>
                <td>
                  {m.available ? (
                    <span className="stamp free">dostępny</span>
                  ) : (
                    <span className="stamp taken">do {fmtDate(m.dueAt)}</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {selected && (
        <MovieDetails
          movie={selected}
          isAdmin={isAdmin}
          onClose={() => setSelected(null)}
          onEdit={() => {
            setEditing(selected);
            setSelected(null);
          }}
          onDone={done}
        />
      )}
      {editing && <MovieForm movie={editing} onClose={() => setEditing(null)} onDone={done} />}
    </div>
  );
}

function MovieDetails({ movie, isAdmin, onClose, onEdit, onDone }) {
  const [error, setError] = useState('');
  const [customers, setCustomers] = useState([]);
  const [customerId, setCustomerId] = useState('');
  const stars = Math.round(movie.rating / 2);

  useEffect(() => {
    if (isAdmin && movie.available) listCustomers().then(setCustomers).catch(() => {});
  }, [isAdmin, movie.available]);

  const act = async (fn, text) => {
    setError('');
    try {
      await fn();
      onDone(text);
    } catch (err) {
      setError(err.message);
    }
  };

  const rent = () =>
    act(() => rentMovie(isAdmin ? { movieId: movie._id, customerId } : { movieId: movie._id }), `Wypożyczono „${movie.title}”`);
  const remove = () =>
    confirm(`Usunąć film „${movie.title}”?`) && act(() => deleteMovie(movie._id), `Usunięto „${movie.title}”`);

  return (
    <Modal label={`VHS · ${movie.genre} · ${movie.durationMin} min`} title={movie.title} onClose={onClose}>
      <p className="muted">reż. {movie.director}</p>
      <p>
        <span className="rating">
          {'★'.repeat(stars)}
          {'☆'.repeat(5 - stars)}
        </span>{' '}
        {movie.rating}/10
      </p>
      <p>{movie.description}</p>
      <p>
        <strong>Obsada:</strong> {movie.actors?.join(', ') || '—'}
      </p>
      <p className="muted">
        W kolekcji od {fmtDate(movie.addedAt)} · {movie.available ? 'dostępny' : `wypożyczony do ${fmtDate(movie.dueAt)}`}
      </p>
      {isAdmin && <p className="muted small mono">id filmu: {movie._id}</p>}
      {error && <p className="error">{error}</p>}

      {movie.available && (
        <div className="actions">
          {isAdmin && (
            <select value={customerId} onChange={(e) => setCustomerId(e.target.value)}>
              <option value="">— wybierz klienta —</option>
              {customers.map((c) => (
                <option key={c._id} value={c._id} disabled={c.activeRentals >= 3}>
                  {c.lastName} {c.firstName} ({c.activeRentals}/3)
                </option>
              ))}
            </select>
          )}
          <button onClick={rent} disabled={isAdmin && !customerId}>
            Wypożycz na 2 dni
          </button>
        </div>
      )}
      {isAdmin && (
        <div className="actions">
          <button className="ghost" onClick={onEdit}>
            Edytuj
          </button>
          <button className="danger" onClick={remove}>
            Usuń
          </button>
        </div>
      )}
    </Modal>
  );
}

function MovieForm({ movie, onClose, onDone }) {
  const isNew = !movie._id;
  const [form, bind] = useForm({
    title: movie.title ?? '',
    genre: movie.genre ?? '',
    director: movie.director ?? '',
    durationMin: movie.durationMin ?? '',
    rating: movie.rating ?? '',
    actors: movie.actors?.join(', ') ?? '',
    description: movie.description ?? '',
  });
  const [error, setError] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      if (isNew) await createMovie(form);
      else await updateMovie(movie._id, form);
      onDone(isNew ? `Dodano „${form.title}”` : `Zapisano zmiany w „${form.title}”`);
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <Modal label={isNew ? 'Nowa kaseta' : 'Edycja kasety'} title={isNew ? 'Dodaj film' : movie.title} onClose={onClose}>
      <form className="form-grid" onSubmit={submit}>
        <Field label="Tytuł" {...bind('title')} required />
        <Field label="Gatunek" {...bind('genre')} required />
        <Field label="Reżyser" {...bind('director')} required />
        <Field label="Czas (min)" type="number" min="1" max="600" {...bind('durationMin')} required />
        <Field label="Ocena (1–10)" type="number" min="1" max="10" step="0.1" {...bind('rating')} required />
        <Field label="Aktorzy (po przecinku)" {...bind('actors')} />
        <Field label="Opis" as="textarea" rows="3" {...bind('description')} />
        {error && <p className="error">{error}</p>}
        <button type="submit">{isNew ? 'Dodaj' : 'Zapisz'}</button>
      </form>
    </Modal>
  );
}
