import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";

const packageId = "example.fhir.dataset-roundtrip";
const packageKey = `${packageId}@1.0.0`;
const datasetId = "roundtrip-dataset";
const datasetName = "Roundtrip example";
const organization = { resourceType: "Organization", id: "example-organization", name: "Original value" };

async function importProject(page: Page, file: Buffer, name = "roundtrip.json") {
  await page.goto("/importer");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  const upload = page.locator('input[type="file"]');
  await upload.setInputFiles({
    name,
    mimeType: "application/json",
    buffer: file,
  });
  await expect(page.getByText(/Compose project imported|Project imported/i)).toBeVisible();
}

test("edits survive reload and reimport preserves the local dataset", async ({ page }) => {
  await importProject(page, Buffer.from(JSON.stringify({
    type: "fhir-explorer-project",
    version: 1,
    targetKey: packageKey,
    exportedAt: "2025-01-01T00:00:00Z",
    packages: [{
      key: packageKey,
      id: packageId,
      version: "1.0.0",
      manifest: { name: packageId, version: "1.0.0" },
      resources: [],
    }],
    datasets: [{ id: datasetId, name: datasetName, projectKey: packageKey, resources: [organization] }],
  })));

  await page.goto(`/${datasetId}`);
  const json = page.locator("#resource-json textarea");
  await expect(json).toHaveValue(/Original value/);
  await json.fill(JSON.stringify({ ...organization, name: "Value in export" }));
  await page.getByRole("button", { name: "Apply", exact: true }).click();
  await page.reload();
  await expect(json).toHaveValue(/Value in export/);

  await page.getByRole("button", { name: "Export", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Project + dependencies", exact: true }).click();
  await dialog.getByRole("button", { name: "Single JSON", exact: true }).click();
  const includeDatasets = dialog.getByLabel("Include datasets");
  await includeDatasets.check();
  const pendingDownload = page.waitForEvent("download");
  await dialog.getByRole("button", { name: "Export project", exact: true }).click();
  const download = await pendingDownload;
  expect(download.suggestedFilename()).toMatch(/\.json$/);
  const file = await readFile(await download.path());

  await json.fill(JSON.stringify({ ...organization, name: "Later local edit" }));
  await page.getByRole("button", { name: "Apply", exact: true }).click();
  await importProject(page, file, download.suggestedFilename());

  await page.goto("/");
  await page.getByRole("tab", { name: "Datasets", exact: true }).click();
  const copy = page.locator('[data-slot="card"]').filter({ hasText: `${datasetName} (2)` });
  await copy.getByRole("link", { name: "Open", exact: true }).click();
  await expect(json).toHaveValue(/Value in export/);

  await page.goto(`/${datasetId}`);
  await expect(json).toHaveValue(/Later local edit/);

  // Simulate the browser rejecting a single write without filling its disk.
  await page.evaluate(() => {
    const setItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (key === "fhir-explorer-dataset-store") {
        throw new DOMException("Test quota", "QuotaExceededError");
      }
      return setItem.call(this, key, value);
    };
  });
  await json.fill(JSON.stringify({ ...organization, name: "Unsaved edit" }));
  await page.getByRole("button", { name: "Apply", exact: true }).click();
  await expect(page.getByText("Could not save the dataset.", { exact: false }).first()).toBeVisible();
  await page.reload();
  await expect(json).toHaveValue(/Later local edit/);
});
