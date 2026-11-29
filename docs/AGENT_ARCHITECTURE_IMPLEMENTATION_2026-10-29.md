# Solar Agent — lecture de la recherche et intégration locale

Lecture intégrale du document fourni (2 856 lignes, sections 0 à 65). Ses étiquettes OFFICIEL/OBSERVÉ/UTILISATEUR/INFÉRENCE restent des qualifications de l’auteur, pas des validations indépendantes des internals propriétaires. Aucun chiffre anecdotique de consommation n’est utilisé comme cible de performance Solar.

Base : version publique 0.15.3, puis préparation locale des réglages demandés. Aucun push, aucune release et aucun changement de l’app installée.

## Décision d’architecture

Conserver Tauri, le stockage natif SQLite et le moteur Cortex/GTS. Une nouvelle architecture parallèle ferait perdre les garanties déjà établies. Les primitives du document sont reliées aux chemins effectivement exécutés ; les fonctionnalités distantes non déployées restent indisponibles.

## Matrice du document

| Sections de la recherche | Réalisation Solar et état réel |
|---|---|
| 0–3, 5, 23–24, 29–30, 50–55, 57, 60–61, 65 | Agents persistants dans solarAgentStore ; runtime séparé dans solarAgentRuntime et agent/jobs ; pas de remplacement de pile. Le runtime local exige le processus et le Mac actifs. |
| 4, 10, 19, 22, 43–44 | Jobs, révisions CAS, événements et checkpoints durables existants (SQLite natif, IndexedDB aperçu), baux et fencing, pause/annulation et reprise depuis api.ts. Les événements représentent les opérations réelles ; aucun raisonnement privé. Pas de gateway SSE distant déployé. |
| 6, 38 | Ajout agentModelRouter : classification déterministe, routes facultatives par classe de tâche, modèles activés seulement chez le fournisseur déjà choisi, erreur explicite si route indisponible. Les profils existants restent sur leur modèle ; pas de changement de fournisseur ni routage fondé sur un tarif inventé. Pas encore d’éditeur de routes ni de modèle reviewer indépendant. |
| 7–8, 33, 54–55 | Mémoire par agent, notebook et dossiers déjà présents. Ajout JIT des tâches ouvertes du même rôle uniquement, quatre entrées pertinentes bornées et références datées. Le contexte des connecteurs n’interroge désormais que les services sélectionnés pour la tâche. Les sources anciennes restent historiques. |
| 9, 37, 49 | ToolRegistry/ToolExecutor, outils natifs typés et MCP, validation des schémas, identité du compte revérifiée, coffre hors contexte ; les tâches passent par les connecteurs existants. Aucun shell libre ni navigateur visuel automatique ajouté. |
| 11–12, 21, 48 | Politique déterministe existante avant effets, validation exacte action/identité/schema, receipts et relecture des écritures. Ajout d’une expiration effective de l’attente d’approbation avec signal nettoyé et état récupérable. Le classifieur LLM ne remplace aucune règle. |
| 13–15, 40–41, 52–53 | Skills versionnées et chargées à la demande existantes ; routines horaires, claims idempotents, digest et non-notification si inchangé. Les webhooks Slack/GitHub/mail requièrent encore un endpoint authentifié et un worker ; aucune ingestion publique fictive. |
| 16–17, 34–35 | Manager et spécialistes existants. Ajout de finding packets bornés : état réel, conclusion, références, limites et usage, sans historique ni arguments d’outil. Trois délégations maximum ; rejet d’un spécialiste dupliqué, d’un agent hors équipe et des plans dépassant le budget, y compris à la reprise. Pas de handoff récursif par le worker. |
| 18, 20, 28, 46 | Cartes de résultat, brouillons, QCM, références et statuts déjà présents ; pas de refonte de l’UI ni de narration de raisonnement. Les limites/états partiels sont conservés dans les packets et le compte rendu. |
| 25–27, 31–32, 39, 42, 45, 47 | Réutilisation des lectures, anti-stagnation et budgets d’actions existants. Ajout de budgets modèle/tokens cumulés entre reprises, contrôle de fraîcheur des lectures, pas de limite de durée implicite dans le runtime principal (durées explicites des routines conservées). Les métriques réelles restent distinctes des estimations. |
| 36 | Résultats bruts déjà conservés dans le checkpoint durable (limite explicite 1 Mo/résultat, 16 Mo/job natif), compressés pour le prompt. Ajout de références et de solar.observation pour lire un champ/extrait borné dans la tâche courante, sans accès à un autre compte/tâche ni chemin fichier arbitraire. Les résultats ne sont pas artificiellement déclarés complets. |
| 14, 58–59 | Teach a Task, extraction DOM, benchmark modèles réels comparatif : non réalisés. Les scénarios de contrôle synthétiques testent la logique locale, pas la qualité de modèles réels. |
| 2–4, 10–11, 22, 56–57 | MicroVM cloud, ordinateur distant persistant, exécution Mac éteint, mobile/cross-device et computer-use visuel : infrastructure non présente. L’onglet Ordinateur conserve son état réel. Aucun accès aux fichiers, sessions ou credentials de Grok Bot. |
| 62–64 | Checklist confrontée aux fichiers ci-dessus et suites ci-dessous. Sources/bibliographie conservées dans le fichier utilisateur ; aucune affirmation d’équivalence ou de performance non mesurée. |

## Contrats importants

### Fraîcheur et idempotence

Une lecture confirmée est réutilisable pendant cinq minutes par défaut (readMaxAgeMs configurable par outil). À la reprise, les appels Cortex sans observation fraîche sont marqués pour relecture. Une écriture confirmée reste un reçu, jamais une raison de réexécuter ; une écriture incertaine exige une réconciliation. Les anciennes écritures ne sont pas soumises à une durée de cache de lecture.

### Budget et durée

Les plafonds de cycles, outils, appels modèle et tokens appartiennent à la tâche. La reprise reçoit le reliquat mesuré. Les compteurs de tokens dépendent des métriques fournisseur et ne sont pas une garantie de facturation exacte ou d’absence de dépassement pendant l’appel courant. Annulation, budget et anti-stagnation restent actifs sans timeout global implicite ; un budget de durée explicitement configuré reste appliqué.

### Contexte et récupération des observations

Les autres tâches d’un rôle n’accordent aucune permission ni demande d’exécution. L’accès à une observation nécessite son hash dans le job courant. Chemins de champs propres, longueur, offsets et taille d’extrait sont validés. Des données conservées sont historiques ; une nouvelle conclusion sur une source changeante exige une lecture fraîche.

### Routage des modèles

`agent.modelRouting.routes` peut associer conversation/tools/coding/vision à des identifiants déjà configurés. Sans cette politique, le modèle choisi reste utilisé. La route ne peut pas quitter le provider de l’agent. Le fingerprint durable inclut la politique ; une modification de rôle, modèle, route ou droits invalide la reprise. Aucun modèle premium, compte cloud ou service additionnel provisionné.

## Validation effectuée

- Build TypeScript/Vite.
- Contrats architecture : fraîcheur/reprise, budgets cumulés, packets sans arguments bruts, bornes de délégation, isolation du rôle, accès aux observations et expiration d’approbation, modèles configurés sans transfert inter-fournisseurs.
- 20 groupes durable-jobs, puis scénario fichiers réels temporaires → ToolExecutor/Cortex → vérification SHA-256 indépendante → interruption/reprise persistante.
- GTS : 55 groupes. Harnais corrigé : mock store limité au store des services, backend de jobs isolé, tests métier exécutés sur le core ; écritures de fixture explicitement approuvées.
- GTS2 : 13 groupes orchestration et 8 groupes batching.
- Contrats chat et Messenger.
- Parcours Playwright local : QCM, fichiers, thèmes, petite fenêtre et réglages de la préparation précédente.

Les I/O, comptes et modèles sont synthétiques, à l’exception des fichiers temporaires du scénario durable. Aucun compte personnel, envoi externe, coût cloud, ordinateur distant ou publication effectué.

## Suite P0 → P2

P0 local : primitives et correctifs ci-dessus intégrés. Restent un stockage d’artifacts volumineux indépendant du document du job et une UI de consultation des traces.

P1 : routes configurables dans la donnée, handoffs bornés et budgets intégrés. Restent l’éditeur de politiques, les événements de connecteurs authentifiés, leur déduplication durable avec accusé de réception et le reviewer indépendant à calibrer avec des fixtures.

P2 après stabilité : Teach a Task, navigateur instrumenté/DOM, computer-use, groupe collaboratif, synchronisation et runtime cloud. Ces fonctionnalités nécessitent une implémentation et une recette supplémentaires ; elles ne sont pas annoncées comme disponibles par cette préparation.

## Complément d'intégration — routines événementielles locales

API dans `src/agent/jobs/api.ts` : `configureEventRoutine` et `ingestVerifiedConnectorEvent`. Un adaptateur de connecteur doit vérifier l'authenticité d'une notification avant d'appeler l'API locale. Aucun endpoint public n'est exposé et aucune signature fournisseur n'est prétendue vérifiée par cette fonction.

Une règle explicite associe un agent, un service, une connexion exacte, un type d'événement et une instruction. L'ingestion crée une occurrence `once` dans l'ordonnanceur existant. La déduplication persistante porte sur service + connexion + identifiant d'événement. Jusqu'à huit destinataires ; le journal refuse les nouvelles entrées à 10 000 reçus plutôt que de permettre des replays après éviction. Sérialisation dans le processus, pas une garantie distribuée entre plusieurs workers. Le résultat d'ingestion indique les occurrences acceptées, sans prétendre que leur mission est terminée.

Le contenu externe est conservé à part des instructions et limité à 6 000 caractères. Les missions portent ce contexte jusque dans leurs checkpoints. La connexion est revérifiée à l'exécution et à la reprise, et les missions événementielles restent en lecture seule. Elles suivent les approbations habituelles ; aucun consentement cloud ou droit d'écriture n'est créé par l'événement. Les sources doivent être relues. L'exécution exige l'application ouverte. La notification est consommée par le runner horaire existant. Une interruption pendant la mission se reprend via l'API durable existante ; aucune relance silencieuse des effets.

Correction d'acceptation : une demande commençant par « Mon agenda fictif : » avec heures fournies peut terminer sur sa réponse, sans prétendre avoir consulté un calendrier. Les demandes de service explicites et modifications continuent d'exiger des preuves d'outils. Ce détecteur volontairement étroit ne couvre pas toute formulation d'agenda fourni.

Validation : tests ciblés d'événements (doublons concurrents dans un processus, connexion distincte, désactivation, taille, préservation des instructions, occurrence réellement due), contrats architecture, contrats GTS et compilation TypeScript/Vite. Les tests durables couvrent déjà une interruption et reprise sur fichiers temporaires. Pas d'appel réel Gmail, pas de webhook Internet ni d'ordinateur distant dans cette validation.

### Fonctionnalités qui restent à réaliser

- Endpoint authentifié, signatures propres à chaque fournisseur et worker distant pour les notifications externes.
- Ordinateur cloud persistant, navigateur/terminal distant, processus de supervision ; fonctionnement Mac éteint.
- Teach a Task par enregistrement navigateur et extraction d'une Skill ; interface de revue nécessaire avant activation.
- Groupes collaboratifs, synchronisation mobile et contrôle visuel du bureau.
- Éditeur des routes de modèle et reviewer indépendant calibré.

Ces fonctions n'ont pas été implémentées dans ce lot ; l'existence des primitives locales ne signifie pas leur disponibilité complète dans le produit.
