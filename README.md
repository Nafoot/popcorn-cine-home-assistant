# Popcorn Ciné pour Home Assistant

Dépôt d’applications Home Assistant. Version de test.

## Installer

Dans Home Assistant : Paramètres, Applications, boutique, menu ⋮, Dépôts. Colle l’adresse de ce dépôt, puis installe « Popcorn Ciné ». Il faut Home Assistant OS, sur un appareil amd64 ou aarch64.

La [documentation](popcorn_cine/DOCS.md) explique la suite.

## Développer

`popcorn_cine/app/server.mjs` sert l’appli, `popcorn_cine/app/src/` contient l’appli elle-même. Il n’y a ni compilation ni dépendance. Tests : `node tests/run.mjs` et `node tests/synchro.mjs` (Node.js 24 et Playwright).
