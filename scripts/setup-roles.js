const hre = require("hardhat");
const deployment = require("../frontend/src/contracts/HoneyTrace.json");

// Codes de l'interface
const Role = { BEEKEEPER: 2, LABORATORY: 3, PROCESSOR: 4, DISTRIBUTOR: 5, RETAILER: 6 };

// Adresses PUBLIQUES des comptes (Sepolia). À remplir.
const SEPOLIA_ACCOUNTS = {
  BEEKEEPER: "0x1864B23769245fee8d20fEB9672ae0fDDF10A324",
  LABORATORY: "0xa0A2B3c12f05a40744C87D62AE94ca6B5591D6B8",
  PROCESSOR: "0x86785a3c588Bf90f8be38881Daf7C3c009770A61",
  DISTRIBUTOR: "0x47b97639E6372238f6246d09836f288b8FA7762C",
  RETAILER: "0x44760150537901f6E9de2ebC492eCB0e462CF0eb",
};

async function main() {
  const [admin, ...others] = await hre.ethers.getSigners();
  const { chainId } = await hre.ethers.provider.getNetwork();

  // Sécurité : l'adresse du JSON doit correspondre au réseau utilisé
  if (Number(chainId) !== deployment.chainId) {
    throw new Error(
      `Réseau ${chainId} différent du déploiement (${deployment.chainId}). Mauvais --network ?`
    );
  }

  const honey = await hre.ethers.getContractAt("HoneyTrace", deployment.address);

  const isLocal = ["hardhat", "localhost"].includes(hre.network.name);
  const plan = isLocal
    ? Object.keys(Role).map((name, i) => [name, others[i].address])
    : Object.entries(SEPOLIA_ACCOUNTS);

  console.log(`Admin : ${admin.address}`);
  for (const [name, address] of plan) {
    if (!hre.ethers.isAddress(address)) {
      throw new Error(`Adresse invalide pour ${name} : ${address}`);
    }
    const tx = await honey.assignRole(address, Role[name]);
    await tx.wait();
    console.log(`${name} -> ${address}`);
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});