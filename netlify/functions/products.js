require("dotenv").config();
const { ObjectId } = require("mongodb");
const { getCollections } = require("./lib/db");
const { requireAdmin } = require("./lib/auth");

function json(statusCode, body) {
  return {
    statusCode,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  };
}

function toProductResponse(doc) {
  return {
    id: String(doc._id),
    name: doc.name,
    price: doc.price,
    image: doc.image,
  };
}

function getIdFromEvent(event) {
  const idFromQuery = event?.queryStringParameters?.id;
  if (idFromQuery) {
    return idFromQuery;
  }

  try {
    const parsed = JSON.parse(event.body || "{}");
    return parsed.id || "";
  } catch (_error) {
    return "";
  }
}

exports.handler = async (event) => {
  try {
    const { products } = await getCollections();

    if (event.httpMethod === "GET") {
      const docs = await products.find({}).sort({ createdAt: -1 }).toArray();
      return json(200, docs.map(toProductResponse));
    }

    if (event.httpMethod === "POST") {
      requireAdmin(event);
      const { name, price, image } = JSON.parse(event.body || "{}");

      if (!name || !price || !image) {
        return json(400, { error: "name, price and image are required." });
      }

      const now = new Date();
      const result = await products.insertOne({
        name,
        price,
        image,
        createdAt: now,
        updatedAt: now,
      });

      const created = await products.findOne({ _id: result.insertedId });
      return json(201, toProductResponse(created));
    }

    if (event.httpMethod === "PUT") {
      requireAdmin(event);
      const { id, name, price, image } = JSON.parse(event.body || "{}");

      if (!id || !name || !price || !image) {
        return json(400, { error: "id, name, price and image are required." });
      }

      const objectId = new ObjectId(id);
      const result = await products.updateOne(
        { _id: objectId },
        {
          $set: {
            name,
            price,
            image,
            updatedAt: new Date(),
          },
        },
      );

      if (!result.matchedCount) {
        return json(404, { error: "Product not found." });
      }

      const updated = await products.findOne({ _id: objectId });
      return json(200, toProductResponse(updated));
    }

    if (event.httpMethod === "DELETE") {
      requireAdmin(event);
      const id = getIdFromEvent(event);
      if (!id) {
        return json(400, { error: "id is required." });
      }

      const result = await products.deleteOne({ _id: new ObjectId(id) });
      if (!result.deletedCount) {
        return json(404, { error: "Product not found." });
      }

      return json(200, { ok: true });
    }

    return json(405, { error: "Method Not Allowed" });
  } catch (error) {
    const statusCode = error.statusCode || 500;
    return json(statusCode, { error: error.message || "Server error." });
  }
};

