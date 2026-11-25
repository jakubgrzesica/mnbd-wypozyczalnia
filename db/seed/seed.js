// Dane startowe wypożyczalni. Uruchamiane przez mongosh; ponowne uruchomienie nic nie psuje (gdy dane są, pomija).
// Konta demo: admin / Admin123!, klienci anowak, pwisniewski, kwojcik, mkaminski, tlewandowski / Haslo123!

const rental = db.getSiblingDB('rental');
const auth = db.getSiblingDB('auth');

if (rental.movies.countDocuments() > 0) {
  print('seed: data already present, skipping');
  quit(0);
}

const now = new Date();
const daysAgo = (d, h = 0) => new Date(now.getTime() - (d * 24 + h) * 3600 * 1000);
const plus2d = (date) => new Date(date.getTime() + 2 * 24 * 3600 * 1000);

// ---------- walidacja dokumentów ----------
rental.createCollection('movies', {
  validator: {
    $jsonSchema: {
      bsonType: 'object',
      required: ['title', 'genre', 'director', 'durationMin', 'rating', 'addedAt'],
      properties: {
        title: { bsonType: 'string', minLength: 1 },
        genre: { bsonType: 'string' },
        director: { bsonType: 'string' },
        durationMin: { bsonType: 'int', minimum: 1, maximum: 600 },
        rating: { bsonType: ['double', 'int'], minimum: 1, maximum: 10 },
        description: { bsonType: 'string' },
        actors: { bsonType: 'array', items: { bsonType: 'string' } },
        addedAt: { bsonType: 'date' },
      },
    },
  },
});

rental.createCollection('customers', {
  validator: {
    $jsonSchema: {
      bsonType: 'object',
      required: ['firstName', 'lastName', 'address', 'phone', 'registeredAt'],
      properties: {
        firstName: { bsonType: 'string', minLength: 1 },
        lastName: { bsonType: 'string', minLength: 1 },
        address: { bsonType: 'string' },
        phone: { bsonType: 'string' },
        registeredAt: { bsonType: 'date' },
      },
    },
  },
});

rental.createCollection('rentals', {
  validator: {
    $jsonSchema: {
      bsonType: 'object',
      required: ['customer', 'movie', 'rentedAt', 'dueAt', 'active'],
      properties: {
        customer: { bsonType: 'object', required: ['_id', 'firstName', 'lastName'] },
        movie: { bsonType: 'object', required: ['_id', 'title'] },
        rentedAt: { bsonType: 'date' },
        dueAt: { bsonType: 'date' },
        returnedAt: { bsonType: ['date', 'null'] },
        active: { bsonType: 'bool' },
      },
    },
  },
});

auth.createCollection('users', {
  validator: {
    $jsonSchema: {
      bsonType: 'object',
      required: ['login', 'passwordHash', 'role', 'createdAt'],
      properties: {
        login: { bsonType: 'string' },
        passwordHash: { bsonType: 'string', pattern: '^\\$2[aby]\\$' },
        role: { enum: ['admin', 'user'] },
        customerId: { bsonType: ['objectId', 'null'] },
        createdAt: { bsonType: 'date' },
      },
    },
  },
});

// ---------- filmy ----------
const m = (n) => ObjectId('651000000000000000000' + String(n).padStart(3, '0'));
const movies = [
  ['Skazani na Shawshank', 'Dramat', 'Frank Darabont', 142, 9.3, 'Niesłusznie skazany bankier odnajduje nadzieję i przyjaźń w więzieniu Shawshank.', ['Tim Robbins', 'Morgan Freeman', 'Bob Gunton'], 60],
  ['Ojciec chrzestny', 'Kryminał', 'Francis Ford Coppola', 175, 9.2, 'Saga rodziny Corleone i przekazanie władzy w mafijnym imperium.', ['Marlon Brando', 'Al Pacino', 'James Caan'], 58],
  ['Mroczny Rycerz', 'Akcja', 'Christopher Nolan', 152, 9.0, 'Batman staje do walki z Jokerem, który pogrąża Gotham w chaosie.', ['Christian Bale', 'Heath Ledger', 'Aaron Eckhart'], 55],
  ['Pulp Fiction', 'Kryminał', 'Quentin Tarantino', 154, 8.9, 'Przeplatające się historie gangsterów, boksera i pary drobnych rabusiów.', ['John Travolta', 'Uma Thurman', 'Samuel L. Jackson'], 50],
  ['Incepcja', 'Sci-Fi', 'Christopher Nolan', 148, 8.8, 'Złodziej kradnący sekrety ze snów dostaje zadanie zaszczepienia idei.', ['Leonardo DiCaprio', 'Joseph Gordon-Levitt', 'Elliot Page'], 45],
  ['Matrix', 'Sci-Fi', 'Lana Wachowski, Lilly Wachowski', 136, 8.7, 'Haker odkrywa, że świat, który zna, jest symulacją.', ['Keanu Reeves', 'Laurence Fishburne', 'Carrie-Anne Moss'], 40],
  ['Forrest Gump', 'Dramat', 'Robert Zemeckis', 142, 8.8, 'Życie prostodusznego człowieka splata się z historią Ameryki.', ['Tom Hanks', 'Robin Wright', 'Gary Sinise'], 35],
  ['Interstellar', 'Sci-Fi', 'Christopher Nolan', 169, 8.7, 'Ekspedycja przez tunel czasoprzestrzenny w poszukiwaniu nowego domu dla ludzkości.', ['Matthew McConaughey', 'Anne Hathaway', 'Jessica Chastain'], 30],
  ['Dzień świra', 'Komedia', 'Marek Koterski', 93, 7.7, 'Jeden dzień z życia neurotycznego nauczyciela Adasia Miauczyńskiego.', ['Marek Kondrat', 'Janina Traczykówna', 'Michał Koterski'], 25],
  ['Seksmisja', 'Komedia', 'Juliusz Machulski', 117, 7.9, 'Dwóch mężczyzn budzi się z hibernacji w świecie zamieszkanym wyłącznie przez kobiety.', ['Jerzy Stuhr', 'Olgierd Łukaszewicz', 'Bożena Stryjkówna'], 20],
  ['Parasite', 'Thriller', 'Bong Joon-ho', 132, 8.5, 'Uboga rodzina Kimów krok po kroku infiltruje dom zamożnych Parków.', ['Song Kang-ho', 'Lee Sun-kyun', 'Cho Yeo-jeong'], 15],
  ['Gladiator', 'Akcja', 'Ridley Scott', 155, 8.5, 'Zdradzony generał rzymski powraca jako gladiator, by pomścić rodzinę.', ['Russell Crowe', 'Joaquin Phoenix', 'Connie Nielsen'], 10],
].map(([title, genre, director, durationMin, rating, description, actors, added], i) => ({
  _id: m(i + 1),
  title,
  genre,
  director,
  durationMin: NumberInt(durationMin),
  rating: Double(rating),
  description,
  actors,
  addedAt: daysAgo(added),
}));
rental.movies.insertMany(movies);

// ---------- klienci + konta ----------
const c = (n) => ObjectId('650000000000000000000' + String(n).padStart(3, '0'));
const customers = [
  ['Anna', 'Nowak', 'Katowice, ul. Bankowa 12/4', '+48 600 100 201', 'anowak', 40],
  ['Piotr', 'Wiśniewski', 'Sosnowiec, ul. 3 Maja 33', '+48 600 100 202', 'pwisniewski', 32],
  ['Katarzyna', 'Wójcik', 'Gliwice, ul. Zwycięstwa 5', '+48 600 100 203', 'kwojcik', 21],
  ['Michał', 'Kamiński', 'Chorzów, ul. Wolności 18/2', '+48 600 100 204', 'mkaminski', 14],
  ['Tomasz', 'Lewandowski', 'Bytom, ul. Piekarska 7', '+48 600 100 205', 'tlewandowski', 6],
].map(([firstName, lastName, address, phone, login, registered], i) => ({
  customer: { _id: c(i + 1), firstName, lastName, address, phone, registeredAt: daysAgo(registered) },
  login,
}));
rental.customers.insertMany(customers.map((x) => x.customer));

const ADMIN_HASH = '$2b$12$.llOP/oX.2EornKFVWVmcuD6YWPJfswWZiLrQq6qsfBGGNULruXVG';
const USER_HASH = '$2b$12$pLelRZhxeYqVYI4HaQIqouQiAjMvpFeRhAxF.lTLetI6YXhU0b1sq';
auth.users.insertMany([
  { _id: ObjectId('652000000000000000000000'), login: 'admin', passwordHash: ADMIN_HASH, role: 'admin', customerId: null, createdAt: daysAgo(60) },
  ...customers.map((x, i) => ({
    _id: ObjectId('652000000000000000000' + String(i + 1).padStart(3, '0')),
    login: x.login,
    passwordHash: USER_HASH,
    role: 'user',
    customerId: x.customer._id,
    createdAt: x.customer.registeredAt,
  })),
]);

// ---------- wypożyczenia: 4 aktywne (jedno po terminie) + 2 zwrócone ----------
const snap = (i) => {
  const { _id, firstName, lastName, phone } = customers[i].customer;
  return { _id, firstName, lastName, phone };
};
const mv = (i) => ({ _id: movies[i]._id, title: movies[i].title });
const rent = (ci, mi, rentedAt, returnedAt = null) => ({
  customer: snap(ci),
  movie: mv(mi),
  rentedAt,
  dueAt: plus2d(rentedAt),
  returnedAt,
  active: returnedAt === null,
});
rental.rentals.insertMany([
  rent(0, 2, daysAgo(1, 3)),
  rent(0, 4, daysAgo(0, 5)),
  rent(1, 5, daysAgo(1, 10)),
  rent(2, 8, daysAgo(3, 2)), // po terminie
  rent(3, 0, daysAgo(10), daysAgo(8, 4)),
  rent(4, 9, daysAgo(5), daysAgo(4)),
]);

print(`seed: ${rental.movies.countDocuments()} movies, ${rental.customers.countDocuments()} customers, ` +
  `${auth.users.countDocuments()} users, ${rental.rentals.countDocuments({ active: true })} active rentals`);
