import { readFile } from "node:fs/promises";

import { closeDb } from "@/db/client";
import { loadDatabaseEnvironment } from "@/db/loadEnvironment";
import { importBlogPosts, parseBlogManifest } from "@/lib/blog/importPosts.server";

loadDatabaseEnvironment();

async function main() {
  const file = process.argv.slice(2).find((argument) => !argument.startsWith("--"));
  if (!file) throw new Error("Pass the path of a JSON file: npm run blog:import -- ./content-imports/blog/posts.json");
  const posts = parseBlogManifest(JSON.parse(await readFile(file, "utf8")));
  const count = await importBlogPosts(posts);
  console.log(`Imported ${count} blog posts (${posts.filter((post) => post.status === "published").length} published).`);
}

main()
  .catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : "Blog import failed.");
    process.exitCode = 1;
  })
  .finally(async () => closeDb());
