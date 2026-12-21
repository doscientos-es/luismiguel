import { mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

const source = resolve("dist-offline");
let html = await readFile(resolve(source, "offline.html"), "utf8");
const script = html.match(/<script\b[^>]*\bsrc="([^"]+)"[^>]*><\/script>/u);
if (!script) throw new Error("No se encontró el script de la aplicación");
const js = (await readFile(resolve(source, script[1]), "utf8")).replace(
  /<\/script/giu,
  "<\\/script",
);
for (const [tag, href] of html.matchAll(
  /<link\b[^>]*rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/gu,
)) {
  const css = await readFile(resolve(source, href), "utf8");
  html = html.replace(tag, () => "<style>" + css.replace(/<\/style/giu, "<\\/style") + "</style>");
}
html = html.replace(script[0], () => '<script type="module">' + js + "</script>");
await mkdir("dist-vercel", { recursive: true });
await writeFile("dist-vercel/index.html", html);
await writeFile("dist-offline/Nexo-Textil.html", html);
