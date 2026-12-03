# Namib — cockpit explorateur

Prototype local d'assistance numérique pour une mission d'exploration en milieu extrême.

## Prérequis

- Node.js 20.19 ou plus récent
- npm

## Démarrer en local

Dans un terminal ouvert à la racine du projet :

```powershell
npm install
npm run dev
```

Ouvrir ensuite l'adresse affichée par Vite, généralement <http://localhost:5173>.

Pour créer et tester la version de production :

```powershell
npm run build
npm run preview
```

## Prototype

Le cockpit propose une vue mission, des check-lists interactives sauvegardées dans le navigateur, une liste de matériel, un panneau de vigilance et une alerte d'urgence de démonstration. La géolocalisation demande l'autorisation du navigateur.

Les valeurs météo, physiologiques, de matériel et de position par défaut sont fictives. Ce prototype ne mesure pas l'état de santé, ne contacte pas les secours et ne doit pas servir à prendre une décision de sécurité réelle.
