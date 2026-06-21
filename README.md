# Echo Meadow

A mobile-friendly sound matching game built with plain HTML, CSS, and JavaScript.

## Play locally

Open `index.html` in a browser, or run a small local server:

```bash
python3 -m http.server 8000
```

Then visit `http://localhost:8000`.

## Publish with GitHub Pages

1. Push this repository to GitHub.
2. Open **Settings → Pages**.
3. Under **Build and deployment**, choose **Deploy from a branch**.
4. Select your main branch and the `/ (root)` folder.
5. Save. GitHub will provide the public `github.io` address.

The game has no build step or external asset requirements. Its creature sounds are synthesized in the browser with the Web Audio API.
