import { MongoClient } from 'mongodb';

export const DEFAULT_DB_NAME = 'agile_assessment';

const globalForMongo = globalThis;

function getMongoUri() {
  const uri = process.env.MONGODB_URI?.trim();
  if (!uri || (!uri.startsWith('mongodb://') && !uri.startsWith('mongodb+srv://'))) {
    const err = new Error('MONGODB_URI is missing or invalid; expected mongodb:// or mongodb+srv://');
    err.code = 'MISSING_MONGODB_URI';
    throw err;
  }
  return uri;
}

export function getDbName() {
  return process.env.MONGODB_DB?.trim() || DEFAULT_DB_NAME;
}

export async function getClient() {
  const uri = getMongoUri();
  if (globalForMongo._mongoClientPromise && globalForMongo._mongoUri === uri) {
    return globalForMongo._mongoClientPromise;
  }

  const client = new MongoClient(uri, {
    appName: 'agile-assessment-ai',
    maxPoolSize: 10,
    minPoolSize: 0,
    maxIdleTimeMS: 60000,
    serverSelectionTimeoutMS: 8000,
    connectTimeoutMS: 10000,
    socketTimeoutMS: 20000,
  });

  client.on('close', () => {
    if (globalForMongo._mongoUri === uri) {
      globalForMongo._mongoClientPromise = null;
      globalForMongo._mongoIndexesPromise = null;
    }
  });

  globalForMongo._mongoUri = uri;
  globalForMongo._mongoIndexesPromise = null;
  globalForMongo._mongoClientPromise = client.connect().catch((err) => {
    if (globalForMongo._mongoUri === uri) {
      globalForMongo._mongoClientPromise = null;
      globalForMongo._mongoIndexesPromise = null;
    }
    throw err;
  });

  return globalForMongo._mongoClientPromise;
}

export async function ensureIndexes(db) {
  if (!globalForMongo._mongoIndexesPromise) {
    globalForMongo._mongoIndexesPromise = Promise.all([
      db.collection('questions').createIndex({ assignment: 1, number: 1 }),
      db.collection('attempts').createIndex({ usn: 1 }, { unique: true }),
      db.collection('attempts').createIndex({ email: 1 }, { unique: true }),
      db.collection('attempts').createIndex({ verifyId: 1 }, { unique: true, sparse: true }),
      db.collection('admins').createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
    ]).catch((err) => {
      globalForMongo._mongoIndexesPromise = null;
      throw err;
    });
  }
  await globalForMongo._mongoIndexesPromise;
}

export async function getDb({ withIndexes = true } = {}) {
  const client = await getClient();
  const db = client.db(getDbName());
  if (withIndexes) {
    await ensureIndexes(db);
  }
  return db;
}

export function isDbUnavailableError(err) {
  if (!err) return false;
  const name = err.name || '';
  const msg = err.message || '';
  return (
    err.code === 'MISSING_MONGODB_URI' ||
    name.includes('MongoServerSelection') ||
    name.includes('MongoNetwork') ||
    /ECONNREFUSED|ENOTFOUND|ETIMEDOUT|querySrv/i.test(msg)
  );
}
