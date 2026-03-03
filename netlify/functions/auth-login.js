require("dotenv").config();
const bcrypt = require("bcryptjs");
const { getCollections } = require("./lib/db");
const { signAdminToken } = require("./lib/auth");

function json(statusCode, body) {
  return {
    statusCode,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  };
}

exports.handler = async (event) => {
  if (event.httpMethod !== "POST") {
    return json(405, { error: "Method Not Allowed" });
  }

  try {
    const { username, password } = JSON.parse(event.body || "{}");

    if (!username || !password) {
      return json(400, { error: "username and password are required." });
    }

    const { admins } = await getCollections();
    const admin = await admins.findOne({ username });

    if (!admin) {
      return json(401, { error: "Invalid credentials." });
    }

    const storedHash = admin.passwordHash || "";
    let valid = false;

    if (storedHash.startsWith("$2")) {
      valid = await bcrypt.compare(password, storedHash);
    } else {
      // One-time compatibility path for temporary plain-text value.
      valid = storedHash === password;
      if (valid) {
        const upgradedHash = await bcrypt.hash(password, 12);
        await admins.updateOne(
          { _id: admin._id },
          {
            $set: {
              passwordHash: upgradedHash,
              updatedAt: new Date(),
            },
          },
        );
      }
    }

    if (!valid) {
      return json(401, { error: "Invalid credentials." });
    }

    const token = signAdminToken(admin);
    return json(200, {
      token,
      username: admin.username,
    });
  } catch (error) {
    return json(500, { error: error.message || "Login failed." });
  }
};

