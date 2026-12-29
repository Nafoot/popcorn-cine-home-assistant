# Popcorn Ciné

[En français](#en-français)

## Getting started

1. Install the app, start it, then turn on “Show in sidebar”.
2. Open Popcorn Ciné and follow the steps to get a free TMDB key. One key serves the whole home.
3. Add titles from “Discover”, or import your tracking from TV Time, Suite TV or Popcorn Ciné with “Import your data” in Profile, Settings.

Each Home Assistant account has its own tracking. The language follows your browser; you can change it in Profile, Settings. English shows titles, release dates and streaming services for the United States.

## Media players

In Profile, Settings, “Connect a player”, create your address and paste it into Plex (Plex Pass required), Jellyfin, Emby (Premiere required) or Tautulli. The player must be able to reach Home Assistant on port 8377.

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
