require("dotenv").config();
const jwt = require("jsonwebtoken");

function cleanEnv(value) {
  if (typeof value !== "string") {
    return "";
  }
  return value.trim().replace(/^['"]|['"]$/g, "");
}

const jwtSecret = cleanEnv(process.env.JWT_SECRET);

function getBearerToken(event) {
  const authHeader =
    event?.headers?.authorization || event?.headers?.Authorization || "";
  if (!authHeader.startsWith("Bearer ")) {
    return "";
  }
  return authHeader.slice("Bearer ".length).trim();
}

function requireAdmin(event) {
  if (!jwtSecret) {
    const error = new Error("JWT_SECRET is missing.");
    error.statusCode = 500;
    throw error;
  }

  const token = getBearerToken(event);
  if (!token) {
    const error = new Error("Missing Authorization token.");
    error.statusCode = 401;
    throw error;
  }

  try {
    const payload = jwt.verify(token, jwtSecret);
    if (payload?.role !== "admin") {
      const error = new Error("Forbidden.");
      error.statusCode = 403;
      throw error;
    }
    return payload;
  } catch (error) {
    if (!error.statusCode) {
      error.statusCode = 401;
      error.message = "Invalid or expired token.";
    }
    throw error;
  }
}

function signAdminToken(admin) {
  if (!jwtSecret) {
    throw new Error("JWT_SECRET is missing.");
  }

  return jwt.sign(
    {
      sub: String(admin._id),
      username: admin.username,
      role: "admin",
    },
    jwtSecret,
    { expiresIn: "12h" },
  );
}

module.exports = {
  requireAdmin,
  signAdminToken,
};

