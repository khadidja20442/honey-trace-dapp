# HoneyTrace Stage G integration update

Target: the supplied merged honey-trace-dapp-main.zip. Apply patch contents to that repository, on a feature branch. This is a source patch, not a replacement for the whole project.

1. In VS Code, save existing work, Fetch, checkout main, Pull, then create feature/contract-integration.
2. Copy everything inside this archive's patch directory to the existing repository root, merging frontend/ and scripts/ and replacing matching files (including hardhat.config.js and .gitignore).
3. Delete the three obsolete files listed below. No existing contract, ABI or Sepolia manifest needs replacing.
4. Follow frontend/STAGE_G_LOCAL_BLOCKCHAIN.md for exact three-terminal commands, MetaMask network/account setup and acceptance tests.

## Remove obsolete files

- frontend/src/components/MockControls.jsx
- frontend/src/contexts/MockSessionProvider.jsx
- frontend/src/hooks/useMockSession.js

## Local startup order

Terminal 1, repository root: npm ci; npx hardhat test; npx hardhat node (run separately, leave node running).

Terminal 2, repository root: npx hardhat run scripts/deploy-local.js --network localhost; then npx hardhat run scripts/setup-local-roles.js --network localhost.

Terminal 3, frontend: npm ci; node --test tests/contractService.test.mjs tests/walletService.test.mjs tests/blockchainConfig.test.mjs; npm run build; npm run dev.

Select Blockchain / Hardhat Local in the application, and chain 31337 in MetaMask. Import the local test accounts displayed by Hardhat: #0 admin, #1 beekeeper, #2 laboratory, #3 processor, #4 distributor, #5 retailer.

## Preserved team contract

Solidity files, the existing deployment and role scripts, and frontend/src/contracts/HoneyTrace.json are unchanged. The original manifest remains Sepolia (11155111). The two new local scripts generate/use HoneyTrace.local.json instead; that per-computer file is ignored by Git. The Hardhat config change allows local commands without Sepolia credentials while preserving Sepolia configuration when SEPOLIA_RPC_URL is set.

Do not use the old frontend.zip update with this project snapshot. Use this patch and its local script names. No package dependencies or lockfiles are changed.

## Checks performed

- Contract suite: 26 passing.
- Mock, wallet and configuration suites: 31 passing.
- Live adapter on fresh Hardhat: ten successful subcases plus parent (11 Node test entries).
- React forms against the real local contract: accepted five-stage flow, role/account events, wrong-network lock, Local/Sepolia selection, explicit Demo separation and public reads after disconnect passed using an EIP-1193 test shim and JSDOM.
- Production build succeeds with and without a generated local manifest. Vite reports a bundle-size advisory; splitting can be handled during later optimization.
- Lint: no findings after the integration changes.
- The Sepolia manifest, ABI, contract and existing deployment scripts were checked against the uploaded snapshot.

Tests did not operate the real MetaMask browser extension or verify the public Sepolia deployment. Complete the guide's manual MetaMask test on your own machine. Real IPFS uploads and QR/print remain later stages.

After manual validation, commit/push the task branch and request teammate review before merging.
