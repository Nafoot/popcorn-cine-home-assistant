# Popcorn Ciné

## Démarrer

1. Installe l’application, démarre-la, puis active « Afficher dans la barre latérale ».
2. Ouvre Popcorn Ciné et suis les étapes pour obtenir une clé TMDB gratuite. Une seule clé sert à toute la maison.
3. Ajoute tes titres depuis « Découvrir », ou restaure une sauvegarde depuis Profil, Réglages.

Chaque compte Home Assistant a son propre suivi.

## Lecteurs vidéo

Dans Profil, Réglages, « Connecter un lecteur », crée ton adresse et colle-la dans Plex (Plex Pass nécessaire), Jellyfin, Emby (Premiere nécessaire) ou Tautulli. Le lecteur doit pouvoir joindre Home Assistant sur le port 8377.

## Assistant (facultatif)

L’assistant a besoin d’un service d’IA compatible avec OpenAI, dont le modèle sait utiliser des outils. Dans l’onglet Configuration, indique son adresse, le modèle et, si besoin, la clé, puis redémarre l’application. Tes questions et les données utiles de ton suivi sont envoyées à ce service. Avec Ollama, elles restent chez toi.

## Connecter une IA extérieure

Dans Profil, Réglages, « Connecter une IA », crée ton adresse. Elle fonctionne sur le réseau de la maison. claude.ai et ChatGPT ont besoin d’une adresse https accessible depuis Internet, que tu dois publier toi-même.

## Synchroniser avec une version en ligne

Si tu utilises aussi Popcorn Ciné en ligne, crée une adresse dans cette version (Profil, Réglages, Synchroniser), puis colle-la au même endroit ici. Les deux gardent alors le même suivi. Les images de profil et le prénom ne sont pas synchronisés.

## Réseau et sécurité

- L’appli n’est accessible que par Home Assistant, avec ses comptes.
- Le port 8377 répond seulement aux adresses qui contiennent un code secret créé dans l’appli. Ne le publie pas sur Internet sans en avoir besoin. Tu peux le couper dans l’onglet Configuration si tu n’utilises ni lecteur ni IA extérieure.

## Sauvegarde

Tout est dans la sauvegarde de Home Assistant. L’application s’arrête quelques secondes pendant la sauvegarde.

## Crédits

This product uses the TMDB API but is not endorsed or certified by TMDB. Offres de visionnage : JustWatch. Police Manrope : SIL Open Font License.
