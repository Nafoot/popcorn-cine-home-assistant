> **Branche d’essai.** Elle s’installe à côté de Popcorn Ciné, sous le nom « Popcorn Ciné (test) », avec ses propres données. Elle ajoute Séance, une partie facultative : demander un titre, suivre son arrivée, le lancer sur la télé. Ce n’est pas la version publiée.

# Popcorn Ciné for Home Assistant

Track the movies and TV shows you watch, right from Home Assistant.

[![Add this repository to your Home Assistant](https://my.home-assistant.io/badges/supervisor_add_addon_repository.svg)](https://my.home-assistant.io/redirect/supervisor_add_addon_repository/?repository_url=https%3A%2F%2Fgithub.com%2FNafoot%2Fpopcorn-cine-home-assistant)

![Shows waiting to be watched](images/shows.png)

- **Know what to watch next:** next episode of every show, upcoming releases, day streak.
- **Check off automatically:** Plex, Jellyfin, Emby or Tautulli tell the app what you finished.
- **Get releases on your phone:** one daily notification through the Home Assistant app, with the time and content you choose.
- **Discover:** swipe through suggestions, browse by service, genre or country, follow actors and directors.
- **Remember:** ratings, lists, history, statistics and badges.
- **For the whole home:** each Home Assistant account has its own tracking, and can choose what others see.
- **Private:** everything stays on your Home Assistant and in its backups.
- **English (US) and French:** the language follows your browser and can be changed in Settings.

![Page of a show](images/show.png)

<img src="images/phone-shows.png" width="260" alt="Shows on a phone"> <img src="images/phone-show.png" width="260" alt="A show on a phone">

Titles and pictures in these screenshots are made up.

## Install

You need Home Assistant OS on an amd64 or aarch64 device, and a free [TMDB](https://www.themoviedb.org) key, which the app helps you get.

1. Click the button above, or go to Settings, Apps, Install app, ⋮ menu, Repositories, and add `https://github.com/Nafoot/popcorn-cine-home-assistant`.
2. Install “Popcorn Ciné”, start it and turn on “Show in sidebar”.
3. Open it and follow the steps.

The [documentation](popcorn_cine/DOCS.md) explains media players, the AI assistant and backups. The app is still experimental: please report problems in [Issues](https://github.com/Nafoot/popcorn-cine-home-assistant/issues).

## Support

Popcorn Ciné is free and stays free for everyone. If you enjoy it, you can buy me a coffee:

[![Buy me a coffee](images/coffee.svg)](https://buymeacoffee.com/nafoot)

## En français

Suis tes films et tes séries depuis Home Assistant : épisodes à voir, sorties à venir, découverte, listes, notes et statistiques, avec coche automatique depuis Plex, Jellyfin, Emby ou Tautulli. Clique sur le bouton ci-dessus, installe « Popcorn Ciné », puis laisse-toi guider. L’appli s’affiche en français si ton navigateur est en français. La [documentation](popcorn_cine/DOCS.md#en-français) est aussi en français.

Popcorn Ciné est gratuite et le restera. Si elle te plaît, tu peux [m’offrir un café](https://buymeacoffee.com/nafoot).

## Development

`popcorn_cine/app/server.mjs` serves the app. `popcorn_cine/app/src/` holds the French sources, the only ones to edit. `node outils/anglais.mjs` rebuilds the English version in `popcorn_cine/app/en/` from `outils/en.txt`, and stops if a sentence is not translated (it needs [acorn](https://www.npmjs.com/package/acorn)). There is no other build step and no runtime dependency. Tests: `node tests/run.mjs`, `node tests/telephone.mjs` and `node tests/synchro.mjs` (Node.js 24 and Playwright).

## Credits and license

This product uses the TMDB API but is not endorsed or certified by TMDB. Streaming availability comes from JustWatch. The Manrope font is under the SIL Open Font License. Popcorn Ciné is not affiliated with Plex, Jellyfin, Emby, Tautulli or Suite TV.

The code is under the [MIT license](LICENSE). The TMDB logo belongs to TMDB.
