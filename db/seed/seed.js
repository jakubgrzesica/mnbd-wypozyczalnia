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
// konkretna godzina dnia sprzed `d` dni (zegar serwera to UTC; 8–17 UTC to godziny pracy wypożyczalni)
const at = (d, hh, mm, ss) => {
  const t = daysAgo(d);
  t.setUTCHours(hh, mm, ss, 0);
  return t;
};
// cofnięcie o minuty i sekundy – wypożyczenia nie wypadają o „okrągłych” godzinach
const shift = (date, mm, ss) => new Date(date.getTime() - (mm * 60 + ss) * 1000);

// Identyfikatory jak przy zwykłym wprowadzaniu danych: jedna sesja, kolejne dokumenty co 1–6 sekund.
// Budowa jak w ObjectId tworzonym przez MongoDB: 4 B czas, 5 B wspólna losowa część procesu, 3 B licznik.
const idBase = new ObjectId().toHexString();
let idTime = Math.floor(now.getTime() / 1000) - 150;
let idCounter = parseInt(idBase.slice(18), 16);
const ID_STEPS = [3, 1, 4, 2, 5, 2, 6, 1, 3, 2, 4, 3, 5, 1, 2];
let idNo = 0;
const nextId = () => {
  idTime += ID_STEPS[idNo++ % ID_STEPS.length];
  idCounter = (idCounter + 1) % 0x1000000;
  return ObjectId(idTime.toString(16).padStart(8, '0') + idBase.slice(8, 18) + idCounter.toString(16).padStart(6, '0'));
};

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
// identyfikatory trzymamy w zmiennych, bo wypożyczenia i konta się do nich odwołują
const MOVIE_TIMES = [[9, 14, 52], [15, 41, 7], [11, 3, 38], [13, 27, 15], [10, 48, 3], [14, 6, 44],
  [12, 19, 29], [16, 32, 11], [9, 57, 48], [14, 11, 36], [11, 44, 2], [16, 8, 57]];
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
  _id: nextId(),
  title,
  genre,
  director,
  durationMin: NumberInt(durationMin),
  rating: Double(rating),
  description,
  actors,
  addedAt: at(added, ...MOVIE_TIMES[i]),
}));
rental.movies.insertMany(movies);

// ---------- klienci + konta ----------
const CUSTOMER_TIMES = [[10, 22, 41], [15, 47, 9], [12, 5, 33], [16, 18, 26], [9, 36, 54]];
const customers = [
  ['Anna', 'Nowak', 'Katowice, ul. Bankowa 12/4', '+48 600 100 201', 'anowak', 40],
  ['Piotr', 'Wiśniewski', 'Sosnowiec, ul. 3 Maja 33', '+48 600 100 202', 'pwisniewski', 32],
  ['Katarzyna', 'Wójcik', 'Gliwice, ul. Zwycięstwa 5', '+48 600 100 203', 'kwojcik', 21],
  ['Michał', 'Kamiński', 'Chorzów, ul. Wolności 18/2', '+48 600 100 204', 'mkaminski', 14],
  ['Tomasz', 'Lewandowski', 'Bytom, ul. Piekarska 7', '+48 600 100 205', 'tlewandowski', 6],
].map(([firstName, lastName, address, phone, login, registered], i) => ({
  customer: { _id: nextId(), firstName, lastName, address, phone, registeredAt: at(registered, ...CUSTOMER_TIMES[i]) },
  login,
}));
rental.customers.insertMany(customers.map((x) => x.customer));

const ADMIN_HASH = '$2b$12$.llOP/oX.2EornKFVWVmcuD6YWPJfswWZiLrQq6qsfBGGNULruXVG';
const USER_HASH = '$2b$12$pLelRZhxeYqVYI4HaQIqouQiAjMvpFeRhAxF.lTLetI6YXhU0b1sq';
auth.users.insertMany([
  { _id: nextId(), login: 'admin', passwordHash: ADMIN_HASH, role: 'admin', customerId: null, createdAt: at(60, 8, 12, 37) },
  ...customers.map((x, i) => ({
    _id: nextId(),
    login: x.login,
    passwordHash: USER_HASH,
    role: 'user',
    customerId: x.customer._id,
    // konto powstaje kilka sekund po profilu klienta, jak przy rejestracji
    createdAt: new Date(x.customer.registeredAt.getTime() + [3, 2, 5, 4, 2][i] * 1000),
  })),
]);

// ---------- wypożyczenia: 4 aktywne (jedno po terminie) + 2 zwrócone ----------
const snap = (i) => {
  const { _id, firstName, lastName, phone } = customers[i].customer;
  return { _id, firstName, lastName, phone };
};
const mv = (i) => ({ _id: movies[i]._id, title: movies[i].title });
const rent = (ci, mi, rentedAt, returnedAt = null) => ({
  _id: nextId(),
  customer: snap(ci),
  movie: mv(mi),
  rentedAt,
  dueAt: plus2d(rentedAt),
  returnedAt,
  active: returnedAt === null,
});
rental.rentals.insertMany([
  rent(0, 2, shift(daysAgo(1, 3), 17, 42)),
  rent(0, 4, shift(daysAgo(0, 5), 8, 9)),
  rent(1, 5, shift(daysAgo(1, 10), 41, 26)),
  rent(2, 8, shift(daysAgo(3, 2), 23, 51)), // po terminie
  rent(3, 0, shift(daysAgo(10), 36, 14), shift(daysAgo(8, 4), 12, 3)),
  rent(4, 9, shift(daysAgo(5), 5, 48), shift(daysAgo(4), 52, 19)),
]);

print(`seed: ${rental.movies.countDocuments()} movies, ${rental.customers.countDocuments()} customers, ` +
  `${auth.users.countDocuments()} users, ${rental.rentals.countDocuments({ active: true })} active rentals`);
