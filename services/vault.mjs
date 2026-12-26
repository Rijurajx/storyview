// Optional private deployment, behind a trusted HTTPS reverse proxy only.
import { createServer } from "node:http";
import { createHash, randomUUID } from "node:crypto";
import { mkdir, rename, link, unlink, stat, open } from "node:fs/promises";
import { createWriteStream } from "node:fs";
import { pipeline } from "node:stream/promises";
import { Transform } from "node:stream";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
export const limit = 128 * 1024 * 1024;
export async function vault(root) {
  await mkdir(root, { recursive: true, mode: 0o700 });
  const pending = new Set();
  return createServer(async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    const end = (code) => {
      res.writeHead(code);
      res.end();
    };
    if (req.url !== "/v1/vault") return end(404);
    const match = /^Bearer ([a-f0-9]{64})$/.exec(
      req.headers.authorization || "",
    );
    if (!match) return end(401);
    const id = createHash("sha256").update(match[1]).digest("hex");
    const file = join(root, id);
    const writes = req.method !== "GET";
    if (writes && pending.has(id)) return end(409);
    if (writes) pending.add(id);
    try {
      if (req.method === "GET") {
        const input = await open(file, "r");
        try {
          res.writeHead(200, {
            "Content-Type": "application/octet-stream",
            "Content-Length": (await input.stat()).size,
          });
          await pipeline(input.createReadStream(), res);
        } finally {
          await input.close();
        }
        return;
      }
      if (req.method === "DELETE") {
        await unlink(file);
        return end(204);
      }
      if (!["POST", "PUT"].includes(req.method)) return end(405);
      if (req.method === "PUT") await stat(file);
      if (req.headers["content-type"] !== "application/octet-stream")
        return end(415);
      if (Number(req.headers["content-length"]) > limit) return end(413);
      const temporary = join(root, ".stage-" + randomUUID());
      let size = 0,
        head = Buffer.alloc(0);
      const measure = new Transform({
        transform(data, _, next) {
          size += data.length;
          if (size > limit) return next(Error("Too large"));
          if (head.length < 4)
            head = Buffer.concat([head, data.subarray(0, 4 - head.length)]);
          next(null, data);
        },
      });
      let status;
      try {
        await pipeline(
          req,
          measure,
          createWriteStream(temporary, {
            flags: "wx",
            mode: 0o600,
            flush: true,
          }),
        );
        if (head.toString() !== "STV1" || size < 53) status = 400;
        else {
          if (req.method === "POST") await link(temporary, file);
          else await rename(temporary, file);
          status = req.method === "POST" ? 201 : 204;
        }
      } finally {
        await unlink(temporary).catch(() => {});
      }
      end(status);
    } catch (error) {
      if (!res.headersSent)
        end(
          error.code === "ENOENT" ? 404 : error.code === "EEXIST" ? 409 : 500,
        );
      else res.destroy();
    } finally {
      if (writes) pending.delete(id);
    }
  });
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  if (!process.env.STORYVIEW_VAULT_DIR)
    throw Error("Specify a private STORYVIEW_VAULT_DIR outside the repository");
  const server = await vault(process.env.STORYVIEW_VAULT_DIR);
  server.listen(3949, "127.0.0.1");
}
