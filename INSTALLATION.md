# HoneyTrace — Stage D: structure, pages and navigation

This patch adds an English navigation preview to the React + Vite project created in Stage C. It uses the existing `react-router-dom` dependency. No additional dependency is required for this stage.

## Install into the existing repository

1. Finish saving the Stage C work with a commit in VS Code.
2. Extract this archive outside the repository.
3. Copy the archive's `frontend` folder into the root of `honey-trace-dapp`, merging its contents with the existing `frontend` folder.
4. Replace these template files when prompted: `frontend/index.html`, `frontend/src/App.jsx`, `frontend/src/App.css`, and `frontend/src/index.css`.
5. The remaining files are additions. This patch does not contain `package.json`, `package-lock.json`, `main.jsx`, `node_modules`, `dist`, `.env`, or any Stage B document.
6. Open a terminal in the existing project's `frontend` folder and run `npm run dev`.

If the existing source has already been customized, compare the four replacement files before overwriting them. The Stage C `main.jsx` should render `<App />` and import `index.css`. `App` owns the BrowserRouter; do not add a second BrowserRouter around it.

## Scope

Working now:

- Shared navigation, active-page highlighting, page titles and responsive layout.
- Separate page components for all five business roles and the administrator.
- Public traceability search and dynamic `/lot/:id` routing.
- Positive uint256 batch-ID validation without converting IDs to unsafe JavaScript numbers.
- Unknown-route handling.

For later stages:

- Wallet connection and WalletContext.
- Role-based access enforcement and contract calls.
- Mock batches, forms, transactions, IPFS uploads, QR labels and actual batch history.

All workspaces can be opened in this preview. This is navigation, not authorization. The wallet status is explicitly disconnected and write buttons are disabled. A valid batch number opens a route, but no batch is claimed to exist or to have been loaded.

## Routes

| Route | Page component |
|---|---|
| `/` | HomePage.jsx |
| `/beekeeper` | BeekeeperPage.jsx |
| `/laboratory` | LaboratoryPage.jsx |
| `/processor` | ProcessorPage.jsx |
| `/distributor` | DistributorPage.jsx |
| `/retailer` | RetailerPage.jsx |
| `/admin` | AdminPage.jsx |
| `/traceability` | TraceabilityPage.jsx |
| `/lot/:id` | PublicBatchPage.jsx |
| Any other path | NotFoundPage.jsx |

Page components are in `frontend/src/pages/`. Reusable UI is in `components/`, navigation metadata in `config/`, and batch-ID parsing in `utils/`. The `contracts/`, `services/`, `mock/`, and `contexts/` directories have English notes describing their next-stage responsibilities.

## Manual checks

1. Open the overview and every workspace from the navigation.
2. Check that the active navigation link changes and browser Back/Forward work.
3. Open Trace a batch. A blank value, `0`, a negative value, a decimal value, or letters must show a validation error without navigation.
4. Submit `1`: the URL must become `/lot/1`, showing "Batch record not loaded" rather than invented batch data.
5. Open `/lot/abc` directly: show "Invalid batch ID".
6. Open `/missing-page`: show "Page not found".
7. Resize to a phone width and check for horizontal overflow and readable controls.
8. Run `npm run build` from `frontend`.

Vite handles local fallback routing. Production hosting will need an SPA rewrite to `index.html` during the deployment stage.

## Git with the VS Code interface

- If Stage C has not been merged, continue on `feature/frontend-setup` after committing Stage C.
- If Stage C is already merged, first switch to `main` using **Git: Checkout to...**, update it using **Git: Pull**, then create the next task branch. `feature/frontend-structure` is a suggested name matching the guide's `feature/nom-de-la-tache` pattern, not a branch name explicitly given in the guide.
- Review Source Control changes, stage only the intended Stage D files, and commit with `feat: add English app layout and navigation`.
- Publish or push the branch. If continuing on a branch with an open pull request, the new commits update that pull request; do not create a duplicate.
- Merge only after the agreed review.

## Language

The interface, comments, filenames and documentation in this patch are in English. All batch states and role descriptions follow the proposed HoneyTrace documentation. No Solidity function or ABI has been changed by this patch.
