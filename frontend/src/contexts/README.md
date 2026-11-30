# Application contexts

WalletProvider discovers MetaMask, restores existing account permissions silently and follows account/network changes. Only Connect requests account access. ContractSessionProvider uses its EIP-1193 provider for blockchain writes.

ContractSessionProvider defaults to blockchain mode on Hardhat Local (configurable with VITE_DEFAULT_NETWORK). A separate network selector switches between Local and Sepolia clients. Its public client uses the configured RPC without requesting a wallet. The selected wallet role is read from HoneyTrace.roles(address), and is invalidated when the account, chain or records revision changes. A refresh button reloads public data and the role after transactions submitted elsewhere.

Demo mode is explicit and separate: its dummy account selector calls mockContractService only. Real RPC failures never fall back to demo data or simulated writes. Changing modes does not alter or reset the blockchain. Reload starts in blockchain mode.
