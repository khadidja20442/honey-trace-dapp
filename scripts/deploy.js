const fs = require("fs");
const path = require("path");
const hre = require("hardhat");

async function main() {
  // 1. Déployer le contrat
  const honey = await hre.ethers.deployContract("HoneyTrace");
  await honey.waitForDeployment();
  const address = await honey.getAddress();
  const { chainId } = await hre.ethers.provider.getNetwork();
  console.log(`HoneyTrace déployé : ${address} (chainId ${chainId})`);

  // 2. Récupérer l'ABI générée par la compilation
  const artifact = await hre.artifacts.readArtifact("HoneyTrace");

  // 3. Écrire le fichier pour le frontend (adresse + chainId + ABI)
  const outDir = path.join(__dirname, "..", "frontend", "src", "contracts");
  fs.mkdirSync(outDir, { recursive: true });
  const outFile = path.join(outDir, "HoneyTrace.json");
  fs.writeFileSync(
    outFile,
    JSON.stringify({ address, chainId: Number(chainId), abi: artifact.abi }, null, 2)
  );
  console.log(`Fichier écrit : ${outFile}`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});