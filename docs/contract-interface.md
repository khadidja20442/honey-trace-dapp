# HoneyTrace — Interface de coordination v1.0

**Statut :** proposition complète préparée côté frontend, à transmettre à la développeuse du contrat avant l'implémentation. Cette version n'est pas présentée comme déjà approuvée par le binôme.  
**Source des signatures :** [interfaces/IHoneyTrace.sol](interfaces/IHoneyTrace.sol).  
**Règle de coordination :** une fois cette version adoptée, tout changement du nom, de l'ordre ou du type d'un paramètre, du format retourné, d'un code de rôle/statut ou d'un événement est reporté ici et communiqué avant intégration. Les détails internes du contrat restent libres.

## 1. Décisions de cette proposition

- Suivi par **lot**, avec un QR commun aux pots provenant de ce lot ; pas d'identification individuelle des pots.
- Un rôle actif par adresse. Le déployeur est l'unique administrateur initial ; son rôle ne peut pas être changé ni révoqué dans ce MVP. Pas de transfert d'administration dans v1.
- Quantités en grammes entiers. L'interface peut afficher des kilogrammes, avec une conversion exacte ; `2,5 kg` devient `2500 g`.
- Dates en secondes UNIX UTC. Si l'utilisateur saisit seulement une date de récolte, l'interface utilise 00:00 UTC de ce jour. La date doit être positive et ne pas dépasser l'horodatage du bloc.
- Photo facultative. Certificat requis pour une analyse **acceptée** ; certificat facultatif pour un rejet, avec motif de rejet obligatoire.
- Les CIDs sont stockés comme chaînes, sans préfixe `ipfs://` ni URL de passerelle. Le contrat vérifie les champs requis, pas l'existence du fichier sur IPFS.
- Les lectures sont publiques. L'authentification MetaMask n'est nécessaire que pour les actions et la lecture du rôle du compte connecté dans l'interface.
- Les IDs commencent à 1, sont consécutifs et ne sont jamais réutilisés ou supprimés. `batchCount()` vaut le nombre total de lots créés.
- Un lot rejeté ne peut plus avancer. En vente marque la fin du parcours, pas une vente effective.

## 2. Codes fixes pour cette version

### Rôles

| Code | Constante | Écran |
|---|---|---|
| 0 | NONE | Aucun rôle métier ; lecture publique possible |
| 1 | ADMIN | Administration |
| 2 | BEEKEEPER | Apiculteur |
| 3 | LABORATORY | Laboratoire |
| 4 | PROCESSOR | Transformateur |
| 5 | DISTRIBUTOR | Distributeur |
| 6 | RETAILER | Détaillant |

Le consommateur n'a pas de rôle à attribuer. Un compte ADMIN ne possède pas automatiquement les autres rôles. Les comptes non configurés, y compris l'adresse zéro lors d'une simple lecture, renvoient NONE.

### États

| Code | Constante | Libellé |
|---|---|---|
| 0 | HARVESTED | Récolté |
| 1 | ANALYZED | Analysé |
| 2 | PACKAGED | Conditionné |
| 3 | DISTRIBUTED | Distribué |
| 4 | FOR_SALE | En vente |
| 5 | REJECTED | Rejeté |

Les enums apparaissent comme `uint8` dans l'ABI Solidity. Leur ordre ne doit pas être changé après adoption de l'interface.

## 3. Données retournées : noms, types et ordre

### Batch

| Ordre | Champ | Type Solidity |
|---|---|---|
| 1 | id | uint256 |
| 2 | hiveId | string |
| 3 | floralOrigin | string |
| 4 | location | string |
| 5 | quantityGrams | uint256 |
| 6 | harvestedAt | uint256 |
| 7 | createdBy | address |
| 8 | status | BatchStatus |
| 9 | photoCid | string |
| 10 | certificateCid | string |

`createdBy` est l'apiculteur créateur. `certificateCid` est vide avant analyse ; une analyse le remplit avec la valeur fournie. Le contrat garde les autres données initiales inchangées.

### HistoryEntry

| Ordre | Champ | Type Solidity |
|---|---|---|
| 1 | status | BatchStatus |
| 2 | actor | address |
| 3 | recordedAt | uint256 |
| 4 | note | string |
| 5 | documentCid | string |

Les entrées sont retournées de la plus ancienne à la plus récente. Les structs sont encodées comme tuples dans l'ABI.

## 4. Fonctions de lecture

| Signature | Résultat | Comportement |
|---|---|---|
| `roles(address account)` | Role | Rôle courant de l'adresse |
| `batchCount()` | uint256 | Total des lots créés |
| `getBatch(uint256 batchId)` | Batch | Rejeter un ID inexistant avec `BatchNotFound` |
| `getHistory(uint256 batchId)` | HistoryEntry[] | Historique ordonné ; même erreur pour un ID inexistant |

Aucun rôle ni compte connecté n'est requis par ces lectures. L'existence du lot est vérifiée par son ID, pas par le seul statut 0.

## 5. Gestion des rôles

### assignRole(address account, Role role)

- Appelant : ADMIN.
- L'adresse cible doit être non nulle et ne doit pas être celle de l'administrateur.
- Le rôle assignable est un rôle métier de 2 à 6, jamais NONE ou ADMIN.
- Remplace le rôle courant de la cible. Un rôle identique est refusé avec `RoleUnchanged`.
- Émet `RoleChanged(account, previousRole, newRole, msg.sender)`.

### revokeRole(address account)

- Appelant : ADMIN ; cible non nulle, différente de l'administrateur.
- Remplace un rôle métier par NONE. Une cible sans rôle est refusée avec `RoleNotAssigned`.
- Émet `RoleChanged` avec `newRole = NONE`.

Ces opérations ne changent pas l'historique des lots. Le rôle courant peut évoluer sans modifier l'adresse de l'acteur qui a enregistré une ancienne étape.

## 6. Création et progression d'un lot

### createBatch(hiveId, floralOrigin, location, quantityGrams, harvestedAt, photoCid)

Types et ordre exacts : `string, string, string, uint256, uint256, string`.

- Appelant : BEEKEEPER.
- `hiveId`, `floralOrigin` et `location` doivent être non vides. Le frontend supprime les espaces de début/fin et refuse un champ composé seulement d'espaces ; le contrat doit au minimum refuser les chaînes de longueur nulle.
- `quantityGrams > 0` ; `0 < harvestedAt <= block.timestamp`.
- Crée le prochain ID, avec `createdBy = msg.sender`, `status = HARVESTED` et `certificateCid = ""`.
- Ajoute l'historique initial : statut HARVESTED, acteur créateur, date du bloc, note `"Création du lot"` et `documentCid = photoCid`.
- Émet `BatchCreated(batchId, msg.sender, block.timestamp)`.
- Déclare un retour Solidity `uint256 batchId`. Côté ethers, l'appel d'écriture renvoie une transaction : l'interface attend le receipt et lit **BatchCreated** émis par le contrat configuré pour obtenir l'ID confirmé. Elle ne suppose pas que le retour immédiat est l'ID, et n'utilise pas le dernier compteur comme preuve de sa propre création.

### recordAnalysis(batchId, approved, certificateCid, note)

Types et ordre exacts : `uint256, bool, string, string`.

- Appelant : LABORATORY ; état requis : HARVESTED.
- Si `approved = true` : `certificateCid` non vide et nouvel état ANALYZED.
- Si `approved = false` : `note` non vide, certificat facultatif et nouvel état REJECTED.
- Remplit `Batch.certificateCid` et ajoute une entrée d'historique portant `documentCid = certificateCid`.

### Autres transitions

| Signature | Appelant | État requis | Nouvel état |
|---|---|---|---|
| `recordPackaging(uint256 batchId, string note)` | PROCESSOR | ANALYZED | PACKAGED |
| `recordDistribution(uint256 batchId, string note)` | DISTRIBUTOR | PACKAGED | DISTRIBUTED |
| `markForSale(uint256 batchId, string note)` | RETAILER | DISTRIBUTED | FOR_SALE |

La note est facultative pour ces trois opérations ; leur entrée d'historique utilise `documentCid = ""`. Le CID du certificat demeure dans Batch et dans l'entrée d'analyse.

Toutes les transitions réussies ajoutent exactement une entrée et émettent `BatchStatusChanged`. L'acteur vient de `msg.sender` et la date de `block.timestamp`. La création émet seulement `BatchCreated`, pas un faux changement depuis un état précédent. Aucun transfert de propriété ni paiement n'est effectué par ces opérations.

## 7. Événements

Les déclarations exactes et les champs `indexed` sont dans `IHoneyTrace.sol` :

- `RoleChanged` : account indexé, previousRole, newRole, actor indexé.
- `BatchCreated` : batchId indexé, beekeeper indexé, recordedAt.
- `BatchStatusChanged` : batchId indexé, previousStatus, newStatus, actor indexé, recordedAt, note, documentCid.

Le compteur et la structure ne doivent être actualisés qu'une fois par opération réussie. Toute transaction revertée annule l'écriture d'état, l'historique et les événements de cette transaction.

## 8. Erreurs attendues

| Erreur | Situation |
|---|---|
| `Unauthorized(address caller, Role expectedRole)` | Le rôle de l'appelant n'est pas le rôle requis |
| `InvalidAddress()` | Cible nulle pour une opération de rôle |
| `InvalidAssignableRole(Role role)` | Attribution de NONE ou ADMIN |
| `AdminRoleProtected()` | Tentative de modification ou révocation du rôle de l'administrateur |
| `RoleNotAssigned(address account)` | Révocation d'un rôle absent |
| `RoleUnchanged(address account, Role role)` | Attribution du rôle déjà présent |
| `BatchNotFound(uint256 batchId)` | ID 0 ou supérieur à batchCount |
| `InvalidStatus(uint256 batchId, BatchStatus expected, BatchStatus actual)` | Transition depuis un état incorrect |
| `InvalidQuantity()` | Quantité nulle |
| `InvalidHarvestDate()` | Date nulle ou future |
| `EmptyField(string field)` | Champ obligatoire vide ; nom exact du champ, par exemple `certificateCid` ou `note` |

Un enum hors de son domaine peut être rejeté par le décodage ABI avant le corps de la fonction ; il ne doit pas être annoncé comme une erreur métier personnalisée garantie. Les erreurs de portefeuille ou de RPC sont gérées séparément dans l'interface. L'ordre de priorité n'est pas imposé lorsqu'un appel enfreint plusieurs règles simultanément.

## 9. Liste de vérification à remettre avec l'interface

- Le déployeur a ADMIN ; les autres adresses commencent à NONE.
- Seul ADMIN attribue/révoque les rôles métiers ; son propre rôle reste protégé.
- Les lectures fonctionnent avec un provider RPC sans signer.
- La première création donne ID 1, batchCount 1 et une entrée d'historique.
- Les créations suivantes donnent des IDs distincts, avec un BatchCreated identifiable dans chaque receipt.
- L'absence de photo n'empêche pas la création.
- Une analyse acceptée sans certificat et un rejet sans motif sont refusés.
- Un lot rejeté ne peut pas être conditionné ; aucune étape ne peut être sautée ou répétée.
- Le chemin accepté complet donne 5 entrées ; le chemin rejeté donne 2 entrées.
- Les accès interdits et les IDs inconnus renvoient les erreurs attendues.
- Les types et l'ordre des champs retournés respectent exactement Batch et HistoryEntry.

## 10. Ce que la développeuse du contrat livre après implémentation

1. Contrat implémenté et tests couvrant cette interface.
2. ABI **générée par la compilation du contrat implémenté**, avec événements et erreurs ; cette documentation n'est pas une ABI de déploiement.
3. Adresse, chainId et RPC de chaque déploiement à tester.
4. Commandes de démarrage, de déploiement et de configuration des rôles sur une nouvelle machine.
5. Comptes publics et rôles préparés, ou script permettant de les préparer localement.

L'interface Solidity fournie ne contient aucune logique métier, aucun test et aucun bytecode déployable. La compilation et les tests du contrat restent à réaliser avec la Partie 1.

## Références techniques

- Solidity, interfaces : https://docs.soliditylang.org/en/latest/contracts.html#interfaces
- Solidity, ABI : https://docs.soliditylang.org/en/latest/abi-spec.html
