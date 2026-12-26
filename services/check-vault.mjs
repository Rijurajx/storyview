import assert from "node:assert/strict";
import { mkdtemp, rm, readdir } from "node:fs/promises";
import { randomBytes } from "node:crypto";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { vault } from "./vault.mjs";
const dir = await mkdtemp(join(tmpdir(), "story-vault-"));
const server = await vault(dir);
try {
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const token = randomBytes(32).toString("hex");
  const call = (method, body, key = token) =>
    fetch("http://127.0.0.1:" + server.address().port + "/v1/vault", {
      method,
      body,
      headers: {
        "Content-Type": "application/octet-stream",
        Authorization: "Bearer " + key,
      },
    });
  const a = Buffer.concat([Buffer.from("STV1"), randomBytes(8192)]);
  const b = Buffer.concat([Buffer.from("STV1"), randomBytes(4096)]);
  assert.equal((await call("POST", a, "bad")).status, 401);
  assert.equal((await call("PUT", b)).status, 404);
  assert.equal((await call("POST", a)).status, 201);
  assert.equal((await call("POST", b)).status, 409);
  assert.equal(
    (await call("GET", undefined, randomBytes(32).toString("hex"))).status,
    404,
  );
  assert.deepEqual(Buffer.from(await (await call("GET")).arrayBuffer()), a);
  assert.equal((await call("PUT", b)).status, 204);
  assert.equal((await call("PUT", Buffer.from("broken"))).status, 400);
  assert.deepEqual(Buffer.from(await (await call("GET")).arrayBuffer()), b);
  assert.equal((await call("DELETE")).status, 204);
  assert.equal((await call("GET")).status, 404);
  assert.deepEqual(await readdir(dir), []);
  console.log("Vault account lifecycle passed on loopback");
} finally {
  server.close();
  await rm(dir, { recursive: true, force: true });
}
