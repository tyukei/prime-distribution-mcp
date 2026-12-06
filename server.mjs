import {readFile} from "node:fs/promises";
import {registerAppResource, registerAppTool, RESOURCE_MIME_TYPE} from "@modelcontextprotocol/ext-apps/server";
import {createMcpExpressApp} from "@modelcontextprotocol/sdk/server/express.js";
import {McpServer} from "@modelcontextprotocol/sdk/server/mcp.js";
import {StdioServerTransport} from "@modelcontextprotocol/sdk/server/stdio.js";
import {StreamableHTTPServerTransport} from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import {z} from "zod";
import {maxZeroPairs, meanAbsoluteErrors, minX} from "./plot.mjs";

const resourceUri = "ui://math/prime-distribution-v1";
const serverInfo = {name: "prime-distribution", version: "1.0.0"};
const limitSchema = z.union([z.literal(40), z.literal(100)]);
const zeroPairsSchema = z.number().int().min(0).max(maxZeroPairs);
const html = await readFile(new URL("./dist/prime-distribution.html", import.meta.url), "utf8");
const errors = {40: meanAbsoluteErrors(40), 100: meanAbsoluteErrors(100)};

function createServer() {
  const mcp = new McpServer(serverInfo);
  registerAppTool(mcp, "compare_prime_distribution", {
    title: "ゼータ関数の零点と素数分布",
    description: "重み付き素数分布 ψ(x) とリーマンゼータ関数の零点による近似を比較し、操作できるグラフを開きます。",
    annotations: {readOnlyHint: true, openWorldHint: false},
    inputSchema: z.strictObject({
      max_x: limitSchema.default(100).describe("横軸の上限"),
      initial_zero_pairs: zeroPairsSchema.default(5).describe("最初に表示する正負の虚部を持つ零点の組数"),
    }),
    outputSchema: z.object({
      quantity: z.literal("chebyshev_psi"),
      max_x: limitSchema,
      initial_zero_pairs: zeroPairsSchema,
      mean_absolute_error_at_half_integers: z.object({
        sample_count: z.number().int(),
        by_zero_pairs: z.record(z.string(), z.number()),
      }),
    }),
    _meta: {ui: {resourceUri}},
  }, ({max_x, initial_zero_pairs}) => {
    const counts = [...new Set([0, 5, 20, initial_zero_pairs])].sort((a, b) => a - b);
    const byZeroPairs = Object.fromEntries(counts.map(pairs => [pairs, Number(errors[max_x][pairs].toFixed(3))]));
    const result = {
      quantity: "chebyshev_psi",
      max_x,
      initial_zero_pairs,
      mean_absolute_error_at_half_integers: {sample_count: max_x - minX, by_zero_pairs: byZeroPairs},
    };
    const comparisons = counts.map(pairs => `${pairs}組で${byZeroPairs[pairs].toFixed(3)}`).join("、");
    return {
      content: [
        {type: "text", text: `重み付き素数分布 ψ(x) を2から${max_x}まで表示します。最初は零点${initial_zero_pairs}組。半整数${max_x - minX}点での平均絶対誤差は${comparisons}です。`},
        {type: "text", text: JSON.stringify(result)},
      ],
      structuredContent: result,
    };
  });

  registerAppResource(mcp, "重み付き素数分布のグラフ", resourceUri, {}, async () => ({
    contents: [{uri: resourceUri, mimeType: RESOURCE_MIME_TYPE, text: html}],
  }));
  return mcp;
}

if (process.argv.includes("--stdio")) {
  await createServer().connect(new StdioServerTransport());
} else {
  const host = process.env.HOST ?? "127.0.0.1";
  const port = Number(process.env.PORT ?? 8000);
  const app = createMcpExpressApp({host});
  app.get("/ping", (_req, res) => res.json({status: "Healthy"}));
  app.all("/mcp", async (req, res) => {
    const mcp = createServer();
    const transport = new StreamableHTTPServerTransport({sessionIdGenerator: undefined, enableJsonResponse: true});
    res.once("close", () => {
      mcp.close().catch(error => console.error(error));
    });
    try {
      await mcp.connect(transport);
      await transport.handleRequest(req, res, req.body);
    } catch (error) {
      console.error(error);
      if (!res.headersSent) res.status(500).json({jsonrpc: "2.0", id: null, error: {code: -32603, message: "Internal error"}});
    }
  });
  const listener = app.listen(port, host, () => {
    console.error(`Math MCP listening on http://${host}:${listener.address().port}/mcp`);
  });
}
