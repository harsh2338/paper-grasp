# Paper Grasp

Turn a research paper (PDF or pasted text) into a learning guide you can study instead of the paper:
a mind map, guess-first questions, key terms in learning order, a walkthrough that states each idea once
while keeping every equation and number, the evidence with a ledger of every detail, then free recall,
a quiz, flashcards and a spaced review plan.

## Using it
1. Get a free Gemini API key at https://aistudio.google.com/apikey.
2. Open the site, press **New paper**, paste the key under **Gemini settings** and press **Load models**.
3. Drop in a PDF (or paste the text) and press **Build my guide**.

On Gemini's free tier, Google may use what you send to improve its products and people may review it,
so avoid sending unpublished work.

## Your API key
The key is never part of this repository. You type it into the page; it is stored only in your own
browser (localStorage) and sent only to Google's Gemini API. **Forget key** removes it.
Never commit a key to this repository.

## How it works
Plain HTML, CSS and JavaScript with no build step: `index.html`, `app.js` (the app) and `example.js`
(the sample guide). PDF text is extracted in the browser with pdf.js; math is rendered with KaTeX.

## Hosting
Served by GitHub Pages from the root of the repository (Settings → Pages).
