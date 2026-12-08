# Production Deployment & Testing Guide

**Course:** CSE 3200 — System Development Project  
**Production API URL:** `https://smartbus.fusiontechbd.com/api`  
**Health Check:** `https://smartbus.fusiontechbd.com/api/health`  
**Commuter Field Survey Form:** `https://smartbus.fusiontechbd.com/form`  

> **Security Notice:** This guide intentionally excludes all server IP addresses, SSH keys, database passwords, and environment secrets. Obtain `.env` secrets securely from the team lead when needed.

---

## 1. Architecture Overview

```text
Mobile App (React Native / Expo)
        │
        ▼  HTTPS (Cloudflare + Let's Encrypt TLS)
https://smartbus.fusiontechbd.com
        │
        ▼  Nginx Reverse Proxy (Port 80/443 → 127.0.0.1:5050)
Node.js + Express REST API (PM2: smartbus-api)
        │
        ▼
MongoDB (smart_bus_ticketing)
```

- **Backend Service Port:** `5050` (bound locally behind Nginx so it does not conflict with other services on port `5000`).
- **Process Manager:** PM2 (`smartbus-api`, memory restart cap `300M`).
- **Reverse Proxy & SSL:** Nginx proxying `smartbus.fusiontechbd.com` with HTTPS termination.

---

## 2. Server Setup & Updating Code (Maintainer Reference)

When pushing new backend updates to `main`, update the running production server via SSH:

```bash
cd /var/www/smartbus-project
git pull origin main
cd server
npm install --omit=dev
pm2 reload smartbus-api
```

### Required Environment Variables (`server/.env`)
Configure the following keys on the server (never commit `.env` to Git):

```env
PORT=5050
MONGODB_URI=mongodb://127.0.0.1:27017/smart_bus_ticketing
JWT_SECRET=<64-char-random-hex>
TICKET_HMAC_SECRET=<64-char-random-hex>
```

### Seeding Demo Data
To populate or refresh the default conductor, bus, route, and fare rules:
```bash
cd /var/www/smartbus-project/server
npm run seed
```
- **Default Conductor Login:** `conductor1` / `1234`
- **Seeded Bus:** `Rajshahi-Metro-Ba-11-2026` (40 seats / 60 max capacity)
- **Seeded Route:** `R-04` (`Talaimari - Zero Point - Railgate`)

---

## 3. Nginx Reverse Proxy Reference

Nginx routes traffic for `smartbus.fusiontechbd.com` to the local Express server on port `5050`:

```nginx
server {
    listen 80;
    listen [::]:80;
    server_name smartbus.fusiontechbd.com;

    location / {
        proxy_pass http://127.0.0.1:5050;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```
*(HTTPS `443 ssl` block is managed by Certbot / Let's Encrypt behind Cloudflare.)*

---

## 4. Running the Mobile App Against Live Production

Because [`client/src/config/api.js`](../client/src/config/api.js) now defaults to `https://smartbus.fusiontechbd.com/api`, both teammates can test immediately without running a local backend:

```bash
cd client
npm install
npx expo start
```
Scan the QR code in **Expo Go** on Android/iOS.

### Overriding for Local Development
To point the mobile client to a local backend instead:
```bash
EXPO_PUBLIC_API_URL=http://<YOUR_LAN_IP>:5000/api npx expo start
```

---

## 5. Building an Android `.apk` (Expo EAS)

1. Install EAS CLI and log in:
   ```bash
   npm install -g eas-cli
   eas login
   ```
2. Add an `eas.json` preview profile with `"android": { "buildType": "apk" }`.
3. Build in the cloud (no Android Studio required):
   ```bash
   cd client
   eas build -p android --profile preview
   ```
4. Download and install the generated `.apk` on Android devices.

---

## 6. Running the Sensor Simulator Against Production

To simulate live passenger boarding/alighting events during the demo:
```bash
cd simulation
npm install
API_BASE_URL=https://smartbus.fusiontechbd.com/api node sensorSimulator.js
```
*(Or check `simulation/README.md` for interactive options.)*
