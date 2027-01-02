import { createDatasetResourceId, type DatasetResource } from "./content";
import { loadDatasetStore, removeDatasetStore, updateDatasetStore } from "./local-store";

export type DatasetRecord = {
  id: string;
  name: string;
  projectKey: string;
  createdAt: number;
};

const sortDatasetsByNewest = (a: DatasetRecord, b: DatasetRecord) => b.createdAt - a.createdAt;

export const loadDatasets = (): DatasetRecord[] => loadDatasetStore().datasets;

export const saveDatasets = (datasets: DatasetRecord[]) =>
  updateDatasetStore((store) => {
    store.datasets = datasets;
  });

export const upsertDataset = (dataset: DatasetRecord): DatasetRecord[] =>
  updateDatasetStore((store) => {
    store.datasets = [dataset, ...store.datasets.filter((entry) => entry.id !== dataset.id)]
      .sort(sortDatasetsByNewest);
    return store.datasets;
  });

type ImportedDataset = { dataset: DatasetRecord; resources: DatasetResource[] };

/** Commit the metadata and contents together, preserving datasets with a matching ID. */
export const insertDatasets = (entries: ImportedDataset[]) =>
  updateDatasetStore((store) => {
    const taken = new Set(store.datasets.map(({ id }) => id));
    const inserted = entries.map(({ dataset, resources }) => {
      let id = dataset.id;
      while (!id || taken.has(id) || Object.hasOwn(store.resources, id)) {
        id = createDatasetResourceId();
      }
      taken.add(id);
      let name = dataset.name;
      if (id !== dataset.id) {
        const names = new Set(store.datasets
          .filter((entry) => entry.projectKey === dataset.projectKey)
          .map((entry) => entry.name));
        for (let suffix = 2; names.has(name); suffix += 1) {
          name = `${dataset.name} (${suffix})`;
        }
      }
      const record = { ...dataset, id, name };
      store.datasets.push(record);
      store.resources[id] = resources;
      return record;
    });
    return { datasets: store.datasets.sort(sortDatasetsByNewest), inserted };
  });

export const removeDataset = (datasetId: string): DatasetRecord[] =>
  updateDatasetStore((store) => {
    store.datasets = store.datasets.filter((entry) => entry.id !== datasetId);
    delete store.resources[datasetId];
    return store.datasets;
  });

export const removeDatasetsForProject = (projectKey: string): DatasetRecord[] =>
  updateDatasetStore((store) => {
    for (const dataset of store.datasets) {
      if (dataset.projectKey === projectKey) delete store.resources[dataset.id];
    }
    store.datasets = store.datasets.filter((entry) => entry.projectKey !== projectKey);
    return store.datasets;
  });

export const clearDatasets = removeDatasetStore;
