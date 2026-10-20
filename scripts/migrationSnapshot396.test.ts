// @vitest-environment node
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { getTableConfig, PgDialect } from "drizzle-orm/pg-core";
import { sharedWalkLinks } from "../src/db/travelerSchema";
const read = (path: string) => JSON.parse(readFileSync(path, "utf8"));
const snapshot = read("drizzle/meta/0026_snapshot.json");
const previous = read("drizzle/meta/0025_snapshot.json");
const table = snapshot.tables["public.shared_walk_links"];
describe("migration 0026 metadata contract", () => {
  it("extends 0025 without altering other tables or journal history", () => {
    expect(snapshot.prevId).toBe(previous.id);
    const { "public.shared_walk_links": added, ...rest } = snapshot.tables;
    expect(added).toBeDefined();
    expect(rest).toEqual(previous.tables);
    expect(read("drizzle/meta/_journal.json").entries.at(-1)).toMatchObject({ idx: 26, tag: "0026_shared_walk_links" });
  });
  it("models the existing SQL object CHECK in both snapshot and ORM", () => {
    const config = getTableConfig(sharedWalkLinks);
    expect(config.checks).toHaveLength(1);
    const check = config.checks[0];
    expect(check.name).toBe("shared_walk_links_route_object_chk");
    expect(table.checkConstraints[check.name].value).toBe(new PgDialect().sqlToQuery(check.value).sql);
    expect(readFileSync("drizzle/0026_shared_walk_links.sql", "utf8")).toContain('CHECK (jsonb_typeof("route") = \'object\')');
  });
  it("preserves physical FK naming, cascade, nullable revocation and owner index", () => {
    const config = getTableConfig(sharedWalkLinks);
    expect(config.foreignKeys).toHaveLength(1);
    expect(config.foreignKeys[0].getName()).toBe("shared_walk_links_owner_id_fkey");
    expect(config.foreignKeys[0].onDelete).toBe("cascade");
    expect(Object.keys(table.foreignKeys)).toEqual(["shared_walk_links_owner_id_fkey"]);
    expect(table.columns.revoked_at.notNull).toBe(false);
    expect(table.indexes.shared_walk_links_owner_idx.columns[0].expression).toBe("owner_id");
  });
});
