# RukRekha

RukRekha (රුක් රේඛා, "tree records" in Sinhala) keeps public records of trees planted in Sri Lanka. A planter logs the place, date and photo, a reviewer checks them, and a certificate on Cardano shows if anyone changes the record later.

[Live site](https://ruk-rekha.vercel.app) · [Video of the first version](https://youtu.be/286Io5gN35w) · [Apache 2.0](LICENSE)

![The home page, with a line of trees drawn from the records](docs/home.webp)

<img src="docs/tree.webp" alt="The public page of one planting" width="68%"> <img src="docs/home-dark-m.webp" alt="The home page on a phone in dark mode" width="19%">

## What it does

- **Planters** log trees with a photo and a point on the map, then check in with new heights.
- **Reviewers** approve plantings or send them back. Nobody can review their own.
- **Donors** pledge trees with test ADA and receive the certificate for the trees they paid for.
- **Anyone** can look up a tree by its code or QR tag and compare its record with the chain.

It runs on Cardano test networks only. Mainnet is not supported, on purpose.

## What a certificate proves

The facts of an approved planting (code, species, number, date, district, coordinates and the photo's hash) are hashed with BLAKE2b-256. The hash goes into a token issued by the contract in [contracts/validators/tree_record.ak](contracts/validators/tree_record.ak), which only allows:

- certificates signed by the verifier's key
- one certificate for each transaction, with a name that depends on the record's hash and can never repeat
- destroying a certificate by whoever holds it

The tree page works out the hash in the visitor's browser and compares it with the chain. This shows that a record has not changed. It does not prove that the trees exist or are alive: a person judged a photo.

## Run it

You need Node.js 22.18 or later.

```bash
npm install
npm run dev
```

With no settings, the site shows labelled sample data and accounts are off. To turn everything on, on your own computer, with Docker running:

```bash
npm run setup:local            # writes .env.local with fresh secrets
npm run devnet                 # starts a private Cardano network (a 4 GB image)
npm run verifier -- --top-up   # gives the verifier wallet test ADA
npm run dev
```

Create an account on the site, then make it a reviewer:

```bash
npm run admin:grant -- you@example.com
```

## Put it online

Set these in Vercel under Settings, Environment Variables, then redeploy. [.env.example](.env.example) lists every setting.

1. **Firebase**: create a Firestore database and a Storage bucket. Add a new service account key as `FIREBASE_SERVICE_ACCOUNT` and the bucket's name as `FIREBASE_STORAGE_BUCKET`. The site uses its own `v2_` collections.
2. **Rules**: run `npx firebase-tools deploy --only firestore:rules,storage`. They close the database to everyone except the server, so older apps that read it from the browser stop working.
3. **Sessions**: set `SESSION_SECRET` to at least 32 random characters.
4. **Cardano**: get a Preprod project ID from [Blockfrost](https://blockfrost.io) for `BLOCKFROST_PROJECT_ID`. Run `npm run verifier -- --new`, save the words as `VERIFIER_MNEMONIC`, and send the address test ADA from the [faucet](https://docs.cardano.org/cardano-testnets/tools/faucet).
5. **Reviewers**: put the same settings in `.env.local` and run `npm run admin:grant` as above.

Changing the verifier wallet changes the contract's policy ID. Older certificates stay valid under the old one.

## Tests

| Command | What it checks |
| --- | --- |
| `npm test` | Accounts, wallets, reviews, records, and minting against the compiled contract |
| `npm run test:e2e` | The built site in a browser, with accessibility and phone layout. Run `npm run build` first |
| `npm run test:firestore` | The same account and review rules on the Firestore emulator. Needs Java 25 |
| `npm run test:chain` | Pledge, review and certificate on a real Cardano node. Needs `npm run devnet` |
| `npm run contract:check` | The contract's own tests. Needs [Aiken](https://aiken-lang.org) 1.1.24 |

CI runs all of them on every pull request.

## Sensors

Set `SENSOR_SECRET` to accept readings at `POST /api/sensors`. Each request carries an HMAC-SHA256 signature of its body in `x-signature`. `npm run sensor:simulate -- RR-XXXXXX` plays the part of a sensor, and the site labels its readings as simulated. No real sensor has been connected yet.

## Known limits

- There is no email service, so addresses are not confirmed and a forgotten password cannot be reset. A linked wallet still signs in.
- Certificates are issued one at a time. The next one waits until the last is in a block.
- Lists and the map read every approved planting on each visit, up to 5,000. A larger site needs paging.
- The contract has tests but no outside audit.

## Code

| Folder | Contents |
| --- | --- |
| `src/app` | Pages and API routes (Next.js) |
| `src/lib` | Rules, storage, sign-in and Cardano transactions |
| `src/components` | Interface parts and the browser side of wallets |
| `contracts` | The Aiken contract |
| `scripts`, `devnet`, `tests` | Setup tools, private network, tests |

## Authors

[Thyagee](https://github.com/Thyagee) and [DhanikaJ](https://github.com/DhanikaJ). Issues and pull requests are welcome.
