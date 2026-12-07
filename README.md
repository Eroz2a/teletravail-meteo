# Télétravail Météo

PWA en JavaScript pur (sans dépendance, sans clé d'API, sans serveur) qui recommande les jours de télétravail à poser selon les prévisions météo du trajet moto. Prévisions Open-Meteo, budget de 2 jours par semaine (lun–ven).

## Déployer sur GitHub Pages

1. Pousser le dépôt sur GitHub.
2. Settings → Pages → Deploy from branch → branche `main` / dossier `/ (root)`.
3. L'app est servie sur `https://eroz2a.github.io/teletravail-meteo/` (sous-dossier : tous les chemins sont relatifs).

## Installer sur le téléphone

- Android : Chrome → menu ⋮ → « Ajouter à l'écran d'accueil ».
- iPhone : Safari → Partager → « Sur l'écran d'accueil ».

## Régler les seuils

Tous les seuils (modèles, points, budget `maxPerWeek`, etc.) sont dans `js/config.js`, et nulle part ailleurs.

Après chaque modification, incrémenter `CACHE_VERSION` dans `sw.js` avant de redéployer, sinon le téléphone garde l'ancienne version en cache.

## Tests

```
npm test
```

## À vérifier au premier lancement

- Les jours affichés sont corrects (semaine lundi–vendredi, dates de Paris).
- Le bouton « posé » met à jour le budget de la semaine.
- Mode hors ligne (mode avion) : l'app s'ouvre et affiche l'heure des dernières prévisions.
