# Contexts

MockSessionProvider holds the selected demo account, a role-aware mock service client, and its update subscription. It starts as Visitor after reload; local batch and role changes persist when browser storage is available.

WalletProvider holds the actual MetaMask connection through walletService. It discovers an injected provider, reads already-authorized accounts silently, requests account permission on a button click, and follows account/network changes. It never derives a demo role from the wallet address.

These contexts are intentionally independent. A selected dummy demo address is not an authenticated signer. Real-contract integration will use the actual provider and the proposed contract interface in a later stage. See STAGE_E_METAMASK.md at the frontend root.
