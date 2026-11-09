import { createApp } from './app.js';
import { createAuthClient } from './authClient.js';
import { config } from './config.js';
import { connect } from './db.js';

const { client, db } = await connect(config.mongoUrl, config.dbName);
const authClient = createAuthClient({ baseUrl: config.authServiceUrl, internalKey: config.internalKey });

const server = createApp({ db, client, config, authClient }).listen(config.port, () => {
  console.log(`api-service listening on :${config.port}`);
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => server.close(() => client.close().then(() => process.exit(0))));
}
