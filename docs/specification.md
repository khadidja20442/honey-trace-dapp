# HoneyTrace — Spécification fonctionnelle et interface de contrat

**Version :** 0.2 — proposition de coordination ; interface v1.0 définie  
**Date :** 21 novembre 2026  
**Projet :** Conception d'une DApp Blockchain pour la Supply Chain : cas d'usage apicole  
**Référence :** Guide Partie 2, étape B « spécification commune ».

> Ce document définit une proposition de travail, pas un contrat déjà implémenté. Les signatures, types, codes et règles de la proposition sont désormais détaillés dans [contract-interface.md](contract-interface.md) et [IHoneyTrace.sol](interfaces/IHoneyTrace.sol). La développeuse du contrat doit recevoir cette référence avant de coder. La version n'est pas présentée comme déjà approuvée par le binôme ; une fois adoptée, tout changement touchant l'interface est documenté et communiqué.

## 1. Objectif et périmètre

Permettre de suivre un lot de miel depuis sa récolte jusqu'à sa mise en vente. Chaque acteur autorisé enregistre son étape ; un consommateur consulte les informations publiques et l'historique en ouvrant un lien ou en scannant un QR code.

Le MVP comprend : connexion MetaMask, gestion des rôles, création des lots, analyse et rejet éventuel, conditionnement, distribution, mise en vente, stockage des références IPFS, consultation publique et étiquette QR. Les données structurées et les étapes sont enregistrées sur la blockchain ; les images et certificats sont stockés sur IPFS, avec leur CID enregistré dans le contrat.

Le paiement, les jetons, l'achat en ligne, le transfert juridique de propriété, les capteurs et la division/fusion de lots ne font pas partie de ce MVP. La traçabilité porte sur les informations déclarées et enregistrées ; elle ne constitue pas à elle seule une vérification physique du miel.

## 2. Répartition et éléments à échanger

| Responsable | Travail principal | Éléments à fournir à l'autre |
|---|---|---|
| Partie frontend | Application React, connexion, dashboards, service de contrat, IPFS, page publique et QR | Besoins des écrans, données factices, comptes publics de test, résultats d'intégration |
| Partie smart contracts | Contrat, contrôles d'accès, transitions, historique, tests et déploiements | ABI, adresse du contrat, chainId, RPC, description des fonctions, commandes de déploiement et d'attribution des rôles |
| Ensemble | Validation de cette spécification, UML, revue des PR et scénario final | Décisions validées dans ce document |

Le frontend ne dépend pas de la fin du contrat pour son démarrage. Les adresses de portefeuille publiques servent à attribuer les rôles ; aucune clé privée réelle n'est à échanger ou à versionner.

## 3. Acteurs et cas d'utilisation

| Acteur | Actions autorisées proposées | État requis du lot |
|---|---|---|
| Administrateur | Attribuer et révoquer les rôles | Sans objet |
| Apiculteur | Créer un lot ; consulter ses lots | Aucun lot préalable |
| Laboratoire | Enregistrer une analyse acceptée ou rejetée et la référence du certificat | Récolté |
| Transformateur | Enregistrer le conditionnement ; générer/imprimer une étiquette QR dans l'interface | Analysé pour le conditionnement |
| Distributeur | Enregistrer la distribution | Conditionné |
| Détaillant | Enregistrer la mise en vente | Distribué |
| Consommateur / visiteur | Lire un lot, son historique et ses documents publics via le lien ou le QR | Tous les états, y compris Rejeté |

**Choix de la proposition v1.0 :** un compte possède un seul rôle actif ; le déployeur reçoit ADMIN, protégé contre modification et révocation. Il ne peut pas attribuer ADMIN à un autre compte dans ce MVP. La consultation publique ne nécessite ni rôle ni connexion MetaMask. Codes : NONE=0, ADMIN=1, BEEKEEPER=2, LABORATORY=3, PROCESSOR=4, DISTRIBUTOR=5, RETAILER=6.

Les pages sont filtrées selon le rôle, mais toutes les permissions d'écriture sont également contrôlées dans le smart contract.

## 4. États et règles de transition

| État de départ | Action | Acteur | État d'arrivée |
|---|---|---|---|
| Aucun lot | Création | Apiculteur | Récolté |
| Récolté | Analyse acceptée | Laboratoire | Analysé |
| Récolté | Analyse rejetée | Laboratoire | Rejeté |
| Analysé | Conditionnement | Transformateur | Conditionné |
| Conditionné | Distribution | Distributeur | Distribué |
| Distribué | Mise en vente | Détaillant | En vente |

Règles proposées :

1. Un lot possède un identifiant unique dans un déploiement donné, attribué par le contrat.
2. Le contrat vérifie le rôle de `msg.sender`, l'existence du lot et son état avant chaque écriture.
3. Il est interdit de sauter une étape ou de la répéter après une transition réussie.
4. Un lot rejeté reste visible mais ne poursuit pas le circuit du MVP ; aucun retour arrière n'est prévu.
5. Une opération échouée ne modifie ni le lot ni son historique.
6. Chaque écriture réussie ajoute une entrée d'historique, y compris la création.
7. L'adresse de l'acteur et l'horodatage d'enregistrement viennent du contrat, pas d'un champ libre du formulaire.
8. La date de récolte renseignée est distincte de la date d'enregistrement sur la chaîne.
9. Les données de départ et l'historique ne sont pas modifiés/supprimés dans le MVP. Une correction ultérieure nécessiterait une règle d'événement supplémentaire, hors périmètre actuel.

### Valeurs de statuts de l'interface proposée v1.0

| Valeur proposée | Code | Libellé |
|---|---|---|
| 0 | HARVESTED | Récolté |
| 1 | ANALYZED | Analysé |
| 2 | PACKAGED | Conditionné |
| 3 | DISTRIBUTED | Distribué |
| 4 | FOR_SALE | En vente |
| 5 | REJECTED | Rejeté |

Ces valeurs sont communes aux mocks et au contrat à implémenter selon v1.0. Elles ne prouvent pas l'existence d'un contrat déployé ; l'ABI reçue sera vérifiée contre ce mapping.

## 5. Modèle de données proposé

### 5.1 Lot — `Batch`

| Champ proposé | Type logique | Origine / règle |
|---|---|---|
| id | Entier positif | Attribué par le contrat ; stocké sous forme de chaîne décimale dans le modèle frontend |
| hiveId | Texte | Référence de ruche saisie par l'apiculteur ; obligatoire |
| floralOrigin | Texte | Origine florale ; obligatoire |
| location | Texte | Lieu de récolte ; obligatoire |
| quantityGrams | Entier positif | Grammes dans le contrat ; interface pouvant afficher des kg |
| harvestedAt | Timestamp UNIX en secondes | Date positive et non future ; une saisie date seule est convertie à 00:00 UTC |
| createdBy | Adresse Ethereum | `msg.sender` au moment de la création |
| status | Statut | Récolté à la création ; transition contrôlée par le contrat |
| photoCid | Texte | CID IPFS brut de la photo ; facultatif, chaîne vide si absent |
| certificateCid | Texte | Vide avant analyse ; obligatoire si analyse acceptée, facultatif si rejet |

La quantité est une quantité de référence du lot : les pertes, fractions et modifications de quantité ne sont pas gérées dans cette version. Un QR identifie un lot ; plusieurs pots d'un même lot peuvent donc partager son lien. Le suivi individuel des pots nécessiterait un identifiant supplémentaire.

### 5.2 Historique — `HistoryEntry`

| Champ proposé | Type logique | Origine / règle |
|---|---|---|
| status | Statut | Nouvel état enregistré |
| actor | Adresse Ethereum | `msg.sender` |
| recordedAt | Timestamp UNIX en secondes | Horodatage du bloc de l'écriture |
| note | Texte | Commentaire de l'étape ; motif obligatoire pour un rejet |
| documentCid | Texte | Référence IPFS liée à l'étape, ou chaîne vide si aucune pièce |

Le frontend doit distinguer un lot inexistant d'un lot récolté : il ne faut pas déduire l'existence du seul statut numérique 0.

## 6. Interface de contrat proposée

Les noms ci-dessous sont fixés dans la proposition de coordination v1.0. Le guide cite notamment `createBatch`, `recordAnalysis`, `getBatch`, `getHistory`, `batchCount` et `roles`. Les types, l'ordre des champs, les signatures, événements et erreurs sont définis dans [contract-interface.md](contract-interface.md) et [IHoneyTrace.sol](interfaces/IHoneyTrace.sol). Ils ne décrivent pas un contrat déjà implémenté.

| Opération proposée | Paramètres proposés | Retour logique | Accès / précondition |
|---|---|---|---|
| roles | account: address | Rôle | Lecture |
| assignRole | account: address, role: Role | Transaction | Administrateur |
| revokeRole | account: address | Transaction | Administrateur |
| batchCount | Aucun | Nombre de lots | Lecture publique |
| createBatch | hiveId, floralOrigin, location, quantityGrams, harvestedAt, photoCid | Transaction ; ID confirmé dans BatchCreated | Apiculteur ; champs valides et quantité > 0 |
| recordAnalysis | batchId, approved: bool, certificateCid, note | Transaction | Laboratoire ; lot Récolté |
| recordPackaging | batchId, note | Transaction | Transformateur ; lot Analysé |
| recordDistribution | batchId, note | Transaction | Distributeur ; lot Conditionné |
| markForSale | batchId, note | Transaction | Détaillant ; lot Distribué |
| getBatch | batchId | Batch | Lecture publique ; erreur explicite si inexistant |
| getHistory | batchId | HistoryEntry[] | Lecture publique ; erreur explicite si inexistant |

La récupération de l'ID créé est définie par l'événement `BatchCreated` du receipt confirmé, émis par le contrat configuré. Le frontend ne suppose pas que le retour immédiat d'une transaction est cet ID, et ne déduit pas l'ID créé du seul dernier `batchCount` en présence d'autres créations.

Pour ce petit prototype, la proposition impose des IDs consécutifs commençant à 1, sans suppression. Une lecture de `batchCount` puis `getBatch(1..n)` est donc prévue. Une liste paginée serait une évolution explicitement coordonnée.

Les valeurs des rôles et statuts sont définies par cette proposition avant implémentation et comparées à l'ABI reçue. Les entiers Solidity reçus en `bigint` ne sont convertis en `Number` que si la valeur reste sûre ; les IDs et quantités peuvent rester des chaînes décimales.

## 7. Architecture frontend et mode mock

| Emplacement prévu | Responsabilité |
|---|---|
| frontend/src/pages/ | Accueil, dashboards, admin, page publique |
| frontend/src/components/ | Connexion, carte de lot, formulaire, historique, QR |
| frontend/src/contexts/WalletContext.jsx | Compte connecté, réseau, signer et rôle |
| frontend/src/mock/lots.js | Jeux de données factices cohérents avec cette proposition |
| frontend/src/services/contractService.js | API utilisée par les pages ; mock puis ethers |
| frontend/src/services/ipfsService.js | Envoi de fichiers et récupération des CIDs |
| frontend/src/contracts/HoneyTrace.json | ABI et adresse attendues selon le guide ; configuration réseau à confirmer |

Les pages consomment le service plutôt que d'appeler directement le contrat. La simulation est clairement identifiée comme telle ; elle ne prétend pas enregistrer de transactions sur la blockchain. L'absence de MetaMask ne bloque pas la page publique.

## 8. IPFS, lecture publique et QR

Le navigateur sélectionne le fichier, la couche d'upload renvoie un CID, puis une écriture autorisée enregistre ce CID dans le contrat. Le mode d'upload est à valider : recommandation pour la version publiée, garder le secret Pinata côté serveur et utiliser un envoi contrôlé ou un lien temporaire. La responsabilité de cette petite couche serveur doit être répartie entre les deux membres.

La page `/lot/:id` lit les données par un fournisseur RPC en lecture seule. Le QR contient une URL de cette page, pas le contenu complet du lot. Le lien doit utiliser l'URL réellement accessible depuis le téléphone ; pour la version publiée, le RPC et le contrat doivent être accessibles sur la même chaîne configurée. Un changement de déploiement implique une vérification de la configuration et des étiquettes de démonstration.

## 9. Scénarios d'acceptation du MVP

| ID | Scénario | Résultat attendu |
|---|---|---|
| AC01 | Un apiculteur crée un lot valide | ID unique, état Récolté, entrée initiale d'historique |
| AC02 | Un compte non autorisé tente une écriture | Transaction refusée ; aucune modification |
| AC03 | Le laboratoire accepte un lot récolté | État Analysé ; acteur, date et document enregistrés |
| AC04 | Le laboratoire rejette un lot récolté | État Rejeté visible ; toute poursuite interdite |
| AC05 | Un acteur saute ou répète une étape | Transaction refusée |
| AC06 | Parcours accepté complet | Récolté → Analysé → Conditionné → Distribué → En vente ; 5 entrées |
| AC07 | Consultation d'un lot sans MetaMask | Données et historique affichés via RPC ; aucune écriture |
| AC08 | Consultation d'un ID inexistant | Message « lot introuvable », sans données par défaut trompeuses |
| AC09 | Fichier et CID enregistrés | Document consultable via la référence enregistrée |
| AC10 | Scan du QR avec un téléphone | Ouverture du bon lot sur le site accessible |
| AC11 | Transaction annulée par l'utilisateur | Message lisible, pas de succès annoncé ni de données fictives persistées |

Les scénarios peuvent d'abord guider les mocks. Leur validation blockchain exige le contrat et un réseau disponibles.

## 10. UML inclus

- [Cas d'utilisation](uml/use-cases.svg) — source : [use-cases.puml](uml/use-cases.puml).
- [Séquence : création d'un lot](uml/create-batch-sequence.svg) — source : [create-batch-sequence.puml](uml/create-batch-sequence.puml).
- [États d'un lot](uml/batch-state.svg) — source : [batch-state.puml](uml/batch-state.puml).

Le diagramme de séquence montre un chemin réussi avec photo facultative. Le contrôle d'accès et l'écriture de l'historique sont internes au contrat, avant le retour de confirmation.

## 11. Relecture avant adoption de l'interface v1.0

- [ ] R1 — Relire les signatures définies dans IHoneyTrace.sol et la récupération de l'ID via BatchCreated.
- [ ] R2 — Relire les codes des rôles, un rôle par compte et l'administrateur initial protégé sans transfert dans le MVP.
- [ ] R3 — Valider les états, les transitions, le caractère terminal du rejet et l'historique initial.
- [ ] R4 — Relire la quantité en grammes, les dates UNIX UTC et les champs obligatoires de v1.0.
- [ ] R5 — Confirmer la lecture publique, les IDs consécutifs et le comportement pour un ID inexistant.
- [ ] R6 — Confirmer le suivi par lot plutôt que par pot individuel.
- [ ] R7 — Relire la photo facultative, le certificat requis pour une acceptation et le motif requis pour un rejet ; répartir la responsabilité de l'upload côté serveur.
- [ ] R8 — Valider la procédure de déploiement local, les comptes de test et le passage à la chaîne publique choisie.

**État actuel :** interface complète proposée pour démarrer les deux parties ; aucune des cases ci-dessus n'est réputée approuvée. L'attribution de la petite couche serveur d'upload reste une décision d'organisation à prendre à deux.
