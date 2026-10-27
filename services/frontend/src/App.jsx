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
        <h1>Wypożyczalnia wideo</h1>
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
      <h2>Logowanie</h2>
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

  return (
    <section className="card">
      <h2>Filmy</h2>
      <div className="filters">
        <input placeholder="Szukaj po tytule" value={query.q} onChange={(e) => setQuery({ ...query, q: e.target.value })} />
        <input placeholder="Gatunek" value={query.genre} onChange={(e) => setQuery({ ...query, genre: e.target.value })} />
      </div>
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
              <td>{m.lp}</td>
              <td>{m.title}</td>
              <td>{m.genre}</td>
              <td>{m.director}</td>
              <td>{m.durationMin} min</td>
              <td>{m.available ? 'dostępny' : `wypożyczony do ${new Date(m.dueAt).toLocaleDateString('pl-PL')}`}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {selected && <MovieDetails movie={selected} onClose={() => setSelected(null)} />}
    </section>
  );
}

function MovieDetails({ movie, onClose }) {
  return (
    <div className="backdrop" onClick={onClose}>
      <div className="card modal" onClick={(e) => e.stopPropagation()}>
        <h3>{movie.title}</h3>
        <p className="muted">
          {movie.genre} · {movie.director} · {movie.durationMin} min · ocena {movie.rating}/10
        </p>
        <p>{movie.description}</p>
        <p>
          <strong>Obsada:</strong> {movie.actors?.join(', ') || '—'}
        </p>
        <p className="muted">Dodano: {new Date(movie.addedAt).toLocaleDateString('pl-PL')}</p>
        <button onClick={onClose}>Zamknij</button>
      </div>
    </div>
  );
}
