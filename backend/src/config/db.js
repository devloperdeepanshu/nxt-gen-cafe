const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');

let memoryServer = null;

async function connectDB() {
  const customUri = process.env.MONGODB_URI;

  if (customUri) {
    await mongoose.connect(customUri, { dbName: 'nxtgencafe', serverSelectionTimeoutMS: 10000 });
    const safeUri = customUri.replace(/\/\/([^:]+):([^@]+)@/, '//$1:***@');
    console.log(`[DB] Connected to MongoDB Atlas/External: ${safeUri} (db: nxtgencafe)`);
    return { mode: 'external', uri: safeUri };
  }

  // Try default local mongod first if running, otherwise start persistent embedded MongoDB
  const defaultLocal = 'mongodb://127.0.0.1:27017/nxtgencafe';
  try {
    await mongoose.connect(defaultLocal, { serverSelectionTimeoutMS: 1500 });
    console.log(`[DB] Connected to local MongoDB: ${defaultLocal}`);
    return { mode: 'local', uri: defaultLocal };
  } catch (_err) {
    await mongoose.disconnect().catch(() => {});
  }

  const { MongoMemoryServer } = require('mongodb-memory-server');
  const dbPath = path.resolve(__dirname, '../../data/db');
  fs.mkdirSync(dbPath, { recursive: true });

  const localMongod = path.resolve(__dirname, '../../.mongodb-bin/mongod.exe');
  const binaryOpts = fs.existsSync(localMongod) ? { systemBinary: localMongod } : undefined;

  memoryServer = await MongoMemoryServer.create({
    ...(binaryOpts ? { binary: binaryOpts } : {}),
    instance: {
      dbName: 'nxtgencafe',
      dbPath,
      storageEngine: 'wiredTiger'
    }
  });

  const uri = memoryServer.getUri('nxtgencafe');
  await mongoose.connect(uri);
  console.log(`[DB] Connected to persistent embedded MongoDB (wiredTiger) at ${dbPath}`);
  return { mode: 'embedded-persistent', uri, dbPath };
}

async function disconnectDB() {
  await mongoose.disconnect();
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}

module.exports = { connectDB, disconnectDB };
