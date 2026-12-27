import { build } from "esbuild";

// Bundle TypeScript with the same import resolution as the app.
export async function source(path) {
  const result = await build({
    entryPoints: [path],
    bundle: true,
    format: "esm",
    write: false,
  });
  return import(
    "data:text/javascript;base64," +
      Buffer.from(result.outputFiles[0].contents).toString("base64")
  );
}
