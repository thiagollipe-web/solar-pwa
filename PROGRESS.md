# Progression publique

## 29 novembre 2026 — PWA web avec Maritaca (fork thiagollipe-web/solar-pwa)

Fork web de Solar 0.16.0 pour smartphone, hébergé en PWA statique (base `/solar-pwa/`). Interface inchangée, en français ; aucune traduction. Nouveau fournisseur `maritaca-proxy` : la PWA appelle `POST https://brittech-proxy.duckdns.org/api/chat` (clé Maritaca côté serveur, modèle `sabia-4-thinking`), sans clé dans le client. Réponse non diffusée en continu : le texte complet est rendu d’un coup. Outils, contexte d’outils et images refusés avec des erreurs claires en français. Test de santé via `GET /health` (exige `ok:true` et `maritaca` dans `chavesConfiguradas`). Le fournisseur, le modèle et le modèle par défaut sont créés au démarrage seulement en mode web et seulement s’ils manquent.

PWA : `manifest.webmanifest`, service worker `sw.js` (cache `solar-pwa-v1`, cache-first pour les GET de même origine uniquement, jamais les appels au proxy), icônes 192/512 et maskable 512 générées depuis l’icône Solar. Chemins des assets publics rendus sensibles à la base (`plugin-icons`, `provider-icons`, image de setup) : les références absolues `/...` retournaient 404 sous `/solar-pwa/`.

Build : Node 24.22.1, npm 10.9.4. `npm ci` échoue en root (EPERM chown) et réussit en utilisateur `nobody`. `tsc -b` et `vite build` réussis ; contrats chat réussis. Vérification locale : `dist/` servi en statique, l’application se monte, l’onboarding s’affiche, zéro erreur console, zéro 404. Aucun push vers l’upstream `j4mesbst/Solar` ; aucune clé commise.

Limites de la v1 : pas de streaming, pas de voix (Whisper), pas de projets de fichiers/dossiers, pas de connexion OAuth/Google, pas de runtime OpenCode, pas d’appel d’outils, pas de pièces jointes image, pas de recherche web dans le build statique. Les secrets des autres fournisseurs en mode web vivent en clair dans localStorage (`previewVault`) ; seule la clé Maritaca est épargnée (côté serveur). Le coût Maritaca s’affiche comme inconnu (aucun tarif branché). L’activation de GitHub Pages et l’envoi des fichiers binaires (icônes PNG, PNG des plugins, image de setup, polices KaTeX) ne passent pas par le connecteur GitHub : ils exigent l’interface web de GitHub. Le site reste utilisable sans ces binaires (icônes de repli génériques, polices système pour les maths).

## 3 novembre 2026 — lancement Solar 0.16.0

Conservation du reveal du logo en verre. Après lui, des glyphes générés localement s’étendent rapidement sur le fond noir, puis les deux pans diagonaux s’ouvrent pour révéler l’application. Mouvement réduit, redimensionnement, repli si Canvas 2D manque et nettoyage des animations pris en charge. Aucun code de l’utilisateur n’est lu ou affiché.

Build frontend de production réussi. Rendu contrôlé dans Chromium intégré : glyphes visibles sur fond noir après le reveal, puis ouverture en pans diagonaux et retour à l’écran Solar. Aucun code utilisateur n’est lu ni affiché. Les avertissements de bundle (modules Tauri mixtes et gros chunks) ne bloquent pas la compilation.

La publication GitHub de 0.16.0 reste en attente du push : le terminal ne dispose pas d’identifiants GitHub et aucun outil GitHub authentifié n’est exposé dans cette session. Les workflows de packaging et le nuage bleu ne peuvent donc pas démarrer ici. Les deux scripts personnels déjà présents dans le worktree ne sont pas inclus dans le commit.

## 28 octobre 2026 — Solar 0.13.4

Fiabilisation des QCM, regroupement des réponses en trois bulles maximum, demandes d’aide au manager conservées dans le dialogue, nettoyage des commandes affichées et annulations. Fenêtre déplaçable depuis le haut ; thèmes clair/sombre et sélection grise des managers. Fournisseur, stockage, permissions et palettes personnalisées préservés.

Tests TypeScript, contrats Messenger et chat, parcours Playwright avec thèmes, pièces jointes, petites fenêtres et mouvement réduit validés. Les réponses des modèles peuvent varier. La position des boutons natifs reste dépendante de macOS ; badge de partage d’écran présent pendant la vérification locale.

Médias fournis et publication explicitement autorisée par James. Build public sans accès développeur personnel. Release macOS Apple Silicon signée ad hoc, sans notarisation. Aucun secret ou contenu de stockage local inclus dans le code publié.


## 0.14.0 — préparation multiplateforme

Adaptation Windows x64 : installateur NSIS, WebView2, stockage sécurisé, verrouillage de missions, navigateur OAuth, détection Ollama et capture audio locale via CPAL. macOS : marges des boutons à 20 points logiques. Validation Windows en cours sur runner natif ; téléchargement public courant conservé avant validation.

Vérifications de portage : bindings audio générés sur Windows ; copie des projets compatible avec les séparateurs Windows, chemins canoniques de sécurité conservés et current_dir npm normalisé. Aperçu WebKit limité au Mac ; contrôle WebView2 de l’application installée distinct. Installation propre npm 10.9.4 et métadonnées unzipper restaurées. Aucune permission supplémentaire accordée aux modèles.

Diagnostic Windows : les sous-processus Node reçoivent bien le PATH, mais Cargo y ajoute tous les répertoires de compilation Whisper (plus de 8191 caractères), ce qui fait ignorer la variable par cmd.exe. La CI compile les tests puis exécute directement le même binaire avec le PATH normal, comme l’application installée. Aucune vérification supprimée.

Tests natifs Windows et aller-retour d’un secret jetable dans Windows Credential Manager validés sur runner Windows. Build NSIS puis installation et lancement en cours. Le test de réparation npm sur copie est conservé et passe sans le PATH artificiellement allongé par Cargo.

### Validation finale 0.14.0

Runner Windows : 35 tests natifs réussis (deux tests explicitement ignorés), puis aller-retour réel dans Windows Credential Manager. Installateur NSIS de 8,37 MiB installé et lancé ; vraie WebView2 inspectée, contexte natif Windows, interface affichée, retrait latéral adapté et aucune erreur JavaScript non interceptée. Capture du premier lancement inspectée. SHA-256 Windows : 9dac453fa95158b93da38e3a4650cd2fe2620cb21a347da5073285b8874c396e.

DMG macOS 0.14.0 contrôlé, signature ad hoc et marges natives à 20 points. Interface clair/sombre, petit format, clavier, mouvement réduit et pièces jointes vérifiés avec les parcours Playwright existants sur Mac et profil Windows. Limites : microphone physique Windows et OAuth avec comptes personnels non testés sur le runner, pas de certificat éditeur Windows ni de notarisation Apple.

## 29 octobre 2026 — préparation 0.15.0

Connexions OAuth démarrées au clic, statut dans l’app et annulation ; page HTML de fin inspirée de la référence, vérification d’identité réelle avant succès, lien de retour vers Solar. Menu de compte vertical, prénom et raccourci Plugins, icônes MIT animées, retrait du dégradé supérieur. Animation de lancement sur blanc, logo existant, shader et ressort issus du moteur fourni ; interruption en mouvement réduit et repli en cas de WebGL indisponible.

Mise à jour native : détection du dernier tag stable GitHub, comparaison stricte des versions, disponibilité des deux fichiers installateur/empreinte ; contrôle SHA-256 avant exécution, verrou d’installation, installation NSIS et /R Windows ; remplacement local Mac avec copie préalable, signature vérifiée et restauration si remplacement impossible. Aucune clé privée distribuée. Les anciens builds 0.14 ne contiennent pas ce bouton ; première installation 0.15 nécessaire pour les suivantes.

TypeScript et build frontend validés, contrats Messenger/chat et parcours UI (thèmes, fichiers, clavier, petit format, mouvement réduit, modèles) validés. Tests natifs en cours de vérification. OAuth réel avec comptes personnels et mise à jour complète entre deux releases restent à confirmer ; ne pas annoncer ces parcours comme validés par des fixtures seules.

### Validation et livraison 0.15.0

37 tests natifs réussis sur Mac (exécution séquentielle) et Windows, deux tests matériel explicites ignorés ; aller-retour Credential Manager réussi. Contrats Messenger/chat réussis. Parcours Playwright : thèmes, petite fenêtre, clavier/focus, fichiers, QCM et modèles conservés ; menu en lignes inspecté. Test WebGL réel : rendu du verre, fin et nettoyage sans erreur ; fixture du transport MAJ : affichage conditionnel et refus pendant une tâche. Correction du canvas perdu lors du remontage StrictMode.

Windows : run 40858453987, compilation NSIS, installation et lancement natifs, WebView2 sans erreur JavaScript. Mac : DMG public reconstruit et signature ad hoc contrôlée ; SHA-256 d0250713f33fdd4fce9fcc8c8de02b29763af43c3cd9495938319ca33285581c. Copie personnelle mise à jour dans /Users/James/Applications/Solar.app avec sa configuration locale préservée, ouverture observée avec agents/historiques existants et nouveaux boutons. Aucun écran privé ajouté au dépôt.

Limites : OAuth complet avec comptes personnels et remplacement automatique entre deux versions différentes non exécutés comme tests de bout en bout. La page de retour est testée avec callback local et le succès dépend du contrôle d’identité et de sauvegarde ; aucun succès OAuth simulé. Les builds publics conservent les exigences de configuration des connecteurs ; aucune clé ou configuration confidentielle personnelle ajoutée. Mise à jour Mac requiert une app installée hors DMG et un dossier accessible en écriture. Les versions 0.14 et antérieures nécessitent cette première installation manuelle.

## 29 octobre — préparation 0.15.1

Footer conforme à la nouvelle référence, vraies connexions seulement, marges de 20 px. Champ et + réduits de 20 %, thème de lancement noir avec éclairage. Nuage pour MAJ dans cette version ; l’ancienne 0.15 garde son icône de téléchargement jusqu’à la mise à jour. Aucune intervention sur l’app installée, aucun clic MAJ : test réservé à James.

Validation locale : build TypeScript/Vite et bundle Mac réussis, signature ad hoc vérifiée. Playwright mesure 36,8 px pour le champ et le bouton +, ≥20 px aux bords, trois logos issus de connexions de test enregistrées, menus et saisie clavier ; clair/sombre, petit format et mouvement réduit vérifiés. WebGL noir et nettoyage du canvas sans erreur. Contrats Messenger et chat réussis. Transfert du lockfile GitHub corrigé et vérifié octet pour octet ; validation Windows relancée. Aucun changement de l’app installée de James.

Windows validé : run 40861522353 réussi, tests natifs et Credential Manager, installation NSIS et démarrage réel WebView2 sans erreur JavaScript. DMG Mac 0.15.1 vérifié (SHA-256 13c0787295b2d669623054159139f497c13c3ff34f93cc5c4500c4f7722d6ff6). Aucune installation dans /Users/James/Applications : Info.plist toujours 0.15.0. Publication uniquement pour laisser James tester la mise à jour depuis cette version ; son ancien bouton garde son icône jusqu’à installation. Le test utilisateur réel de remplacement/réouverture reste volontairement non exécuté par l’agent.

## 29 octobre — finitions demandées après le test réussi de mise à jour

Nouvelle préparation dans /tmp/solar-0152 depuis main, sans remplacer l’app installée : compte compact sans chevrons, indicateur de clic sur identité au survol/focus, icône sidebar arrondie et suppression du délai de fond à l’ouverture ; verre accéléré ×1,5, yeux blancs et sortie en deux volets diagonaux au lieu d’une coupure. Build TypeScript/Vite validé. Playwright valide le menu de 200 px sans chevrons, apparition/disparition de la flèche au survol, fond de sidebar immédiatement présent à la réouverture, clair/sombre, petite fenêtre, clavier, pièces jointes et mouvement réduit. Rendu WebGL, volets diagonaux et nettoyage sans erreur JavaScript inspectés sur captures. Mise à jour 0.15→0.15.1 confirmée par James ; aucune nouvelle connexion ni authentification personnelle exécutée.

Limites de cette préparation : aucune publication 0.15.2, aucun remplacement de l’app installée ni clic de mise à jour. Authentification Solar avec compte personnel et rendu natif Windows non retestés pour ces seuls ajustements visuels ; les parcours de fournisseur et de stockage ne sont pas modifiés.

## Publication 0.15.2 demandée par James

Version et liens de téléchargement actualisés ; build frontend, contrats Messenger/chat et contrôles visuels validés. Publication conditionnée à la compilation, aux tests natifs et au démarrage des installateurs macOS/Windows, avec empreintes SHA-256. App personnelle laissée en place pour le test du nuage par James.

### Livraison publique 0.15.2

Release stable publiée : https://github.com/j4mesbst/Solar/releases/tag/v0.15.2. Source 45f43cd8d2bef88ef17586a2b5221f7d6e09e5df ; arborescence distante identique à la préparation locale. Runs macOS 40866796705 et Windows 40866796664 réussis ; finalisation 40868360591 réussie. DMG vérifié, signature ad hoc et fenêtre native observée ; NSIS installé et fenêtre Windows démarrée. Téléchargements publics retéléchargés et empreintes contrôlées : macOS a850bc8923680e20c60fdc4cdb696042516967e3f43a0aae3d0235a96a385de5 ; Windows 40bb00a99cc5390ee2da31bb7e004a41ac756ed35d363cc61ca65780b8057b4b. Point releases/latest vérifié : 0.15.2 avec installateurs et sommes attendus par le nuage de 0.15.1. Aucun remplacement ni relancement de l’app personnelle. OAuth personnel et microphone physique non retestés pour cette publication.

## 29 octobre — correctif Trousseau 0.15.3

Cause observée dans le code : stockage séparé par secret, cache par clé seulement ; les autorisations du Trousseau peuvent être redemandées pour chaque entrée après les signatures ad hoc des mises à jour. Nouveau coffre macOS AES-256-GCM, clé aléatoire de 256 bits dans une entrée du Trousseau, lue une fois par session. Nonces aléatoires, AAD du service, mutex et flock, fichiers 0600 et dossier 0700, sauvegarde atomique. Anciennes entrées migrées à la lecture et conservées pour récupération ; les suppressions applicatives créent un tombstone afin de ne pas les réimporter. Windows conserve son stockage natif. Aucune clé personnelle consultée pendant le développement.

Limite réelle : la première migration peut encore entraîner les demandes macOS propres aux anciennes entrées ; aucun contournement des ACL ni désactivation du Trousseau. Ensuite l’unique clé peut demander une autorisation après un changement de signature ou selon les réglages macOS. Un refus est mémorisé jusqu’à la fermeture pour éviter les demandes répétées ; une relance permet de réessayer. Décompte des dialogues avec les comptes personnels non vérifié automatiquement.

Validation locale : 44 tests natifs réussis, deux tests matériels explicites ignorés. Sept tests du nouveau coffre : déverrouillage unique pour huit secrets concurrents, persistance, permissions, comptes et tombstones, refus sans répétition, isolation des accès concurrents, intégrité/clés incorrectes et nonces distincts. Build TypeScript/Vite et contrats Messenger/chat réussis. Publication 0.15.3 en préparation ; aucun accès aux identifiants personnels ni installation de la nouvelle version sur l’app de James.

### Livraison publique 0.15.3

Release stable https://github.com/j4mesbst/Solar/releases/tag/v0.15.3, source 5bb993f1e9fa70c02f57314807ddd29a7d725eb4. Runs de packaging macOS 40883260070 et Windows 40883259927 réussis ; finalisation 40886090559 réussie. DMG et fenêtre native vérifiés ; NSIS installé et fenêtre Windows démarrée. Téléchargements publics retéléchargés : macOS SHA-256 27f2c678cec0af835bdb506948575b2ec33acae5c48b0ed372385b53366e2a46 ; Windows 83665b9182df76d9af3ffd68afdc5205f01850e02856840b52c0930b639af460. releases/latest pointe bien sur 0.15.3 et inclut les assets et sommes nécessaires au nuage. Le workflow de validation redondant indique un échec global avec son job native-macos annulé (sans étape en échec ni logs disponibles), tandis que son frontend réussit et que les deux workflows de packaging exécutent et réussissent leurs tests natifs. Aucun remplacement de l’app personnelle ; décompte réel des dialogues lors de la migration à confirmer par James.

## 31 octobre 2026 — Solar 0.16.0

Nouvelle Marketplace de dix agents, réglages par fournisseur et par agent, recherche, statistiques d’utilisation et télémétrie facultative d’installations actives. Le runtime OpenCode découvre les modèles gratuits selon leurs coûts déclarés et refuse tout repli automatique vers un modèle payant. Le déplacement des agents, la suppression définitive après confirmation, la lecture des connecteurs et le regroupement des événements d’agenda ont été repris. Sur macOS, le nouveau coffre local chiffré évite l’accès automatique au Trousseau ; les anciens secrets sont préservés et leur restauration est volontaire.

Vérifications locales : installation npm verrouillée, compilation TypeScript/Vite et contrats fournisseurs, conversation, utilisation, missions durables et architecture réussis. La publication déclenche deux builds natifs séparés, une installation de contrôle Windows, une ouverture de contrôle macOS et une vérification SHA-256 avant la release stable. Ces contrôles distants sont encore à confirmer au moment du commit.

Limites : disponibilité des modèles gratuits OpenCode dépend du fournisseur et du compte ; certains essais réels ont reçu un refus de quota. Aucune connexion personnelle ou inférence gratuite universelle n’est revendiquée. macOS reste signé ad hoc sans notarisation Apple et Windows sans certificat éditeur. Le nouveau coffre local protège les fichiers contre une lecture directe, mais pas contre un logiciel exécuté sous le même compte utilisateur. La télémétrie facultative compte des installations observées, pas des personnes uniques.

## Correctif local demandé — animation de lancement et regard des agents (3 novembre 2026)

Retrait du reveal WebGL brillant du logo dans le lancement : le code décoratif apparaît directement et remplit l’écran en 270 ms, puis la séparation diagonale ouvre l’app. Mouvement réduit : ouverture directe. Regard des mascottes toujours confiné à leur propre bouton/zone de clic ; cause du retard identifiée dans la transition de suivi à ressort de 95 ms et les regards CSS concurrents. Pendant le suivi, ces animations sont coupées, la transition est supprimée et l’offset des yeux suit directement le pointeur ; recentrage à la sortie.

Vérifications locales : compilation et bundle macOS 0.16.0 réussis ; DMG vérifié (SHA-256 `199e3b74f9244d53975febe848170318a1f28672662a626cdcc82dcf13caca45`), signature vérifiée et lancement natif confirmé avec fenêtre visible. La build finale a remplacé `~/Applications/Solar.app` et a été rouverte ; sauvegarde précédente conservée dans `~/Applications/Solar.app.before-final-launch-cursor-20261103`. Aucun push. La signature reste ad hoc sans notarisation Apple ; authentifications personnelles et connecteurs non modifiés.

## Ajustement demandé — continuité de l’ouverture (3 novembre 2026)

Le code se déploie désormais sur 620 ms, reste figé en plein écran, puis est emporté par les volets diagonaux pendant 650 ms. Le fondu anticipé qui faisait disparaître le code avant l’ouverture est supprimé. Le callback de fin est stable pour empêcher une relance de l’animation lors des rendus React. Build et DMG 0.16.0 reconstruits et vérifiés (SHA-256 `eaa5a75b99dfdf6bbaea868b93918738670a3a1605374759f01c811ee07705a1`), signature et fenêtre native validées. Build finale installée et ouverte dans `~/Applications/Solar.app`; précédente sauvegardée dans `~/Applications/Solar.app.before-code-transition-final-20261103`. Aucun push.

## PWA web — correção do cadastro e interface em português (29 novembro 2026)

Causa observada no site publicado: a criação do agente no cadastro inicial falhava com "Escolha um nome e um mascote válidos", mesmo com nome e mascote certos. A validação em `createTeamAgent` rejeita o cadastro quando a equipe não existe no armazenamento (`data.team` ausente). Auto-reparo aplicado: se a equipe não existe, ela é criada vazia na hora, antes da validação — o cadastro não pode mais falhar por esse motivo. A causa raiz da ausência da equipe no armazenamento não foi identificada (o fluxo local passa; o erro só apareceu no site publicado).

Interface traduzida do francês para português brasileiro (~230 arquivos, incluindo títulos, botões, mensagens de erro, instruções padrão dos agentes e prompts de transformação de texto). A tradução inicial renomeou identificadores de código por engano (`Date` → `Data`, `NonNullable` → `NãoNullable`, `AgentProfileDialog` → `AgentPerfileDialog`, entre outros) e quebrou o build; todos foram revertidos aos nomes originais e o `tsc -b` passa com zero erros. Chaves de armazenamento, IDs de provedores/modelos, URL do proxy e nomes de classes não foram alterados.

Validação local: `tsc -b` zero erros; `vite build` OK; reprodução do cadastro com Playwright (viewport móvel, toque) cria o agente em ~1 s, zero erros de console, zero requisições pendentes; tela de conversa em português conferida por captura de tela.

Limites da v1 (inalterados): sem streaming (a resposta chega inteira), sem voz, sem projetos, sem OAuth/Google, sem OpenCode, sem ferramentas e sem anexos de imagem. Segredos de outros provedores ficam em texto claro no localStorage no modo web; só a chave Maritaca fica no servidor (proxy). O cache do service worker é `solar-pwa-v1`.
