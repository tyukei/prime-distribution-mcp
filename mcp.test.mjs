import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {once} from "node:events";
import {createInterface} from "node:readline";
import test from "node:test";
import {Client} from "@modelcontextprotocol/sdk/client/index.js";
import {StdioClientTransport} from "@modelcontextprotocol/sdk/client/stdio.js";
import {StreamableHTTPClientTransport} from "@modelcontextprotocol/sdk/client/streamableHttp.js";

const name = "compare_prime_distribution";
const fixtureClient = () => new Client({name: "prime-distribution-test", version: "1.0.0"});

test("Streamable HTTP serves the tool, precise summary and MCP App resource", {timeout: 10000}, async t => {
  const server = spawn(process.execPath, ["server.mjs"], {
    env: {...process.env, HOST: "127.0.0.1", PORT: "0"},
    stdio: ["ignore", "ignore", "pipe"],
  });
  t.after(async () => {
    if (server.exitCode === null && server.signalCode === null) {
      const exited = once(server, "exit");
      server.kill();
      await exited;
    }
  });
  const logs = createInterface({input: server.stderr});
  const [line] = await once(logs, "line", {signal: AbortSignal.timeout(8000)});
  const endpoint = new URL(line.match(/http:\/\/127\.0\.0\.1:\d+\/mcp/)?.[0]);
  const ping = await fetch(new URL("/ping", endpoint));
  assert.deepEqual(await ping.json(), {status: "Healthy"});

  const client = fixtureClient();
  t.after(() => client.close());
  await client.connect(new StreamableHTTPClientTransport(endpoint));
  const {tools} = await client.listTools();
  assert.deepEqual(tools.map(tool => tool.name), [name]);
  assert.equal(tools[0].annotations.readOnlyHint, true);
  const uri = tools[0]._meta.ui.resourceUri;
  assert.equal(uri, "ui://math/prime-distribution-v1");

  const defaultResult = await client.callTool({name, arguments: {}});
  assert.deepEqual(defaultResult.structuredContent, {
    quantity: "chebyshev_psi",
    max_x: 100,
    initial_zero_pairs: 5,
    mean_absolute_error_at_half_integers: {sample_count: 98, by_zero_pairs: {0: 1.174, 5: 0.819, 20: 0.542}},
  });
  assert.deepEqual(JSON.parse(defaultResult.content[1].text), defaultResult.structuredContent);
  const zoom = await client.callTool({name, arguments: {max_x: 40, initial_zero_pairs: 40}});
  assert.equal(zoom.structuredContent.max_x, 40);
  assert.equal(zoom.structuredContent.initial_zero_pairs, 40);
  assert.ok(zoom.structuredContent.mean_absolute_error_at_half_integers.by_zero_pairs[40] > 0);
  for (const args of [{max_x: 10}, {initial_zero_pairs: 41}, {initial_zero_pairs: 2.5}, {extra: true}]) {
    assert.equal((await client.callTool({name, arguments: args})).isError, true);
  }

  const inventory = await client.listResources();
  assert.ok(inventory.resources.some(item => item.uri === uri));
  const {contents: [widget]} = await client.readResource({uri});
  assert.equal(widget.mimeType, "text/html;profile=mcp-app");
  const {x, curves, jumps, errors} = JSON.parse(widget.text.match(/<script id="plot-data" type="application\/json">([^<]+)<\/script>/)[1]);
  assert.equal(x[0], 2);
  assert.equal(x.at(-1), 100);
  assert.ok(x.includes(40));
  assert.equal(curves.length, 41);
  assert.ok(curves.every(curve => curve.length === x.length && curve.every(Number.isFinite)));
  assert.deepEqual(jumps.map(([n]) => n).slice(0, 9), [2, 3, 4, 5, 7, 8, 9, 11, 13]);
  assert.equal(Number(errors[100][5].toFixed(3)), 0.819);
  assert.equal(Number(errors[40][40].toFixed(3)), zoom.structuredContent.mean_absolute_error_at_half_integers.by_zero_pairs[40]);
});

test("stdio can initialize and call the same tool", {timeout: 10000}, async t => {
  const client = fixtureClient();
  t.after(() => client.close());
  await client.connect(new StdioClientTransport({command: process.execPath, args: ["server.mjs", "--stdio"]}));
  const result = await client.callTool({name, arguments: {max_x: 40, initial_zero_pairs: 0}});
  assert.equal(result.structuredContent.initial_zero_pairs, 0);
  assert.equal(result.structuredContent.mean_absolute_error_at_half_integers.sample_count, 38);
});
