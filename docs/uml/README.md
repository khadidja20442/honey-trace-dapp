# UML HoneyTrace — proposition 0.2 / interface v1.0

Les diagrammes représentent la proposition de [specification.md](../specification.md). Ils doivent être relus à deux avant de figer l'interface de contrat. Les sources PlantUML `.puml` sont éditables ; les SVG et PNG sont des aperçus de la même proposition.

## Cas d'utilisation

![Cas d'utilisation](use-cases.svg)

## Séquence de création

![Séquence de création](create-batch-sequence.svg)

Le diagramme illustre le chemin réussi. Le navigateur accède au contrat via RPC ; le contrat ne contacte pas le navigateur. La ligne de retour représente la lecture du receipt par le provider après inclusion, et non un appel sortant du contrat.

## États du lot

![États du lot](batch-state.svg)

Le point final marque la fin du processus modélisé, pas la suppression du lot ni la réalisation d'une vente.
