export const config = {
  port: Number(process.env.PORT ?? 4001),
  mongoUrl: process.env.MONGO_URL ?? 'mongodb://localhost:27018/?directConnection=true',
  dbName: process.env.MONGO_DB ?? 'auth',
  jwtSecret: process.env.JWT_SECRET ?? 'dev-only-secret',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? '2h',
  internalKey: process.env.INTERNAL_KEY ?? 'dev-internal-key',
  apiServiceUrl: process.env.API_SERVICE_URL ?? 'http://localhost:4000',
  bcryptRounds: Number(process.env.BCRYPT_ROUNDS ?? 12),
};
