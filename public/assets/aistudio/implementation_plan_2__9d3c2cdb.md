# First Seen — Architecture à deux voies (Profanes, Agents IA & Modération)

Refonte modulaire et pérenne de la plateforme pour permettre aux profanes de signaler une trace en 20 secondes sans jargon technique, tout en offrant aux agents IA un accès MCP complet (lecture, vérification et propositions sous modération) au-dessus d'une couche de persistance propre et interchangeable.

---

## Décisions d'architecture confirmées

> [!IMPORTANT]
> Les choix structurants ci-dessous guident l'ensemble du plan. Chaque module est conçu selon le principe de responsabilité unique, sans objet monolithique ni code obsolète conservé.

- **Entité `Signal` dédiée, enrichie en modération** : Les signalements rapides des profanes et des agents constituent une entité légère autonome (`Signal`), distincte des dossiers canoniques (`Trend`). Ils arrivent en modération pour être vérifiés, rattachés ou promus en dossier complet sans jamais affaiblir le schéma strict de l'archive.
- **Une seule langue requise à la soumission, anglais exigé avant publication** : Un contributeur peut déposer un signal ou un brouillon dans sa langue active (ex. français) sans blocage. Le manque de traduction anglaise apparaît comme un indicateur éditorial en modération avant la fusion finale.
- **MCP double transport (`stdio` + HTTP distant) avec propositions modérées** : Les agents disposent des mêmes outils en local et à distance (lecture, recherche, vérification d'URL, contrôle croisé dans Relate, et soumission de `Signal` ou de brouillon `Trend`) avec passage obligatoire en file de modération et traçabilité d'origine (`human` vs `agent`).
- **Persistance découplée avec adaptateurs Local et GitHub** : Toute la logique métier dialogue avec des interfaces de dépôt abstraites (`SignalRepository` et `SubmissionRepository`), implémentées proprement pour le stockage local et les Pull Requests GitHub, prêtes à accueillir PostgreSQL/Neon ou D1 ultérieurement sans modifier le domaine.

---

## 1. Vue d'ensemble & concept central

- **Ce que fait l'évolution** : Sépare clairement la **collecte** (ultra-accessible et tolérante) de la **publication canonique** (strictement vérifiée), tout en transformant les agents IA en véritables collaborateurs d'enquête capables de vérifier des liens, détecter des doublons dans le graphe Relate et préparer des brouillons propres pour les modérateurs.
- **Publics cibles** :
  - *Grand public / profanes* : Veulent signaler une vidéo antérieure ou une tendance en quelques secondes, dans leur langue, sans comprendre les concepts de graphe ni la taxonomie d'archive.
  - *Agents IA & chercheurs* : Ont besoin d'outils structurés, déterministes et accessibles à distance pour explorer le graphe, vérifier les sources et déposer des propositions sourcées.
  - *Modérateurs* : Ont besoin d'une file claire distinguant signaux bruts et dossiers complets, avec drapeaux de traduction, résultats de vérification d'URL et promotion guidée vers l'archive.
- **Valeur clé** : Zéro perte de rigueur éditoriale (« première trace documentée, pas preuve d'invention ») et zéro friction inutile à l'entrée.

---

## 2. Expérience utilisateur & design éditorial

### Parcours clés

1. **Parcours Profane — « Signalement express » (par défaut sur la page Contribuer)**
   - En arrivant sur Contribuer, un sélecteur clair propose deux voies : **Signalement express** (recommandé pour aller vite) ou **Dossier structuré** (pour documenter une chronologie complète, créer une tendance détaillée, ajouter une trace antérieure ou corriger une fiche).
   - En *Signalement express* : 4 champs naturels suffisent — *Tendance visée ou titre libre*, *Lien de la preuve (`https://...`)* avec vérification instantanée d'accessibilité, *Date approximative + Pays (optionnel)*, et *Note explicative*.
   - Dès la saisie du lien, l'analyse automatique vérifie discrètement si l'URL ou le compte existe déjà dans l'archive (« Vérification dans l'archive ») et affiche un retour clair en langage courant, suivi d'un accusé de réception avec identifiant de suivi.
2. **Parcours Contributeur avancé — « Dossier structuré » épuré**
   - Conserve les 3 étapes (Identité & créateurs, Clips & chronologie, Revendications & envoi) mais applique la divulgation progressive : les champs d'archiviste (*Précision de date, Signification du pays, Disponibilité, Dérivation entre étapes, métadonnées secondaires des sources*) sont regroupés dans un tiroir facultatif *« Précisions d'archive »* avec des valeurs par défaut saines.
   - Les suggestions de motifs affichent des libellés humains traduits (sans préfixes techniques bruts).
   - Un contributeur francophone (ou autre langue supportée) valide sa soumission dès que sa langue est complète, sans erreur bloquante sur l'anglais.
3. **Parcours Modération — Triage unifié & promotion**
   - La console de modération filtre clairement **Signaux** et **Dossiers**, affiche la provenance (*Humain* ou *Agent*), le contrôle des liens, et un badge éditorial *« Traduction anglaise manquante »* lorsque la langue pivot reste à compléter.
   - Depuis une carte *Signal*, le modérateur peut en un clic : **Promouvoir vers l'assistant de dossier** (pré-remplissant automatiquement un brouillon complet prêt à traduire/valider) ou **Classer / Rejeter** avec motif.

### Identité visuelle & thème

- **Direction esthétique** : Conservatoire éditorial & institutionnel (inspiré des catalogues d'archives contemporains), lisible et serein, alternant surfaces papier lumineuses et scènes sombres dédiées aux graphes.
- **Palette & contrastes (tokens sémantiques conservés en mode clair et sombre)** :
  - *Fond & surfaces (90 %)* : `--color-paper`, `--color-surface`, `--color-stone-warm`, bordures fines `--color-hairline`, encre principale `--color-ink` et secondaire `--color-ink-muted`.
  - *Accents sémantiques stricts (10 %)* : `--color-lapis` / `--color-lapis-ink` pour les actions principales et la provenance, `--color-forest` / `--color-forest-ink` pour les validations saines, `--color-ochre` / `--color-ochre-ink` pour les alertes et conflits.
  - *Scène analytique* : `--color-stage` et `--color-stage-ink` pour la prévisualisation technique repliable et les graphes.
- **Typographie & hiérarchie** : Paire éditoriale `Fraunces` (titres, `--font-display`) + `Plus Jakarta Sans` (interface et prose, `--font-sans`) + `IBM Plex Mono` (`--font-mono`, chiffres tabulaires uniquement pour dates, identifiants et métriques).
- **Discipline de mise en page** :
  - Zéro pilule décorative sur les métadonnées statiques (séparateurs typographiques `·` uniquement) ; contrôles segmentés fonctionnels pour les sélecteurs de voie et filtres.
  - Zéro bordure épaisse latérale colorée, zéro préfixe pseudo-technique (`//`, `motif:`, `openCypher`) dans les libellés grand public ; barre supérieure conservée exactement à 3 zones sur une ligne.
- **Retours interactifs** : Transitions sobres ≤ 200 ms respectant `prefers-reduced-motion`, états explicites de chargement, succès et erreur sur chaque action de vérification de lien, soumission et modération.

---

## 3. Décisions produit clés & compromis

- **Décision 1 — Séparation stricte entre `Signal` et `Submission` (`Trend`)**
  - *Approche retenue* : Créer un type, une validation souple et un cycle de vie dédiés au `Signal`, tout en gardant le schéma canonique `Trend` et ses 18 règles intactes pour la publication.
  - *Pourquoi* : Un profane ne veut pas remplir une notice muséale pour partager un lien trouvé sur TikTok ; inversement, l'archive publiée perdrait sa valeur si on autorisait des fiches incomplètes en production.
  - *Alternative écartée* : Pré-remplir des champs factices dans le schéma `Trend` depuis 4 champs (aurait mélangé des brouillons pauvres avec de vrais dossiers de recherche en modération).

- **Décision 2 — Validation en deux paliers (brouillon multilingue vs publication pivot)**
  - *Approche retenue* : Valider à la soumission qu'au moins une langue active est complète (ex. `fr`), calculer automatiquement la liste des traductions manquantes (`missingPivotLocales`), et n'exiger la langue pivot (`en`) qu'au moment de l'approbation vers l'archive canonique.
  - *Pourquoi* : Supprime le principal blocage des contributeurs non anglophones tout en garantissant des données publiques homogènes et indexables.
  - *Alternative écartée* : Traduction automatique silencieuse ou copie brute du français dans le champ anglais (introduirait des erreurs sémantiques dans les dossiers publiés).

- **Décision 3 — Serveur MCP partagé à double transport (`stdio` + HTTP)**
  - *Approche retenue* : Extraire les définitions d'outils MCP dans un registre unique réutilisé à la fois par le processus `stdio` local et par une route HTTP dédiée sur le serveur Express, avec outils d'écriture strictement cantonnés à la file de modération.
  - *Pourquoi* : Permet aux agents locaux comme aux agents distants de découvrir, enquêter et proposer sans dupliquer la logique et sans exposer l'archive publiée à des modifications non relues.
  - *Alternative écartée* : Rester limité à `stdio` local ou ouvrir des endpoints REST ad hoc déconnectés de MCP.

- **Décision 4 — Contrats d'entrepôt découplés (Local & GitHub) sans dépendance SQL prématurée**
  - *Approche retenue* : Définir des interfaces claires par responsabilité (`SignalRepository`, `SubmissionRepository`, `ArchivePublisher`) et refactoriser l'existant en adaptateurs dédiés (fichiers locaux atomiques et Pull Requests GitHub).
  - *Pourquoi* : Élimine le couplage entre la logique métier, le disque local et l'API GitHub, rend chaque fichier testable isolément, et rend l'ajout futur d'un adaptateur PostgreSQL/Neon purement additif.
  - *Alternative écartée* : Brancher une base PostgreSQL dès ce cycle ou laisser un service unique manipuler directement JSON et GitHub.

---

## 4. Architecture technique & stratégie de données

### Diagramme d'architecture modulaire (responsabilité unique)

```
┌─────────────────────────── COUCHE PRÉSENTATION ───────────────────────────┐
│                                                                           │
│  ┌──────────────────────┐  ┌──────────────────────┐  ┌─────────────────┐  │
│  │ SignalExpressForm    │  │ ContributeWizard     │  │ ModerationQueue │  │
│  │ (4 champs profanes)  │  │ (Divulgation progr.) │  │ (Signaux+Doss.) │  │
│  └──────────┬───────────┘  └──────────┬───────────┘  └────────┬────────┘  │
└─────────────┼─────────────────────────┼────────────────────────┼──────────┘
              │                         │                        │
              ▼                         ▼                        ▼
┌───────────────────────────── COUCHE TRANSPORTS ───────────────────────────┐
│                                                                           │
│  ┌────────────────────────────────┐  ┌─────────────────────────────────┐  │
│  │ Routeurs HTTP spécialisés      │  │ Serveur MCP unifié              │  │
│  │ • Signaux (/api/signals)       │  │ • Transport stdio (CLI local)   │  │
│  │ • Dossiers (/api/submissions)  │  │ • Transport HTTP (/mcp distant) │  │
│  │ • Modération (/api/moderation) │  │ • Registre d'outils partagé     │  │
│  │ • Graphe & Lecture (/api/*)    │  │   (lecture + enquête + prop.)   │  │
│  └───────────────┬────────────────┘  └────────────────┬────────────────┘  │
└──────────────────┼────────────────────────────────────┼───────────────────┘
                   │                                    │
                   └─────────────────┬──────────────────┘
                                     ▼
┌────────────────────────── COUCHE MÉTIER & GRAPHE ─────────────────────────┐
│                                                                           │
│  ┌──────────────────┐  ┌────────────────────┐  ┌───────────────────────┐  │
│  │ SignalService    │  │ SubmissionService  │  │ ArchiveQueryService   │  │
│  │ (Intake & promo) │  │ (Validation 2 niv.)│  │ (Relate + URL Prober) │  │
│  └────────┬─────────┘  └─────────┬──────────┘  └───────────┬───────────┘  │
└───────────┼──────────────────────┼─────────────────────────┼──────────────┘
            │                      │                         │
            ▼                      ▼                         ▼
┌───────────────────── COUCHE CONTRATS & ADAPTATEURS ───────────────────────┐
│                                                                           │
│  Interfaces abstraites : SignalRepository · SubmissionRepository          │
│                                                                           │
│  ┌─────────────────────────────┐      ┌────────────────────────────────┐  │
│  │ Adaptateurs Locaux          │      │ Adaptateurs GitHub PR          │  │
│  │ • Signaux JSON atomiques    │      │ • Issues/PR Signaux & Dossiers │  │
│  │ • Brouillons & YAML local   │      │ • Merge / Close via API        │  │
│  └─────────────────────────────┘      └────────────────────────────────┘  │
└───────────────────────────────────────────────────────────────────────────┘
```

### Modèle de données & états principaux

- **`Signal` (indice brut)** : Identifiant de suivi (`SIG-AAAA-XXXX`), mode (`new_trend` ou `earlier_trace`), tendance cible optionnelle, URL canonique de preuve + résultat de vérification, date et pays approximatifs, note libre, langue de saisie, provenance (`human` | `agent` + identifiant d'agent optionnel), statut (`pending` | `promoted` | `rejected`), et référence éventuelle vers le dossier créé.
- **`Submission` (brouillon structuré)** : Conserve son format structuré existant enrichi de la provenance (`human` | `agent`), de la langue principale saisie et d'un tableau `missingPivotLocales` permettant la soumission multilingue tout en bloquant l'approbation finale tant que la langue pivot n'est pas fournie.
- **Catalogue humain des motifs** : Dictionnaire localisé dissociant l'identifiant canonique (ex. `motif:pandemic-era-viral`) de son libellé affiché à l'écran, réutilisé sur les fiches et le formulaire.

### Flux d'interactions & garde-fous de sécurité

- **Frontières de confiance & validation** : Toutes les entrées HTTP et MCP (`Signal`, `Submission`, requêtes de recherche et URLs) passent par une validation stricte de schéma côté serveur ; la sonde d'URL applique des restrictions de schéma (`https:`), bloque les adresses locales/privées et limite les redirections.
- **Isolation lecture / modération** : Les outils MCP publics et formulaires anonymes ne peuvent écrire que dans les files `pending` (`submit_signal`, `propose_record`) sous limitation de débit et protection anti-abus ; toute promotion, fusion vers YAML ou rejet exige un jeton d'authentification modérateur vérifié côté serveur en mémoire.
- **Cycle Signal → Modération → Dossier** : Lorsqu'un modérateur clique sur *« Préparer en dossier »* depuis un Signal, les données du Signal pré-remplissent l'assistant de dossier avec lien vers le `signalId` d'origine ; une fois ce dossier approuvé, le Signal passe automatiquement au statut `promoted` et l'archive + le graphe Relate + `/llms.txt` sont reconstruits de façon atomique.
- **Découplage propre des fichiers** : Chaque routeur HTTP, service métier, outil MCP, adaptateur de dépôt et sous-composant d'interface occupe son propre module ciblé avec responsabilités clairement séparées et tests unitaires dédiés.
