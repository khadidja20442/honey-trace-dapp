# HoneyTrace: one-click local startup (Windows and macOS)

## Install once

Use the merged project with the Stage G integration update already applied. The project must contain scripts/deploy-local.js, scripts/setup-local-roles.js and the frontend directory. Both teammates need Node.js and npm installed; use a compatible LTS version (Node 22.12+ or a newer compatible LTS). The tested shared runtime was Node 24.22.3.

Extract the archive outside the repository, then copy its contents into the existing honey-trace-dapp root (next to hardhat.config.js). Merge the scripts directory; keep all existing project files.

Files:

- Start-HoneyTrace.cmd — double-click on Windows.
- Start-HoneyTrace.command — double-click in Finder on macOS.
- scripts/start-local.cjs — shared startup logic, keep it with the launchers.

The paths are detected automatically. Do not move only a launcher to the Desktop; create a shortcut/alias if needed. Each teammate runs the files in their own local project checkout.

## Start each time

Double-click the launcher for your operating system. It will:

1. Check the project layout and Node version.
2. Install root/frontend dependencies using npm ci only when required packages are missing (internet needed on first install).
3. Reuse an existing Hardhat node on 127.0.0.1:8545 if it identifies as Hardhat on chain 31337; otherwise start that node.
4. Check the saved local deployment. Deploy and set the initial local roles only when the contract is absent from the running chain. A valid existing contract is reused, preserving its lots and any deliberate role changes.
5. Start the Vite frontend with the local network selected. If port 5173 is occupied by another server, choose the next free port up to 5193. A matching frontend previously started by this launcher can be reused.
6. Open the correct localhost URL in the default browser. If MetaMask is in another browser, copy that URL into the browser containing the extension.

The terminal prints READY followed by the actual URL. Keep the launcher window open while using the app. Accounts are still selected and transactions approved in MetaMask manually. Select Hardhat Local, chain 31337. Each computer has a separate local chain; identical addresses do not share records.

## Stop

Press Ctrl+C in the launcher terminal. Only services started by that launcher are terminated; a Hardhat node or other server that was already running separately is left running. On Windows, confirm Y if the command window asks whether to terminate the batch job. Press Enter at the final prompt when appropriate to close the window.

The default Hardhat chain stores data in memory. Stopping its process loses local lots/roles; a later fresh startup redeploys and initializes the defaults. This launcher does not add persistent chain storage. To keep current test lots, keep the Hardhat process alive.

Repeated launch clicks while startup is active do not deploy a second contract. Reusing a valid existing deployment does not restore default roles: intentional role revocations/assignments remain in effect.

## macOS first-run permissions

The .command file is packaged with executable permission. If copying or extracting strips that permission, open Terminal in the project root and run once:

```bash
chmod +x Start-HoneyTrace.command
```

Then double-click it again. Alternatively, run it from an existing terminal with:

```bash
bash Start-HoneyTrace.command
```

Finder/Terminal may ask you to confirm opening a downloaded script. Read the source and use the normal Open action. No administrator privileges or global security-policy changes are required.

## Terminal alternative on either operating system

From the project root:

```text
node scripts/start-local.cjs
```

For a development test without opening a browser:

```text
node scripts/start-local.cjs --no-open
```

## Boundaries and troubleshooting

- The existing Sepolia HoneyTrace.json, Solidity code, dependencies/lockfiles and deployment scripts are not replaced by this package. Startup targets local chain 31337 only.
- A different service on port 8545 is reported and left unchanged; the launcher does not kill arbitrary processes, reset a running chain or delete batches.
- Missing/corrupt local deployment details or an incompatible existing contract produce a readable error. No address is guessed.
- Some Windows Node versions may abort during Hardhat task shutdown. If a task exits abnormally, startup continues only if its completed deployment/role result is independently verified from the local chain. Otherwise it stops with an error; review the displayed output and Node version.
- A valid existing contract is not automatically redeployed when Solidity source changes. Deploy source changes deliberately using the team's agreed procedure.
- Dependencies are not reinstalled on every run. After changing package-lock.json, run npm ci in the affected directory as usual.
- Initial MetaMask installation, importing local test accounts and choosing/approving wallet actions remain manual. Never fund public Hardhat test accounts with real assets.

## Validation

The shared Node.js startup was integration-tested on Linux with the actual project, including a project path containing spaces and an ampersand:

- Fresh node, deployment, role initialization and frontend readiness.
- Repeated launch without redeployment or lost batches.
- Reuse of a separately running node; stopping the launcher leaves that node alive.
- Existing batch records and an intentional role revocation preserved across launcher runs.
- Sepolia deployment manifest preserved byte-for-byte.
- Wrong-chain RPC rejected without stopping the unrelated service.
- Busy frontend port skipped without stopping its owner.
- A deliberately nonzero deployment-task exit accepted only after successful chain-state verification.
- Shared JavaScript syntax and macOS Bash wrapper syntax checked; macOS executable mode retained in ZIP.

Native Windows command-window execution and macOS Finder execution were not available in the test environment. Verify the first launch on each teammate's computer and retain any error text if platform-specific setup needs adjustment.
