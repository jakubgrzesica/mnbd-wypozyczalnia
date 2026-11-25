// Container healthcheck of the mongo service (mongosh, run inside the container over localhost).
// Exit 0 = replica set primary and all users exist. Idempotent, so Ansible also runs it once against
// an existing database before access control is switched on (migration of the production server).
const admin = db.getSiblingDB('admin');
const env = process.env;
const ROOT = env.MONGO_ROOT_USER || 'root';

const run = (command) => {
  try {
    return admin.runCommand(command);
  } catch (e) {
    return { ok: 0, codeName: e.codeName, errmsg: e.message };
  }
};
const login = () => {
  try {
    return admin.auth(ROOT, env.MONGO_ROOT_PASSWORD).ok === 1;
  } catch {
    return false;
  }
};

let authenticated = login();

const hello = run({ hello: 1 }); // allowed without authentication
if (!hello.setName) {
  const r = run({ replSetInitiate: { _id: 'rs0', members: [{ _id: 0, host: 'mongo:27017' }] } });
  print('replSetInitiate: ' + (r.ok ? 'ok' : r.errmsg));
  quit(1);
}
if (!hello.isWritablePrimary) quit(1); // election still in progress

if (!authenticated) {
  // first start with access control and no users yet: the localhost exception allows creating the first user
  const r = run({ createUser: ROOT, pwd: env.MONGO_ROOT_PASSWORD, roles: ['root'] });
  print('utworzono użytkownika ' + ROOT + ': ' + (r.ok ? 'ok' : r.errmsg));
  authenticated = login();
  if (!authenticated) quit(1);
}

// one user per service, each limited to its own database
const serviceUsers = [
  ['auth_svc', env.MONGO_AUTH_PASSWORD, 'auth'],
  ['api_svc', env.MONGO_API_PASSWORD, 'rental'],
];
for (const [user, pwd, dbName] of serviceUsers) {
  if (!admin.getUser(user)) {
    admin.createUser({ user, pwd, roles: [{ role: 'readWrite', db: dbName }] });
    print(`utworzono użytkownika ${user} (readWrite: ${dbName})`);
  }
}
quit(0);
