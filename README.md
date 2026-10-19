# Samåkning

Mobilanpassad React/Vite-app för samåkning till träningar, med Firebase (Firestore och Hosting).

## Grupper

Varje samåkningsgrupp har en egen hemlig länk, `/g/{id}`. Föräldrarna behöver inget konto: de öppnar länken,
väljer sitt barn och kan spara sidan på hemskärmen (en ikon per grupp). Den som har länken kommer åt gruppen.

Allt som rör admin finns under `/admin`, där admin loggar in med Google. Där listas grupperna och nya kan
skapas (barn, grannar, träningsdagar och tider, säsong). `/admin/g/{id}` är en grupps adminvy: obesvarade och
obekräftade körningar, alla familjers inställningar, länken/QR-koden att dela och gruppens inställningar.
Föräldrarnas vy (`/g/{id}`) har inget adminläge. Vem som får skapa grupper står i `firestore.rules` (`superAdmin`).

## Lokal utveckling

`npm install`
`npm run dev` – mot den riktiga Firebase-databasen, men med egen data (`teams_dev`)

Med emulatorer (kräver Java 21):
`npm run emulators` och sedan `npm run dev:emulator`. Inloggningen frågar då efter en e-postadress.

`?idag=ÅÅÅÅ-MM-DD` i adressen (lokalt och i testversionen) låtsas att det är det datumet, med separat testdata.

## Publicera

`npm run deploy:rules` – Firestore-reglerna
`npm run deploy:test` – testversion (egen data i `teams_preview`)
`npm run deploy` – den riktiga appen
