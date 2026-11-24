# Stage G: contract integration from merged main

This update targets the supplied honey-trace-dapp-main.zip. It retains the contract owner's Sepolia deployment at 0x1c6C0571756C619a5f7c822dD59506619eA7285b (chain 11155111), the ABI, Solidity files, and the existing deploy.js/setup-roles.js scripts. The Sepolia deployment and role assignments still require independent network verification; this update's live tests use local Hardhat only.

## Files and network separation

- src/contracts/HoneyTrace.json: the existing Sepolia manifest, preserved byte-for-byte.
- src/contracts/HoneyTrace.local.json: generated on your computer by scripts/deploy-local.js, ignored by Git and not supplied in this update.
- src/config/blockchain.js: separate RPC/deployment configuration for Local and Sepolia.
- src/services/contractService.js: ethers v6 adapter with public reads, wallet-authenticated writes, role/network checks, confirmation and error handling.
- src/services/mockContractService.js: the previous isolated simulator, selected only through Demo.
- ContractSessionProvider: the selected network, current on-chain role and record/transaction subscriptions.
- NetworkControls/ChainStatus: network selection, status and real transaction feedback.

No wallet key is required in an environment file for local development. Hardhat's local unlocked test accounts are imported into MetaMask. The frontend asks the extension to approve transactions; it never reads a private key.

## Apply this patch in VS Code

1. Save/commit any existing changes before changing branches.
2. Ctrl+Shift+P -> Git: Fetch; Git: Checkout to... -> main; Git: Pull.
3. Git: Create Branch... -> feature/contract-integration (or the team's agreed Stage G branch).
4. Extract HoneyTrace_Stage_G_Integration.zip outside your Git repository.
5. Copy the contents of its patch folder into the existing repository root, merging directories and replacing matching files. Do not replace the repository folder or its .git directory.
6. Remove these obsolete files if still present: frontend/src/components/MockControls.jsx, frontend/src/contexts/MockSessionProvider.jsx, frontend/src/hooks/useMockSession.js. Their replacements are included.
7. The patch deliberately does not include HoneyTrace.json, existing deployment scripts or Solidity files. Keep those from current main. No dependency or lockfile is changed.

hardhat.config.js is adjusted so local tests can run without Sepolia credentials. It registers Sepolia only when SEPOLIA_RPC_URL is provided, preserving the original PRIVATE_KEY behavior for the contract owner's deployment workflow. The original scripts remain available for that workflow. The new scripts below are specifically local and reject other networks.

## Terminal 1: repository root

```powershell
npm ci
npx hardhat test
npx hardhat node
```

Run the commands separately. The contract suite currently contains 26 tests. Keep the last command running; the terminal displays the local test accounts.

## Terminal 2: repository root

```powershell
npx hardhat run scripts/deploy-local.js --network localhost
npx hardhat run scripts/setup-local-roles.js --network localhost
```

Use these new script names for local work. The deploy command generates HoneyTrace.local.json and preserves HoneyTrace.json. Role setup uses the local file, validates chain 31337 and the admin, and skips accounts whose assigned roles already match, making repeats safe.

| Hardhat account | Role | Role enum code |
| --- | --- | --- |
| #0 | ADMIN | 1 |
| #1 | BEEKEEPER | 2 |
| #2 | LABORATORY | 3 |
| #3 | PROCESSOR | 4 |
| #4 | DISTRIBUTOR | 5 |
| #5 | RETAILER | 6 |

Hardhat account indices are different from MetaMask's automatic labels and from role codes. Use the addresses printed by setup-local-roles.js to identify accounts.

## MetaMask

In your normal browser with the extension installed, add/select HoneyTrace Local:

| Field | Value |
| --- | --- |
| RPC URL | http://127.0.0.1:8545 |
| Chain ID | 31337 |
| Currency symbol | ETH |
| Explorer | Leave blank |

Import the private keys for accounts #0 through #5 from your own running hardhat node terminal, and label them Local - Admin, Local - Beekeeper, Local - Laboratory, Local - Processor, Local - Distributor, Local - Retailer. These are public development keys; never fund them with real assets or substitute a personal key.

## Terminal 3: frontend

Open an integrated terminal by right-clicking the frontend directory.

```powershell
npm ci
node --test tests/contractService.test.mjs tests/walletService.test.mjs tests/blockchainConfig.test.mjs
npm run build
npm run dev
```

The mock, wallet and network-configuration suites contain 31 tests in total. The default network is Hardhat Local; the RPC default needs no .env file. Start/restart Vite after generating the local manifest.

## First real transaction

1. Open the Vite URL in the browser with MetaMask, not the embedded VS Code preview.
2. Set Data source to Blockchain and Network to Hardhat Local. The contract address shown must match your local deployment. A new contract has zero batches.
3. Select Local - Beekeeper in MetaMask, chain 31337, then Connect wallet. Contract role should read Beekeeper.
4. Open Beekeeper. Enter SAI-07, Wildflower, Saida, 2.5 kg and a past harvest date; leave the optional photo CID blank.
5. Create batch and approve in MetaMask. Wait for confirmed feedback. Verify a transaction hash and the actual assigned batch ID; never assume a fixed ID.
6. Open View batch. Confirm the origin, quantity, creator and first history entry. Reload and confirm the record is read again from the contract.
7. Switch to #2 in MetaMask; Contract role should update to Laboratory. Open Laboratory and accept the batch with a test certificate reference. Confirm in MetaMask. CID text is stored, but this stage does not upload or verify any document.
8. Use #3 for packaging, #4 for distribution and #5 for sale. Verify the five-step public history.
9. In a browser without MetaMask, open http://localhost:5173/lot/ID on this computer while the local node and Vite remain running. Public reads should work.
10. Switch to an incorrect wallet network: writes must be disabled. Cancel a transaction request: there must be no success message or new record.
11. Select Demo explicitly to use the original simulator. Demo records and identities do not grant real roles and do not change the blockchain. Reload defaults to Blockchain.

Use Refresh blockchain records to reload data after operations from another browser or script. The local chain is separate on each teammate's computer even when its contract address is identical.

## Sepolia configuration later

The Network selector already supports Sepolia using the preserved HoneyTrace.json. For public reads, create frontend/.env.local using frontend/.env.example as a template and supply a browser-accessible VITE_SEPOLIA_RPC_URL. Restart Vite. The frontend's configuration is separate from the root Hardhat .env. VITE_ values are delivered to the browser; they must not contain private signing keys or upload secrets.

Select Sepolia in both the application and MetaMask. Local imported accounts do not automatically have roles or test ETH on Sepolia. Use the agreed Sepolia role accounts and verify roles with the contract owner. Do not rerun the original Sepolia deployment/role scripts during local tests.

Without a configured Sepolia RPC, selecting that network displays an explicit configuration error. It never silently uses a local deployment or demo data instead.

## Restart and troubleshooting

- Stopping/restarting the default Hardhat node clears its chain state. Repeat deploy-local.js and setup-local-roles.js, then restart Vite.
- Missing local manifest: run the local deployment command before starting Vite. No contract address is guessed.
- Missing bytecode: the node was reset or the manifest points to another deployment; redeploy locally.
- Wallet shows Ethereum ID 1: select chain 31337.
- Wallet address has no role: compare it with setup-local-roles.js output; rerun that local setup if necessary.
- RPC request fails: check the running node and selected network.
- A transaction hash is shown but receipt loading fails: inspect/refresh that transaction before resubmitting.
- A stale MetaMask nonce after a local reset may require clearing activity/nonce data for the local test account; do not delete or reset your wallet.

## Optional live adapter tests

Use a fresh dedicated local node after running the two new local scripts. This suite creates lots and changes test roles. It is not suitable for Sepolia or a node whose demo data must be retained.

```powershell
node --test tests/blockchain.integration.test.mjs
```

The suite has ten subcases (eleven Node test entries including their parent). It uses the actual ethers adapter against the deployed contract through an EIP-1193 test shim forwarding to unlocked Hardhat accounts. Real extension approval and phone/browser checks remain manual.

## Save and review

After manual checks, stage source/docs in VS Code, excluding local deployment JSON, node_modules, dist, .env files and any keys. Commit `feat: integrate HoneyTrace contract with MetaMask`, push the task branch and request review from the contract teammate. Merge only after review, then both teammates update main. IPFS upload, QR/printing and online deployment remain later roadmap tasks.
