# Goal 4 TeamForge — fan team editor

[Русская документация](README.ru.md)

Web-based team and pixel editor targeting **Kunio-kun Goal 4 v0.7.1**. Draw six players, preview native game poses, edit team properties and export a team modification. Browser-side project storage, no remote server or analytics. This repository is a source-only distribution.

**This is not the game, a ROM, nor a redistribution of official game data.** Official artwork, game strings, geometry data, executable code, music and demonstration atlas are generated from your own local inputs and are not included here. Do not upload the privately generated output, original ZIP, PNG templates derived from the game, or game files to the repository. Follow the game and asset rights holders' terms; authorization for one local/non-commercial project is not a blanket right to redistribute. No license for the game data is granted by this repository.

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
