const { runTool } = require("./toolRunnerService");
const { getToolById, listTools } = require("./toolRegistry");

/**
 * Tools the orchestrator may call by stable id (same as POST /api/ai/tools/:toolId).
 * @param {import("../agents/types").ToolInvocationContext} context
 * @param {string} toolId
 */
async function invokeRegisteredTool(context, toolId) {
  const tool = getToolById(toolId);
  if (!tool) {
    return {
      agent: "tool",
      status: "failed",
      error: `Unknown tool: ${toolId}`,
    };
  }
  if (tool.status !== "active") {
    return {
      agent: "tool",
      status: "failed",
      error: `${tool.displayName} is not active yet.`,
    };
  }

  try {
    const output = await runTool({
      userId: context.userId,
      toolId,
      body: context.body,
      signal: context.signal,
    });
    return {
      agent: toolId,
      status: "completed",
      summary: tool.displayName,
      output,
    };
  } catch (err) {
    return {
      agent: toolId,
      status: "failed",
      error: err instanceof Error ? err.message : "Tool invocation failed.",
    };
  }
}

function listAgentReadyTools() {
  return listTools().filter((tool) => tool.status === "active");
}

module.exports = { invokeRegisteredTool, listAgentReadyTools };
