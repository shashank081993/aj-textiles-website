require("dotenv").config();
const { MongoClient } = require("mongodb");

function cleanEnv(value) {
  if (typeof value !== "string") {
    return "";
  }
  return value.trim().replace(/^['"]|['"]$/g, "");
}

const uri = cleanEnv(process.env.MONGODB_URI);
const dbName = cleanEnv(process.env.MONGODB_DB) || "ajtextiles";
const productsCollectionName =
  cleanEnv(process.env.MONGODB_PRODUCTS_COLLECTION) || "products";
const adminsCollectionName =
  cleanEnv(process.env.MONGODB_ADMINS_COLLECTION) || "admins";

let clientPromise;

function getClient() {
  if (!uri) {
    throw new Error("MONGODB_URI is missing.");
  }

  if (!clientPromise) {
    const client = new MongoClient(uri);
    clientPromise = client.connect();
  }

  return clientPromise;
}

async function getDb() {
  const client = await getClient();
  return client.db(dbName);
}

async function getCollections() {
  const db = await getDb();
  return {
    products: db.collection(productsCollectionName),
    admins: db.collection(adminsCollectionName),
  };
}

module.exports = {
  getCollections,
};

