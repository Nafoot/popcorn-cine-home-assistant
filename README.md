<p align="center"><img src="images/banner.jpg" alt="Popcorn Ciné: track what you watch, request what you’re missing" width="100%"></p>

# Popcorn Ciné for Home Assistant

Track the movies and TV shows you watch and, if you like, request the ones you’re missing. Right from Home Assistant.

[![Add this repository to your Home Assistant](https://my.home-assistant.io/badges/supervisor_add_addon_repository.svg)](https://my.home-assistant.io/redirect/supervisor_add_addon_repository/?repository_url=https%3A%2F%2Fgithub.com%2FNafoot%2Fpopcorn-cine-home-assistant)

[En français](#en-français) · [Documentation](popcorn_cine/DOCS.md) · [What’s new](popcorn_cine/CHANGELOG.md)

## Track with Ciné

- **Know what to watch next:** next episode of every show, calendar of upcoming releases, day streak.
- **Check off automatically:** Plex, Jellyfin, Emby or Tautulli tell the app what you finished.
- **Get releases on your phone:** one daily notification through the Home Assistant app, with the time and content you choose.
- **Discover:** swipe through suggestions, browse by service, genre or country, follow actors and directors.
- **Remember:** ratings, lists, history, statistics and badges.
- **For the whole home:** each Home Assistant account has its own tracking, and can choose what others see.
- **Optional AI:** an assistant with the AI service of your choice, or your own AI connected to your tracking.

![Shows waiting to be watched](images/shows.png)

<p align="center"><img src="images/phone-shows.png" width="30%" alt="Shows to watch on a phone"> <img src="images/phone-discover.jpg" width="30%" alt="Discover on a phone"> <img src="images/phone-show.png" width="30%" alt="Episodes of a show on a phone"></p>

## Request with Séance

New in 2.0, optional and off by default. Séance connects the app to the services you already run at home: Seerr, Radarr and Sonarr, and Plex if you want to start a title on your TV.

- **See what you have:** every title shows whether it is in your library, on its way or missing.
- **Request:** a movie or the seasons you want, in the quality you choose.
- **Follow:** downloads with the time left, latest arrivals, requests waiting for approval.
- **Watch on TV:** start a movie or an episode on your TV from its page.
- **Make room:** free space, biggest titles, titles you have already watched. Deleting always asks first, and is for administrators only.

![Séance: downloads and latest arrivals](images/seance.jpg)

<p align="center"><img src="images/phone-seance.jpg" width="30%" alt="Downloads and latest arrivals on a phone"> <img src="images/phone-movie.jpg" width="30%" alt="A movie in the library, with a Watch button"> <img src="images/phone-storage.jpg" width="30%" alt="Free space and biggest titles"></p>

Titles and pictures in these screenshots are made up.

## Private

Everything stays on your Home Assistant and in its backups. The keys of your services stay on the server: once saved, they are never shown again. English (US) and French: the language follows your browser and can be changed in Settings.

## Install

You need Home Assistant OS on an amd64 or aarch64 device, and a free [TMDB](https://www.themoviedb.org) key, which the app helps you get.

1. Click the button above, or go to Settings, Apps, Install app, ⋮ menu, Repositories, and add `https://github.com/Nafoot/popcorn-cine-home-assistant`.
2. Install “Popcorn Ciné”, start it and turn on “Show in sidebar”.
3. Open it and follow the steps.
4. To add Séance, go to Profile, Settings, “Turn on Séance”.

The [documentation](popcorn_cine/DOCS.md) explains media players, Séance, the AI assistant and backups. The app is still experimental: please report problems in [Issues](https://github.com/Nafoot/popcorn-cine-home-assistant/issues).

## Support

Popcorn Ciné is free and stays free for everyone. If you enjoy it, you can buy me a coffee:

[![Buy me a coffee](images/coffee.svg)](https://buymeacoffee.com/nafoot)

## En français

Suis tes films et tes séries depuis Home Assistant : épisodes à voir, sorties à venir, découverte, listes, notes et statistiques, avec coche automatique depuis Plex, Jellyfin, Emby ou Tautulli.

Nouveau dans la version 2.0, **Séance** est facultative et éteinte au départ. Reliée à Seerr, Radarr et Sonarr, elle montre ce que tu as déjà, demande un film ou une saison, suit les téléchargements, lance un titre sur la télé avec Plex et aide à faire de la place.

Clique sur le bouton ci-dessus, installe « Popcorn Ciné », puis laisse-toi guider. L’appli s’affiche en français si ton navigateur est en français. La [documentation](popcorn_cine/DOCS.md#en-français) est aussi en français.

Popcorn Ciné est gratuite et le restera. Si elle te plaît, tu peux [m’offrir un café](https://buymeacoffee.com/nafoot).

## Development

`popcorn_cine/app/server.mjs` serves the app. `popcorn_cine/app/src/` holds the French sources, the only ones to edit. `node outils/anglais.mjs` rebuilds the English version in `popcorn_cine/app/en/` from `outils/en.txt`, and stops if a sentence is not translated (it needs [acorn](https://www.npmjs.com/package/acorn)). There is no other build step and no runtime dependency. Tests: `node tests/run.mjs`, `node tests/seance.mjs`, `node tests/telephone.mjs`, `node tests/carte.mjs`, `node tests/synchro.mjs` and `node tests/amis.mjs` (Node.js 24 and Playwright).

## Credits and license

This product uses the TMDB API but is not endorsed or certified by TMDB. Streaming availability comes from JustWatch. The Manrope font is under the SIL Open Font License. Popcorn Ciné is not affiliated with Plex, Jellyfin, Emby, Tautulli, Seerr, Radarr, Sonarr or Suite TV.

The code is under the [MIT license](LICENSE). The TMDB logo belongs to TMDB.
