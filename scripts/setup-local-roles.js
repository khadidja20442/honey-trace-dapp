const fs = require("fs");
const path = require("path");
const hre = require("hardhat");

async function main() {
  const { chainId } = await hre.ethers.provider.getNetwork();
  if (chainId !== 31337n || hre.network.name !== "localhost") {
    throw new Error("Local role setup requires --network localhost on chain 31337.");
  }
  const file = path.join(__dirname, "..", "frontend", "src", "contracts", "HoneyTrace.local.json");
  if (!fs.existsSync(file)) throw new Error("Run scripts/deploy-local.js --network localhost first.");
  const deployment = JSON.parse(fs.readFileSync(file, "utf8"));
  if (deployment.chainId !== Number(chainId)) throw new Error("Local manifest chain ID does not match.");
  if (await hre.ethers.provider.getCode(deployment.address) === "0x") throw new Error("Contract missing. Redeploy locally after restarting Hardhat.");
  const signers = await hre.ethers.getSigners();
  if (signers.length < 6) throw new Error("The local node must expose at least six test accounts.");
  const honey = await hre.ethers.getContractAt("HoneyTrace", deployment.address, signers[0]);
  if ((await honey.admin()).toLowerCase() !== signers[0].address.toLowerCase()) throw new Error("Hardhat Account #0 is not this contract's admin.");
  console.log(`Account #0 -> ADMIN: ${signers[0].address}`);
  const roles = [[1, "BEEKEEPER", 2], [2, "LABORATORY", 3], [3, "PROCESSOR", 4], [4, "DISTRIBUTOR", 5], [5, "RETAILER", 6]];
  for (const [index, name, code] of roles) {
    const account = signers[index].address;
    if (Number(await honey.roles(account)) !== code) await (await honey.assignRole(account, code)).wait();
    console.log(`Account #${index} -> ${name}: ${account}`);
  }
}
main().catch((error) => { console.error(error); process.exitCode = 1; });
