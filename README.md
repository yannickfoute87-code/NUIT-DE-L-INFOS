# Namib — cockpit d’exploration

Prototype web d’assistance numérique pour une mission en conditions extrêmes. L’interface s’adapte aux écrans mobiles et de bureau.

## Démarrer en local

Prérequis : Node.js 20.19 ou plus récent et npm.

```powershell
npm install
npm run dev
```

Ouvrez l’adresse locale affichée par Vite, généralement <http://localhost:5173>.

Pour produire et prévisualiser la version compilée :

```powershell
npm run build
npm run preview
```

## Fonctions

- Carte interactive OpenStreetMap avec le camp, la zone de sécurité, un repère d’hélisurface de démonstration, l’explorateur et le rover QRX16.
- Géolocalisation navigateur, distance en ligne droite au camp et météo actuelle/prévisionnelle Open-Meteo.
- Alertes météo et de démonstration, recommandation selon les seuils physiologiques simulés, procédure d’urgence et signal sonore/vibrant.
- Check-list de cinq éléments : batterie de l’appareil, radio, eau, vivres et sécurité. La batterie est lue automatiquement si le navigateur le permet ; les autres contrôles sont confirmés manuellement.
- État simulé du rover : veille, accompagnement et retour au camp.
- Test de réaction et suivi de mouvement facultatif via le capteur de l’appareil, après action et autorisation de l’utilisateur.
- Tâches ponctuelles ou récurrentes, sauvegardées dans le navigateur.

## Données, réseau et limites

La météo du camp est chargée depuis Open-Meteo. Lorsqu’on demande la position GPS, l’application affiche d’abord un avis : si l’utilisateur continue, les coordonnées sont transmises à Open-Meteo pour la météo et la zone cartographiée est révélée à OpenStreetMap par les requêtes de tuiles. Le navigateur demande également l’autorisation GPS. Les mesures de santé et de mouvement restent locales.

Le service worker hors connexion est activé dans la version de production : lancez `npm run build`, puis `npm run preview`. Ouvrez l’application une première fois avec Internet pour mettre en cache son interface. Les tâches et dernières données météo sont conservées sur l’appareil. Les tuiles OpenStreetMap ne sont pas téléchargées pour un usage hors ligne.

Les mesures physiologiques, les alertes serpent, l’état/batterie du rover, l’équipement non détectable par le navigateur et la transmission au QG sont simulés ou vérifiés manuellement. Aucun capteur médical, rover, QG ou service de secours n’est connecté. Ce prototype ne doit pas servir à une décision de sécurité réelle.
