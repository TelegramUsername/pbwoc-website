import { MongoClient, type Db } from "mongodb";

const uri = process.env.MONGODB_URI;
const dbName = process.env.MONGODB_DB ?? "pbwoc";

declare global {
  var _pbwocMongo: Promise<MongoClient> | undefined;
}

function client(): Promise<MongoClient> {
  if (!uri) {
    throw new Error("MONGODB_URI is not set");
  }
  // Cache across hot reloads in dev and across lambda invocations in prod.
  if (!global._pbwocMongo) {
    global._pbwocMongo = new MongoClient(uri).connect();
  }
  return global._pbwocMongo;
}

export async function db(): Promise<Db> {
  return (await client()).db(dbName);
}

export function mongoConfigured(): boolean {
  return Boolean(uri);
}
