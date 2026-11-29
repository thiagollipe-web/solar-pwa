# Solar 0.13.2 — contrat d’interface

## Ouverture Solar — 3 novembre 2026

Au lancement, les glyphes apparaissent directement puis se propagent du centre jusqu’aux bords sur fond noir. Aucun reveal du logo ni effet glow. Le code reste continu pendant que deux volets diagonaux glissent pour révéler l’application. Les glyphes sont décoratifs et générés localement : aucun code utilisateur ni secret n’est affiché. Le mode Réduire les animations ouvre directement l’application.

Solar est une messagerie d’agents macOS. Préserver le mot Solar, la typographie native, les thèmes clair/sombre/personnalisé, les conversations, brouillons, pièces jointes et le comportement réel des fournisseurs et du stockage.

- Barre latérale de 272 px. Managers regroupés et centrés, marges égales pour un ou plusieurs profils. Bleu Messages uniquement pour le manager sélectionné. Réorganisation, promotion et retrait par glisser-déposer ; cible supplémentaire uniquement pendant un déplacement. Navigation clavier conservée.
- Clic droit : Supprimer l’agent retire son profil de l’équipe, désactive agent et routines, conserve son historique. Annuler le restaure sans réactiver les routines. Refuser le retrait pendant une mission active.
- Mascottes : cinq silhouettes, deux yeux blancs, couleur indépendante et animations distinctes. Couleur puis Forme centrées dans l’identité. Réduire ou arrêter les mouvements selon les préférences système et la visibilité.
- Conversation : bulles courtes successives sur les nouvelles réponses ; historique immédiatement lisible, livrables détaillés conservés. Couleur des messages utilisateur liée au profil. Choix multiples contextuels dans le fil, aucun bouton de suggestion sous le chat. Une reprise après absence ne prétend pas avoir travaillé en arrière-plan.
- Les phases affichées reflètent des opérations réelles, jamais un journal de réflexion privée. Le connecteur réellement exécuté est nommé avec le shimmer d’attente.
- Panneau agent : conserver les onglets et boutons actuels. Détails contient seulement Autorisations et trois choix pleine largeur. Bibliothèque affiche les dossiers explicitement ajoutés, sans transfert automatique. Ordinateur affiche Ton navigateur Solar et Bientôt.
- Modèles : trois cartes Local/Détecter, clé OpenAI personnelle, Solar Cloud selon configuration réelle. Aucune bascule silencieuse ni clé privée distribuée. Utilisation présente des statistiques mesurées.
- Clés dans le Trousseau, cache de session dédupliqué sans désactiver la sécurité macOS. Les plugins non implémentés ne sont pas annoncés comme connectés.

Avant une livraison, vérifier les états désactivés et erreur, clair/sombre/personnalisé, petite fenêtre, clavier/focus, mouvement réduit, pièces jointes et génération en cours. Mettre à jour PROGRESS.md avec les preuves et limites. Ne publier aucun secret, conversation privée ou artefact de test utilisateur.


## Finition 0.13.4

Chat clair #fcfcfc, sidebar #f5f5f5 ; sombre #121212 et #0e0e0e. Managers sélectionnés sur gris neutre ; palettes personnalisées prioritaires. Zone de déplacement supérieure, boutons natifs à 10 px des bords. QCM contextuels et réponses limitées à trois bulles, sans perte des livrables structurés.


## 0.14.0 — Windows et macOS

Même interface Windows, boutons et barre de titre natifs, clés Windows Credential Manager, OAuth navigateur et Ollama locaux, capture micro explicite. macOS : marges de 20 points logiques, espacement natif. Publication Windows après compilation, tests et démarrage natif ; microphone et connexions personnelles à vérifier sur matériel réel. Aucun accès développeur dans les builds publics.

## 0.15.0 — connexions et commandes de compte

Le clic Connecter démarre le navigateur OAuth sans étape promotionnelle ; clés API et comptes déjà connectés gardent leurs réglages. Retour navigateur noir sobre, texte centré, succès affiché uniquement après échange du jeton, contrôle d’identité et sauvegarde. Lien Retourner à Solar focalise la vraie fenêtre.

Profil : petit rond avec icône de compte, prénom, bouton rond Plugins indépendant. Menu vertical en lignes, icônes à gauche, chevrons à droite, séparation avant déconnexion. Icônes User et Blocks animées au survol, mouvement réduit respecté. Retrait du dégradé supérieur qui barrait les messages.

MAJ bleu Messages avant Rechercher, mêmes dimensions et espacements. Visible uniquement pour une version stable publique plus récente avec installateur adapté et SHA-256 disponible. Clic : téléchargement depuis le seul dépôt Solar, vérification de l’empreinte, installation et réouverture ; attente pendant les tâches. Préserver données et clés. Mac lancé depuis un DMG doit d’abord être installé dans Applications.

Ouverture : logo Solar existant, fond blanc et moteur de verre fourni (shader MIT Zanwei), ressort, dispersion et passage de lumière, une seule lecture. Pas de boucle ; mouvement réduit saute la scène et erreur graphique ne bloque pas l’app. Nettoyer le canvas et les ressources à la fin.

## 0.15.1 — harmonisation

Pied de sidebar selon la dernière capture : rond d’initiales/photo, capsule Connecter des applications avec jusqu’à trois logos réellement connectés, sans prénom adjacent. Extrémités des contrôles à 20 px minimum du bord de fenêtre. Champ de message et bouton + de 46 à 36,8 px (−20 %), mic/envoi ajustés et saisie multiligne préservée. Animation sur noir avec logo noir, rim lights et dispersion conservés. Icône MAJ en nuage. Publier Mac et Windows sans installer ni cliquer MAJ sur le Mac de James : il vérifie lui-même la mise à jour depuis sa 0.15.

## Finitions après 0.15.1

Menu de compte compact (200 px, lignes de 28 px, icônes de 14 px), sans chevrons. En-tête d’agent : chevron au seul survol/focus, sans décalage du nom. Fond de sidebar immédiatement présent à l’ouverture, fermeture conservée, apparition légère du contenu et icône de panneau plus ronde. Lancement : yeux blancs, lecture du verre ×1,5 puis deux volets noirs découpés en diagonale, 650 ms ; mouvement réduit saute l’ensemble. Aucun changement de fournisseur, accès, stockage ou mise à jour.

## Préparation locale — prochaine grosse mise à jour

Identité agent : chevron droit seulement au survol de la bulle, espace ajouté uniquement au survol puis retiré à la sortie ; focus clavier visible conservé. Apparence et choix de thème occupent toute la largeur du compte ; son à réception via Oui/Non persistant. Action de connexion/déconnexion dans le compte réutilise le parcours authentifié existant. Modèles : aucun libellé du modèle courant sous les trois cartes ; statuts de connexion et erreurs conservés. Aucune publication avant demande explicite de James.

## Nouveautés après mise à jour

Fenêtre centrée, logo Solar, numéro de version et date ; sections Nouveau, Amélioré et Corrigé, avec nombre de changements et bouton Compris. Aucun lien Journal complet. Respecter thèmes et petite fenêtre, clavier et fermeture. N'afficher que des notes réelles associées à la version installée.

## Ajustements privés du 30 octobre 2026

Sidebar fixe 250 px (210 px en petite fenêtre), aucun contrôle de repli. Logos connectés : zoom 1,07 au survol, mouvement réduit respecté. Regard : transition élastique. Recherche connecteurs : focus gris neutre. Ordinateur : navigateur natif par compte et agent, profil persistant, fermé en veille et réveil explicite. Ne pas présenter le navigateur comme une VM ni comme un bureau autonome complet.

## Correction privée du 30 octobre 2026 — coffre et agents

macOS : nouveaux secrets dans un coffre local AES-GCM avec clé de fichier 0600 et dossier 0700 ; aucun accès automatique au trousseau ni migration par clé. Les anciens coffres et entrées système sont conservés. Cette option protège contre les autres comptes, mais pas contre un logiciel déjà exécuté sous le même compte macOS ; elle remplace la règle précédente « clés dans le trousseau » à la demande explicite de James. Onglet Ordinateur : seulement « Bientôt disponible », aucun navigateur ou contrôle automatique. Espace visible entre le bas du dernier agent épinglé et le premier agent secondaire : 20 px.

## Utilisation Solar Cloud — plafond temporaire

Utilisation affiche la barre hebdomadaire Solar Cloud, pourcentage consommé et compteur sur 10 000 000 tokens. Fenêtre glissante de sept jours et date de libération des premiers tokens ; même constante pour l'affichage et le contrôle local des requêtes. Les compteurs existants sont conservés.

## Fournisseurs et agents — préparation privée du 30 octobre

La page Fournisseurs remplace les trois cartes Modèles. Plusieurs connexions API peuvent coexister (OpenAI, OpenCode, OpenRouter, Anthropic, fournisseurs déjà configurés) avec Ollama. Aucun service gratuit ne doit être promis sans accès effectif. OpenCode utilise son endpoint compatible Chat Completions et ne propose que les modèles exposés avec cette API ; les modèles gratuits réservés au client OpenCode ne sont pas annoncés dans Solar. Une clé manquante ouvre un formulaire de configuration plutôt qu'une boucle de restauration. Aucun transfert silencieux local/cloud.

Détails : autorisations, modèle et effort dans trois sélecteurs ; fournisseur et exécution locale/cloud explicités. Un choix propre à un agent reste prioritaire. Le choix global explicite applique le modèle aux agents et efface les anciennes routes de tâches. Les managers répondent normalement hors demande explicite de coordination. Aucune question de retour générique automatique après absence.

Connecteurs : une seule action lance l'autorisation ; attente, code éventuel et erreur dans un petit état flottant, sans seconde page promotionnelle. Gérer expose uniquement Désinstaller. Le succès navigateur reste conditionné à la vérification et au stockage effectif. Logos de marques : zoom léger, écartement de 4 px, rotation extérieure ±10 degrés ; logo central sans rotation. Mascottes au repos immobiles, suivi du regard plus immédiat et mouvement de travail distinct ; mouvement réduit respecté.

Utilisation : total API communiqué en USD, répartition Agent/Modèle/Jour, périodes 7/30/365 jours et coût quotidien. Les appels nouveaux enregistrent fournisseur, modèle, conversation et coût communiqué ; anciens appels non attribués conservés. Coût absent ≠ zéro ; aucune facture ou tarification inventée. Le quota local historique reste consultable dans une section repliée. Aucune publication.

## Révision privée — runtime et sélecteur de modèles

Cette section remplace les règles contradictoires de la préparation précédente. Le sélecteur Modèle est un panneau arrondi avec rail des fournisseurs, recherche, choix unique et effort en bas ; les modèles viennent du catalogue réel, jamais des exemples de capture. Les contrôles Autorisations et Effort utilisent la même primitive Radix, avec focus clavier et mouvement réduit. Efforts : Rapide, Moyen, Élevé, Très élevé, Maximum.

Fournisseurs : liste compacte, fournisseur par défaut pour les nouveaux agents uniquement. Les choix individuels et historiques restent conservés. OpenCode est un runtime téléchargé depuis son paquet officiel vérifié SHA-512 ; son catalogue gratuit ne nécessite pas de clé API Solar. Une limite du fournisseur reste une erreur explicite, sans bascule payante. ChatGPT utilise l’authentification proposée par ce runtime ; Claude et Cursor restent « À venir » tant qu’un vrai adaptateur n’est pas implémenté. Aucun état connecté fictif.

Utilisation : estimation sur tarifs publiés quand le modèle est identifié, coût absent affiché comme inconnu, aucun quota historique caché dans un panneau décoratif. Les historiques anciens restent présents sans attribution inventée. Les trois logos des connecteurs ont le même zoom ; seuls les deux extérieurs se déplacent et tournent. Recherche d’agent refermée = filtre effacé ; aucun retrait de profils par heuristique de personnalisation.

Regard des mascottes : écoute du pointeur uniquement sur le bouton contenant chaque mascotte (ou sur la mascotte hors bouton), retour au centre à la sortie/annulation. Aucun suivi global du curseur ; les autres agents restent immobiles.

## Recherche et ancrage des modèles

La recherche ouvre une fenêtre centrée à fond de thème, champ en haut, agents et actions utiles ; elle ne modifie jamais la liste de la sidebar. Fermeture Échap/clic extérieur, sélection clavier. Les sélecteurs de modèles s’ancrent verticalement au bouton et respectent la hauteur disponible du viewport, y compris dans Fournisseurs. Les aperçus de sidebar restent sur une ligne avec ellipse.

La liste des agents doit être visible dès son montage, sans animation d’opacité sur son conteneur ; le défilement et les déplacements restent disponibles.

## Statistiques d’installation — prochaine grosse mise à jour

Sur macOS et Windows, Solar envoie au plus un signal par installation et par jour UTC où l’app est ouverte au premier plan. Le signal contient seulement un identifiant aléatoire pseudonyme propre à l’installation, le jour, la plateforme et la version. Aucun compte, adresse e-mail, conversation, fichier ou modèle n’est envoyé. La page Mon compte propose Oui/Non pour arrêter les futurs signaux ; la collecte ne bloque jamais le démarrage. Les rapports sont réservés au propriétaire dans Supabase. « Installations observées » et « actives » ne prétendent pas compter des personnes uniques ni des téléchargements GitHub. Aucune publication avant la grosse mise à jour.

## Marketplace et corrections privées — 30 octobre, grosse mise à jour

Ces règles remplacent l’ancienne suppression réversible : clic droit → Supprimer ouvre une confirmation Annuler/Confirmer ; confirmation annule les générations/tâches de l’agent puis supprime son profil, conversations, mémoire, missions et routines sans délai d’annulation. Le déplacement conserve les profils et leur sélection, sans animation de repositionnement cumulée.

Marketplace dans les pages Solar : catégories, recherche, quatre agents populaires et six rôles supplémentaires. Fiche arrondie avec arrière-plan flouté, mascotte et fond dérivé de sa couleur, description concise et Ajouter à Solar. Aucun portrait de tiers ni marque Grok Bot. Ajout avec le modèle par défaut existant et accès standard, aucune connexion ou permission fabriquée.

Gonka Router retiré du catalogue et des fournisseurs ; anciennes clés privées conservées hors catalogue. OpenCode utilise toujours le runtime officiel. Les refus de quota gratuit et d’authentification sont distingués ; aucune promesse d’accès illimité ni bascule payante.

Agenda : demandes naturelles et reprises conservent le connecteur. Lecture aujourd’hui/demain calculée dans le fuseau utilisateur, y compris changement d’heure ; dates sans heure acceptées uniquement pour les bornes de lecture. Les écritures gardent la validation stricte. L’état réel du connecteur prime sur une ancienne réponse erronée.

Utilisation : les anciens événements reçoivent une estimation d’affichage à partir des tarifs enregistrés du modèle ; hypothèse clairement affichée de 1 $ entrant / 3 $ sortant par million et répartition 80/20 en l’absence de métadonnées. Les modèles gratuits OpenCode restent à 0 $. Ce montant ne représente pas la facture d’un abonnement.

## Correction locale du lancement et du regard — 3 novembre 2026

Cette règle remplace les descriptions précédentes du reveal de lancement : aucun reveal WebGL/glow du logo au démarrage. Le champ de glyphes apparaît directement, couvre rapidement la fenêtre entière, puis les volets diagonaux ouvrent Solar. Le mouvement réduit saute l’animation.

Les yeux suivent le pointeur seulement pendant son passage dans la zone cliquable de leur agent. Le déplacement est direct, sans ressort lent ni regard animé simultané ; à la sortie, le regard revient au repos. Pas de suivi global, mouvement réduit respecté.
# Correction animation de lancement — 3 novembre 2026

Le champ de code doit se propager visiblement du centre jusqu’aux bords avant l’ouverture. Le code reste ensuite continu : son image finale est figée dans les deux volets diagonaux, qui découvrent l’application en glissant. Aucun fondu intermédiaire ni seconde apparition ne doit être perceptible.
