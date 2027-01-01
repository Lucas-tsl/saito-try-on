![Saito Try-On](.wordpress-org/assets/banner-1544x500.png)

# Saito Try-On

Plugin WordPress / WooCommerce de la famille Saito : essayage du maquillage sur son propre visage, à la caméra ou sur une photo, puis ajout au panier. Tout le calcul se fait dans le navigateur, aucune image n'est envoyée.

- Lèvres, yeux et teint, plusieurs produits à la fois, avec la photo du produit à côté de son nom.
- Couleur par variation, reprise de [Saito Swatches](https://github.com/Lucas-tsl/saito-swatches) quand elle existe.
- Anglais, français, espagnol, japonais et chinois simplifié.

Réglages : **Saito → Essayage** et onglet **Saito Try-On** de chaque produit. Détails dans [readme.txt](readme.txt).

📖 **Documentation : [lucas-troteseil.fr/saito/saito-try-on](https://lucas-troteseil.fr/saito/saito-try-on)**

## Développement

```
composer install && vendor/bin/phpcs      # WordPress Coding Standards
for t in tests/test-*.php; do php "$t"; done
npm install && npm run lint                 # ESLint + Stylelint
./scripts/build-wporg-release.sh            # zip WordPress.org dans build/
```

Après un changement de texte : `wp i18n make-pot . languages/saito-try-on.pot`, compléter les `.po`, puis `wp i18n make-mo languages`. `tests/test-translations.php` signale les textes sans traduction. Le menu commun est écrit en français : `en_US.po` ne sert qu'à le traduire en anglais.

Le menu « Saito » commun vient de [saito-hub](https://github.com/Lucas-tsl/saito-hub) (`includes/saito-hub/`, ne pas modifier ici).

## Publier sur WordPress.org

Même fonctionnement que les autres plugins Saito : une release GitHub `v<version>` publiée depuis `main` attend l'accord dans l'environnement `wordpress-org` (relecteur obligatoire, secret `SVN_PASSWORD`), puis part dans le SVN. Tant que le plugin n'a pas de dépôt SVN, rien n'est envoyé.

## Licence

GPLv3 ou ultérieure : MediaPipe Face Mesh est sous Apache 2.0, compatible avec la GPLv3 mais pas avec la GPLv2.
