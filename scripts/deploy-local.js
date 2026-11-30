const fs = require("fs");
const path = require("path");
const hre = require("hardhat");

async function main() {
  const { chainId } = await hre.ethers.provider.getNetwork();
  if (chainId !== 31337n || hre.network.name !== "localhost") {
    throw new Error("Local deployment requires --network localhost on chain 31337.");
  }
  const honey = await hre.ethers.deployContract("HoneyTrace");
  await honey.waitForDeployment();
  const address = await honey.getAddress();
  const { abi } = await hre.artifacts.readArtifact("HoneyTrace");
  const file = path.join(__dirname, "..", "frontend", "src", "contracts", "HoneyTrace.local.json");
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify({ address, chainId: Number(chainId), abi }, null, 2) + "\n");
  console.log(`Local HoneyTrace: ${address} (chain ${chainId})`);
  console.log("Wrote frontend/src/contracts/HoneyTrace.local.json. Sepolia HoneyTrace.json was preserved.");
}
main().catch((error) => { console.error(error); process.exitCode = 1; });
