# Document d'exigences

## 1. Aperçu de l'application

**Nom de l'application** : Compta Pro

**Description** : Application de bureau Electron pour la gestion comptable multi-organismes. Permet de gérer plusieurs entités comptables, d'enregistrer des opérations mensuelles, d'effectuer des rapprochements bancaires intelligents, d'exporter des données et d'archiver des exercices comptables.

## 2. Utilisateurs et scénarios d'utilisation

**Utilisateurs cibles** :
- Comptables gérant plusieurs organismes
- Petites entreprises avec besoins comptables multi-entités
- Gestionnaires financiers nécessitant un suivi mensuel détaillé

**Scénarios principaux** :
- Créer et gérer plusieurs organismes comptables
- Enregistrer des opérations comptables par mois
- Importer et rapprocher des relevés bancaires (PDF, Excel, Image, Word)
- Exporter des données comptables
- Archiver des exercices comptables terminés

## 3. Structure des pages et fonctionnalités

### 3.1 Structure arborescente

```
Compta Pro (Application Electron)
├── Page d'accueil / Sélection organisme
├── Tableau de bord organisme
│   ├── Navigation exercice (dates personnalisées)
│   ├── Navigation mensuelle (mois couverts par l'exercice)
│   ├── Registre des opérations du mois
│   ├── Rapprochement bancaire intelligent
│   ├── Export de données
│   └── Gestion des modèles de libellés
└── Gestion des exercices et archivage
```

### 3.2 Page d'accueil / Sélection organisme

**Fonctionnalités** :
- Afficher la liste des organismes existants
- Créer un nouvel organisme (nom, informations de base)
- Sélectionner un organisme pour accéder à son tableau de bord
- Supprimer un organisme

### 3.3 Tableau de bord organisme

#### 3.3.1 Navigation exercice (dates personnalisées)

**Fonctionnalités** :
- Créer un nouvel exercice comptable en définissant :
  - Date de début (jour + mois + année)
  - Date de fin (jour + mois + année)
- Afficher la liste des exercices disponibles pour l'organisme
- Sélectionner un exercice actif
- Les mois affichés dans la navigation mensuelle correspondent aux mois couverts par la période définie (de la date de début à la date de fin)

#### 3.3.2 Navigation mensuelle

**Fonctionnalités** :
- Afficher les mois couverts par l'exercice sélectionné (calculés à partir des dates de début et de fin)
- Sélectionner un mois pour afficher le registre des opérations correspondant

#### 3.3.3 Registre des opérations du mois

**Fonctionnalités** :
- Afficher les opérations comptables du mois sélectionné (date, libellé, montant, type)
- Ajouter une nouvelle opération (date, libellé, montant, type débit/crédit)
- Modifier une opération existante
- Supprimer une opération
- Utiliser des modèles de libellés prédéfinis

#### 3.3.4 Rapprochement bancaire intelligent

**Fonctionnalités** :
- Importer un relevé bancaire aux formats : PDF, Excel, Image, Word
- Analyser et extraire les données du fichier importé :
  - OCR pour fichiers Image et PDF
  - Parsing pour fichiers Excel et Word
- Effectuer le rapprochement automatique avec les opérations enregistrées :
  - Correspondance principale sur les **montants**
  - Correspondance floue sur les **descriptions** (similarité partielle, mots-clés communs) pour départager les montants identiques
- Afficher les résultats du rapprochement avec :
  - Indication visuelle du niveau de correspondance (score de confiance ou code couleur)
  - Liste des opérations rapprochées
  - Liste des opérations non rapprochées
- Valider ou ajuster manuellement les rapprochements proposés

#### 3.3.5 Export de données

**Fonctionnalités** :
- Exporter les opérations du mois ou de l'exercice au format CSV
- Exporter les opérations du mois ou de l'exercice au format Excel

#### 3.3.6 Gestion des modèles de libellés

**Fonctionnalités** :
- Créer un modèle de libellé (nom, montant par défaut, type)
- Modifier un modèle existant
- Supprimer un modèle
- Utiliser un modèle lors de la saisie d'une opération

### 3.4 Gestion des exercices et archivage

**Fonctionnalités** :
- Archiver un exercice comptable terminé
- Consulter les exercices archivés
- Restaurer un exercice archivé

## 4. Règles métier et logique

### 4.1 Exercice comptable à dates arbitraires

- Un exercice est défini par une date de début et une date de fin choisies librement par l'utilisateur
- La date de fin doit être postérieure à la date de début
- Les mois affichés dans la navigation mensuelle sont calculés automatiquement en fonction de la période couverte (du mois de la date de début au mois de la date de fin)
- Un organisme peut avoir plusieurs exercices (actifs ou archivés)

### 4.2 Rapprochement bancaire intelligent

- Le rapprochement se fait en deux étapes :
  1. Correspondance stricte sur les montants entre le relevé importé et les opérations enregistrées
  2. Correspondance floue sur les descriptions (analyse de similarité textuelle, mots-clés communs) pour affiner l'appariement lorsque plusieurs opérations ont le même montant
- Un score de confiance ou une indication visuelle (couleur, icône) est attribué à chaque rapprochement proposé
- L'utilisateur peut valider, rejeter ou ajuster manuellement les rapprochements

### 4.3 Stockage des données

- Les données sont stockées dans le localStorage du navigateur Electron
- Structure des données : organismes, exercices (avec dates de début et de fin), opérations mensuelles, modèles de libellés, exercices archivés

### 4.4 Archivage

- Un exercice archivé reste consultable mais ne peut plus être modifié
- Un exercice archivé peut être restauré pour redevenir actif

## 5. Exceptions et cas limites

| Situation | Comportement attendu |
|-----------|----------------------|
| Date de fin antérieure à la date de début | Afficher un message d'erreur, empêcher la création de l'exercice |
| Fichier importé illisible ou format non supporté | Afficher un message d'erreur, demander un autre fichier |
| Aucune correspondance trouvée lors du rapprochement | Afficher la liste des opérations non rapprochées, permettre la saisie manuelle |
| Plusieurs correspondances possibles pour un même montant | Utiliser la correspondance floue des descriptions pour proposer la meilleure correspondance, afficher un score de confiance |
| Suppression d'un organisme contenant des données | Demander confirmation avant suppression définitive |
| localStorage plein ou inaccessible | Afficher un message d'erreur, empêcher l'ajout de nouvelles données |

## 6. Critères de validation

1. Créer un organisme et définir un exercice avec une date de début (ex : 01/04/2026) et une date de fin (ex : 31/03/2027)
2. Vérifier que la navigation mensuelle affiche les mois d'avril 2026 à mars 2027
3. Sélectionner un mois et ajouter plusieurs opérations comptables
4. Importer un relevé bancaire (PDF, Excel, Image ou Word) contenant des opérations similaires
5. Vérifier que le rapprochement automatique propose des correspondances basées sur les montants et les descriptions, avec un score de confiance visible
6. Valider les rapprochements proposés
7. Exporter les données de l'exercice au format CSV ou Excel
8. Archiver l'exercice et vérifier qu'il reste consultable mais non modifiable

## 7. Fonctionnalités non implémentées dans cette version

- Synchronisation cloud des données
- Gestion multi-utilisateurs avec droits d'accès
- Génération automatique de rapports comptables (bilan, compte de résultat)
- Intégration avec des API bancaires pour import automatique
- Gestion de la TVA et des déclarations fiscales
- Historique des modifications avec traçabilité
- Sauvegarde automatique sur disque externe

## 8. Note technique : Génération d'un installateur Windows

L'utilisateur souhaite disposer d'un fichier `.exe` installable pour tester l'application en local sous Windows.

**Informations documentées** :
- La génération d'un `.exe` via Electron Builder nécessite une étape de build
- Commande à exécuter : `npm run build` (avec electron-builder configuré)
- Cette commande produit un installateur Windows
- Dépendance à ajouter : electron-builder
- Script à ajouter dans package.json : `\"build:win\": \"electron-builder --win\"`

**Contexte technique existant** :
- Application Electron v31
- Technologies : HTML/CSS/JS vanilla
- Fichiers principaux : index.html, app.js, styles.css, main.js, package.json
- Stockage : localStorage