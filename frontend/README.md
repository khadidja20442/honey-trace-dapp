# HoneyTrace frontend

React/Vite frontend for the team's HoneyTrace Solidity contract. Blockchain mode is the default; Demo remains an explicit, isolated local simulator.

Start with **STAGE_G_LOCAL_BLOCKCHAIN.md** for installation into the merged repository, separate Local/Sepolia configuration, three-terminal startup, MetaMask account setup, test cases and team handoff.

- Public contract reads work through JsonRpcProvider without a wallet.
- Writes use MetaMask, on-chain role checks and confirmed transaction receipts.
- The existing src/contracts/HoneyTrace.json remains the Sepolia manifest. scripts/deploy-local.js generates a separate ignored HoneyTrace.local.json.
- Role and status enum order and Solidity function signatures are unchanged.
- The existing honey background, colors and typography are retained.
- IPFS upload, QR/print and Sepolia deployment remain later stages.
