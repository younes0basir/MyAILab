function required(name) {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

function readEnvKey(...names) {
  for (const name of names) {
    const value = process.env[name];
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return "";
}

function readClientUrls() {
  return (process.env.CLIENT_URL || "")
    .split(",")
    .map((value) => value.trim().replace(/\/$/, ""))
    .filter(Boolean);
}

const clientUrls = readClientUrls();

module.exports = {
  port: Number(process.env.PORT) || 3000,
  clientUrl: clientUrls.join(", ") || undefined,
  clientUrls,
  databaseUrl: required("DATABASE_URL"),
  databaseUrlUnpooled: process.env.DATABASE_URL_UNPOOLED,
  neonBranch: process.env.NEON_BRANCH,
  cloudinary: {
    cloudName: required("CLOUDINARY_CLOUD_NAME"),
    apiKey: required("CLOUDINARY_API_KEY"),
    apiSecret: process.env.CLOUDINARY_API_SECRET,
    keyName: process.env.CLOUDINARY_KEY_NAME,
  },
  nvidia: {
    requestTimeoutMs: Number(process.env.NVIDIA_REQUEST_TIMEOUT_MS) || 120_000,
    direct: {
      apiKey: readEnvKey("NVIDIA_API_KEY", "Nvidia_API_KEY", "NVAPI_KEY"),
      apiBaseUrl: (process.env.NVIDIA_API_BASE_URL || "https://ai.api.nvidia.com").replace(
        /\/$/,
        "",
      ),
    },
    orchestrator: {
      apiKey: readEnvKey(
        "NVIDIA_ORCHESTRATOR_API_KEY",
        "Nvidia_API_base",
        "NVIDIA_API_BASE_KEY",
        "nvidia_orchestrator_api_key",
      ),
      chatBaseUrl: (
        process.env.NVIDIA_ORCHESTRATOR_BASE_URL || "https://integrate.api.nvidia.com/v1"
      ).replace(/\/$/, ""),
      visualBaseUrl: (
        process.env.NVIDIA_ORCHESTRATOR_VISUAL_BASE_URL ||
        process.env.NVIDIA_API_BASE_URL ||
        "https://ai.api.nvidia.com"
      ).replace(/\/$/, ""),
    },
  },
  agnes: {
    apiKey: readEnvKey("agnes", "AGNES_API_KEY", "Agnes_API_KEY"),
    baseUrl: (process.env.AGNES_BASE_URL || "https://apihub.agnes-ai.com/v1").replace(/\/$/, ""),
    pollIntervalMs: Number(process.env.AGNES_POLL_INTERVAL_MS) || 1_500,
    pollTimeoutMs: Number(process.env.AGNES_POLL_TIMEOUT_MS) || 300_000,
    requestTimeoutMs: Number(process.env.AGNES_REQUEST_TIMEOUT_MS) || 30_000,
  },
};
