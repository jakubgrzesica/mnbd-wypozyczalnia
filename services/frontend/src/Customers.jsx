import { useEffect, useState } from 'react';
import { createCustomer, deleteCustomer, listCustomers, updateCustomer } from './api.js';
import { Field, Modal, fmtDate, useFlash, useForm } from './ui.jsx';

export default function Customers() {
  const [customers, setCustomers] = useState([]);
  const [q, setQ] = useState('');
  const [editing, setEditing] = useState(null); // {} = new customer
  const [flash, showFlash] = useFlash();

  const load = () => listCustomers({ q }).then(setCustomers).catch((err) => showFlash('error', err.message));

  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
  }, [q]);

  const remove = async (c) => {
    if (!confirm(`Usunąć klienta ${c.firstName} ${c.lastName} (razem z kontem w systemie)?`)) return;
    try {
      await deleteCustomer(c._id);
      showFlash('ok', `Usunięto klienta ${c.firstName} ${c.lastName}`);
      load();
    } catch (err) {
      showFlash('error', err.message);
    }
  };

  return (
    <div className="shelf">
      <aside className="card filters">
        <h2>Szukaj</h2>
        <Field label="Imię, nazwisko, telefon" value={q} onChange={(e) => setQ(e.target.value)} />
        <p className="count">Klientów: {customers.length}</p>
        <button onClick={() => setEditing({})}>Dodaj klienta</button>
      </aside>

      <section className="card">
        <h2>Klienci</h2>
        {flash}
        <table>
          <thead>
            <tr>
              <th>Klient</th>
              <th>Adres</th>
              <th>Telefon</th>
              <th>Rejestracja</th>
              <th>Wypoż.</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {customers.map((c) => (
              <tr key={c._id} className="static">
                <td className="title">
                  {c.lastName} {c.firstName}
                  <div className="muted small mono">{c._id}</div>
                </td>
                <td>{c.address}</td>
                <td className="time">{c.phone}</td>
                <td className="time">{fmtDate(c.registeredAt)}</td>
                <td className="time">{c.activeRentals} / 3</td>
                <td className="row-actions">
                  <button className="small ghost" onClick={() => setEditing(c)}>
                    Edytuj
                  </button>
                  <button className="small danger" onClick={() => remove(c)}>
                    Usuń
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {editing && (
        <CustomerForm
          customer={editing}
          onClose={() => setEditing(null)}
          onDone={(text) => {
            showFlash('ok', text);
            setEditing(null);
            load();
          }}
        />
      )}
    </div>
  );
}

function CustomerForm({ customer, onClose, onDone }) {
  const isNew = !customer._id;
  const [form, bind] = useForm({
    firstName: customer.firstName ?? '',
    lastName: customer.lastName ?? '',
    address: customer.address ?? '',
    phone: customer.phone ?? '',
  });
  const [error, setError] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      if (isNew) await createCustomer(form);
      else await updateCustomer(customer._id, form);
      onDone(isNew ? `Dodano klienta ${form.firstName} ${form.lastName}` : 'Zapisano dane klienta');
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <Modal label="Karta klienta" title={isNew ? 'Nowy klient' : `${customer.firstName} ${customer.lastName}`} onClose={onClose}>
      <form className="form-grid" onSubmit={submit}>
        <Field label="Imię" {...bind('firstName')} required />
        <Field label="Nazwisko" {...bind('lastName')} required />
        <Field label="Adres" {...bind('address')} required />
        <Field label="Telefon" {...bind('phone')} required />
        {error && <p className="error">{error}</p>}
        <button type="submit">{isNew ? 'Dodaj' : 'Zapisz'}</button>
      </form>
    </Modal>
  );
}
