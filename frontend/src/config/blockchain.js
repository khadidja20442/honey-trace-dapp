import sepoliaDeployment from '../contracts/HoneyTrace.json'

// Local deployments are per-computer and optional until deploy-local.js runs.
// The original HoneyTrace.json remains the contract teammate's Sepolia manifest.
const localFiles = import.meta.glob('../contracts/HoneyTrace.local.json', { eager: true, import: 'default' })
const localDeployment = localFiles['../contracts/HoneyTrace.local.json']
export const blockchainNetworks = {
  local: {
    label: 'Hardhat Local',
    deployment: localDeployment || { address: null, chainId: 31337, abi: sepoliaDeployment.abi },
    rpcUrl: import.meta.env.VITE_LOCAL_RPC_URL || 'http://127.0.0.1:8545',
  },
  sepolia: {
    label: 'Sepolia',
    deployment: sepoliaDeployment,
    rpcUrl: import.meta.env.VITE_SEPOLIA_RPC_URL || '',
  },
}
export const defaultNetwork = import.meta.env.VITE_DEFAULT_NETWORK === 'sepolia' ? 'sepolia' : 'local'
