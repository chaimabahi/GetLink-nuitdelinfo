# Getlink Mission Tunnel

An offline-first **React Native + Expo** mobile companion app for families and passengers crossing the Channel Tunnel (**Eurotunnel / Le Shuttle**) between **France (Coquelles)** and the **United Kingdom (Folkestone)**.

Built with **Expo (~58.1.1)**, **Expo Router**, **Expo Location**, **Expo SQLite**, **React Native Maps**, and **i18next**.

---

## Key Features

### 1. Real-Time GPS Map & Route Selection (`France ↔ United Kingdom`)
- **Interactive GPS Map** ([CrossingMapCard.tsx](src/components/CrossingMapCard.tsx)):
  - Live device GPS tracking (`expo-location` via `watchPositionAsync`) with a moving pulsing vehicle marker.
  - Independent **France** and **United Kingdom** quick-pick selectors for both **Position / Departure (A)** (including **My GPS**) and **Destination (B)**, plus interactive map tap and draggable pins.
  - Native `MapView` controls (**Center GPS**, **Fit FR ↔ UK**) and automatic **Offline Schematic Map** fallback when offline or on web.
  - Clear GPS status badges (`GPS ACTIVE`, `ESTIMATED POSITION`, `GPS SIGNAL LOST`, `SIMULATION`) with automatic dead-reckoning estimation (`ESTIMATED_POSITION`) inside the tunnel when signal drops and automatic GPS resumption when signal returns.

### 2. Geographical Crossing Events & Dynamic Preview
- **Animated “Route Ready” Preview** ([ReadyJourneyPreview.tsx](src/components/ReadyJourneyPreview.tsx), [TunnelViewport.tsx](src/components/TunnelViewport.tsx)):
  - Smooth animated preview synchronized with the user's actual selected departure and destination, with an open/close toggle that keeps GPS tracking running uninterrupted.
- **“Journey Beneath the Sea” Tunnel Animation** ([TunnelViewport.tsx](src/components/TunnelViewport.tsx)):
  - Automatic **Dark Mode** activation upon entering the configured Eurotunnel geofence zone (`tunnel_entry`) and restoration to **Light Mode** on exit.
  - Automatic **French ↔ English** language switching at **UK Border Control** (`uk_border`) and return to **France** (`return_france`).
  - Subtle underwater-inspired visual atmosphere (light rays, floating particles, glowing circular rings) while tracking progress cleanly offline.

### 3. Hidden Live Demo Simulator (5-Tap Unlock)
- Tap the app logo badge in the header **5 times** to reveal [HiddenDemoBar.tsx](src/components/HiddenDemoBar.tsx).
- Step interactively through all crossing events (**Remous sous la Manche**, **Tunnel Entrance**, **British Side**, **French Side**) using **Previous**, **Next Event**, **Auto Play**, and **Reset**, kept separate from Real GPS Mode.

### 4. Offline *Pause en famille* Activities
All activities work **100% offline** with local SQLite persistence ([database.ts](src/db/database.ts), [seedData.ts](src/db/seedData.ts)):
- **Quiz Fun & Random 😂** ([quiz.tsx](src/app/quiz.tsx)): 16 bilingual (`fr`/`en`) humorous multiple-choice questions across *Absurd*, *What if...?*, *Travel Humor*, and *Random*, with local score tracking.
- **Memory Game 🧠** ([memory.tsx](src/app/memory.tsx)): Offline card-matching memory game (12 or 16 cards).
- **IRL Car Challenges 🚗** ([family.tsx](src/app/(tabs)/family.tsx)): 10 passenger-only spoken/acting car mini-challenges with built-in countdown timer and passenger safety notice.
- **Shuttle Pilot** ([shuttle-pilot.tsx](src/app/shuttle-pilot.tsx)): Fast 30-second reflex mini-game.

### 5. Offline Persistence & Sync Queue
- Local **Expo SQLite** storage for offline mission packs, game scores, completed challenges, and sync queue items, plus **Expo Network** connectivity detection and manual/auto sync triggers in the **Profile & Sync** tab ([profile.tsx](src/app/(tabs)/profile.tsx)).

---

## Project Structure

```text
src/
├── app/
│   ├── _layout.tsx                 # Root Expo Router stack & MissionProvider
│   ├── quiz.tsx                    # Fun & Random Quiz screen
│   ├── memory.tsx                  # Offline Memory Game screen
│   ├── shuttle-pilot.tsx           # Shuttle Pilot reflex mini-game
│   └── (tabs)/
│       ├── _layout.tsx             # Bottom tab navigator
│       ├── index.tsx               # Main Mission screen (Map, Viewport, Telemetry)
│       ├── games.tsx               # Pause en famille hub
│       ├── family.tsx              # IRL Car Challenges screen
│       └── profile.tsx             # Profile, scores & network sync screen
├── components/                     # Map, Tunnel viewport, Ready preview, Demo bar, Overlays
├── constants/crossing.ts           # Geofence zones, terminal coordinates & route geometry
├── context/MissionContext.tsx      # Real GPS tracking, geofence events, theme/i18n & simulation
├── db/                             # SQLite schema, seed data & queries
├── i18n/                           # FR / EN translations
├── services/                       # JourneyEventManager, demo simulation, preload & network sync
├── storage/preferences.ts          # AsyncStorage preferences
├── theme/colors.ts                 # Light & dark themes
└── types/mission.ts                # Shared TypeScript interfaces
tests/
└── mission.test.mts                # Unit tests for journey geofences, seeds, i18n & demo steps
```

---

## Getting Started

### Prerequisites
- Node.js (with `--experimental-strip-types` support for running the Node test suite)
- npm
- Expo Go or a development build on iOS / Android

### Installation

```bash
npm install
```

### Running the App

```bash
npx expo start
```

Platform shortcuts:
```bash
npm run android
npm run ios
npm run web
```

---

## Choix d’ergonomie, d’accessibilité et de gestion du mode dégradé

### Ergonomie & Sécurité en mobilité
- **Navigation épurée mobile-first** ([_layout.tsx](src/app/(tabs)/_layout.tsx)) : 4 onglets directs (`Mission`, `Pause famille`, `Défis voiture`, `Profil & Sync`) et respect des zones d’affichage système via `SafeAreaView` sur tous les écrans.
- **Interface sans surcharge technique** ([MissionHeader.tsx](src/components/MissionHeader.tsx), [HiddenDemoBar.tsx](src/components/HiddenDemoBar.tsx)) : les contrôles de démonstration sont masqués par défaut et déverrouillables discrètement par **5 appuis sur le logo**, afin de préserver une expérience passager naturelle.
- **Planification en un appui (`France ↔ Royaume-Uni`)** ([CrossingMapCard.tsx](src/components/CrossingMapCard.tsx)) : sélection rapide **Position GPS / 🇫🇷 France / 🇬🇧 Royaume-Uni** pour le départ et la destination, inversion du trajet, toucher/glisser sur la carte et boutons de cadrage (`Centrer GPS`, `Vue FR ↔ UK`).
- **Animations légères** ([ReadyJourneyPreview.tsx](src/components/ReadyJourneyPreview.tsx), [TunnelViewport.tsx](src/components/TunnelViewport.tsx)) : utilisation prioritaire de `useNativeDriver: true`, possibilité d’ouvrir/fermer l’aperçu « Trajet prêt » sans couper le suivi GPS, et distinction visuelle explicite entre mode réel et `SIMULATION`.
- **Sécurité passager** ([games.tsx](src/app/(tabs)/games.tsx), [quiz.tsx](src/app/quiz.tsx), [family.tsx](src/app/(tabs)/family.tsx)) : bandeau de rappel permanent indiquant que les jeux et défis sont réservés aux passagers et que le conducteur ne doit jamais consulter l’écran.

### Accessibilité & Lisibilité
- **Thèmes adaptatifs à fort contraste** ([colors.ts](src/theme/colors.ts)) : passage automatique du thème clair au **mode sombre** à l’entrée dans le tunnel (réduction de l’éblouissement en cabine sombre) avec retour automatique à la sortie et choix manuel possible (`Auto` / `Clair` / `Sombre`).
- **Bilinguisme intégral FR / EN** ([translations.ts](src/i18n/translations.ts)) : toute l’interface, les quiz et les défis sont disponibles en français et en anglais, avec bascule automatique selon la zone géographique ou manuelle.
- **Repères visuels non exclusivement basés sur la couleur** : chaque statut (GPS actif, position estimée, signal perdu, réseau en ligne/dégradé/hors-ligne) combine **icône, badge texte et code couleur**, avec police tabulaire (`tabular-nums`) pour la stabilité des distances, coordonnées et chronomètres.
- **Sémantique et zones tactiles** : présence de `accessibilityLabel`, `accessibilityRole` et `hitSlop` sur les commandes iconographiques (réinitialisation, inversion d’itinéraire, fermeture d’aperçu, contrôles de démo) ainsi que retours haptiques non intrusifs (`expo-haptics`).

### Gestion du mode dégradé (Réseau & GPS)
- **Réseau à 3 états (`online` / `degraded` / `offline`)** ([networkSync.ts](src/services/networkSync.ts), [profile.tsx](src/app/(tabs)/profile.tsx)) :
  - Détection via `expo-network` (y compris connexion Wi-Fi/4G présente sans accès Internet réel : `isInternetReachable === false`) et interrupteurs de test dans `Profil & Sync` (*mode hors-ligne* et *connexion dégradée*).
  - En état **dégradé** ou **hors-ligne**, toutes les données (quiz, mémoire, défis IRL, anecdotes) restent disponibles localement en **SQLite**. Les nouveaux scores et défis validés sont stockés en file locale (`pendingSyncCount`) et la synchronisation (`syncPendingDataIfOnline`) est différée proprement sans erreur jusqu’au rétablissement d’Internet.
- **Repli automatique de la carte** ([CrossingMapCard.tsx](src/components/CrossingMapCard.tsx)) : lorsque le réseau est `offline` (ou sur Web / bascule manuelle), la carte native laisse automatiquement place à un schéma hors-ligne interactif France ↔ Royaume-Uni conservant les points A/B, le tracé et la position du véhicule.
- **Continuité GPS & position estimée dans le tunnel** ([journeyManager.ts](src/services/journeyManager.ts), [MissionContext.tsx](src/context/MissionContext.tsx)) :
  - Filtrage des points GPS imprécis (`> 120 m`) et détection d’absence de signal après `10 s` (`evaluateSignalHealth`).
  - Hors traversée active du tunnel, l’app affiche `GPS_SIGNAL_LOST` tout en conservant le marqueur `lastKnownGpsFix`.
  - Dans le tunnel lors d’un trajet actif avec vitesse préalable fiable, la position passe en **`ESTIMATED_POSITION`** (indiquée explicitement sur la carte et dans le HUD) par interpolation plafonnée avant la destination finale, puis rebascule automatiquement sur **`GPS_ACTIVE`** dès le retour d’un signal GPS réel.

---

## Checks & Tests

```bash
npm test          # Run unit tests (tests/mission.test.mts)
npm run typecheck # Run TypeScript check (tsc --noEmit)
npm run lint      # Run Expo ESLint check (expo lint)
```

---

## Safety Note
In-app games, quizzes, and car challenges are strictly intended for **passengers**. The driver must always keep their eyes on the road and never interact with the screen while driving.
