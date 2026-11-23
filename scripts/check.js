const { ethers } = require("hardhat");

async function main() {
  const [signer] = await ethers.getSigners();
  const balance = await ethers.provider.getBalance(signer.address);
  console.log("Adresse :", signer.address);
  console.log("Solde :", ethers.formatEther(balance), "ETH");
}

main().catch(console.error);