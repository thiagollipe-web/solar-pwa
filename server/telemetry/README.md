# Comptage des installations Solar

L'application de bureau envoie au plus un signal par installation et par jour UTC au projet Supabase Solar lorsque la fenêtre est visible. L'identifiant aléatoire est conservé sur cet appareil et envoyé avec le jour, la plateforme et la version. Il s'agit d'un identifiant pseudonyme, pas d'une anonymisation irréversible. L'utilisateur peut arrêter l'envoi dans **Mon compte → Statistiques d’utilisation**. L'envoi est asynchrone et n'empêche jamais Solar de démarrer.

La migration `schema.sql` est appliquée au projet Supabase Solar. La table accepte l'insertion du jour courant par les clients anonymes et authentifiés ; ils ne peuvent ni la lire, ni la modifier, ni la supprimer. Exécuter `report.sql` dans l'éditeur SQL du projet pour voir les installations observées et l'activité quotidienne, hebdomadaire et mensuelle.

Pour les téléchargements des installateurs publiés sur GitHub, exécuter `node scripts/release-downloads.mjs`. GitHub compte les téléchargements des fichiers DMG/EXE/MSI, y compris les répétitions par la même personne. L'activité Supabase compte des installations distinctes observées après la publication de la version qui contient ce code, pas des personnes uniques. Les installations antérieures, les appareils hors ligne et les personnes ayant désactivé le signal ne sont pas mesurés.
