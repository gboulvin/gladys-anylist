# AnyList

Listes de courses AnyList : consulter, ajouter et cocher des articles.

## Installation

1. Dans Gladys, ouvrez **Intégrations**, puis le store des intégrations externes.
2. Cherchez **AnyList** et cliquez sur **Installer**.
3. Attendez le démarrage du conteneur : l'intégration apparaît dans la liste.

## Configuration

Ouvrez l'onglet **Configuration**, saisissez l'**e-mail** et le **mot de passe** de votre compte AnyList, puis enregistrez. **Tester la connexion** vérifie les identifiants et affiche le nombre de listes de courses trouvées. L'intervalle de rafraîchissement (60 à 3600 secondes, 300 par défaut) règle la fréquence de lecture des listes.

AnyList n'a pas d'API officielle : l'intégration utilise celle de l'application web AnyList, via le cloud (un accès à Internet est nécessaire). Le mot de passe est stocké par Gladys comme tout réglage secret ; les jetons de session sont conservés dans le volume de données privé de l'intégration.

## Utilisation

Lancez la **découverte d'appareils** : chaque liste de courses de votre compte devient un appareil avec un compteur **Articles à acheter**. Les listes partagées avec vous sont incluses.

### Scènes et tableaux de bord

**Déclencheurs** (quand quelque chose change dans AnyList, par exemple quand un proche ajoute un article depuis son téléphone) :

- **Article ajouté** : filtre par liste ; variables `list_name` et `item`.
- **Article coché** : même filtre et mêmes variables.

Les changements faits par une scène ou un widget Gladys ne déclenchent rien, pour qu'une scène ne boucle pas sur elle-même. La première lecture après le démarrage enregistre seulement l'état actuel.

**Actions de scène** : **Ajouter un article** (sans doublon s'il est déjà à acheter ; un article coché revient), **Cocher un article**, **Décocher un article**, **Supprimer un article** (les articles sont retrouvés par leur nom, sans tenir compte de la casse) et **Tout décocher**. Elles renvoient `found` / `added` et `to_buy` (articles restants) pour les actions suivantes.

**Widget** _Liste de courses_ : choisissez une liste dans les réglages du widget. Il affiche le compteur en direct, les premiers articles à acheter et les boutons **Actualiser** et **Tout décocher**.

## Aide

Une question ou un problème ? Demandez sur le [forum de la communauté Gladys](https://community.gladysassistant.com) ou ouvrez un ticket sur le [dépôt GitHub](https://github.com/gboulvin/gladys-anylist/issues).
