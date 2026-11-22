const hre = require("hardhat");
const deployment = require("../frontend/src/contracts/HoneyTrace.json");

// Codes de l'interface
const Role = { BEEKEEPER: 2, LABORATORY: 3, PROCESSOR: 4, DISTRIBUTOR: 5, RETAILER: 6 };

async function main() {
  const signers = await hre.ethers.getSigners();
  const honey = await hre.ethers.getContractAt("HoneyTrace", deployment.address);

  // Compte n°0 = admin (déployeur). Les comptes 1 à 5 reçoivent un rôle chacun.
  const plan = [
    [1, "BEEKEEPER"],
    [2, "LABORATORY"],
    [3, "PROCESSOR"],
    [4, "DISTRIBUTOR"],
    [5, "RETAILER"],
  ];

  console.log(`Admin (compte 0) : ${signers[0].address}`);
  for (const [index, name] of plan) {
    const tx = await honey.assignRole(signers[index].address, Role[name]);
    await tx.wait();
    console.log(`Compte ${index} -> ${name} : ${signers[index].address}`);
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});