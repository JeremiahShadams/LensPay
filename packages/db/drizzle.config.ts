import { defineConfig } from 'drizzle-kit';

export default defineConfig({
  schema: './src/schema.ts',
  out: './drizzle',
  dialect: 'postgresql',
  dbCredentials: {
    connectionString: process.env.DATABASE_URL || 'postgresql://lenspay:lenspay_local_only@localhost:5432/lenspay',
  },
  verbose: true,
  strict: true,
});
