# HoneyTrace — Stage F: mock data and contractService

## Before copying

This patch targets the English Stage D layout from HoneyTrace_Stage_D_English_UI.zip. Commit that stage first in VS Code. If you have already added a real WalletContext in Stage E, compare AppLayout.jsx before merging: keep your wallet provider/status and add MockSessionProvider/MockControls separately. A demo actor is never a real signer.

## Install

1. Extract this archive outside the repository.
2. Merge its `frontend` directory into the existing project's `frontend` directory.
3. Replace the Stage D versions of AppLayout.jsx, RoleWorkspace.jsx and PublicBatchPage.jsx, plus the notes in services/, mock/ and contexts/. The other files are additions.
4. No package.json, lockfile, main.jsx, ABI, Solidity implementation, `.env`, or Stage B document is replaced. No additional dependency is required.
5. From the existing frontend folder, run `npm run dev`.

The patch retains the Stage D routes and visual design. Its interface and installation instructions are English; it contains no Arabic text.

## What works

- Six sample batches, one in each lifecycle state, with consistent histories.
- Public batch details and history without choosing an actor or connecting a wallet.
- Creating a local batch, accepting or rejecting an analysis, recording packaging/distribution/sale status.
- Filtering a beekeeper's own batches and each business workspace's eligible states.
- Assigning/revoking business roles as demo admin, with protected administrator access.
- Role/status checks, positive quantities, valid dates, rejection reasons and accepted-analysis certificate references.
- In-browser persistence under one dedicated key, with a visible warning if persistence fails.
- An explicit reset with confirmation, affecting only the local mock data and returning the actor selector to Visitor.

No blockchain transaction, real wallet signature, actual laboratory analysis, IPFS upload or QR generation occurs in this stage. Certificate/photo fields accept a local reference to let you exercise the workflow before file upload is implemented.

## First walkthrough

1. Start as Visitor. Open Trace a batch and enter 1, then 5 and 6. Batch 5 has the full accepted history; batch 6 is rejected.
2. Select **Demo beekeeper** in the Demo actor selector and open **Beekeeper**.
3. Create a batch: hive SAI-07, Wildflower, Saida, 2.5 kg, today's harvest date. Leave the photo reference empty. With untouched seed data its ID is 7; use the ID shown after saving rather than assuming it is always 7.
4. Select **Demo laboratory**, open **Laboratory**, and choose that batch. Accept it with the reference `demo-certificate-7`.
5. Select **Demo processor**, open **Processor**, and record packaging for the same ID.
6. Select **Demo distributor**, open **Distributor**, and record distribution.
7. Select **Demo retailer**, open **Retailer**, and mark it for sale.
8. Select **Visitor** and search for the ID. Confirm that it has five history entries and the same original quantity and creator.
9. Refresh the page: the records should persist, while the demo actor returns to Visitor.

## Rejection and access checks

- Create a second batch, switch to Laboratory, select Rejected and provide a reason. The certificate reference is optional for rejection.
- The rejected batch is readable but is not eligible for packaging, distribution or sale.
- As Visitor or as a wrong role, write controls are disabled; the service independently refuses such writes.
- An accepted analysis requires a non-empty certificate reference. A rejection requires a non-empty reason.
- As Admin, revoke a business role. Select the affected demo account and check that its writes are disabled; restore its role as Admin to continue.
- Enter 99999 as a public batch ID: show Batch not found, not an empty invented batch.

## Files and boundaries

| File | Responsibility |
|---|---|
| src/mock/lots.js | Initial sample batches, histories and dummy accounts |
| src/services/contractService.js | Validated asynchronous mock API and persistence |
| src/config/domain.js | Role/status codes matching the proposed interface |
| src/contexts/MockSessionProvider.jsx | Demo actor and update subscription |
| src/hooks/ | Mock session access and async batch listing |
| src/components/BatchActionForm.jsx | Workflow forms through the service |
| src/components/AdminRolePanel.jsx | Mock role management |
| src/components/BatchTable.jsx | Reusable batch listing |
| src/pages/PublicBatchPage.jsx | Read-only details and timeline through the service |
| src/mock.css | Styles added to the existing English design |
| tests/contractService.test.mjs | Domain acceptance tests using Node's built-in runner |

The service method names and argument order follow the proposed IHoneyTrace interface. The service return values are normalized frontend objects, not raw Solidity transaction responses. See src/services/README.md for the return contract and real-adapter handoff.

## Verification

Run these commands from frontend:

```text
node --test tests/contractService.test.mjs
npm run build
```

Manually check page navigation, changing the demo actor, persistence after reload, and the complete accepted/rejected workflows.

## Save with VS Code

Continue on the current unmerged feature branch. If it has already been merged, first update main and create a new task branch according to the guide's `feature/nom-de-la-tache` pattern. No branch name beyond the guide is imposed by this patch.

Review Source Control and stage only the intended frontend files, excluding downloaded ZIP archives. Use the commit message `feat: add mock batches and contract service`, then Git: Commit and Git: Push. Existing pull requests on that branch update automatically.
