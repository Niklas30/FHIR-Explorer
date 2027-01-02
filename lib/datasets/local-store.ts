import { logger } from "@/lib/logger";
import type { DatasetResource } from "./content";
import type { DatasetRecord } from "./storage";

const sortDatasetsByNewest = (a: DatasetRecord, b: DatasetRecord) => b.createdAt - a.createdAt;

const isDatasetRecord = (entry: unknown): entry is DatasetRecord =>
  isRecord(entry) &&
  typeof entry.id === "string" &&
  typeof entry.name === "string" &&
  typeof entry.projectKey === "string" &&
  typeof entry.createdAt === "number";

const isDatasetResource = (entry: unknown): entry is DatasetResource =>
  isRecord(entry) &&
  typeof entry.id === "string" &&
  typeof entry.resourceType === "string" &&
  isRecord(entry.content) &&
  typeof entry.createdAt === "number" &&
  typeof entry.updatedAt === "number" &&
  (entry.lastSelectedAt === undefined || typeof entry.lastSelectedAt === "number");

type DatasetStore = {
  version: 1;
  datasets: DatasetRecord[];
  resources: Record<string, DatasetResource[]>;
};

const SNAPSHOT_KEY = "fhir-explorer-dataset-store";
const RESOURCES_KEY = "fhir-explorer-dataset-resources";
const DATASETS_STORAGE_KEY = "fhir-explorer-datasets";
const emptyStore = (): DatasetStore => ({ version: 1, datasets: [], resources: readResources({}) });

const isRecord = (value: unknown): value is Record<string, unknown> =>
  Boolean(value && typeof value === "object" && !Array.isArray(value));

const readResources = (value: unknown): DatasetStore["resources"] => {
  if (!isRecord(value)) throw new Error("Invalid dataset resource storage.");
  const resources: DatasetStore["resources"] = Object.create(null);
  for (const [id, entries] of Object.entries(value)) {
    if (Array.isArray(entries)) resources[id] = entries.filter(isDatasetResource);
  }
  return resources;
};

const readRecords = (value: unknown): DatasetRecord[] => {
  if (!Array.isArray(value)) throw new Error("Invalid dataset metadata storage.");
  return value.filter(isDatasetRecord).sort(sortDatasetsByNewest);
};

const readStore = (storage: Storage): DatasetStore => {
  const snapshot = storage.getItem(SNAPSHOT_KEY);
  if (snapshot !== null) {
    const parsed: unknown = JSON.parse(snapshot);
    if (!isRecord(parsed) || parsed.version !== 1) {
      throw new Error("Unsupported dataset storage version.");
    }
    return { version: 1, datasets: readRecords(parsed.datasets), resources: readResources(parsed.resources) };
  }

  const metadata = storage.getItem(DATASETS_STORAGE_KEY);
  const resources = storage.getItem(RESOURCES_KEY);
  return {
    version: 1,
    datasets: metadata === null ? [] : readRecords(JSON.parse(metadata)),
    resources: readResources(resources === null ? {} : JSON.parse(resources)),
  };
};

export const loadDatasetStore = (): DatasetStore => {
  if (typeof window === "undefined") return emptyStore();
  try {
    return readStore(window.localStorage);
  } catch (error) {
    logger.error("Failed to load datasets", { error });
    return emptyStore();
  }
};

export const updateDatasetStore = <T>(update: (store: DatasetStore) => T): T => {
  const storage = window.localStorage;
  // A failed read or write must reach the caller. In particular, do not use
  // the empty read-only fallback for a write to damaged or inaccessible storage.
  const isLegacy = storage.getItem(SNAPSHOT_KEY) === null;
  const store = readStore(storage);
  const result = update(store);
  storage.setItem(SNAPSHOT_KEY, JSON.stringify(store));
  if (isLegacy) {
    try {
      clearLegacyStore(storage);
    } catch (error) {
      logger.error("Failed to remove legacy dataset keys after migration", { error });
    }
  }
  return result;
};

const clearLegacyStore = (storage: Storage) => {
  storage.removeItem(DATASETS_STORAGE_KEY);
  storage.removeItem(RESOURCES_KEY);
};

export const removeDatasetStore = () => {
  const storage = window.localStorage;
  // Remove legacy keys first so clearing the snapshot cannot reveal old data.
  clearLegacyStore(storage);
  storage.removeItem(SNAPSHOT_KEY);
};
