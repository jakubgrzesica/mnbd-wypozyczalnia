import { useEffect, useState } from 'react';
import { ApiError, getMovie, listMovies, login, me, session } from './api.js';

export default function App() {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!session.token) return setReady(true);
    me()
      .then(setUser)
      .catch(() => session.clear())
      .finally(() => setReady(true));
  }, []);

  const logout = () => {
    session.clear();
    setUser(null);
  };

  if (!ready) return null;
  return (
    <>
      <header className="topbar">
        <div className="logo">
          <span className="logo-mark">▶</span>
          <div>
            <h1>Wypożyczalnia Wideo</h1>
            <p className="tagline">kasety, klasyki i nowości od 1987 roku</p>
          </div>
        </div>
        {user && (
          <div className="who">
            {user.login} <span className="badge">{user.role === 'admin' ? 'administrator' : 'klient'}</span>
            <button onClick={logout}>Wyloguj</button>
          </div>
        )}
      </header>
      <main>{user ? <Movies /> : <LoginForm onLogin={setUser} />}</main>
    </>
  );
}

function LoginForm({ onLogin }) {
  const [form, setForm] = useState({ login: '', password: '' });
  const [error, setError] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      const { token } = await login(form.login, form.password);
      session.set(token);
      onLogin(await me());
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Brak połączenia z serwerem');
    }
  };

  return (
    <form className="card login" onSubmit={submit}>
      <h2>Karta członkowska</h2>
      <p className="hint">Zaloguj się, aby przeglądać i wypożyczać filmy.</p>
      <label>
        Login
        <input value={form.login} onChange={(e) => setForm({ ...form, login: e.target.value })} autoFocus />
      </label>
      <label>
        Hasło
        <input type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
      </label>
      {error && <p className="error">{error}</p>}
      <button type="submit">Zaloguj</button>
    </form>
  );
}

const COLUMNS = [
  ['lp', 'Lp.'],
  ['title', 'Tytuł'],
  ['genre', 'Gatunek'],
  ['director', 'Reżyser'],
  ['durationMin', 'Czas'],
];

function Movies() {
  const [movies, setMovies] = useState([]);
  const [query, setQuery] = useState({ q: '', genre: '', sort: 'title', order: 'asc' });
  const [selected, setSelected] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    const t = setTimeout(() => {
      listMovies(query)
        .then(setMovies)
        .catch((err) => setError(err.message));
    }, 250);
    return () => clearTimeout(t);
  }, [query]);

  const toggleSort = (field) =>
    setQuery((q) => ({ ...q, sort: field, order: q.sort === field && q.order === 'asc' ? 'desc' : 'asc' }));

  const showDetails = async (id) => setSelected(await getMovie(id));
  const available = movies.filter((m) => m.available).length;

  return (
    <div className="shelf">
      <aside className="card filters">
        <h2>Szukaj</h2>
        <label>
          Tytuł
          <input value={query.q} onChange={(e) => setQuery({ ...query, q: e.target.value })} />
        </label>
        <label>
          Gatunek
          <input value={query.genre} onChange={(e) => setQuery({ ...query, genre: e.target.value })} />
        </label>
        <p className="count">
          Na półce: {available} / {movies.length}
        </p>
      </aside>

      <section className="card">
        <h2>Katalog filmów</h2>
        {error && <p className="error">{error}</p>}
        <table>
          <thead>
            <tr>
              {COLUMNS.map(([field, label]) => (
                <th key={field} onClick={() => field !== 'lp' && toggleSort(field)}>
                  {label}
                  {query.sort === field && (query.order === 'asc' ? ' ▲' : ' ▼')}
                </th>
              ))}
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {movies.map((m) => (
              <tr key={m._id} className={m.available ? '' : 'unavailable'} onClick={() => showDetails(m._id)}>
                <td className="lp">{String(m.lp).padStart(2, '0')}</td>
                <td className="title">{m.title}</td>
                <td>{m.genre}</td>
                <td>{m.director}</td>
                <td className="time">{m.durationMin} min</td>
                <td>
                  {m.available ? (
                    <span className="stamp free">dostępny</span>
                  ) : (
                    <span className="stamp taken">do {new Date(m.dueAt).toLocaleDateString('pl-PL')}</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      {selected && <MovieDetails movie={selected} onClose={() => setSelected(null)} />}
    </div>
  );
}

function MovieDetails({ movie, onClose }) {
  const stars = Math.round(movie.rating / 2);
  return (
    <div className="backdrop" onClick={onClose}>
      <div className="card modal" onClick={(e) => e.stopPropagation()}>
        <div className="vhs-spine">
          <span>VHS · {movie.genre}</span>
          <span>{movie.durationMin} min</span>
        </div>
        <div className="vhs-body">
          <h3>{movie.title}</h3>
          <p className="muted">reż. {movie.director}</p>
          <p>
            <span className="rating">{'★'.repeat(stars)}{'☆'.repeat(5 - stars)}</span> {movie.rating}/10
          </p>
          <p>{movie.description}</p>
          <p>
            <strong>Obsada:</strong> {movie.actors?.join(', ') || '—'}
          </p>
          <p className="muted">
            W kolekcji od {new Date(movie.addedAt).toLocaleDateString('pl-PL')} ·{' '}
            {movie.available ? 'dostępny' : `wypożyczony do ${new Date(movie.dueAt).toLocaleDateString('pl-PL')}`}
          </p>
          <button onClick={onClose}>Zamknij</button>
        </div>
      </div>
    </div>
  );
}
