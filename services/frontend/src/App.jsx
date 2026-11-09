import { useEffect, useState } from 'react';
import { ApiError, login, me, register, session } from './api.js';
import Customers from './Customers.jsx';
import Movies from './Movies.jsx';
import Rentals from './Rentals.jsx';
import { Field, useForm } from './ui.jsx';

const TABS = {
  admin: [
    ['movies', 'Katalog'],
    ['rentals', 'Wypożyczenia'],
    ['customers', 'Klienci'],
  ],
  user: [
    ['movies', 'Katalog'],
    ['rentals', 'Moje wypożyczenia'],
  ],
};

export default function App() {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);
  const [tab, setTab] = useState('movies');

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
    setTab('movies');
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
      {user && (
        <nav className="tabs">
          {TABS[user.role === 'admin' ? 'admin' : 'user'].map(([key, label]) => (
            <button key={key} className={tab === key ? 'active' : ''} onClick={() => setTab(key)}>
              {label}
            </button>
          ))}
        </nav>
      )}
      <main>
        {!user && <Entry onLogin={setUser} />}
        {user && tab === 'movies' && <Movies user={user} />}
        {user && tab === 'rentals' && <Rentals user={user} />}
        {user && tab === 'customers' && user.role === 'admin' && <Customers />}
      </main>
    </>
  );
}

function Entry({ onLogin }) {
  const [mode, setMode] = useState('login');
  const [form, bind] = useForm({ login: '', password: '', firstName: '', lastName: '', address: '', phone: '' });
  const [error, setError] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      const { token } = mode === 'login' ? await login(form.login, form.password) : await register(form);
      session.set(token);
      onLogin(await me());
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Brak połączenia z serwerem');
    }
  };

  const isLogin = mode === 'login';
  return (
    <form className="card login" onSubmit={submit}>
      <h2>{isLogin ? 'Karta członkowska' : 'Nowa karta'}</h2>
      <p className="hint">
        {isLogin ? 'Zaloguj się, aby przeglądać i wypożyczać filmy.' : 'Załóż konto – wypożyczysz do 3 filmów naraz.'}
      </p>
      <Field label="Login" {...bind('login')} autoFocus required />
      <Field label="Hasło" type="password" {...bind('password')} required />
      {!isLogin && (
        <>
          <Field label="Imię" {...bind('firstName')} required />
          <Field label="Nazwisko" {...bind('lastName')} required />
          <Field label="Adres" {...bind('address')} required />
          <Field label="Telefon" {...bind('phone')} required />
        </>
      )}
      {error && <p className="error">{error}</p>}
      <button type="submit">{isLogin ? 'Zaloguj' : 'Zarejestruj'}</button>
      <button
        type="button"
        className="link"
        onClick={() => {
          setMode(isLogin ? 'register' : 'login');
          setError('');
        }}
      >
        {isLogin ? 'Nie masz karty? Zarejestruj się' : 'Masz już kartę? Zaloguj się'}
      </button>
    </form>
  );
}
