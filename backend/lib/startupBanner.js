const { styleText } = require("node:util");

const { version } = require("../package.json");

function mask(value, keepStart = 4, keepEnd = 0) {
  if (!value) return styleText("dim", "not set");
  if (value.length <= keepStart + keepEnd) {
    return styleText("dim", "••••••••");
  }
  const start = value.slice(0, keepStart);
  const end = keepEnd ? value.slice(-keepEnd) : "";
  return `${start}${"•".repeat(8)}${end}`;
}

function parseDatabaseUrl(url) {
  try {
    const parsed = new URL(url);
    return {
      host: parsed.hostname,
      database: parsed.pathname.replace(/^\//, "") || "—",
      user: decodeURIComponent(parsed.username) || "—",
      pooled: parsed.hostname.includes("-pooler"),
      ssl: parsed.searchParams.get("sslmode") ?? "—",
    };
  } catch {
    return null;
  }
}

function row(label, value, valueStyle = "") {
  const labelCol = styleText("dim", `${label.padEnd(16)}`);
  const text =
    valueStyle && typeof valueStyle === "string"
      ? styleText(valueStyle, String(value))
      : String(value);
  return `  ${labelCol} ${text}`;
}

function section(title) {
  return [
    "",
    styleText("bold", `  ${title}`),
    styleText("dim", "  " + "─".repeat(42)),
  ];
}

function logStartup({ port, env, loadedEnvFiles = [] }) {
  const mode = process.env.NODE_ENV || "development";
  const watch = process.argv.includes("--watch");
  const baseUrl = `http://localhost:${port}`;
  const db = parseDatabaseUrl(env.databaseUrl);
  const dbDirect = env.databaseUrlUnpooled
    ? parseDatabaseUrl(env.databaseUrlUnpooled)
    : null;
  const cloudinaryReady = Boolean(env.cloudinary.apiSecret);

  const lines = [
    "",
    styleText("cyan", "  ╭──────────────────────────────────────────╮"),
    styleText(
      "cyan",
      "  │") +
      styleText("bold", "  MyAILab API".padEnd(42)) +
      styleText("cyan", "│"),
    styleText("cyan", "  ╰──────────────────────────────────────────╯"),
    "",
    row("Version", `v${version}`),
    row("Environment", mode, mode === "production" ? "yellow" : "green"),
    row("Node", process.version),
    row("Process", watch ? "watch (hot reload)" : "single run"),
    ...section("Environment files"),
  ];

  if (loadedEnvFiles.length === 0) {
    lines.push(row("Loaded", styleText("yellow", "none — using process env only")));
  } else {
    for (const { file, count } of loadedEnvFiles) {
      lines.push(row(file, `${count} variable${count === 1 ? "" : "s"}`));
    }
  }

  lines.push(
    ...section("Server"),
    row("URL", baseUrl, "blue"),
    row("Health", `${baseUrl}/api/health`, "blue"),
    row("JSON body", "enabled"),
    row(
      "CORS origin",
      env.clientUrl ?? styleText("dim", "any (set CLIENT_URL)"),
    ),
    ...section("Neon Postgres"),
    row("Branch", env.neonBranch ?? styleText("dim", "—")),
  );

  if (db) {
    lines.push(
      row("Host", db.host),
      row("Database", db.database),
      row("User", db.user),
      row("Pooler", db.pooled ? "yes (pooled)" : "no (direct)"),
      row("SSL mode", db.ssl),
    );
    if (dbDirect?.host && dbDirect.host !== db.host) {
      lines.push(row("Direct host", dbDirect.host));
    }
  } else {
    lines.push(row("DATABASE_URL", styleText("red", "invalid or missing")));
  }

  lines.push(
    ...section("Cloudinary"),
    row("Cloud name", env.cloudinary.cloudName),
    row("API key", mask(env.cloudinary.apiKey)),
    row(
      "Key name",
      env.cloudinary.keyName ?? styleText("dim", "—"),
    ),
    row(
      "API secret",
      cloudinaryReady
        ? styleText("green", "configured")
        : styleText("yellow", "missing — add CLOUDINARY_API_SECRET"),
    ),
    ...section("Agnes Video"),
    row("API key", mask(env.agnes.apiKey)),
    row("Base URL", env.agnes.baseUrl),
    "",
    styleText("green", "  ● Server listening") +
      styleText("dim", `  ${baseUrl}`),
    "",
  );

  for (const line of lines) {
    console.log(line);
  }
}

module.exports = { logStartup };
