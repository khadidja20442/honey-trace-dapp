const { expect } = require("chai");
const { ethers } = require("hardhat");
const { loadFixture, time } = require("@nomicfoundation/hardhat-toolbox/network-helpers");
const { anyValue } = require("@nomicfoundation/hardhat-chai-matchers/withArgs");

// Codes fixés par l'interface (ne jamais changer l'ordre)
const Role = { NONE: 0, ADMIN: 1, BEEKEEPER: 2, LABORATORY: 3, PROCESSOR: 4, DISTRIBUTOR: 5, RETAILER: 6 };
const Status = { HARVESTED: 0, ANALYZED: 1, PACKAGED: 2, DISTRIBUTED: 3, FOR_SALE: 4, REJECTED: 5 };

// Déploie le contrat et prépare un compte par rôle
async function deployFixture() {
  const [admin, beekeeper, lab, processor, distributor, retailer, stranger] =
    await ethers.getSigners();
  const honey = await ethers.deployContract("HoneyTrace");

  await honey.assignRole(beekeeper.address, Role.BEEKEEPER);
  await honey.assignRole(lab.address, Role.LABORATORY);
  await honey.assignRole(processor.address, Role.PROCESSOR);
  await honey.assignRole(distributor.address, Role.DISTRIBUTOR);
  await honey.assignRole(retailer.address, Role.RETAILER);

  return { honey, admin, beekeeper, lab, processor, distributor, retailer, stranger };
}

// Crée un lot valide (le lot n° 1 sur un contrat neuf)
async function createValidBatch(honey, beekeeper) {
  const harvestedAt = await time.latest();
  return honey
    .connect(beekeeper)
    .createBatch("H-01", "Acacia", "Tlemcen", 2500, harvestedAt, "QmPhoto");
}

describe("HoneyTrace", function () {
  describe("Rôles", function () {
    it("le déployeur est l'administrateur", async function () {
      const { honey, admin } = await loadFixture(deployFixture);
      expect(await honey.admin()).to.equal(admin.address);
      expect(await honey.roles(admin.address)).to.equal(Role.ADMIN);
    });

    it("une adresse inconnue n'a aucun rôle", async function () {
      const { honey, stranger } = await loadFixture(deployFixture);
      expect(await honey.roles(stranger.address)).to.equal(Role.NONE);
    });

    it("l'admin attribue un rôle et l'événement est émis", async function () {
      const { honey, admin, stranger } = await loadFixture(deployFixture);
      await expect(honey.assignRole(stranger.address, Role.BEEKEEPER))
        .to.emit(honey, "RoleChanged")
        .withArgs(stranger.address, Role.NONE, Role.BEEKEEPER, admin.address);
      expect(await honey.roles(stranger.address)).to.equal(Role.BEEKEEPER);
    });

    it("refuse l'attribution par un non-admin", async function () {
      const { honey, beekeeper, stranger } = await loadFixture(deployFixture);
      await expect(honey.connect(beekeeper).assignRole(stranger.address, Role.LABORATORY))
        .to.be.revertedWithCustomError(honey, "Unauthorized")
        .withArgs(beekeeper.address, Role.ADMIN);
    });

    it("refuse l'adresse zéro", async function () {
      const { honey } = await loadFixture(deployFixture);
      await expect(honey.assignRole(ethers.ZeroAddress, Role.BEEKEEPER))
        .to.be.revertedWithCustomError(honey, "InvalidAddress");
    });

    it("refuse d'attribuer ADMIN ou NONE", async function () {
      const { honey, stranger } = await loadFixture(deployFixture);
      await expect(honey.assignRole(stranger.address, Role.ADMIN))
        .to.be.revertedWithCustomError(honey, "InvalidAssignableRole")
        .withArgs(Role.ADMIN);
      await expect(honey.assignRole(stranger.address, Role.NONE))
        .to.be.revertedWithCustomError(honey, "InvalidAssignableRole")
        .withArgs(Role.NONE);
    });

    it("protège le rôle de l'administrateur", async function () {
      const { honey, admin } = await loadFixture(deployFixture);
      await expect(honey.assignRole(admin.address, Role.BEEKEEPER))
        .to.be.revertedWithCustomError(honey, "AdminRoleProtected");
      await expect(honey.revokeRole(admin.address))
        .to.be.revertedWithCustomError(honey, "AdminRoleProtected");
    });

    it("refuse d'attribuer le même rôle deux fois", async function () {
      const { honey, beekeeper } = await loadFixture(deployFixture);
      await expect(honey.assignRole(beekeeper.address, Role.BEEKEEPER))
        .to.be.revertedWithCustomError(honey, "RoleUnchanged")
        .withArgs(beekeeper.address, Role.BEEKEEPER);
    });

    it("l'admin révoque un rôle", async function () {
      const { honey, admin, lab } = await loadFixture(deployFixture);
      await expect(honey.revokeRole(lab.address))
        .to.emit(honey, "RoleChanged")
        .withArgs(lab.address, Role.LABORATORY, Role.NONE, admin.address);
      expect(await honey.roles(lab.address)).to.equal(Role.NONE);
    });

    it("refuse de révoquer un compte sans rôle ou par un non-admin", async function () {
      const { honey, beekeeper, stranger } = await loadFixture(deployFixture);
      await expect(honey.revokeRole(stranger.address))
        .to.be.revertedWithCustomError(honey, "RoleNotAssigned")
        .withArgs(stranger.address);
      await expect(honey.connect(beekeeper).revokeRole(stranger.address))
        .to.be.revertedWithCustomError(honey, "Unauthorized");
    });
  });

  describe("Création d'un lot", function () {
    it("l'apiculteur crée un lot et l'historique démarre", async function () {
      const { honey, beekeeper } = await loadFixture(deployFixture);
      await expect(createValidBatch(honey, beekeeper))
        .to.emit(honey, "BatchCreated")
        .withArgs(1, beekeeper.address, anyValue);

      expect(await honey.batchCount()).to.equal(1);

      const batch = await honey.getBatch(1);
      expect(batch.id).to.equal(1);
      expect(batch.hiveId).to.equal("H-01");
      expect(batch.floralOrigin).to.equal("Acacia");
      expect(batch.location).to.equal("Tlemcen");
      expect(batch.quantityGrams).to.equal(2500);
      expect(batch.createdBy).to.equal(beekeeper.address);
      expect(batch.status).to.equal(Status.HARVESTED);
      expect(batch.photoCid).to.equal("QmPhoto");
      expect(batch.certificateCid).to.equal("");

      const history = await honey.getHistory(1);
      expect(history.length).to.equal(1);
      expect(history[0].status).to.equal(Status.HARVESTED);
      expect(history[0].actor).to.equal(beekeeper.address);
      expect(history[0].note).to.equal("Création du lot");
      expect(history[0].documentCid).to.equal("QmPhoto");
    });

    it("les identifiants se suivent à partir de 1", async function () {
      const { honey, beekeeper } = await loadFixture(deployFixture);
      await createValidBatch(honey, beekeeper);
      await createValidBatch(honey, beekeeper);
      expect(await honey.batchCount()).to.equal(2);
      expect((await honey.getBatch(2)).id).to.equal(2);
    });

    it("la photo est facultative", async function () {
      const { honey, beekeeper } = await loadFixture(deployFixture);
      const now = await time.latest();
      await honey.connect(beekeeper).createBatch("H-01", "Acacia", "Tlemcen", 1000, now, "");
      expect(await honey.batchCount()).to.equal(1);
    });

    it("refuse un autre rôle que l'apiculteur", async function () {
      const { honey, lab } = await loadFixture(deployFixture);
      const now = await time.latest();
      await expect(honey.connect(lab).createBatch("H-01", "Acacia", "Tlemcen", 1000, now, ""))
        .to.be.revertedWithCustomError(honey, "Unauthorized")
        .withArgs(lab.address, Role.BEEKEEPER);
    });

    it("refuse une quantité nulle", async function () {
      const { honey, beekeeper } = await loadFixture(deployFixture);
      const now = await time.latest();
      await expect(honey.connect(beekeeper).createBatch("H-01", "Acacia", "Tlemcen", 0, now, ""))
        .to.be.revertedWithCustomError(honey, "InvalidQuantity");
    });

    it("refuse une ruche vide", async function () {
      const { honey, beekeeper } = await loadFixture(deployFixture);
      const now = await time.latest();
      await expect(honey.connect(beekeeper).createBatch("", "Acacia", "Tlemcen", 1000, now, ""))
        .to.be.revertedWithCustomError(honey, "EmptyField")
        .withArgs("hiveId");
    });

    it("refuse une date de récolte nulle ou future", async function () {
      const { honey, beekeeper } = await loadFixture(deployFixture);
      const now = await time.latest();
      await expect(honey.connect(beekeeper).createBatch("H-01", "Acacia", "Tlemcen", 1000, 0, ""))
        .to.be.revertedWithCustomError(honey, "InvalidHarvestDate");
      await expect(
        honey.connect(beekeeper).createBatch("H-01", "Acacia", "Tlemcen", 1000, now + 100000, "")
      ).to.be.revertedWithCustomError(honey, "InvalidHarvestDate");
    });
  });

  describe("Parcours d'un lot", function () {
    it("le parcours complet fonctionne et l'historique garde chaque étape", async function () {
      const { honey, beekeeper, lab, processor, distributor, retailer } =
        await loadFixture(deployFixture);
      await createValidBatch(honey, beekeeper);

      await expect(honey.connect(lab).recordAnalysis(1, true, "QmCertif", "Conforme"))
        .to.emit(honey, "BatchStatusChanged")
        .withArgs(1, Status.HARVESTED, Status.ANALYZED, lab.address, anyValue, "Conforme", "QmCertif");
      await honey.connect(processor).recordPackaging(1, "Pots de 500 g");
      await honey.connect(distributor).recordDistribution(1, "Livré");
      await honey.connect(retailer).markForSale(1, "En rayon");

      const batch = await honey.getBatch(1);
      expect(batch.status).to.equal(Status.FOR_SALE);
      expect(batch.certificateCid).to.equal("QmCertif");

      const history = await honey.getHistory(1);
      expect(history.map((h) => Number(h.status))).to.deep.equal([
        Status.HARVESTED, Status.ANALYZED, Status.PACKAGED, Status.DISTRIBUTED, Status.FOR_SALE,
      ]);
      expect(history[1].actor).to.equal(lab.address);
      expect(history[1].documentCid).to.equal("QmCertif");
      expect(history[2].documentCid).to.equal("");
    });

    it("un lot rejeté a 2 entrées et ne peut plus avancer", async function () {
      const { honey, beekeeper, lab, processor } = await loadFixture(deployFixture);
      await createValidBatch(honey, beekeeper);
      await honey.connect(lab).recordAnalysis(1, false, "", "Taux d'humidité trop élevé");

      expect((await honey.getBatch(1)).status).to.equal(Status.REJECTED);
      expect((await honey.getHistory(1)).length).to.equal(2);

      await expect(honey.connect(processor).recordPackaging(1, ""))
        .to.be.revertedWithCustomError(honey, "InvalidStatus")
        .withArgs(1, Status.ANALYZED, Status.REJECTED);
    });

    it("refuse une analyse acceptée sans certificat", async function () {
      const { honey, beekeeper, lab } = await loadFixture(deployFixture);
      await createValidBatch(honey, beekeeper);
      await expect(honey.connect(lab).recordAnalysis(1, true, "", "ok"))
        .to.be.revertedWithCustomError(honey, "EmptyField")
        .withArgs("certificateCid");
    });

    it("refuse un rejet sans motif", async function () {
      const { honey, beekeeper, lab } = await loadFixture(deployFixture);
      await createValidBatch(honey, beekeeper);
      await expect(honey.connect(lab).recordAnalysis(1, false, "", ""))
        .to.be.revertedWithCustomError(honey, "EmptyField")
        .withArgs("note");
    });

    it("refuse de sauter une étape", async function () {
      const { honey, beekeeper, distributor } = await loadFixture(deployFixture);
      await createValidBatch(honey, beekeeper);
      await expect(honey.connect(distributor).recordDistribution(1, ""))
        .to.be.revertedWithCustomError(honey, "InvalidStatus")
        .withArgs(1, Status.PACKAGED, Status.HARVESTED);
    });

    it("refuse de répéter une étape", async function () {
      const { honey, beekeeper, lab } = await loadFixture(deployFixture);
      await createValidBatch(honey, beekeeper);
      await honey.connect(lab).recordAnalysis(1, true, "QmCertif", "ok");
      await expect(honey.connect(lab).recordAnalysis(1, true, "QmCertif", "ok"))
        .to.be.revertedWithCustomError(honey, "InvalidStatus")
        .withArgs(1, Status.HARVESTED, Status.ANALYZED);
    });

    it("refuse un acteur avec le mauvais rôle", async function () {
      const { honey, beekeeper, lab, retailer } = await loadFixture(deployFixture);
      await createValidBatch(honey, beekeeper);
      await honey.connect(lab).recordAnalysis(1, true, "QmCertif", "ok");
      await expect(honey.connect(retailer).recordPackaging(1, ""))
        .to.be.revertedWithCustomError(honey, "Unauthorized")
        .withArgs(retailer.address, Role.PROCESSOR);
    });

    it("refuse un lot inexistant", async function () {
      const { honey, lab } = await loadFixture(deployFixture);
      await expect(honey.connect(lab).recordAnalysis(99, true, "QmCertif", "ok"))
        .to.be.revertedWithCustomError(honey, "BatchNotFound")
        .withArgs(99);
      await expect(honey.getBatch(0))
        .to.be.revertedWithCustomError(honey, "BatchNotFound")
        .withArgs(0);
      await expect(honey.getHistory(99))
        .to.be.revertedWithCustomError(honey, "BatchNotFound")
        .withArgs(99);
    });
  });

  describe("Consultation publique", function () {
    it("n'importe quelle adresse peut lire un lot et son historique", async function () {
      const { honey, beekeeper, stranger } = await loadFixture(deployFixture);
      await createValidBatch(honey, beekeeper);

      const asStranger = honey.connect(stranger);
      expect((await asStranger.getBatch(1)).hiveId).to.equal("H-01");
      expect((await asStranger.getHistory(1)).length).to.equal(1);
      expect(await asStranger.batchCount()).to.equal(1);
    });
  });
});