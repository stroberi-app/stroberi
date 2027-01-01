# Stroberi — App Store & Google Play ASO Package

Ready-to-paste store metadata, IAP catalog copy, review notes, screenshot storyboard, localized EU/DACH listings, and `stroberi.app` landing page fixes. Every field is verified against Apple App Store Connect and Google Play Console character limits.

---

## 1. Apple App Store (`en-US`, Primary)

- **App Name** *(24 / 30 chars)*:
  `Stroberi: Private Budget`
- **Subtitle** *(30 / 30 chars)*:
  `Offline Expense & Trip Tracker`
- **Promotional Text** *(157 / 170 chars — editable anytime without an app build)*:
  `New: Apple Pay transactions now auto-categorize from your history and link to active trips — 100% on-device. Try Stroberi Pro free for 7 days or go Lifetime.`
- **Keywords** *(100 / 100 chars — zero spaces, zero repeats from Name/Subtitle)*:
  `money,spending,finance,local,privacy,apple pay,shortcuts,wallet,multi currency,travel,manual,no bank`

### App Store Description *(en-US)*

```text
Track every dollar, euro, or yen — without handing your bank login to another cloud company.

Stroberi is a fast, privacy-first personal expense tracker built for people who want real control over their money while keeping 100% of their financial data on their device. No account signup. No cloud servers. No ads. Open source.

AUTOMATIC APPLE PAY LOGGING (100% ON-DEVICE)
Pair Stroberi with iOS Shortcuts so every Apple Pay tap logs straight into your local ledger in the background:
• Automatically reads the amount and currency
• Auto-categorizes repeat merchants from your history
• Automatically attaches purchases to your active Trip
• Zero external servers or bank credentials required

BUILT FOR SPEED & MULTI-CURRENCY LIFE
• Log expenses or income in seconds with custom emoji categories
• Native support for 36 currencies with automatic conversion to your base currency
• Schedule recurring bills, rent, subscriptions, and paychecks (daily, weekly, monthly, yearly)
• Full CSV and JSON import/export — your data is never locked in
• Clean dark-mode interface with instant overview, category, and trend charts

STROBERI PRO (OPTIONAL UPGRADE)
Core expense tracking, categories, recurring transactions, 1 active budget, 1 active trip, Safe-to-Spend daily guidance, and full CSV/JSON export stay free forever.

Upgrade to Stroberi Pro (Annual with 7-day free trial, Monthly, or one-time Lifetime unlock) for deeper control:
• Unlimited Budgets & Rollover — weekly, monthly, or yearly limits for all spending or specific categories, with custom alert thresholds and unused rollover
• Full Local Analytics Suite — Financial Health Score, Insight Inbox, Weekly Recaps, Spending Hotspots, Priority Action Plan, and Upcoming Bills — all computed privately on your iPhone
• Unlimited Multi-Currency Trips — organize travel spending by destination with live conversion and trip summaries

Stroberi Pro never changes where your data lives. Everything remains strictly on your device.

PRIVACY BY DESIGN
• Zero accounts, zero cloud sync, zero tracking
• Works completely offline
• Public, auditable open-source code at github.com/stroberi-app/stroberi

Subscriptions renew automatically unless canceled at least 24 hours before the end of the current period in your Apple ID Account Settings. Lifetime is a one-time purchase with no recurring charges.

Privacy Policy: https://stroberi.app/privacy-policy
Terms of Use: https://stroberi.app/terms-and-conditions
```

### What's New Template *(iOS)*

```text
• Smarter Apple Pay Auto-Sync: Logged Apple Pay transactions now auto-categorize based on your merchant history and automatically attach to your active Trip — 100% on-device.
• Easier Discovery: Budgets, Trips, and Local Analytics tabs are now visible right out of the box (customize visible tabs anytime in Settings).
• Introducing Stroberi Pro: Unlock unlimited budgets with rollover, unlimited trips, and full on-device analytics with Annual (7-day free trial), Monthly, or one-time Lifetime plans. Core tracking remains free forever.
```

### App Store In-App Purchase Catalog & Review Notes

| Product ID | RevenueCat Package | Display Name *(≤30 chars)* | Description *(≤45 chars)* | Suggested Launch Price |
|---|---|---|---|---|
| `stroberi_pro_monthly` | `monthly` / `$rc_monthly` | `Stroberi Pro Monthly` *(20)* | `Unlimited budgets, trips & local analytics.` *(43)* | `$3.99 / month` |
| `stroberi_pro_annual` | `yearly` / `$rc_annual` | `Stroberi Pro Annual` *(19)* | `Full Pro access with 7-day free trial.` *(38)* | `$24.99 / year` *(7-day free trial)* |
| `stroberi_pro_lifetime` | `lifetime` / `$rc_lifetime` | `Stroberi Pro Lifetime` *(21)* | `One-time unlock of all Stroberi Pro features.` *(45)* | `$44.99` *(one-time)* |

**App Store Review Notes (paste into App Store Connect → App Review Information):**

```text
Stroberi stores all financial data locally on-device; no account login is required.

How to review Stroberi Pro in-app purchases:
1. Open Settings -> "Upgrade to Stroberi Pro" to inspect the paywall (Annual, Lifetime, Monthly), Restore Purchases, Privacy Policy, and Terms links.
2. Free users can also trigger the paywall naturally by:
   - Creating a 2nd active budget on the Budgets tab (1 free active budget is included)
   - Enabling "Rollover unused budget" in the Create Budget sheet
   - Creating a 2nd active trip on the Trips tab (1 free active trip is included)
   - Tapping "Unlock Full Analytics" below the free Safe-to-Spend card on the Analytics tab

How to test Apple Wallet / Shortcuts intent:
Open Settings -> Apple Wallet Automation -> tap "Test It" to execute the native Swift database helper and insert a sample transaction locally.
```

---

## 2. Google Play Store (`en-US`, Primary)

- **App Title** *(28 / 30 chars)*:
  `Stroberi: Private Budget App`
- **Short Description** *(79 / 80 chars)*:
  `100% local expense tracker & budget app. 36 currencies, trips, zero bank login.`

### Full Description *(Google Play — Android-accurate, ≤ 4,000 chars)*

```text
Take control of your money without linking your bank account or uploading your financial life to the cloud.

Stroberi is a fast, privacy-first personal expense tracker and budget app built for Android. All your transactions, budgets, and insights live strictly on your device — no accounts, no cloud servers, no ads, and open-source code you can verify.

WHY PEOPLE SWITCH TO STROBERI
• 100% Local & Offline — works anywhere without internet or sign-up
• Zero Bank Logins — track cash, cards, and daily spending privately
• Built for 36 Currencies — automatic exchange-rate conversion to your home currency
• Fast Entry — log an expense or income in seconds with custom emoji categories
• Recurring Transactions — schedule rent, subscriptions, bills, and salary once
• Full Data Ownership — free CSV and JSON export/import anytime

FREE FOREVER CORE
• Unlimited manual expenses & income
• Custom categories with smart usage ranking
• Recurring transactions (daily, weekly, monthly, yearly)
• Home overview charts (spend breakdown, category ranking, daily trends)
• 1 active budget, 1 active trip, and daily Safe-to-Spend guidance
• Full CSV / JSON import and export

STROBERI PRO (OPTIONAL UPGRADE)
Choose Annual (with a 7-day free trial), Monthly, or a one-time Lifetime unlock:
• Unlimited Budgets & Rollover — weekly, monthly, or yearly limits for all spending or specific categories, with custom warning thresholds
• Full On-Device Analytics — Financial Health Score, Insight Inbox, Weekly Recaps, Spending Hotspots, Priority Action Plan, and Upcoming Bills
• Unlimited Multi-Currency Trips — separate travel spending from daily budgets across 36 currencies

Your data stays on your device whether you use Free or Pro.

Open source: https://github.com/stroberi-app/stroberi
Privacy Policy: https://stroberi.app/privacy-policy
Terms of Use: https://stroberi.app/terms-and-conditions
```

### Release Notes *(Google Play, 344 / 500 chars)*

```text
• Budgets, Trips, and Local Analytics tabs are now visible right out of the box (toggle any tab in Settings).
• Introducing Stroberi Pro: unlock unlimited budgets with rollover, unlimited multi-currency trips, and full on-device analytics via Annual (7-day free trial), Monthly, or one-time Lifetime unlock.
• Core tracking and CSV export stay free forever.
```

---

## 3. Six-Screenshot Storyboard (iOS & Android)

Replace the current 3 generic screenshots on Google Play (which currently show iPhone frames) and refresh all 6 App Store slots using high-contrast dark frames (`#000000` background, subtle `#E54B4B` coral glow, bold white headline + concise subheadline above the device):

| Slot | Headline *(3–5 words)* | Subheadline | Screen to Capture | Platform Note |
|---|---|---|---|---|
| **1** | **Track Spending Privately.** | `100% on-device. Zero bank logins. Zero accounts.` | Home Overview screen with populated dark-mode chart & recent transactions | Hero shot — use clean Pixel frame on Play Store, iPhone 16 Pro frame on App Store |
| **2** | **Auto-Log Apple Pay** *(iOS)* / **Log in 2 Seconds** *(Android)* | **iOS:** `Auto-categorizes merchants & links active trips on-device.` / **Android:** `Fast entry, smart emoji categories & recurring bills.` | **iOS:** Transaction list showing an Apple Pay purchase + Shortcuts automation badge / **Android:** Create Transaction modal with amount + emoji category picker | Tailored per store so Android never advertises iOS-only Apple Wallet |
| **3** | **36 Currencies, Zero Math.** | `Spend in EUR, JPY, or RSD — auto-converted to home currency.` | Active Trip card + Trips tab with multi-currency vacation expenses | High-intent differentiator for travelers & expats |
| **4** | **Budgets That Keep You On Track.** | `Weekly, monthly, or yearly limits with rollover & alerts.` | Budgets tab showing progress bars (green/yellow) + Home Budget Alert card | Demonstrates clear Stroberi Pro value visually |
| **5** | **Deep Local Financial Insights.** | `Safe-to-Spend, Health Score & Spending Hotspots — offline.` | Analytics tab showing Safe-to-Spend + Money Pulse + Spending Hotspots | Directly drives Pro curiosity |
| **6** | **You Own Every Byte.** | `Open source. Works offline. Free CSV & JSON export anytime.` | Settings / Export Data sheet + `Zero Data Collected` badge | Closes the trust loop for privacy-conscious buyers |

---

## 4. Localized Store Metadata (High-ROI EU & DACH Markets)

### German (`de-DE` — Priority #1 Non-English Market: Highest EU Privacy Demand & WTP)

- **iOS App Name** *(27 / 30)*: `Stroberi: Ausgaben & Budget`
- **iOS Subtitle** *(28 / 30)*: `Offline Geld & Reise Tracker`
- **iOS Keywords** *(96 / 100)*: `finanzen,haushaltsbuch,privat,lokal,apple pay,kurzbefehle,währung,urlaub,sparen,kosten,ohne bank`
- **iOS Promotional Text** *(154 / 170)*: `Neu: Apple-Pay-Zahlungen werden automatisch kategorisiert und aktiven Reisen zugeordnet – 100 % lokal. Teste Stroberi Pro 7 Tage gratis oder als Lifetime.`
- **Google Play Title** *(27 / 30)*: `Stroberi: Ausgaben & Budget`
- **Google Play Short Description** *(80 / 80)*: `100 % lokales Haushaltsbuch ohne Bankverbindung. 36 Währungen, Budgets & Reisen.`

**Description (`de-DE`):**
```text
Behalte deine Ausgaben im Griff – ganz ohne Bankverbindung, Konto oder Cloud.

Stroberi ist dein privates Haushaltsbuch für den Alltag und auf Reisen. Alle Finanzdaten bleiben zu 100 % auf deinem Gerät. Keine Registrierung, keine Server, keine Werbung und vollständig Open Source.

HIGHLIGHTS
• 100 % lokal & offline – deine Daten verlassen niemals dein Smartphone
• Automatische Apple-Pay-Erfassung über iOS-Kurzbefehle (iOS) inkl. automatischer Kategorisierung & Reise-Zuordnung
• 36 Währungen mit automatischer Umrechnung in deine Heimatwährung
• Wiederkehrende Zahlungen für Miete, Abos und Gehalt
• Freier CSV- & JSON-Export sowie Import – kein Lock-in

STROBERI PRO (OPTIONAL)
Basis-Tracking, eigene Kategorien, Daueraufträge, 1 aktives Budget, 1 aktive Reise und CSV-Export bleiben dauerhaft kostenlos.

Mit Stroberi Pro (Jahresabo mit 7-Tage-Testphase, Monatsabo oder einmaliger Lifetime-Kauf) schaltest du frei:
• Unbegrenzte Budgets & Budget-Übertrag (Rollover)
• Erweiterte lokale Analysen (Finanz-Score, Wochenrückblick, Ausgaben-Hotspots & Prognosen)
• Unbegrenzte Reisen in 36 Währungen

Auch mit Stroberi Pro bleiben alle Daten zu 100 % lokal auf deinem Gerät.
```

---

### Spanish (`es-ES` / `es-MX`)

- **iOS App Name** *(30 / 30)*: `Stroberi: Gastos y Presupuesto`
- **iOS Subtitle** *(27 / 30)*: `Finanzas Offline Sin Bancos`
- **iOS Keywords** *(97 / 100)*: `dinero,ahorro,privado,local,apple pay,atajos,viajes,divisas,monedas,control,diario,cartera,manual`
- **Google Play Title** *(30 / 30)*: `Stroberi: Gastos y Presupuesto`
- **Google Play Short Description** *(79 / 80)*: `Control de gastos 100% local sin conectar tu banco. 36 divisas, viajes y metas.`

---

### French (`fr-FR`)

- **iOS App Name** *(28 / 30)*: `Stroberi : Budget & Dépenses`
- **iOS Subtitle** *(29 / 30)*: `Suivi Privé Hors Ligne Voyage`
- **iOS Keywords** *(94 / 100)*: `argent,finances,local,apple pay,raccourcis,devises,sans banque,épargne,quotidien,compte,manuel`
- **Google Play Title** *(28 / 30)*: `Stroberi : Budget & Dépenses`
- **Google Play Short Description** *(74 / 80)*: `Suivi de dépenses 100 % local sans banque. 36 devises, budgets et voyages.`

---

### Croatian (`hr`) & Serbian (`sr` — Home Market)

- **iOS App Name (`hr`)** *(27 / 30)*: `Stroberi: Troškovi i Budžet`
- **iOS Subtitle (`hr`)** *(30 / 30)*: `Privatne Financije i Putovanja`
- **iOS Keywords (`hr`)** *(98 / 100)*: `novac,potrošnja,offline,lokalno,apple pay,valute,štednja,bez banke,dnevnik,praćenje,prihodi,manual`
- **Google Play Title (`sr` / `hr`)** *(27 / 30)*: `Stroberi: Troškovi i Budžet`
- **Google Play Short Description (`sr`)** *(78 / 80)*: `100% lokalno praćenje troškova bez povezivanja banke. 36 valuta, budžeti, put.`

---

## 5. High-Priority Fixes for `stroberi.app` Website (Outside This Repo)

Apply these immediately to stop losing installs and buyer trust from landing page traffic:

1. **Fix broken Google Play URLs (HTTP 404 on homepage Hero & Footer CTA):**
   - Replace `?id=com.stroberi?utm_source=...` with `?id=com.stroberi&utm_source=...`
2. **Add transparent Stroberi Pro pricing card on the homepage:**
   - **Free Forever:** Unlimited tracking, categories, recurring bills, CSV/JSON export, 1 budget, 1 trip, Safe-to-Spend.
   - **Stroberi Pro:** `$3.99/mo`, `$24.99/yr` (7-day free trial — Save 48%), or `$44.99` one-time Lifetime unlock.
3. **Replace `/terms-and-conditions` boilerplate:**
   - Remove the generated clauses prohibiting source code extraction and claiming personal data processing—align with your open-source license and zero-data-collection architecture.
4. **Fix visual/copy polish:**
   - Add missing space in hero copy: `"No data collection. Built for people who value their privacy."`
   - Fix desktop right-edge clipping on the floating `Food -$45.00` hero card.
   - Unify contact email (`contact@stroberi.app` everywhere instead of mixing `stroberi.app@gmail.com`).
   - Add social proof strip above/below hero (`500+ downloads`, live GitHub star badge, `Data Not Collected` privacy badge).
