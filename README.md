# Goal 4 TeamForge — fan team editor

[Русская документация](README.ru.md)

Web-based team and pixel editor targeting **Kunio-kun Goal 4 v0.7.1**. Draw six players, preview native game poses, edit team properties and export a team modification. Browser-side project storage, no remote server or analytics. This repository is a source-only distribution.

**This is not the game, a ROM, nor a redistribution of official game data.** Official artwork, game strings, geometry data, executable code, music and demonstration atlas are generated from your own local inputs and are not included here. Do not upload the privately generated output, original ZIP, PNG templates derived from the game, or game files to the repository. Follow the game and asset rights holders' terms; authorization for one local/non-commercial project is not a blanket right to redistribute. No license for the game data is granted by this repository.

## TeamForge Studio (0.3.5)

The main editor adds independent face/hair/accessory layers, reference-relative pose transfer, a reusable parts library, motion preview, team fitting room, custom multi-phase shots, export checks and contextual help. Existing Atelier 2 projects remain separate; use **Transfer project** to recover a copy without deleting the original.

The private generated `motion.js` (including font glyphs) and `sequences.js` (89 native frame sequences) are deliberately excluded together with `classic-data.js`, `layout.js`, and `captions.js`. The local build generates the latter three from the authorized release. For the exact motion and font preview, provide your own authorized previously generated `motion.js` and `sequences.js` in a private folder using `--studio-resources /path/to/private-folder`; the build checks both SHA-256 values. The code-only build without those two files has a clearly marked approximate pose preview and no native font preview. Do not fetch or redistribute game assets through this source repository.

## Atelier 2

The generated editor automatically loads the same local `classic-data.js` used by the main editor (SRI-pinned). All fourteen original team's head and body resources are available without user clicks. The source does not include that generated asset file. The optional BIN importer validates the raw T358 SHA before use; existing project drafts remain unchanged.

The existing editor links to `atelier/`, a separate six-player pixel studio with 26 head poses, animation preview, project JSON, PNG and game-mod ZIP export. Its `atelier2:` storage namespace is intentionally separate from the main editor. The local build generates the same authorized layout for both editors and starts with a blank demo atlas; the privately deployed user's demonstration artwork is not included in this repository. Open `atelier/` from the generated site, then import your own authorized artwork/project or draw it from scratch.

## Build locally

Requirements: Git, Python 3.11+ (tested with 3.12.16), Pillow, .NET 8 SDK (tested with 8.0.400). Install Python and .NET from their official distributors. On Windows, use PowerShell; paths containing spaces need quotes.

1. Obtain your own **authorized original Windows release ZIP** from the Goal 4 author/project: [official v0.7.1 release page](https://github.com/QAEnot/kunio-kun-goal4/releases/tag/v0.7.1). If it is unavailable publicly, request access from the author. Do not obtain content from unofficial ROM sites. The exact accepted release ZIP SHA-256 is `fea3980eec0466615ac822dd37742d626bea0ace672651eed025c2394d0bb8fc`. This intentionally fails closed on another archive or game version.
2. Obtain the upstream public source checkout from the author and pin its commit:

   ```sh
   git clone https://github.com/QAEnot/kunio-kun-goal4.git goal4-upstream
   git -C goal4-upstream checkout --detach e11db3e11c5269c8108ddc3afd95d172a744ef2a
   ```

3. From this editor repository, install the build dependency and run the offline build:

   ```sh
   python -m pip install -r requirements.txt
   python scripts/build_local.py --release "/path/to/your-original-release.zip" --upstream "/path/to/goal4-upstream"
   python -m http.server 8000 --bind 127.0.0.1 --directory dist/site
   ```

   Open <http://127.0.0.1:8000/>. On Windows, if necessary, use `py -3` instead of `python`. The output directory must be new; choose another directory with `--output` to rebuild without overwriting existing files. Specify `--dotnet /path/to/dotnet` if the SDK is not on PATH.

4. Optional: add `--demo` to the build command to include the locally obtained upstream TeamForge 0.1 demo; it is retained separately and is not the native game editor. Without this flag the output has an informational placeholder instead. This does not affect the gameplay-compatible editor.

The builder verifies the ZIP hash and exact clean checkout, derives native layout and blank starting artwork, extracts classic team art using the original game DLLs, builds the required preview database/translation labels and then deletes its temporary workspace. It does not download assets. The generated editor works without a CDN or Internet connection; keep it private. The original game is needed separately to run any exported team modification.

## Repository layout

- `web/`: authored interface, editor logic, import/export and preview renderer; bundled fflate library (its MIT notice is retained).
- `scripts/`: local import/build scripts, including layout derivation and source checks.
- `validator/`: local .NET adapter compiled against the user's external authorized DLLs. No binaries are shipped here.
- `dist/site/`: generated locally, ignored from Git; never commit or republish this directory.

Target game and original TeamForge 0.1: QAEnot and contributors. Compatibility pin: `v0.7.1`, commit `e11db3e11c5269c8108ddc3afd95d172a744ef2a`. Third-party names and assets remain with their respective rights holders. This project is unofficial and non-commercial.

## Local library and drawing tools (0.3)
The library uses IndexedDB on this browser and origin. Creation preserves the original 0.2 draft in localStorage; manual/automatic checkpoints retain the original and at most 23 later entries per club. Use **Коллекция команд → Скачать копию коллекции** before moving browsers or clearing site data. A backup includes artwork, mod attachments and history: share it only deliberately. Import adds new records; it never replaces existing clubs. A multi-mod archive contains separate installable ZIPs, not one playable pack. A duplicate of a mod with cross-references may retain its game ID; do not install both versions together.
Bulk edits show before/after before applying and support undo or history. The fitting room renders six native sprites; the field layout and animation playback speed are for visual review, not a match simulation. Export preflight reopens the ZIP and validates the manifest, roster and art.
The optional graphics assistant works offline with a generated prompt and PNG. PNGs are locally nearest-sampled, alpha-thresholded and mapped to the true palette and editable mask. To contact a provider, explicitly open **Подключить свой API**, enter its HTTPS base, image model and a limited key, and confirm the exact origin. Only the displayed text prompt (including palette colours and geometry, never your source pixels) is sent; no app proxy, logs or key persistence. The provider must allow browser CORS, support the OpenAI-compatible images/generations route and return a PNG in data[0].b64_json. For URL-only providers, use their interface and import the downloaded PNG. Closing the panel discards the key; provider-side retention/billing are outside the editor.

Testing the private generated build: install Python Playwright, Pillow and its Chromium (or supply a Playwright-compatible Firefox via --firefox), then run:
```sh
python tests/studio_smoke.py --site dist/site --out /tmp/goal4-qa
```
For a full migration check add `--prior /path/to/0.2-build`. Fixtures are generated at runtime. Screenshot/ZIP outputs contain game artwork; never add them to Git. See [changelog](CHANGELOG.md).

0.3.1: on a save conflict, each browser tab keeps a separate local recovery copy including its selected player. An older recovery without a recorded player opens on slot 1. Recovery makes a new club and leaves the original intact. Collection backups are point-in-time snapshots and keep checkpoint identity, including 0.3.0 v1 backups. With the optional provider, both request modes expect JSON `data[0].b64_json`, not a raw image response.

Regression commands (use disposable browser profiles; output archives contain artwork):
```sh
python tests/persistence.py --site dist/site --out /tmp/goal4-persistence
python tests/ai_protocol.py --site dist/site --out /tmp/goal4-ai
```
The latter runs two ephemeral localhost TLS origins and requires OpenSSL; it sends no external traffic. For the upgrade fixture pass `--prior /path/to/0.3.0` to persistence.py. Use `--expect-old` only when intentionally testing the old 0.3.0 build.

### Names and compatibility (0.3.2)
Team names occupy 1–16 UTF-16 code units; player names 1–8. File acceptance is not the same as font coverage: the preview uses the installed v0.7.1 pixel font, including a font from the open mod if supplied. Unsupported glyphs are shown as squares, not transliterated when saving. Packs installed separately in a particular game can affect the final result.

To reproduce the offline edge matrix, generate packs using `python tests/edge_fixtures.py /tmp/teamforge-edge`. In a **private** build workspace with the official DLLs and `reference/classic` assembled exactly as in `scripts/build_local.py`, run `dotnet run --project validator/test.csproj -- edge-matrix /tmp/teamforge-edge /tmp/native-edge.json`. Then run `PYTHONDONTWRITEBYTECODE=1 python tests/edge_matrix.py --site /path/to/built/site --fixtures /tmp/teamforge-edge --oracle /tmp/native-edge.json --out /tmp/edge-browser`; add `--firefox /path/to/firefox` for Firefox. The native oracle also supplies bitmap hashes. Do not commit generated outputs or screenshots. These checks cover named test cases, not every third-party script or OS.
