import { loadDatasetStore, updateDatasetStore } from "./local-store";

export type DatasetResource = {
  id: string;
  resourceType: string;
  profile?: string;
  title?: string;
  content: Record<string, unknown>;
  createdAt: number;
  updatedAt: number;
  lastSelectedAt?: number;
};

const isRecord = (value: unknown): value is Record<string, unknown> => {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
};

export const createDatasetResourceId = () => {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `resource-${Date.now().toString(36)}-${Math.random()
    .toString(36)
    .slice(2, 8)}`;
};

const extractTitle = (resource: Record<string, unknown>) => {
  const name = resource.name;
  if (typeof name === "string" && name.trim()) return name.trim();
  const title = resource.title;
  if (typeof title === "string" && title.trim()) return title.trim();
  return undefined;
};

export const loadDatasetResources = (datasetId: string): DatasetResource[] =>
  loadDatasetStore().resources[datasetId] ?? [];

export const saveDatasetResources = (
  datasetId: string,
  update: DatasetResource[] | ((previous: DatasetResource[]) => DatasetResource[])
): DatasetResource[] =>
  updateDatasetStore((store) => {
    const previous = store.resources[datasetId] ?? [];
    const resources = typeof update === "function" ? update(previous) : update;
    store.resources[datasetId] = resources;
    return resources;
  });

export const upsertDatasetResource = (datasetId: string, resource: DatasetResource) =>
  saveDatasetResources(datasetId, (previous) => [
    resource,
    ...previous.filter((entry) => entry.id !== resource.id),
  ]);

export const removeDatasetResource = (datasetId: string, resourceId: string) =>
  saveDatasetResources(datasetId, (previous) => previous.filter((entry) => entry.id !== resourceId));

export const clearDatasetResources = (datasetId: string) =>
  updateDatasetStore((store) => {
    delete store.resources[datasetId];
  });

export const clearAllDatasetResources = () =>
  updateDatasetStore((store) => {
    store.resources = {};
  });

export const hydrateDatasetResources = (resources: unknown[]): DatasetResource[] => {
  const now = Date.now();
  const hydrated: DatasetResource[] = [];

  for (const resource of resources ?? []) {
    if (!isRecord(resource)) continue;
    const resourceType = resource.resourceType;
    if (typeof resourceType !== "string") continue;
    const meta = resource.meta;
    const profile =
      isRecord(meta) && Array.isArray(meta.profile)
        ? meta.profile.find((entry) => typeof entry === "string")
        : undefined;

    hydrated.push({
      id:
        typeof resource.id === "string" && resource.id
          ? `${resourceType}-${resource.id}`
          : createDatasetResourceId(),
      resourceType,
      profile,
      title: extractTitle(resource),
      content: resource,
      createdAt: now,
      updatedAt: now,
    });
  }

  return hydrated;
};
