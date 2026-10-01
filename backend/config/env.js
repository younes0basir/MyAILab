function required(name) {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

module.exports = {
  port: Number(process.env.PORT) || 3000,
  clientUrl: process.env.CLIENT_URL?.replace(/\/$/, ""),
  databaseUrl: required("DATABASE_URL"),
  databaseUrlUnpooled: process.env.DATABASE_URL_UNPOOLED,
  neonBranch: process.env.NEON_BRANCH,
  cloudinary: {
    cloudName: required("CLOUDINARY_CLOUD_NAME"),
    apiKey: required("CLOUDINARY_API_KEY"),
    apiSecret: process.env.CLOUDINARY_API_SECRET,
    keyName: process.env.CLOUDINARY_KEY_NAME,
  },
};
