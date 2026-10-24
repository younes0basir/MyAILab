const { runChatTool } = require("./chatTool");

/**
 * @param {Parameters<typeof runChatTool>[0]} input
 */
async function runCodeTool(input) {
  return runChatTool({ ...input, role: "code" });
}

module.exports = { runCodeTool };
