# LorryGo 🚚 — Lorry booking, tracking and fleet care

Customer, Driver and Manager logins · Google Maps routes with alternatives · fuel cost estimate · live GPS tracking · lorry/driver ranking · service and renewal alerts · installable (PWA).

## Run on your computer
1. Install Node.js 18+ from nodejs.org
2. `npm install`
3. Copy `.env.example` to `.env` and fill it in (see Google Maps below)
4. `npm start` then open http://localhost:3000

Demo manager login: `manager@demo.com` / `manager123` (change it after first login in a real deployment). Customers and drivers sign up on the login page.

## Google Maps key
Google Cloud Console → create project → enable billing (free monthly credit) → enable **Maps JavaScript API** and **Directions API** → Credentials → create API key → restrict it to your website address → put it in `.env` as `GOOGLE_MAPS_KEY`. Without a key the app still works with manual distance entry.

## Upload to GitHub
```
git init
git add .
git commit -m "LorryGo first version"
git branch -M main
git remote add origin https://github.com/YOUR-NAME/lorrygo.git
git push -u origin main
```
(Create the empty repo on github.com first. `.env` is ignored, so your keys stay private.)

## Deploy (Railway)
New Project → Deploy from GitHub repo → add variables `JWT_SECRET`, `DIESEL_PRICE`, `GOOGLE_MAPS_KEY` → add a Volume mounted at `/app` so `lorry.db` survives restarts → Generate domain. Add that domain to your Maps key restrictions. GPS and install-as-app need HTTPS, which Railway gives you.

## Install as app
Open the deployed site on a phone → browser menu → "Add to Home screen / Install app".

## How the "smart" parts work now
- Fuel = distance ÷ mileage × load factor, cost = litres × `DIESEL_PRICE`
- Lorry condition = worst part wear (tyres, oil, brakes, clutch, battery by km); alert at 80% wear
- Ranking = lorry condition for lorries, experience for drivers; busy ones are hidden
- Renewal alerts for insurance and permit 30 days before expiry

## Next steps
Python ML service (fuel regression, part-failure prediction), push notifications, driver document uploads, reports, Tamil language.
