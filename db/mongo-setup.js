// Healthcheck kontenera mongo (mongosh uruchamiany w kontenerze, przez localhost).
// Kod 0 = replica set ma primary i wszyscy użytkownicy istnieją. Można uruchamiać wiele razy, dlatego
// Ansible odpala go też raz na starej bazie, zanim włączymy hasła (migracja serwera produkcyjnego).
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

const hello = run({ hello: 1 }); // działa bez logowania
if (!hello.setName) {
  const r = run({ replSetInitiate: { _id: 'rs0', members: [{ _id: 0, host: 'mongo:27017' }] } });
  print('replSetInitiate: ' + (r.ok ? 'ok' : r.errmsg));
  quit(1);
}
if (!hello.isWritablePrimary) quit(1); // trwa jeszcze wybór primary

if (!authenticated) {
  // pierwszy start z hasłami i brak użytkowników: wyjątek localhost pozwala założyć pierwszego
  const r = run({ createUser: ROOT, pwd: env.MONGO_ROOT_PASSWORD, roles: ['root'] });
  print('utworzono użytkownika ' + ROOT + ': ' + (r.ok ? 'ok' : r.errmsg));
  authenticated = login();
  if (!authenticated) quit(1);
}

// osobny użytkownik dla każdej usługi, z dostępem tylko do jej bazy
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
