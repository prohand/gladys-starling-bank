# Starling Bank

Suivez dans Gladys le solde de vos comptes [Starling Bank](https://www.starlingbank.com) et de vos espaces d'épargne, tracez-les dans le temps, et réagissez dans vos scènes à l'argent qui entre ou qui sort.

L'intégration lit l'API publique de Starling (cloud) avec un jeton d'accès personnel **en lecture seule** : elle ne peut jamais déplacer d'argent.

## Installation

1. Dans Gladys, ouvrez **Intégrations**, puis le store des intégrations externes.
2. Cherchez **Starling Bank** et cliquez sur **Installer**.
3. Attendez le démarrage du conteneur : l'intégration apparaît dans la liste.

## Configuration

1. Connectez-vous au [portail développeur Starling](https://developer.starlingbank.com/) avec l'e-mail de votre compte Starling, puis liez votre compte.
2. Créez un **jeton d'accès personnel** (_personal access token_) avec ces autorisations : `account:read`, `balance:read` et `savings-goal:read`.
3. Dans Gladys, ouvrez l'onglet **Configuration** de l'intégration et collez le jeton.
4. Laissez **Environnement** sur _Production_ (choisissez _Bac à sable_ uniquement pour un jeton de test d'un compte sandbox Starling).
5. **Intervalle de rafraîchissement** : fréquence de lecture des soldes, en secondes (300 par défaut, une minute minimum).
6. Enregistrez, puis cliquez sur **Tester la connexion** : le message liste les comptes et espaces d'épargne trouvés.

## Appareils

Ouvrez l'onglet **Découverte** et ajoutez les appareils voulus :

- **Starling _nom du compte_**, un par compte, avec :
  - **Solde effectif** (_Effective balance_) : inclut les opérations en attente (paiements par carte pas encore comptabilisés) ;
  - **Solde comptabilisé** (_Cleared balance_) : sans elles ;
  - **Opérations en attente** (_Pending transactions_) : le montant encore en attente.
- **Starling space _nom_**, un par espace d'épargne ouvert, avec le montant **épargné** (_Saved_) et l'**objectif** (_Target_, quand l'espace en a un).

Les montants sont dans la devise du compte (livre sterling, euro ou dollar américain) et gardent leur historique pour les graphiques. Un espace ouvert plus tard apparaît tout seul au rafraîchissement suivant.

## Scènes et tableaux de bord

**Déclencheurs de scène**

- **Solde modifié** : le solde effectif d'un compte a augmenté ou baissé entre deux rafraîchissements. Filtres : compte et sens (entrée d'argent, sortie d'argent). Variables : nom du compte, nouveau solde, solde précédent, variation (négative en cas de dépense), devise.
- **Objectif d'épargne atteint** : un espace d'épargne a atteint son objectif. Variables : nom de l'espace, montant épargné, objectif, devise.
- **Connexion à Starling perdue** : les soldes ne peuvent plus être lus. Filtre : raison (jeton refusé, API injoignable).

Pour un seuil (« solde sous 50 £ »), utilisez le déclencheur standard **état d'un appareil** de Gladys sur la fonctionnalité _Solde effectif_.

**Actions de scène**

- **Actualiser les soldes** : lit l'API tout de suite. Sorties : nombre de comptes et d'espaces d'épargne.
- **Lire un solde** : donne le solde d'un compte (effectif ou comptabilisé) ou d'un espace aux actions suivantes, par exemple pour l'envoyer dans un message. Sorties : solde, devise, nom.

**Widget de tableau de bord**

Le widget **Soldes Starling** affiche une tuile par compte, la progression de chaque espace d'épargne (en vert quand l'objectif est atteint) et un bouton **Actualiser**. Quand un rafraîchissement échoue, la raison s'affiche au-dessus des derniers soldes connus.

## Confidentialité

Le jeton est stocké dans votre Gladys et envoyé uniquement à l'API Starling. Rien d'autre ne quitte votre domicile, et l'intégration n'écrit jamais le jeton dans ses logs.

## Aide

Une question, un problème ? Posez-la sur le [forum de la communauté Gladys](https://community.gladysassistant.com) ou ouvrez une issue sur le [dépôt GitHub](https://github.com/prohand/gladys-starling-bank/issues).
