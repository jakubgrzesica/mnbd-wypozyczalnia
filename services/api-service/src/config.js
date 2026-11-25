export const config = {
  port: Number(process.env.PORT ?? 4000),
  mongoUrl: process.env.MONGO_URL ?? 'mongodb://api_svc:dev-api-pass@localhost:27018/?directConnection=true&authSource=admin',
  dbName: process.env.MONGO_DB ?? 'rental',
  jwtSecret: process.env.JWT_SECRET ?? 'dev-only-secret',
  internalKey: process.env.INTERNAL_KEY ?? 'dev-internal-key',
  authServiceUrl: process.env.AUTH_SERVICE_URL ?? 'http://localhost:4001',
};
