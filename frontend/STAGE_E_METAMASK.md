> Historical Stage E checkpoint. The current application also includes Stage G blockchain integration. See STAGE_G_LOCAL_BLOCKCHAIN.md for the current setup and workflow. Statements below describing connection-only behavior refer to the previous checkpoint.

# Stage E — basic MetaMask connection

## Scope

The existing dark gold theme, three local fonts, honey photo and Stage F workflow are retained. The header now connects to the MetaMask browser extension, displays its shared account and current chain, and removes account permission when Disconnect is selected.

This stage requests account access only. It does not sign messages, send transactions, deploy a contract, request a role from a real contract or upload to IPFS. The business forms still use the Stage F mock service. Connecting a wallet does not change Demo actor or grant an administrator/business role.

## Installation

1. Commit the current frontend changes in VS Code.
2. Extract the delivered ZIP outside the repository.
3. Merge the included frontend folder into the existing frontend folder, replacing matching files and keeping local node_modules. No dependency or environment variable is added.
4. In the browser used for localhost, install MetaMask from https://metamask.com/download if necessary, and complete its setup in the extension.
5. From frontend, run npm run dev, then open the printed URL in that same browser. Reload after extension installation.

## First connection

- Open the extension and unlock it if needed.
- Select Connect wallet in HoneyTrace. The extension asks which account(s) it may share with this localhost origin.
- Approve the account access request in MetaMask. The header shows a shortened address; hover over it to inspect the full address. The current network name/chain ID appears below it.
- No ETH balance is required for these connection operations. There is no transaction to confirm in this stage.
- Any current EVM network can be displayed. No network is added or switched automatically. The contract deployment's required network will be configured in the real-contract integration stage.

## Checks

| Action | Expected result |
|---|---|
| Open without MetaMask | Public traceability still works; Connect wallet explains installation and links to the official download |
| Open with MetaMask but without site permission | No permission prompt appears automatically |
| Reject a connection request | English cancellation message; no invented connected account |
| Connect and approve | Header shows the wallet's actual shared address and chain ID |
| Repeated clicks while request is pending | Button disabled; only one connection request is sent |
| Switch between accounts authorized for the site | Header follows the account exposed by MetaMask |
| Change network in MetaMask | Header updates without reloading the app |
| Navigate to another app page | Wallet connection remains visible |
| Refresh while site permission remains accessible | Existing account access is read silently, without a new permission request |
| Select Disconnect | MetaMask account permission is revoked and the header returns to Not connected |
| Extension cannot revoke permissions through the API | A message asks you to remove the site from MetaMask Permissions; no false disconnect is shown |
| Connect while Demo actor is Visitor | Business write forms remain disabled until the appropriate demo actor is selected |
| Change Demo actor | MetaMask account stays unchanged |

If an account you switch to is not authorized for the site, MetaMask controls whether it is exposed. Manage the site's authorized accounts in MetaMask Permissions. A locked/disconnected extension may require unlocking it and reconnecting.

If a local RPC network is unavailable, the network status may fail. The page reports this and offers Retry status. The application does not invent a healthy connection or switch networks on your behalf.

## Files

| File | Purpose |
|---|---|
| src/services/walletService.js | Provider discovery, JSON-RPC requests, normalized chain metadata, event subscriptions and connection state |
| src/contexts/WalletProvider.jsx | React lifecycle and stable subscription to the wallet state |
| src/hooks/useWallet.js | Real-wallet context access |
| src/components/WalletStatus.jsx | Header controls and English status/error messages |
| tests/walletService.test.mjs | Automated provider-state tests |

MetaMask is discovered through EIP-6963 with a legacy window.ethereum fallback. The dapp uses the injected EIP-1193 provider directly; no mobile SDK, QR relay or Infura key is introduced. A mobile browser without an injected provider is outside this basic extension-only stage.

The app reads eth_accounts and eth_chainId on startup. Only the Connect wallet button invokes eth_requestAccounts. Disconnect invokes wallet_revokePermissions with the eth_accounts permission. Listeners for accountsChanged, chainChanged, connect and disconnect are removed on cleanup. Operation and event versions prevent late RPC replies from restoring an obsolete account or network.

Wallet addresses are not saved by this stage in localStorage. Reload restoration reads existing MetaMask permissions. Existing demo localStorage data is preserved.

## Verification

Run from frontend:

    node --test tests/contractService.test.mjs tests/walletService.test.mjs
    npm run lint
    npm run build

The 15 wallet tests cover missing/late providers, EIP-6963 and legacy discovery, silent restoration, explicit permission, rejection, pending requests, account/network events, real permission revocation, unsupported revocation, races, malformed responses and lifecycle cleanup. The 14 existing service tests remain included.

Additional JSDOM UI verification covers the actual header, request rejection, connected address/network, navigation, disconnect, reload restoration, StrictMode cleanup and independence from Demo actor. Provider behavior was simulated for automated tests. Complete the real extension checks above on your computer; this delivery was not tested against your signed-in MetaMask extension.

Suggested VS Code commit message:

    feat: add basic MetaMask wallet connection

## Official references

- https://docs.metamask.io/metamask-connect/evm/reference/provider-api/
- https://docs.metamask.io/metamask-connect/evm/reference/json-rpc-api/eth_requestAccounts/
- https://docs.metamask.io/metamask-connect/evm/reference/json-rpc-api/wallet_revokePermissions/
- https://support.metamask.com/more-web3/dapps/manage-dapp-permissions/
