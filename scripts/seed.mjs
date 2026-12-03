import { readFileSync } from 'node:fs';
import { ensureIndexes, getClient, getDbName } from '../lib/mongodb.js';

for (const envFile of ['.env.local', '.env']) {
  if (!process.env.MONGODB_URI) {
    try {
      process.loadEnvFile(envFile);
    } catch {
      // Ignore missing env file; environment variables may be injected directly.
    }
  }
}

let client;
try {
  client = await getClient();
  const db = client.db(getDbName());
  const filePath = process.argv[2];

  if (filePath) {
    const questions = JSON.parse(readFileSync(filePath, 'utf8'));
    await db.collection('questions').bulkWrite(
      questions.map((q) => ({
        replaceOne: { filter: { _id: q._id }, replacement: q, upsert: true },
      }))
    );
    console.log('Imported', questions.length, 'questions into', getDbName());
  }

  await ensureIndexes(db);
  const count = await db.collection('questions').countDocuments();
  console.log('Verified indexes in', getDbName(), '— questions in DB:', count);
} catch (err) {
  console.error('Seed failed:', err.message);
  if (/ECONNREFUSED|ENOTFOUND|ETIMEDOUT|querySrv|Server selection/i.test(err.message)) {
    console.error(
      'Check MongoDB Atlas Network Access (allow your IP or 0.0.0.0/0 for Vercel), cluster hostname, and DNS/network connectivity.'
    );
  }
  process.exitCode = 1;
} finally {
  if (client) {
    await client.close().catch(() => {});
  }
}
