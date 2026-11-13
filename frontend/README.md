# EduLink — Frontend React

SPA React 19 + Vite 8 + React Router 7 + Axios.

- Identité visuelle dans `src/styles/` (tokens officiels EduLink).
- Logo officiel : `public/images/edulink-logo.png`.
- API configurée via `VITE_API_URL` (voir `.env`).
- Authentification par cookies Sanctum (`withCredentials`, CSRF).

Démarrage :

```bash
npm install
npm run dev
```

Ouvrir **http://localhost:5173**.

Qualité :

```bash
npm run lint
npm run build
```

Documentation complète, comptes de démonstration et dépannage : voir le
[README principal](../README.md).
