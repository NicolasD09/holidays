# Mise en ligne

L'application est un ensemble de fichiers statiques servis par **Cloudflare Workers** (`wrangler.jsonc`), reliés à une base Supabase de production. Cloudflare reconstruit le site à chaque push sur `main`.

Toutes les étapes ci-dessous se font à la main, par toi.

## 0. Fusionner dans `main`

Cloudflare déploie la branche `main` : tant que les sprints 9 et 10 n'y sont pas, il n'y a rien à mettre en ligne.

- [ ] Vérifier que les contrôles GitHub sont verts sur les deux pull requests.
- [ ] Fusionner le sprint 9 (`sprint/09-mise-en-ligne`) dans `main`, puis le sprint 10 (`sprint/10-mise-en-ligne`).

## 1. La base de production

- [ ] Sur supabase.com, créer le projet `holidays-prod`.
- [ ] Authentication → activer **Anonymous sign-ins**.
- [ ] Dans le dépôt, te connecter à Supabase, puis relier le dépôt à la production. `link` te demande le **mot de passe de la base de `holidays-prod`** (celui choisi à la création du projet ; il se réinitialise dans Project Settings → Database) :
  ```bash
  npx supabase login
  npx supabase link --project-ref <ref-prod>
  npx supabase migration list --linked
  npx supabase db push
  ```
- [ ] **Relier de nouveau le dépôt au développement**, pour que le prochain `db push` ne touche pas la production :
  ```bash
  npx supabase link --project-ref ghjcfetegsdmyesxdrhb
  ```

Ne pas charger `seed.sql` en production.

## 2. Cloudflare

- [ ] Créer un compte Cloudflare.
- [ ] Workers & Pages → **Create application** → GitHub → choisir le dépôt. Nom : `holidays` (il doit correspondre à `wrangler.jsonc`).
- [ ] Branche de production : `main`. Commande de build : `npm run build`. Commande de déploiement : `npx wrangler deploy`.
- [ ] Settings → Build → **Build variables** : `VITE_SUPABASE_URL` et `VITE_SUPABASE_PUBLISHABLE_KEY`, toutes deux de `holidays-prod`. **Jamais** la clé `service_role`.
- [ ] **Désactiver** les builds des autres branches : ils utiliseraient les clés de production.
- [ ] Déployer. L'adresse est `holidays.<ton-compte>.workers.dev`.

Cloudflare déploie `main` même si les contrôles GitHub échouent : ne fusionner que lorsqu'ils sont verts.

## 3. Domaine (facultatif)

Le DNS du domaine doit être géré par Cloudflare. Ensuite : le Worker → Settings → **Domains & Routes** → ajouter un domaine personnalisé.

## 4. Vérifier, sur un vrai téléphone

- [ ] Ouvrir l'adresse, créer un sondage, envoyer le lien à un second téléphone.
- [ ] Rejoindre et voter : le score bouge sur le premier téléphone sans recharger.
- [ ] Recharger la page du récapitulatif : pas d'erreur.
- [ ] Vote à l'aveugle : avant d'avoir voté, aucun vote d'autrui n'est visible.
- [ ] « Ajouter à l'écran d'accueil » : l'icône et le nom sont corrects.
- [ ] Lighthouse mobile : accessibilité ≥ 95.

## Revenir en arrière

Tableau de bord Cloudflare → le Worker → **Deployments** → version précédente → **Rollback**. Cela ne revient pas sur les migrations de la base.

**Non vérifié :** les libellés des menus Cloudflare et Supabase cités dans ce guide (Workers & Pages, Build variables, Domains & Routes, Deployments, Rollback, Anonymous sign-ins…) n'ont pas été vérifiés sur de vrais comptes. S'ils diffèrent, ajuster ce guide au premier déploiement.
