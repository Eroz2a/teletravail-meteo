# Outil Télétravail Météo — Design

Date : 2026-12-07 · Auteur : Axel (avec Claude)

## 1. Intention

Axel fait chaque jour Pessac ↔ La Teste-de-Buch (~50 km) en moto. Il veut un outil, ouvert en un tap sur son téléphone, qui lui dit **chaque jour s'il doit poser un jour de télétravail, et lequel**, pour éviter de rouler sous la grosse pluie ou dans le froid.

Règles de son entreprise :
- **2 jours de télétravail max par semaine** (lundi–vendredi).
- **Un jour se pose au moins 2 jours avant** (le lundi, on peut poser mercredi au plus tôt).

Axel pose ses jours **au fil de l'eau** (pas de planification hebdomadaire) et **ouvre l'outil lui-même** (pas de notification).

## 2. Objectifs / non-objectifs / anti-objectifs

**Objectifs**
- Répondre en un coup d'œil à : « Je pose un jour aujourd'hui ? Lequel ? »
- Croiser plusieurs modèles météo et afficher un indice de confiance.
- Respecter le budget de 2 jours/semaine et le préavis de 2 jours.
- Gratuit, sans serveur, sans maintenance.

**Non-objectifs (v1)**
- Notifications push.
- Jours fériés, congés, semaines atypiques.
- Synchronisation entre plusieurs appareils.
- Poser le télétravail dans l'outil RH de l'entreprise.

**Anti-objectifs** (échec même si ça « marche »)
- Un outil qui crie au loup : trop de jours rouges, Axel n'y croit plus.
- Lent à ouvrir ou qui demande plusieurs taps avant la réponse.
- Dépendre d'une clé d'API, d'un abonnement ou d'un scraping de site fragile.

## 3. Contraintes

- Plateforme : page web installable (PWA) sur l'écran d'accueil, Android ou iPhone.
- Hébergement : GitHub Pages (Axel a un compte GitHub).
- Pas de backend : les prévisions sont récupérées par le téléphone à l'ouverture.
- Données météo : API **Open-Meteo** (gratuite, sans clé, accessible depuis un navigateur), plusieurs modèles via le paramètre `models`.

## 4. Approches envisagées

| Approche | Avantages | Inconvénients |
|---|---|---|
| **A. PWA sur GitHub Pages** ✅ choisie | Gratuit, icône sur l'écran d'accueil, Android + iPhone, facile à faire évoluer | Compte GitHub requis ; jours posés stockés sur un seul téléphone |
| B. Page publiée depuis Claude | Aucune configuration | Connexion au compte Claude nécessaire, moins direct |
| C. Appli Android native + widget | Réponse visible sans ouvrir l'appli | Beaucoup plus de travail, Android seulement |

Écartées d'emblée : bot avec notification (nécessite un serveur, alors qu'Axel ouvre l'outil lui-même) ; scraping de sites météo (fragile).
**Choix d'Axel : A.**

## 5. Comportement attendu (décidé avec Axel)

### 5.1 Créneaux surveillés
- **Matin** : 7 h 30 – 8 h 30 (départ 7 h 40, arrivée 8 h 20-25).
- **Soir** : 16 h 45 – 18 h 00 (départ 17 h, arrivée 17 h 45-50).

Seule la météo de ces créneaux compte.

### 5.2 Critères (par ordre de priorité)
1. **Grosse pluie**, critère principal. **La pluie du matin pèse plus lourd que celle du soir** (arriver trempé et le rester toute la journée est pire que rentrer mouillé).
2. **Pluie + vent** : le vent seul ne compte pas. Des rafales fortes combinées à de la pluie font monter le jour d'un cran.
3. **Froid** : verglas possible le matin → presque aussi grave qu'une grosse pluie. Froid simplement désagréable → sert à départager.

### 5.3 Affichage
```
┌───────────────────────────┐
│ 👉 Pose JEUDI 10          │
│    pluie forte à 7h40     │
│    4/4 sources d'accord   │
├───────────────────────────┤
│ Mer 9   🟢 roule          │
│ Jeu 10  🔴 pose   [posé ✓]│
│ Ven 11  🟠 bof (froid 2°C)│
│ Budget semaine : 1/2      │
└───────────────────────────┘
```
- En haut : la recommandation du jour (« Pose X » / « Rien à poser aujourd'hui »), avec la raison et la confiance.
- Dessous : chaque jour ouvré à venir avec 🟢 roule / 🟠 bof / 🔴 pose.
- Un bouton « posé » par jour : Axel l'active quand il a posé le jour dans l'outil RH.
- Budget de la semaine affiché.

## 6. Choix de Claude (à valider par Axel)

### 6.1 Logique de recommandation
- Le préavis se compte en jours calendaires : un jour J peut être posé jusqu'à J−2. Axel ne pose que les jours ouvrés, donc pour chaque jour cible, son **dernier jour pour décider** est le dernier jour ouvré ≤ J−2. Exemples confirmés par Axel : **le vendredi, il peut poser le lundi**, et aussi le mardi. Le lundi, il peut poser le mercredi.
- Chaque jour, la décision importante porte sur les jours **dont c'est aujourd'hui le dernier moment pour décider** : J+2 du lundi au mercredi, lundi et mardi suivants le vendredi, rien d'obligatoire le jeudi. Les autres jours peuvent attendre : la prévision sera meilleure demain.
- **Recommander de poser un de ces jours si** : il est 🔴, le budget de sa semaine le permet, et le poser ne prive pas d'un jour **pire** déjà annoncé dans la même semaine alors qu'il ne reste qu'un jour de budget.
- Les autres jours sont affichés à titre indicatif. Axel peut quand même les marquer « posé » s'il le souhaite.
- **Horizon** : de J+2 jusqu'au 4ᵉ jour ouvré à venir, en sautant les week-ends. Ça couvre la semaine suivante (le jeudi et le vendredi, on voit lundi et mardi). Le budget est compté par semaine calendaire.

### 6.2 Score météo (seuils provisoires, à calibrer sur de vrais jours)
Par modèle et par jour :
- Pluie matin = cumul sur le créneau du matin ; pluie soir = cumul sur le créneau du soir.
- Pluie pondérée = pluie matin × 1,0 + pluie soir × 0,6.
- Pluie pondérée ≥ 3 mm → 🔴 ; ≥ 1 mm → 🟠 ; sinon 🟢.
- Pluie ≥ 0,5 mm sur un créneau **et** rafales ≥ 50 km/h sur ce créneau → +1 niveau.
- Température mini du créneau du matin < 3 °C → au moins 🟠, et 🔴 si < 1 °C (risque de verglas).
- Température 3–6 °C le matin → ne change pas le niveau, sert à départager deux jours de même niveau.

Synthèse multi-modèles :
- Niveau retenu = niveau majoritaire (en cas d'égalité, le plus pessimiste).
- Confiance = nombre de modèles d'accord avec ce niveau (« 3/4 sources d'accord »).

Tous les seuils sont regroupés dans un seul objet de configuration en haut du code, pour pouvoir les ajuster facilement.

### 6.3 Données
- Modèles Open-Meteo : `meteofrance_seamless` (AROME/ARPEGE), `ecmwf_ifs025`, `gfs_seamless`, `icon_seamless`.
- Variables horaires : `precipitation`, `temperature_2m`, `wind_gusts_10m`. Fuseau `Europe/Paris`.
- Points : Pessac (~44.806, -0.631), mi-parcours vers Marcheprime (~44.69, -0.86), La Teste-de-Buch (~44.630, -1.145). On retient le pire des trois points pour chaque créneau.
- Un seul appel API par point, tous modèles inclus.

### 6.4 Technique
- HTML/CSS/JS vanilla, sans framework ni étape de build.
- `manifest.json` + service worker pour l'installation sur l'écran d'accueil.
- Jours posés stockés dans `localStorage`.
- Si le réseau est absent : afficher les dernières données en cache avec leur heure (« prévisions de 6 h 12 »).
- La logique de score et de recommandation est un module JS pur, sans DOM, testé avec `node --test`.

## 7. Laissé au développeur
- Design visuel précis (couleurs, typo), en restant lisible d'un coup d'œil.
- Gestion d'erreur quand un modèle ne renvoie pas de données (l'exclure et ajuster la confiance).
- Détail de l'interaction pour enlever un « posé » ajouté par erreur.
- Structure exacte du dépôt.
