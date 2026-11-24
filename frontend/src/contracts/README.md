# Deployment manifests

HoneyTrace.json is the existing Sepolia address, chain ID and ABI supplied by the contract teammate. This Stage G update preserves it unchanged.

HoneyTrace.local.json is generated on each computer by scripts/deploy-local.js --network localhost and ignored by Git. Run scripts/setup-local-roles.js --network localhost to prepare its five business roles. A missing local manifest produces a setup message; no address is guessed.

The original deploy.js/setup-roles.js scripts retain their original manifest behavior for the contract owner. Use the separate local scripts for local work. Selecting Sepolia in the frontend requires VITE_SEPOLIA_RPC_URL and the appropriate assigned Sepolia accounts.
