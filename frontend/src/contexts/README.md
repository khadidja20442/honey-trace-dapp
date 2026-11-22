# Contexts

`MockSessionProvider` holds the selected demo account, a role-aware mock service client, and its update subscription. Selection starts as Visitor after a reload; local batch and role changes persist when browser storage is available.

This is not a WalletContext and does not connect MetaMask. Keep any real-wallet implementation separate when merging the layout. Contract integration will replace the service adapter, not treat a chosen dummy address as an authenticated signer.
