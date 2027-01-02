import { openDB, type IDBPDatabase } from "idb";
import type {
  ImportState,
  PackageRecord,
  ResourceIndexEntry,
  ResourcePayload,
} from "./types";

const DB_NAME = "fhir-importer";
const DB_VERSION = 1;
const STATE_KEY = "state";

type ImporterDb = IDBPDatabase<unknown>;

const openImporterDb = () => {
  if (typeof indexedDB === "undefined") {
    throw new Error("IndexedDB is not available in this environment.");
  }
  return openDB(DB_NAME, DB_VERSION, {
    upgrade(db) {
      if (!db.objectStoreNames.contains("state")) {
        db.createObjectStore("state");
      }
      if (!db.objectStoreNames.contains("packages")) {
        db.createObjectStore("packages", { keyPath: "key" });
      }
      if (!db.objectStoreNames.contains("resourceIndex")) {
        db.createObjectStore("resourceIndex", { keyPath: "key" });
      }
      if (!db.objectStoreNames.contains("resourcePayloads")) {
        db.createObjectStore("resourcePayloads", { keyPath: "key" });
      }
    },
  });
};

export class ImporterStorage {
  private dbPromise: Promise<ImporterDb>;

  constructor() {
    this.dbPromise = openImporterDb();
  }

  async loadState(): Promise<ImportState> {
    const db = await this.dbPromise;
    const state = (await db.get("state", STATE_KEY)) as ImportState | undefined;
    return state ?? { versionSelections: {} };
  }

  async saveState(state: ImportState) {
    const db = await this.dbPromise;
    await db.put("state", state, STATE_KEY);
  }

  async listPackages(): Promise<PackageRecord[]> {
    const db = await this.dbPromise;
    return (await db.getAll("packages")) as PackageRecord[];
  }

  async getPackage(key: string): Promise<PackageRecord | undefined> {
    const db = await this.dbPromise;
    return (await db.get("packages", key)) as PackageRecord | undefined;
  }

  async deletePackage(key: string) {
    const db = await this.dbPromise;
    await db.delete("packages", key);
  }

  async deletePackages(keys: string[]) {
    if (keys.length === 0) return;
    const db = await this.dbPromise;
    const tx = db.transaction("packages", "readwrite");
    for (const key of keys) {
      await tx.store.delete(key);
    }
    await tx.done;
  }

  async writePackage(
    record: PackageRecord,
    index: ResourceIndexEntry[],
    payloads: ResourcePayload[]
  ): Promise<boolean> {
    const db = await this.dbPromise;
    const tx = db.transaction(["packages", "resourceIndex", "resourcePayloads"], "readwrite");
    const packages = tx.objectStore("packages");
    const resourceIndex = tx.objectStore("resourceIndex");
    const resourcePayloads = tx.objectStore("resourcePayloads");
    const committed = tx.done;
    // A request may fail before control reaches the final await.
    void committed.catch(() => {});

    try {
      const existing = await packages.get(record.key);
      const missingIndex = existing
        ? (await Promise.all(index.map(async (entry) =>
          await resourceIndex.getKey(entry.key) === undefined ? entry : null
        ))).filter((entry) => entry !== null)
        : index;
      const missingPayloads = existing
        ? (await Promise.all(payloads.map(async (entry) =>
          await resourcePayloads.getKey(entry.key) === undefined ? entry : null
        ))).filter((entry) => entry !== null)
        : payloads;

      // Older versions could leave a package record without all its resources.
      for (const entry of missingIndex) await resourceIndex.put(entry);
      for (const entry of missingPayloads) await resourcePayloads.put(entry);
      if (!existing) await packages.put(record);

      await committed;
      return !existing || missingIndex.length > 0 || missingPayloads.length > 0;
    } catch (error) {
      try {
        tx.abort();
      } catch {
        // IndexedDB may have already aborted the transaction.
      }
      await committed.catch(() => {});
      throw error;
    }
  }

  async deleteResourceIndexByPackageKeys(packageKeys: string[]) {
    if (packageKeys.length === 0) return;
    const db = await this.dbPromise;
    const tx = db.transaction("resourceIndex", "readwrite");
    let cursor = await tx.store.openCursor();

    while (cursor) {
      const value = cursor.value as ResourceIndexEntry;
      if (packageKeys.includes(value.packageKey)) {
        await cursor.delete();
      }
      cursor = await cursor.continue();
    }

    await tx.done;
  }

  async deleteResourcePayloadsByPackageKeys(packageKeys: string[]) {
    if (packageKeys.length === 0) return;
    const db = await this.dbPromise;
    const tx = db.transaction("resourcePayloads", "readwrite");
    let cursor = await tx.store.openCursor();

    while (cursor) {
      const value = cursor.value as ResourcePayload;
      if (packageKeys.includes(value.packageKey)) {
        await cursor.delete();
      }
      cursor = await cursor.continue();
    }

    await tx.done;
  }

  async listResourcePayloadsByPackageKeys(packageKeys: string[]): Promise<ResourcePayload[]> {
    if (packageKeys.length === 0) return [];
    const db = await this.dbPromise;
    const tx = db.transaction("resourcePayloads", "readonly");
    const results: ResourcePayload[] = [];
    let cursor = await tx.store.openCursor();

    while (cursor) {
      const value = cursor.value as ResourcePayload;
      if (packageKeys.includes(value.packageKey)) {
        results.push(value);
      }
      cursor = await cursor.continue();
    }

    await tx.done;
    return results;
  }

  async getResourceIndexCount(): Promise<number> {
    const db = await this.dbPromise;
    return await db.count("resourceIndex");
  }

  async clearAll() {
    const db = await this.dbPromise;
    const tx = db.transaction(
      ["state", "packages", "resourceIndex", "resourcePayloads"],
      "readwrite"
    );
    await tx.objectStore("state").clear();
    await tx.objectStore("packages").clear();
    await tx.objectStore("resourceIndex").clear();
    await tx.objectStore("resourcePayloads").clear();
    await tx.done;
  }
}
