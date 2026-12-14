import { createReadStream } from "node:fs";
import { access, stat } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, resolve, sep } from "node:path";

const rootDirectory = resolve(process.cwd());
const port = Number(process.env.PORT ?? 4173);

const contentTypes = {
  ".css": "text/css; charset=utf-8",
  ".glb": "model/gltf-binary",
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".mp3": "audio/mpeg",
  ".mp4": "video/mp4",
  ".otf": "font/otf",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".webp": "image/webp",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
};

function isInsideRoot(filePath) {
  return filePath === rootDirectory || filePath.startsWith(`${rootDirectory}${sep}`);
}

async function isFile(filePath) {
  try {
    return (await stat(filePath)).isFile();
  } catch {
    return false;
  }
}

function sendFile(response, filePath, method) {
  const contentType = contentTypes[extname(filePath).toLowerCase()] ?? "application/octet-stream";

  response.writeHead(200, {
    "Content-Type": contentType,
    "Cache-Control": "no-store",
  });

  if (method === "HEAD") {
    response.end();
    return;
  }

  createReadStream(filePath).pipe(response);
}

const server = createServer(async (request, response) => {
  if (!request.url || !["GET", "HEAD"].includes(request.method)) {
    response.writeHead(405, { Allow: "GET, HEAD" });
    response.end();
    return;
  }

  let pathname;

  try {
    pathname = decodeURIComponent(new URL(request.url, "http://localhost").pathname);
  } catch {
    response.writeHead(400);
    response.end("Invalid request path");
    return;
  }

  const relativePath = pathname.replace(/^[/\\]+/, "");
  const requestedFile = resolve(rootDirectory, relativePath || "index.html");

  if (!isInsideRoot(requestedFile)) {
    response.writeHead(403);
    response.end("Forbidden");
    return;
  }

  if (await isFile(requestedFile)) {
    sendFile(response, requestedFile, request.method);
    return;
  }

  if (extname(relativePath)) {
    response.writeHead(404);
    response.end("Not found");
    return;
  }

  const appShell = resolve(rootDirectory, "index.html");
  await access(appShell);
  sendFile(response, appShell, request.method);
});

server.listen(port, "127.0.0.1", () => {
  console.log(`Preview disponible en http://127.0.0.1:${port}`);
});
