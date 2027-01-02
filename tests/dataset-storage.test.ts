import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { insertDatasets, loadDatasets, removeDataset } from "@/lib/datasets/storage";
import { loadDatasetResources, saveDatasetResources } from "@/lib/datasets/content";

const metadataKey = "fhir-explorer-datasets";
const resourceKey = "fhir-explorer-dataset-resources";
const snapshotKey = "fhir-explorer-dataset-store";
const dataset = { id: "dataset-1", name: "Example", projectKey: "example.fhir@1.0.0", createdAt: 1 };
const draftResource = {
  id: "org-1", resourceType: "Organization",
  content: { resourceType: "Organization", id: "org-1", name: "Local edit" },
  createdAt: 1, updatedAt: 1,
};
const importedResource = {
  ...draftResource,
  content: { ...draftResource.content, name: "Imported value" },
};

describe("browser dataset storage", () => {
  let data: Map<string, string>;
  let failWrites: boolean;

  beforeEach(() => {
    data = new Map([
      [metadataKey, JSON.stringify([dataset])],
      [resourceKey, JSON.stringify({ [dataset.id]: [draftResource] })],
    ]);
    failWrites = false;
    vi.stubGlobal("window", { localStorage: {
      getItem: (key: string) => data.get(key) ?? null,
      removeItem: (key: string) => data.delete(key),
      setItem: (key: string, value: string) => {
        if (failWrites) throw new DOMException("Test quota", "QuotaExceededError");
        data.set(key, value);
      },
    } });
  });

  afterEach(() => vi.unstubAllGlobals());

  it("migrates existing data and keeps the original when importing the same ID", () => {
    expect(loadDatasets()).toEqual([dataset]);
    expect(loadDatasetResources(dataset.id)).toEqual([draftResource]);

    const { datasets, inserted } = insertDatasets([{ dataset, resources: [importedResource] }]);

    expect(datasets).toHaveLength(2);
    expect(inserted[0]).toMatchObject({ name: "Example (2)", projectKey: dataset.projectKey });
    expect(inserted[0].id).not.toBe(dataset.id);
    expect(loadDatasetResources(dataset.id)).toEqual([draftResource]);
    expect(loadDatasetResources(inserted[0].id)).toEqual([importedResource]);
    expect(data.has(metadataKey)).toBe(false);
    expect(data.has(resourceKey)).toBe(false);
  });

  it("leaves the old layout readable if migration exceeds the quota", () => {
    failWrites = true;

    expect(() => insertDatasets([{ dataset, resources: [importedResource] }])).toThrow("Test quota");
    expect(data.has(snapshotKey)).toBe(false);
    expect(loadDatasets()).toEqual([dataset]);
    expect(loadDatasetResources(dataset.id)).toEqual([draftResource]);
  });

  it("leaves a committed snapshot unchanged when a resource write or deletion fails", () => {
    saveDatasetResources(dataset.id, [draftResource]);
    const original = data.get(snapshotKey);
    failWrites = true;

    expect(() => saveDatasetResources(dataset.id, [importedResource])).toThrow("Test quota");
    expect(() => removeDataset(dataset.id)).toThrow("Test quota");
    expect(data.get(snapshotKey)).toBe(original);
    expect(loadDatasetResources(dataset.id)).toEqual([draftResource]);
  });
});
