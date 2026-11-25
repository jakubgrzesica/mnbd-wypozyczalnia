import { MongoClient } from 'mongodb';

// polskie sortowanie, strength 2 = bez rozróżniania wielkości liter ("Matrix" == "matrix")
export const PL_CI = { locale: 'pl', strength: 2 };

export async function connect(url, dbName) {
  const client = new MongoClient(url);
  await client.connect();
  const db = client.db(dbName);
  await ensureIndexes(db);
  return { client, db };
}

export async function ensureIndexes(db) {
  await db.collection('movies').createIndexes([
    { key: { title: 1 }, name: 'title_unique_ci', unique: true, collation: PL_CI },
    { key: { genre: 1 }, name: 'genre' },
  ]);
  await db.collection('customers').createIndexes([{ key: { lastName: 1, firstName: 1 }, name: 'name' }]);
  await db.collection('rentals').createIndexes([
    // każdy film ma jeden egzemplarz: najwyżej jedno aktywne wypożyczenie danego filmu
    {
      key: { 'movie._id': 1 },
      name: 'movie_active_unique',
      unique: true,
      partialFilterExpression: { active: true },
    },
    { key: { 'customer._id': 1, active: 1 }, name: 'customer_active' },
    { key: { rentedAt: -1 }, name: 'rentedAt' },
  ]);
}
