// Import dependencies
require("dotenv").config();
const cloudinary = require("cloudinary").v2;
const { requireAdmin } = require("./lib/auth");

function cleanEnv(value) {
  if (typeof value !== "string") {
    return "";
  }
  return value.trim().replace(/^['"]|['"]$/g, "");
}

const cloudName = cleanEnv(process.env.CLOUDINARY_CLOUD_NAME);
const apiKey = cleanEnv(process.env.CLOUDINARY_API_KEY);
const apiSecret = cleanEnv(process.env.CLOUDINARY_API_SECRET);

// Configure Cloudinary
cloudinary.config({
  cloud_name: cloudName,
  api_key: apiKey,
  api_secret: apiSecret,
});

exports.handler = async (event) => {
  // We only want to handle POST requests
  if (event.httpMethod !== "POST") {
    return {
      statusCode: 405,
      headers: { "Content-Type": "application/json" },
      body: "Method Not Allowed",
    };
  }

  try {
    requireAdmin(event);

    if (!cloudName || !apiKey || !apiSecret) {
      return {
        statusCode: 500,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          error:
            "Cloudinary environment variables are missing. Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET.",
          debug: {
            hasCloudName: Boolean(cloudName),
            hasApiKey: Boolean(apiKey),
            hasApiSecret: Boolean(apiSecret),
          },
        }),
      };
    }

    const { file } = JSON.parse(event.body);
    if (!file) {
      return {
        statusCode: 400,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ error: "Missing file in request body." }),
      };
    }

    // Upload the image to Cloudinary
    const result = await cloudinary.uploader.upload(file, {
      // You can add upload options here, e.g., folder, tags
      // folder: "ajtextiles", 
    });

    return {
      statusCode: 200,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url: result.secure_url }),
    };
  } catch (error) {
    const message = error?.message || "Unknown upload error";
    const isAuthError =
      message.includes("Invalid Signature") ||
      message.includes("api_key") ||
      message.includes("Authentication");

    return {
      statusCode: 500,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        error: message,
        hint: isAuthError
          ? "Cloudinary credentials are invalid or mismatched. Verify API key/secret pair from the same Cloudinary product environment, update .env, and restart Netlify dev."
          : undefined,
        debug: {
          hasCloudName: Boolean(cloudName),
          hasApiKey: Boolean(apiKey),
          hasApiSecret: Boolean(apiSecret),
        },
      }),
    };
  }
};
