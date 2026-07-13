# Agent WhatsApp propulsé par Claude

Un serveur Node.js qui reçoit les messages WhatsApp via l'API Meta Cloud, les envoie à Claude (Anthropic), et renvoie la réponse à l'utilisateur.

## 1. Installation

```bash
npm install
cp .env.example .env
```

Puis remplis `.env` avec tes propres clés (voir section 2 et 3 ci-dessous).

## 2. Récupérer les identifiants Meta / WhatsApp

1. Va sur [developers.facebook.com](https://developers.facebook.com) → **Mes apps** → **Créer une app** → type **Entreprise**.
2. Ajoute le produit **WhatsApp** à ton app.
3. Dans l'onglet **API Setup**, note :
   - `WHATSAPP_PHONE_NUMBER_ID` (ID du numéro de test fourni par Meta)
   - `WHATSAPP_TOKEN` (token temporaire, valide 24h — pour un token permanent, crée un utilisateur système dans Business Settings)
4. Choisis toi-même un `WHATSAPP_VERIFY_TOKEN` (n'importe quelle chaîne secrète, ex: `mon-token-secret-2026`).

## 3. Récupérer ta clé Anthropic

Va sur [console.anthropic.com](https://console.anthropic.com) → **API Keys** → crée une clé, et mets-la dans `ANTHROPIC_API_KEY`.

## 4. Tester en local avec ngrok

Meta exige une URL HTTPS publique pour le webhook. En local, utilise [ngrok](https://ngrok.com) :

```bash
npm start
# dans un autre terminal :
ngrok http 3000
```

Ngrok te donne une URL du type `https://xxxx.ngrok-free.app`.

## 5. Configurer le webhook sur Meta

Dans ton app Meta → **WhatsApp** → **Configuration** :
- **Callback URL** : `https://xxxx.ngrok-free.app/webhook`
- **Verify token** : la même valeur que `WHATSAPP_VERIFY_TOKEN` dans ton `.env`
- Clique **Verify and Save**
- Abonne-toi au champ **messages** dans la liste des webhooks

## 6. Tester

Envoie un message WhatsApp au numéro de test fourni par Meta (visible dans **API Setup**). Ton serveur devrait recevoir le message, appeler Claude, et répondre automatiquement.

## 7. Déploiement en production (gratuit et simple)

Recommandé : **Render.com** (plan gratuit) ou **Railway.app**.

Sur Render :
1. Pousse ce code sur un repo GitHub.
2. Sur Render → **New Web Service** → connecte ton repo.
3. Build command : `npm install`
4. Start command : `npm start`
5. Ajoute toutes les variables de `.env` dans l'onglet **Environment**.
6. Une fois déployé, remplace l'URL ngrok par l'URL Render dans la config webhook Meta.

## Limites de cette version

- **Mémoire de conversation en RAM** : elle se réinitialise si le serveur redémarre. Pour la prod, connecter une base de données (Redis, Postgres, etc.).
- **Texte uniquement** : les images, audios, documents ne sont pas encore gérés.
- **Numéro de test Meta** : limité à 5 destinataires enregistrés tant que tu n'as pas fait vérifier ton app par Meta pour un usage en production réel.

## Structure du projet

```
whatsapp-agent/
├── server.js        # Serveur Express (webhook + logique Claude)
├── package.json
├── .env.example      # Modèle des variables d'environnement
└── README.md
```
