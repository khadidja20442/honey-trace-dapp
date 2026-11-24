require("dotenv").config();
require("@nomicfoundation/hardhat-toolbox");

const networks = {
  localhost: { url: "http://127.0.0.1:8545", chainId: 31337 },
};

// Local work must not require Sepolia credentials or a personal private key.
if (process.env.SEPOLIA_RPC_URL) {
  networks.sepolia = {
    url: process.env.SEPOLIA_RPC_URL,
    accounts: process.env.PRIVATE_KEY ? [process.env.PRIVATE_KEY] : [],
  };
}

module.exports = { solidity: "0.8.28", networks };
