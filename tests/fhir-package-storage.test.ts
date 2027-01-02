import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";
import { openDB } from "idb";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ImporterStorage } from "@/lib/fhir-importer/storage";

const pkg = {
  key: "example.fhir@1.0.0", id: "example.fhir", version: "1.0.0",
  manifest: { name: "example.fhir", version: "1.0.0" },
  addedAt: 1, resourceCount: 1,
};
const entry = { key: "organization-index", packageKey: pkg.key, resourceType: "Organization" };
const payload = {
  ...entry, key: "organization-resource", content: { resourceType: "Organization", id: "example" },
};

describe("package storage transaction", () => {
  beforeEach(() => vi.stubGlobal("indexedDB", new IDBFactory()));
  afterEach(() => vi.unstubAllGlobals());

  it("rolls back earlier writes if a resource payload fails and allows a retry", async () => {
    const store = new ImporterStorage();
    const invalidPayload = { ...payload, content: { unsupported: () => {} } };

    await expect(store.writePackage(pkg, [entry], [invalidPayload])).rejects.toMatchObject({
      name: "DataCloneError",
    });
    expect(await store.getPackage(pkg.key)).toBeUndefined();
    expect(await store.getResourceIndexCount()).toBe(0);
    expect(await store.listResourcePayloadsByPackageKeys([pkg.key])).toEqual([]);

    expect(await store.writePackage(pkg, [entry], [payload])).toBe(true);
    expect(await store.getPackage(pkg.key)).toEqual(pkg);
    expect(await store.listResourcePayloadsByPackageKeys([pkg.key])).toEqual([payload]);
  });

  it("repairs an older incomplete package and then skips a duplicate", async () => {
    const store = new ImporterStorage();
    await store.getPackage(pkg.key);
    const db = await openDB("fhir-importer", 1);
    await db.put("packages", pkg);
    db.close();

    expect(await store.writePackage(pkg, [entry], [payload])).toBe(true);
    expect(await store.getResourceIndexCount()).toBe(1);
    expect(await store.listResourcePayloadsByPackageKeys([pkg.key])).toEqual([payload]);
    expect(await store.writePackage(pkg, [entry], [payload])).toBe(false);
  });

  it("serializes concurrent imports of the same package", async () => {
    const store = new ImporterStorage();

    expect(await Promise.all([
      store.writePackage(pkg, [entry], [payload]),
      store.writePackage(pkg, [entry], [payload]),
    ])).toEqual([true, false]);
  });
});
