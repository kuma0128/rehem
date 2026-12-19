# Rehem

[Open the secondhand fitting room](https://kuma0128.github.io/rehem/) · Built for HackTheFashion Global ’26, Fashion for Everyone

A virtual jacket can look great worn open. Will it close? Rehem puts a Clothsy AI try-on next to the evidence a buyer can actually check, from a flat chest measurement to a mended pocket. The three sample listings use invented measurements and original, synthetic photos of garments and one fictional adult. No real seller is involved.

## Try it in two minutes

1. Choose **Rust canvas**. Toggle **Before**, **Try-on** and **Listing**. Click the magnifier on the pocket or open **Detail check**. The four blue stitches visible in the listing disappear in the generated image. The two crop positions were marked by hand.
2. Open **Chest width**. A 49 cm jacket is 5 cm narrower when flat than the 54 cm reference. Even allowing for tape error the difference lies between −6.5 and −3.5 cm. Open **Draft a seller question**. It asks about that measurement, the missing sleeve length and the repair. It never sends anything.
3. Compare all three jackets. Select **Indigo denim** and toggle **Room for a sweater**. The same measured jacket now needs a closer check. Edit the reference or add a listing with your own measurements. Reload to discard edits.

The public version is free, requires no account and uses three saved, unmodified Clothsy results. It supports local measurements, a garment photo, notes, comparisons, share links and drafts. You can test the entire decision without uploading a photo. New API renders are available only through the optional local server below.

## How the comparison works

The reference is a jacket you like, laid flat and fastened. Measure the other jacket the same way. Never infer size from the pixels. For each measurement Rehem takes the listing minus the reference and widens that difference by the sum of the two tape errors. A range wholly within the target is a close match. An overlap is worth checking. A disjoint range is flagged. Missing values stay unknown.

These are adjustable inputs with illustrative decision thresholds of ±2 cm for chest width, shoulders and sleeves, and ±3 cm for back length. The sweater switch shifts the chest target by +2.5 cm. A difference in cut, stretch, lining or how a seller measured can change the outcome. This is a shopping aid and cannot guarantee fit.

## Run locally

Use a recent Node.js release with built-in fetch and File (tested on Node 26). No packages or build step are needed.

```sh
git clone https://github.com/kuma0128/rehem.git
cd rehem
node --test rehem.test.mjs
node server.mjs
```

Open [127.0.0.1:8791](http://127.0.0.1:8791). The default is the same gallery as the public site. For a fresh render, supply your own Clothsy developer key via the `CLOTHSY_API_KEY` environment variable to the server process before starting it. Keep the key private and off the client. This is a single-user loopback server. Do not publish it or forward its port.

**Optional live test.** Add a listing, attach `assets/oxide.png` and save it. Select **Create a live AI try-on**, keep the fictional adult option checked and review the consent notice. Proceed only if you agree to the provider terms and have credits. The example assets are provided for testing the project. A new render uses a Clothsy credit. Live mode allows up to three distinct transactions per server session.

- `server.mjs` checks the local origin, consent, file types and sizes, then checks available credits. It derives a stable transaction key from the two inputs and title.
- `clothsy.mjs` uploads both images to `/api/v1/images` and submits the two IDs to `/api/v1/tryons`. It polls the returned ID, including when a replayed POST succeeds without an image address. It retries temporary errors with the same transaction key and downloads the result from the provider.
- `room.mjs` shows upload, generation and retrieval states. Only the result bytes and progress go to the browser. No provider key or temporary result URL is sent to the page. `compare.mjs` handles ranges, missing values, seller questions and share data.
- Tests use fixtures and simulated HTTP responses. They do not spend credits.

## Photos, sharing and rights

The public page uses no analytics or third-party scripts. It keeps edits in memory. A share link encodes the listing title, four flat measurements and the tape error in the URL fragment. Anyone with the link can read those values. Photos, private notes and the buyer’s jacket are excluded. A recipient can use their own reference.

Only a deliberate, consented live request sends the two images and listing title to Clothsy. Use adult images you have permission to process, preferably the supplied examples. The provider may retain uploads for up to 90 days for quality review. See [Clothsy’s terms](https://clothsyai.fabricvton.com/tos) before using live mode. Generated images can change construction details. Rehem labels them and preserves the returned files and embedded metadata.

The original code is under the [MIT license](LICENSE). The sample images are for demonstrating and testing Rehem. The synthetic inputs were made with OpenAI image generation. The AI try-ons were made with the Clothsy AI API. The MIT license does not cover images or fonts. Fraunces and DM Sans are distributed under the SIL Open Font License with notices in [assets](assets/).
