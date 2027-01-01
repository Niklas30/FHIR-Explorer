# FHIR-Explorer

FHIR-Explorer is an open-source HL7 FHIR® R4 package importer, project and dataset
manager, and resource editor. Imports, editing, and validation run in the browser
without an application backend.

**Website:** [fhir-explorer.com](https://fhir-explorer.com) · **Editor:** [editor.fhir-explorer.com](https://editor.fhir-explorer.com)

> Status: preview. APIs and the user interface may change.

## What it does

- **Import HL7 FHIR® packages** (target + transitive dependencies) and visualize the dependency graph.
- **Create projects and datasets** and manage them from an overview.
- **Edit resources** with profile‑driven forms generated from `StructureDefinition`.
- **Validate resources live** (cardinality, required fields, bindings, references).
- **Export** datasets/projects as JSON or ZIP.

## Key concepts

- **Project**: A chosen “target package” plus its dependency closure.
- **Dataset**: A collection of FHIR® resources belonging to a project.
- **Registry**: In‑memory index of `StructureDefinition`, `ValueSet`, `CodeSystem` used for rendering and validation.

## Data model & privacy

This application is designed for **local-first** usage:

- Imported packages, cached resources, and datasets are stored **locally in your browser**.
- The editor has no server-side storage for your projects or datasets.
- Use the in‑app settings to clear local data when needed.

If you work with sensitive data, treat your browser storage like any other local persistence layer.

### Outbound requests

The editor does not send imported projects or resources to FHIR-Explorer.
Your browser contacts the package registries directly:

| Host | What it is asked for |
| --- | --- |
| `packages2.fhir.org` | Package metadata, and download links for versions it carries. |
| `packages.simplifier.net` | Metadata, and the package archives themselves — it is the registry whose archives a browser is allowed to read. |

Metadata is requested for any package id you type or that a dependency names.
Archives are only fetched when you import one.

A terminology server is contacted **only** if you configure one in the
settings, and only to `$expand` a value set that the imported packages cannot
expand on their own.

## Tech stack

- Next.js (App Router), React, TypeScript
- Tailwind CSS + Radix UI
- FHIRPath for evaluating profile invariants
- Mermaid for dependency graph visualization
- IndexedDB / LocalStorage (local persistence)

## Getting started

### Prerequisites

- Node.js **22.12 or newer** (CI uses Node 22)
- npm

### Install

```bash
npm ci
```

### Run (dev)

```bash
npm run dev
```

Then open `http://localhost:3000`.

Tip: There are alternate scripts using Turbo mode:

```bash
npm run dev:turbo
```

## Docker

### Production (container)

Build and run the production image:

```bash
docker build -t fhir-explorer-editor .
docker run --rm -p 3000:3000 fhir-explorer-editor
```

Then open `http://localhost:3000`.

### Docker Compose

Production:

```bash
docker compose up --build
```

Development (hot reload, bind mount):

```bash
docker compose --profile dev up --build dev
```

## Scripts

- `npm run dev` – start dev server (Webpack)
- `npm run dev:turbo` – start dev server (Turbo)
- `npm run build` – production build (Webpack)
- `npm run build:turbo` – production build (Turbo)
- `npm run start` – run production server
- `npm run lint` – ESLint
- `npm test` – unit tests (Vitest)
- `npm run test:watch` – rerun unit tests as files change

## Testing

Run the full unit test suite:

```bash
npm test
```

Run tests in watch mode:

```bash
npm run test:watch
```

### Test fixtures

Unit tests use committed fixtures under `tests/fixtures/fhir-packages/`.
At test start, fixtures are copied into a temporary directory and exposed via `FHIR_TEST_FIXTURE_ROOT`.
Integration tests for the gematik directory run when the optional
`sample-projekts/` directory is present next to this checkout.

## Project structure

- `app/` – Next.js routes (overview, importer, editor)
- `components/` – UI components (dialogs, editors, layout)
- `lib/` – importer logic, dependency graph, profile/field building, validation, persistence
- `tests/` – unit tests and fixture setup

## Contributing

Issues and pull requests are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md)
for development setup and review checks, and [SECURITY.md](SECURITY.md) for
private vulnerability reporting.

## Author

Built by [Niklas Wende](https://www.niklaswen.de/projects/fhir-explorer), healthcare IT consultant and software developer.

## Legal

Source code is available under the [Apache License 2.0](LICENSE).
See [NOTICE](NOTICE) for attribution.

FHIR® is a registered trademark of Health Level Seven International (HL7).
Use of this trademark does not constitute endorsement by HL7.
This project is not affiliated with or endorsed by HL7.
