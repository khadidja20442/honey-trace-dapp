# HoneyTrace — Transmission de l'interface v1.0

## Documents de référence

1. specification.md : périmètre, acteurs et règles.
2. contract-interface.md : définition complète de l'interface.
3. interfaces/IHoneyTrace.sol : déclarations Solidity sans implémentation.
4. uml/ : cas d'utilisation, séquence et états du lot.

## Répartition du travail

La développeuse frontend construit les écrans, les données factices
et le service d'accès au contrat selon cette interface.

La développeuse smart contracts implémente les fonctions, les permissions,
les transitions et les tests, puis réalise les déploiements.

## Éléments à livrer pour l'intégration

- ABI générée par la compilation du contrat implémenté.
- Adresse du contrat, chainId et configuration RPC.
- Instructions de démarrage et de déploiement.
- Procédure d'attribution des rôles aux comptes de test.

## Coordination

Relire contract-interface.md avant de commencer l'implémentation.
Après adoption, signaler et documenter toute modification de l'interface
avant de l'utiliser dans l'une des deux parties.