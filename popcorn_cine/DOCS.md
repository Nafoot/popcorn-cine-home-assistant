# Popcorn Ciné

[En français](#en-français)

## Getting started

1. Install the app, start it, then turn on “Show in sidebar”.
2. Open Popcorn Ciné and follow the steps to get a free TMDB key. One key serves the whole home.
3. Add titles from “Discover”, or import your tracking from TV Time, Suite TV or Popcorn Ciné with “Import your data” in Profile, Settings.

Each Home Assistant account has its own tracking. The language follows your browser; you can change it in Profile, Settings. English shows titles, release dates and streaming services for the United States.

## Media players

In Profile, Settings, “Connect a player”, create your address and paste it into Plex (Plex Pass required), Jellyfin, Emby (Premiere required) or Tautulli. The player must be able to reach Home Assistant on port 8377.

## Séance: request, follow, watch (optional)

Séance is off by default. An administrator of Home Assistant turns it on in Profile, Settings, “Turn on Séance”, and the app guides you:

1. **Downloads (required):** address and API key of Seerr, Radarr and Sonarr. Each one is checked right away. Seerr must already be linked to your Radarr and Sonarr.
2. **Media server:** Plex, Jellyfin or Emby. Needed only to start a title on your TV.
3. **TV:** a player that Home Assistant already knows. With Plex, choose your Android TV (Android Debug Bridge integration) if you have one: the app opens Plex by itself. A player from the Plex integration works only while Plex is open on the TV. With Jellyfin, choose a player from the Jellyfin integration; this has not been tried on a real TV yet, so please tell us how it goes. Starting a title with Emby is not available.
4. **Who and which quality:** everyone at home or administrators only, and the quality used for requests.

Use addresses that Home Assistant can reach, such as `http://192.168.1.20:7878`, not `localhost`.

Séance, at the right end of the bottom bar or in the side menu, opens its own pages: In progress, Requests, NAS (everything Radarr and Sonarr have), Storage and Settings. Ciné, at the same place, brings you back. On phones, your profile is then at the top right. On any list, swipe right to mark as watched, and left to remove. Removing always asks first. Deleting files, cancelling a download and withdrawing a request are for administrators.

“Choose the version”, on a requested movie, season or episode, lists what Radarr or Sonarr finds and lets you pick one. The score out of 10 weighs picture quality against size and your preferred language; it is an estimate based on the name and size of the file. If nothing shows up, check that Radarr and Sonarr have indexers, added by hand or with Prowlarr. The app itself does not need Prowlarr.

Popcorn Ciné finds and downloads nothing by itself: it passes your requests to your own services, and you are responsible for what you do with them. Your addresses and keys are kept in the app’s data, so also in your Home Assistant backups, and are never sent to the browser of someone who is not an administrator. The keys are never shown again to anyone.

## Notifications on your phone

In Profile, Settings, “Manage notifications”, turn on “Tell me about releases”, then choose the devices, what you get (new episodes, movie releases, movies arriving on your streaming services, people you follow, a reminder the day before) and the time. You get one notification a day at most, and nothing on days without releases. Devices are the ones that use the Home Assistant app with notifications allowed. Each account has its own settings, and can pick any device of the home.

The “Watched” button in the notification checks off the episode or movie, then becomes “Undo”. A notification shows three buttons at most. The button works for seven days, while the app is running.

Popcorn Ciné uses the Home Assistant API only to list these devices, send the notifications and receive their buttons, and for the dashboard card.

## Dashboard card

In Profile, Settings, “Dashboard card”, turn on “Show my next episodes”. Reload Home Assistant, edit your dashboard, add a card and search for “Popcorn”. The card shows the episodes to watch and the upcoming ones; its editor lets you choose the title, what it shows and how many shows. Touching it opens the app.

It is off by default: your episodes go into a sensor, `sensor.popcorn_cine_` followed by your first name, which every account on your Home Assistant can see. Each person who turns it on gets a sensor, and the card shows the episodes of whoever is signed in. You can also use the sensor in your own cards and automations: its state is the number of shows with an episode to watch, and the lists are in its `to_watch` and `upcoming` attributes.

The app adds the card to your dashboard resources by itself, and removes it when nobody uses it anymore. Turn the card off before uninstalling the app. If your resources are managed in YAML, use a Markdown card instead:

```yaml
type: markdown
content: |
  {% for x in state_attr('sensor.popcorn_cine_NAME', 'to_watch') or [] %}
  **{{ x.title }}** S{{ x.season }} E{{ x.episode }}: {{ x.name }}
  {% endfor %}
```

## Assistant (optional)

The assistant needs an OpenAI-compatible AI service with a model that supports tool calling. In the Configuration tab, enter its address, the model and, if needed, the key, then restart the app. Your questions and the relevant tracking data are sent to that service. With Ollama, they stay at home.

## Connecting an external AI

In Profile, Settings, “Connect an AI”, create your address. It works on your home network. claude.ai and ChatGPT need an https address reachable from the internet, which you have to publish yourself.

## Syncing with an online version

If you also host Popcorn Ciné online, create an address there (Profile, Settings, Sync), then paste it in the same place here. Both then share the same tracking. Your online friends also appear in Community, for your account only: they are read from the online app each time and not stored here. First name is not synced.

## Network and security

- The app can only be opened through Home Assistant, with its accounts.
- Port 8377 only answers addresses that contain a secret code created in the app. Don’t expose it to the internet unless you need to. You can turn it off in the Configuration tab if you use neither a player nor an external AI.

## Backup

Everything is in the Home Assistant backup. The app stops for a few seconds while it runs.

## Credits

This product uses the TMDB API but is not endorsed or certified by TMDB. Streaming availability: JustWatch. Manrope font: SIL Open Font License.

---

## En français

### Démarrer

1. Installe l’application, démarre-la, puis active « Afficher dans la barre latérale ».
2. Ouvre Popcorn Ciné et suis les étapes pour obtenir une clé TMDB gratuite. Une seule clé sert à toute la maison.
3. Ajoute tes titres depuis « Découvrir », ou importe ton suivi depuis TV Time, Suite TV ou Popcorn Ciné avec « Importer tes données » dans Profil, Réglages.

Chaque compte Home Assistant a son propre suivi.

### Lecteurs vidéo

Dans Profil, Réglages, « Connecter un lecteur », crée ton adresse et colle-la dans Plex (Plex Pass nécessaire), Jellyfin, Emby (Premiere nécessaire) ou Tautulli. Le lecteur doit pouvoir joindre Home Assistant sur le port 8377.

### Séance : demander, suivre, regarder (facultatif)

Séance est éteinte au départ. Un administrateur de Home Assistant l’active dans Profil, Réglages, « Activer Séance », puis l’appli te guide :

1. **Téléchargements (nécessaire) :** adresse et clé API de Seerr, Radarr et Sonarr. Chaque service est vérifié aussitôt. Seerr doit déjà être relié à ton Radarr et à ton Sonarr.
2. **Serveur vidéo :** Plex, Jellyfin ou Emby. Il sert seulement à lancer un titre sur la télé.
3. **Télé :** un lecteur que Home Assistant connaît déjà. Avec Plex, choisis ton Android TV (intégration Android Debug Bridge) si tu en as une : l’appli ouvre Plex toute seule. Un lecteur de l’intégration Plex marche seulement quand Plex est ouvert sur la télé. Avec Jellyfin, choisis un lecteur de l’intégration Jellyfin ; ce n’est pas encore essayé sur une vraie télé, tes retours sont bienvenus. Lancer un titre avec Emby n’est pas possible.
4. **Qui et quelle qualité :** toute la maison ou seulement les administrateurs, et la qualité utilisée pour les demandes.

Utilise des adresses que Home Assistant peut joindre, comme `http://192.168.1.20:7878`, pas `localhost`.

Séance, à droite de la barre du bas ou dans le menu de côté, ouvre ses propres pages : En cours, Demandes, NAS (tout ce que Radarr et Sonarr possèdent), Espace et Réglages. Ciné, au même endroit, te ramène. Sur téléphone, ton profil est alors en haut à droite. Dans les listes, glisse à droite pour marquer comme vu, et à gauche pour enlever. Une confirmation est toujours demandée. Supprimer des fichiers, annuler un téléchargement et retirer une demande sont réservés aux administrateurs.

« Choisir la version », sur un film, une saison ou un épisode déjà demandé, liste ce que Radarr ou Sonarr trouve et te laisse choisir. La note sur 10 compare la qualité de l’image à la taille et à ta langue préférée ; c’est une estimation d’après le nom et la taille du fichier. Si rien ne s’affiche, vérifie que Radarr et Sonarr ont des sites de recherche, ajoutés à la main ou avec Prowlarr. L’appli elle-même n’a pas besoin de Prowlarr.

Popcorn Ciné ne cherche et ne télécharge rien elle-même : elle transmet tes demandes à tes propres services, et tu es responsable de l’usage que tu en fais. Tes adresses et tes clés sont gardées dans les données de l’appli, donc aussi dans tes sauvegardes Home Assistant. Les adresses ne sont montrées qu’aux administrateurs, et les clés ne sont plus jamais affichées.

### Notifications sur le téléphone

Dans Profil, Réglages, « Gérer les notifications », active « Me prévenir des sorties », puis choisis les appareils, ce que tu reçois (nouveaux épisodes, sorties de films, films qui arrivent sur tes plateformes, personnes suivies, rappel la veille) et l’heure. Tu reçois une notification par jour au plus, et rien les jours sans sortie. Les appareils proposés sont ceux qui ont l’application Home Assistant avec les notifications autorisées. Chaque compte a ses réglages et peut choisir n’importe quel appareil de la maison.

Le bouton « Vu » de la notification coche l’épisode ou le film, puis devient « Annuler ». Une notification montre trois boutons au plus. Le bouton fonctionne pendant sept jours, tant que l’application est en marche.

Popcorn Ciné utilise l’API de Home Assistant seulement pour lister ces appareils, envoyer les notifications et recevoir leurs boutons, et pour la carte du tableau de bord.

### Carte pour le tableau de bord

Dans Profil, Réglages, « Carte pour le tableau de bord », active « Montrer mes prochains épisodes ». Recharge Home Assistant, modifie ton tableau de bord, ajoute une carte et cherche « Popcorn ». La carte montre les épisodes à voir et à venir ; son éditeur permet de choisir le titre, ce qu’elle montre et le nombre de séries. La toucher ouvre l’appli.

Elle est coupée au départ : tes épisodes sont placés dans un capteur, `sensor.popcorn_cine_` suivi de ton prénom, que tous les comptes de ton Home Assistant peuvent voir. Chaque personne qui l’active a son capteur, et la carte montre les épisodes de la personne connectée. Tu peux aussi utiliser ce capteur dans tes propres cartes et automatisations : son état est le nombre de séries avec un épisode à voir, et les listes sont dans ses attributs `to_watch` et `upcoming`.

L’application ajoute elle-même la carte aux ressources de tes tableaux de bord, et l’enlève quand plus personne ne s’en sert. Coupe la carte avant de désinstaller l’application. Si tes ressources sont gérées en YAML, utilise plutôt une carte Markdown :

```yaml
type: markdown
content: |
  {% for x in state_attr('sensor.popcorn_cine_NAME', 'to_watch') or [] %}
  **{{ x.title }}** S{{ x.season }} E{{ x.episode }}: {{ x.name }}
  {% endfor %}
```

### Assistant (facultatif)

L’assistant a besoin d’un service d’IA compatible avec OpenAI, dont le modèle sait utiliser des outils. Dans l’onglet Configuration, indique son adresse, le modèle et, si besoin, la clé, puis redémarre l’application. Tes questions et les données utiles de ton suivi sont envoyées à ce service. Avec Ollama, elles restent chez toi.

### Connecter une IA extérieure

Dans Profil, Réglages, « Connecter une IA », crée ton adresse. Elle fonctionne sur le réseau de la maison. claude.ai et ChatGPT ont besoin d’une adresse https accessible depuis Internet, que tu dois publier toi-même.

### Synchroniser avec une version en ligne

Si tu utilises aussi Popcorn Ciné en ligne, crée une adresse dans cette version (Profil, Réglages, Synchroniser), puis colle-la au même endroit ici. Les deux gardent alors le même suivi. Tes amis en ligne apparaissent aussi dans la Communauté, pour ton compte seulement : ils sont lus à chaque fois dans l’appli en ligne et ne sont pas enregistrés ici. Le prénom n’est pas synchronisé.

### Réseau et sécurité

- L’appli n’est accessible que par Home Assistant, avec ses comptes.
- Le port 8377 répond seulement aux adresses qui contiennent un code secret créé dans l’appli. Ne le publie pas sur Internet sans en avoir besoin. Tu peux le couper dans l’onglet Configuration si tu n’utilises ni lecteur ni IA extérieure.

### Sauvegarde

Tout est dans la sauvegarde de Home Assistant. L’application s’arrête quelques secondes pendant la sauvegarde.

### Crédits

This product uses the TMDB API but is not endorsed or certified by TMDB. Offres de visionnage : JustWatch. Police Manrope : SIL Open Font License.
