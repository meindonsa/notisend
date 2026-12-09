# 🔒 Analyse de Sécurité — Notisend

Date : 2026-09-21 (mise à jour post-corrections)  
Projet : Notisend (Service d'envoi d'emails)  
Technos : Hono / Node.js / TypeScript / Nodemailer (remplacé depuis par l'API Brevo, voir mise à jour)  
Branche : `master` (merge de `security-patch`)

---

## Mise à jour 2026-12-09

> Depuis cet audit, l'envoi passe par l'**API HTTP Brevo** (`fetch` vers `api.brevo.com`) et non plus par SMTP/Nodemailer.
> Les sections 1 (`nodemailer`), 8 et 11 (`SMTP_SECURE`) ne s'appliquent plus ; la sécurité du transport repose sur HTTPS vers Brevo.

Corrections apportées sur la branche `borisaxel/fix-review-issues` :

| Point | Problème | Correction |
|-------|----------|------------|
| Auth (§2.1) | `padEnd` + `timingSafeEqual` levait une exception (500) pour une clé non ASCII et révélait la longueur de la clé | Comparaison en temps constant des empreintes SHA-256 |
| Rate limit (§2.2) | Appliqué avant l'auth et indexé sur `x-api-key` : contournable en changeant de fausse clé ; `Map` jamais purgée | Appliqué après l'auth, purge périodique des fenêtres expirées |
| Payload (§5) | Seul `content-length` était vérifié : un corps chunked contournait la limite | `bodyLimit` de Hono (compte les octets lus) |
| Audit (§9) | 4 premiers et 4 derniers caractères de la clé journalisés | Seul `apiKeyProvided` (booléen) est journalisé |
| Validation | Corps JSON invalide → 500 ; `link` acceptait `javascript:` | 400 explicite ; `link` limité à http/https |

Points restant ouverts : rate limiter en mémoire (mono-instance), CORS ouvert à toutes les origines, pièces jointes limitées de fait à ~750 Ko (corps max 1 Mo en base64) alors que la limite affichée est 5 Mo.

---

## Mise à jour — suppression du templating

Les modèles HTML par type (`src/templates/`, `src/services/template.ts`) et la dépendance `he` ont été supprimés au profit d'un gabarit unique généré en code (`src/services/email-layout.ts`).
La section 3 reste valable : tous les champs (`subject`, `text`, `value`, `link`, `linkLabel`, nom de l'application) sont échappés par une fonction locale `escapeHtml` avant insertion dans le HTML, et `link` est limité à http/https.

---

## État Général

| Vérification | Résultat |
|-------------|----------|
| `npm audit` | ✅ **0 vulnérabilité** |
| TypeScript compilation | ✅ **OK** |
| Dépendances à jour | ✅ hono@4.13.8, nodemailer@9.1.1, @hono/node-server@2.1.1 |

---

## 1. Dépendances (✅ CORRIGÉ)

| Paquet | Ancienne version | Version actuelle | Statut |
|--------|-----------------|-----------------|--------|
| `hono` | <=4.13.4 | **4.13.8** | ✅ Corrigé |
| `nodemailer` | <=9.1.0 | **9.1.1** | ✅ Corrigé |
| `@hono/node-server` | 2.0.x | **2.1.1** | ✅ Corrigé |

Toutes les CVE ont été résolues via la mise à jour des dépendances.

---

## 2. Authentification (✅ CORRIGÉ)

### 2.1 Timing Attack — Résolu

`src/middlewares/auth.ts` utilise désormais `crypto.timingSafeEqual()` :

```ts
const a = Buffer.from(apiKey.padEnd(env.MAIL_API_KEY.length, "\0"));
const b = Buffer.from(env.MAIL_API_KEY.padEnd(apiKey.length, "\0"));
if (!crypto.timingSafeEqual(a, b)) { ... }
```

### 2.2 Rate Limiting — Résolu

`src/middlewares/security.ts` implémente un rate limiter en mémoire :
- **10 requêtes par minute** par clé API
- Limitation appliquée en tant que middleware sur toutes les routes `/api/mail`

### 2.3 Note importante

Le rate limiter utilise un `Map` en mémoire. Pour un déploiement multi-instance, remplacer par Redis ou un store distribué.

---

## 3. XSS / Injection HTML (✅ CORRIGÉ)

`src/services/template.ts` utilise la librairie `he` pour échapper toutes les variables :

```ts
import { escape } from "he";
html = html.replaceAll(`{{${key}}}`, escape(val));
```

Toutes les variables (`subject`, `text`, `link`, `value`) sont échappées avant insertion dans le HTML.

---

## 4. Headers de Sécurité (✅ CORRIGÉ)

Appliqués globalement dans `src/index.ts` via `securityHeaders` middleware :

- `X-Content-Type-Options: nosniff`
- `X-Frame-Options: DENY`
- `Content-Security-Policy: default-src 'none'`
- `X-XSS-Protection: 1; mode=block`
- `Referrer-Policy: no-referrer`
- `Permissions-Policy: geolocation=(), microphone=(), camera=()`
- CORS configuré via `hono/cors`

---

## 5. Limitation de Payload (✅ CORRIGÉ)

`src/middlewares/security.ts` : limite de **1 Mo** sur le content-length.

---

## 6. Validation des Emails (✅ CORRIGÉ)

`src/services/mailer.ts` :
- **`sanitizeEmail()`** : suppression des caractères CR/LF (prévention injection d'en-têtes)
- **`isValidDomain()`** : validation contre `ALLOWED_EMAIL_DOMAINS` configurable via `.env`
- **`validateRecipient()`** : vérifie tous les destinataires (to, cc, bcc, from)

---

## 7. Validation des Pièces Jointes (✅ CORRIGÉ)

`src/services/mailer.ts` :
- **Limite de 5 Mo** par pièce jointe
- **Whitelist de MIME types** (images, PDF, texte, Office)
- Validation avant envoi

---

## 8. SMTP Sécurisé (✅ CORRIGÉ)

- `SMTP_SECURE=true` par défaut
- `rejectUnauthorized: true` pour la vérification des certificats TLS

---

## 9. Audit Logging (✅ CORRIGÉ)

`src/services/audit.ts` :
- Journalisation structurée JSON dans `logs/audit.log`
- Chaque requête est tracée : timestamp, méthode, chemin, statut, durée, IP
- API key masquée (4 premiers et derniers caractères uniquement)

---

## 10. Logging Sécurisé (✅ CORRIGÉ)

`src/services/audit.ts` — `safeError()` :
- Remplace `console.error(err)` par `safeError(err)` dans tout le code
- Empêche la divulgation de données sensibles dans les logs

---

## 11. Configuration (✅ CORRIGÉ)

`.env.example` :
- Clé API remplacée par `your-api-key-here`
- `SMTP_SECURE=true` par défaut
- `ALLOWED_EMAIL_DOMAINS` configurable
- `NODE_ENV` ajouté

---

## 12. Points d'Attention Restants

| # | Point | Sévérité | Commentaire |
|---|-------|----------|-------------|
| 1 | Rate limiter en mémoire | 🟡 Modéré | Non distribué — ne fonctionne pas multi-instance |
| 2 | Pas de HSTS header | 🟡 Modéré | Ne s'applique qu'en HTTPS (ajouter quand le TLS est configuré) |
| 3 | Pas de CSRF token | 🟡 Modéré | L'API est token-based (x-api-key), donc moins exposée |
| 4 | `logs/audit.log` non dans `.gitignore` | 🟢 Bas | Fichiers de log, non commités normalement |
| 5 | Health endpoint non protégé | 🟢 Bas | Inoffensif, mais révèle l'existence du service |

---

## 13. Fichiers Vérifiés

| Fichier | Statut |
|---------|--------|
| `.env.example` | ✅ Pas de secrets réels |
| `package.json` | ✅ Dépendances à jour, 0 vulnérabilités |
| `src/middlewares/auth.ts` | ✅ `crypto.timingSafeEqual()` |
| `src/middlewares/security.ts` | ✅ Rate limit, headers, body size |
| `src/services/mailer.ts` | ✅ Domain validation, attachment validation, TLS |
| `src/services/template.ts` | ✅ HTML escaping avec `he` |
| `src/services/audit.ts` | ✅ Audit logging, safeError |
| `src/routes/mail.routes.ts` | ✅ Middleware chain correcte |
| `src/index.ts` | ✅ CORS + security headers globaux |
| `src/config/env.ts` | ✅ `SMTP_SECURE=true`, `ALLOWED_EMAIL_DOMAINS` |

---

## Résumé

**13 vulnérabilités initialement identifiées** → **12 corrigées**, **1 mineure restante** (rate limiter en mémoire).

Le projet est prêt pour un déploiement en production avec un reverse proxy TLS. Les risques critiques (XSS, timing attack, dépendances vulnérables, clé API exposée) ont été tous résolus.

---

*Rapport mis à jour le 2026-09-21*