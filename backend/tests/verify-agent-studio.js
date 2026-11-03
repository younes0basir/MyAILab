// Dependency-free contract check for GET /api/ai/agents (Agent Studio inventory).
// Run with: node backend/tests/verify-agent-studio.js
// Requires the backend to be running on http://localhost:3000 (npm run dev:backend).
//
// Verifies the response is grounded: only confirmed agents appear, statuses are
// "unknown", execution is not supported, and no secrets are leaked.

const BASE = process.env.AGENT_STUDIO_BASE_URL || "http://localhost:3000";

/** @param {string} url @param {RequestInit} [init] */
async function send(url, init) {
  const response = await fetch(url, init);
  const text = await response.text();
  let data = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = text;
    }
  }
  return { status: response.status, data, headers: response.headers };
}

let failures = 0;
function check(name, condition, detail) {
  if (condition) {
    console.log(`  ok  ${name}`);
  } else {
    failures += 1;
    console.error(`  FAIL ${name}${detail ? ` — ${detail}` : ""}`);
  }
}

async function main() {
  const email = `studio-test-${Date.now()}@example.com`;
  const password = "test-password-123";
  const username = `studio${Date.now()}`;

  // Register to get a session cookie.
  const reg = await send(`${BASE}/api/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password, username }),
  });
  check("register returns 201", reg.status === 201, `got ${reg.status}`);
  if (reg.status !== 201) {
    console.error("Cannot proceed without a session.");
    process.exit(1);
  }
  const cookie = reg.headers.get("set-cookie");
  if (!cookie) {
    console.error("No session cookie returned.");
    process.exit(1);
  }
  const sessionCookie = cookie.split(";")[0];

  // Unauthorized request returns 401.
  const unauth = await send(`${BASE}/api/ai/agents`);
  check("unauthenticated returns 401", unauth.status === 401, `got ${unauth.status}`);

  // Authenticated request returns the inventory.
  const res = await send(`${BASE}/api/ai/agents`, {
    headers: { Cookie: sessionCookie },
  });
  check("authenticated returns 200", res.status === 200, `got ${res.status}`);
  if (res.status !== 200 || !res.data || typeof res.data !== "object") {
    console.error("No inventory returned.");
    process.exit(1);
  }

  const { agents, services, execution } = res.data;

  // Agents
  check("agents is an array", Array.isArray(agents));
  check(
    "agents has 10 entries (4 runtime + 2 NIM sub-agents + 4 configured)",
    agents.length === 10,
    `got ${agents.length}`,
  );

  const ids = agents.map((a) => a.id);
  for (const id of [
    "router",
    "chat",
    "image",
    "video",
    "nim-nemotron-omni",
    "nim-qwen-image-edit-nvpcb",
    "planner",
    "code",
    "synthesis",
    "context",
  ]) {
    check(`agent ${id} present`, ids.includes(id));
  }

  for (const agent of agents) {
    check(`${agent.id} has status "unknown"`, agent.status === "unknown", `got ${agent.status}`);
    check(`${agent.id} has currentTask null`, agent.currentTask === null);
    check(`${agent.id} has lastActivity null`, agent.lastActivity === null);
    check(`${agent.id} has children array`, Array.isArray(agent.children));
    check(`${agent.id} has capabilities array`, Array.isArray(agent.capabilities));
    check(`${agent.id} has runtime field`, agent.runtime === "active" || agent.runtime === "configured");
    // No secrets leaked
    const json = JSON.stringify(agent);
    check(`${agent.id} leaks no api key`, !/nvapi-|sk-|api[_-]?secret/i.test(json));
  }

  // Runtime agents: router has children chat/image/video; chat/image/video have parentId router
  const router = agents.find((a) => a.id === "router");
  check("router.parentId is null", router.parentId === null);
  check("router.children includes chat/image/video",
    ["chat", "image", "video"].every((c) => router.children.includes(c)),
    `got ${router.children.join(",")}`);

  for (const id of ["chat", "image", "video"]) {
    const agent = agents.find((a) => a.id === id);
    check(`${id}.parentId is router`, agent.parentId === "router");
    check(`${id}.runtime is active`, agent.runtime === "active");
  }

  const omniSub = agents.find((a) => a.id === "nim-nemotron-omni");
  check("nim-nemotron-omni.parentId is chat", omniSub?.parentId === "chat");
  check("nim-nemotron-omni.runtime is active", omniSub?.runtime === "active");
  check(
    "nim-nemotron-omni.model is the omni reasoning model",
    omniSub?.model === "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning",
  );
  check(
    "chat.children includes nim-nemotron-omni",
    agents.find((a) => a.id === "chat")?.children?.includes("nim-nemotron-omni"),
  );

  const nvpcbSub = agents.find((a) => a.id === "nim-qwen-image-edit-nvpcb");
  check("nim-qwen-image-edit-nvpcb.parentId is image", nvpcbSub?.parentId === "image");
  check("nim-qwen-image-edit-nvpcb.runtime is active", nvpcbSub?.runtime === "active");
  check(
    "image.children includes nim-qwen-image-edit-nvpcb",
    agents.find((a) => a.id === "image")?.children?.includes("nim-qwen-image-edit-nvpcb"),
  );

  // Configured roles are not invoked
  for (const id of ["planner", "code", "synthesis", "context"]) {
    const agent = agents.find((a) => a.id === id);
    check(`${id}.runtime is configured`, agent.runtime === "configured", `got ${agent.runtime}`);
    check(`${id}.parentId is null (no hierarchy)`, agent.parentId === null);
    check(`${id}.children is empty`, Array.isArray(agent.children) && agent.children.length === 0);
  }

  // Services
  check("services is an array", Array.isArray(services));
  check("services has 3 providers", services.length === 3, `got ${services.length}`);
  const serviceCodes = services.map((s) => s.providerCode);
  for (const code of ["NVIDIA_NIM", "AGNES", "PUTER"]) {
    check(`service ${code} present`, serviceCodes.includes(code));
  }
  for (const service of services) {
    check(`${service.id} is type provider`, service.type === "provider");
    check(`${service.id} has models array`, Array.isArray(service.models));
  }

  // Execution honesty
  check("execution is an object", execution && typeof execution === "object");
  check("execution.supported is false", execution.supported === false);
  check("execution.liveStatus is false", execution.liveStatus === false);
  check("execution.runHistory is false", execution.runHistory === false);
  check("execution.eventStream is false", execution.eventStream === false);
  check("execution.note is a string", typeof execution.note === "string");

  // Cleanup: delete the test account.
  try {
    await send(`${BASE}/api/account`, {
      method: "DELETE",
      headers: { Cookie: sessionCookie, "Content-Type": "application/json" },
      body: JSON.stringify({ password }),
    });
  } catch {
    // best-effort
  }

  if (failures === 0) {
    console.log("\nAll Agent Studio contract checks passed.");
    process.exit(0);
  }
  console.error(`\n${failures} check(s) failed.`);
  process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
