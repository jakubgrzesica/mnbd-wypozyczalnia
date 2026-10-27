import { MongoClient } from 'mongodb';
import { createApiClient } from './apiClient.js';
import { createApp } from './app.js';
import { config } from './config.js';

const client = new MongoClient(config.mongoUrl);
await client.connect();
const db = client.db(config.dbName);
await db
  .collection('users')
  .createIndex({ login: 1 }, { name: 'login_unique_ci', unique: true, collation: { locale: 'pl', strength: 2 } });

const apiClient = createApiClient({ baseUrl: config.apiServiceUrl, internalKey: config.internalKey });

const server = createApp({ db, config, apiClient }).listen(config.port, () => {
  console.log(`auth-service listening on :${config.port}`);
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => server.close(() => client.close().then(() => process.exit(0))));
}
