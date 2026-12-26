# Atelier des Potions

Éditeur de cartes de cocktails façon potions de jeu de rôle. Chaque carte mesure 10 × 12 cm, avec un recto (image, nom, effet) et un verso (ingrédients, préparation, jet de sauvegarde).

Le site est entièrement statique : pas de serveur, pas de compte. Tout est enregistré dans le navigateur.

## Mettre le site en ligne avec GitHub Pages

1. Crée un dépôt sur GitHub (par exemple `atelier-des-potions`).
2. Envoie tout le contenu de ce dossier à la racine du dépôt (`index.html` doit être à la racine).
3. Dans le dépôt : **Settings › Pages › Build and deployment**, choisis **Deploy from a branch**, branche `main`, dossier `/ (root)`, puis **Save**.
4. Au bout d'une minute, le site est disponible sur `https://<ton-pseudo>.github.io/<nom-du-depot>/`.

Le fichier `.nojekyll` évite que GitHub transforme les fichiers.

## Tester sur ton ordinateur

Ouvre un terminal dans ce dossier et lance un petit serveur, par exemple :

```
python3 -m http.server 8000
```

Puis va sur http://localhost:8000. Ouvrir directement `index.html` en double-cliquant marche pour l'édition, mais certains navigateurs bloquent alors les polices dans les exports PNG et PDF.

## Fonctions

- Aperçu en direct du recto et du verso, au format réel 10 × 12 cm.
- Champs : rareté, nom, description (toujours sur une ligne, la police se réduit si besoin), effet, jet de sauvegarde, mention en haut, badge « Sans alcool ».
- Ingrédients avec icône de doseur (grand côté, petit côté, × 1 à 4, compléter, trait, garniture, texte libre) ou dose écrite en cl (jusqu'à 99 cl) et étapes de préparation, réordonnables.
- Quatre modèles (Grimoire, Apothicaire, Tarot, Épuré), huit palettes et toutes les couleurs modifiables, six polices de titre, tailles réglables, ornements, grain de bois.
- Illustration de potion générée : quatre récipients, quatre décors, couleurs du liquide, glaçons, bulles, bougie, fleur, tranche de fruit.
- Photo personnelle : import (bouton, glisser-déposer ou coller), déplacement à la souris ou au doigt, zoom à la molette ou en pinçant, rotation, miroir, filtres, luminosité.
- Bibliothèque de cartes : créer, dupliquer, chercher, supprimer, et ranger les cartes dans l'ordre voulu (glisser avec la poignée ou flèches ↑ ↓).
- Planche d'impression : choisir les cartes et leurs quantités, puis générer un PDF A4 avec 4 cartes par feuille. Modes recto-verso (versos en miroir pour l'impression recto-verso bord long), rectos seuls, versos seuls, ou recto et verso côte à côte. Traits de coupe et espacement réglables.
- Exports : PNG 300 dpi du recto, du verso ou des deux côte à côte, et PDF A4 d'une seule carte.
- Sauvegarde automatique dans le navigateur (photos comprises), export et import d'un fichier de sauvegarde `.json` pour changer d'appareil.

## Sur téléphone

- La barre en bas de l'écran donne accès à « Mes cartes », à la « Planche d'impression » et à « Télécharger » (sauvegarde et import de tes cartes).
- L'aperçu reste épinglé en haut de l'écran pendant que tu modifies la carte. Le bouton « Agrandir » l'affiche en grand avec les boutons d'export et de planche, et « Réduire et épingler » le remet en haut.
- Pour placer une photo : glisse-la avec un doigt, pince pour zoomer.
- Sur iPhone, les PNG et PDF s'ouvrent dans un aperçu : touche le bouton de partage pour les enregistrer dans Fichiers ou Photos.
- Tu peux ajouter le site à ton écran d'accueil (Partager › Sur l'écran d'accueil sur iPhone, menu › Ajouter à l'écran d'accueil sur Android) : il s'ouvre alors comme une application.
- Les cartes sont enregistrées dans le navigateur de chaque appareil. Pour passer du téléphone à l'ordinateur, utilise Télécharger › Exporter puis Importer.

## Conseils d'impression

- Imprime le PDF à **100 %** ou **taille réelle**, jamais « ajuster à la page », sinon les cartes ne feront plus 10 × 12 cm.
- En recto-verso, choisis « retourner sur le bord long ». Fais d'abord un essai sur une feuille pour vérifier l'alignement.
- Un papier épais (200 à 300 g/m²) donne des cartes bien rigides.

## Fichiers

- `index.html` : la page.
- `sw.js` : service worker. Il charge toujours la dernière version du site (le cache ne sert que hors connexion), et l'appli se recharge seule quand une nouvelle version est publiée.
- `css/` : styles de l'interface (`style.css`), des cartes (`card.css`) et des polices (`fonts.css`).
- `js/data.js` : palettes, modèles, effets et jets au hasard. C'est le bon endroit pour ajouter une palette ou des effets.
- `js/card.js` : dessin des cartes et de l'illustration.
- `js/app.js` : éditeur, sauvegarde, planche et exports.
- `fonts/` : polices libres (SIL Open Font License).
- `vendor/` : [html-to-image](https://github.com/bubkoo/html-to-image) (MIT) pour les images et [jsPDF](https://github.com/parallax/jsPDF) (MIT) pour les PDF.
