const { v2: cloudinary } = require("cloudinary");

const { cloudinary: cloudinaryEnv } = require("./env");

cloudinary.config({
  cloud_name: cloudinaryEnv.cloudName,
  api_key: cloudinaryEnv.apiKey,
  api_secret: cloudinaryEnv.apiSecret,
});

function assertCloudinaryReady() {
  if (!cloudinaryEnv.apiSecret) {
    throw new Error(
      "CLOUDINARY_API_SECRET is missing. Add it to backend/.env.local from the Cloudinary dashboard (API Keys).",
    );
  }
}

module.exports = { cloudinary, assertCloudinaryReady };
