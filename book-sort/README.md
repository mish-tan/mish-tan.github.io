# Book Sort — website version

A self-contained page: plain HTML, JavaScript, PNG files and a self-hosted font (Patrick Hand, with its SIL Open Font License in `fonts/OFL.txt`). No build step, and nothing loads from other websites.

## Add it to mishmashtan.dev (Jekyll + GitHub Pages)

1. Copy this whole `book-sort` folder into your site repo, for example to `games/book-sort/`.
2. Commit and push. GitHub Pages rebuilds the site, and the game is at
   **https://mishmashtan.dev/games/book-sort/**

`index.html` has no front matter on purpose, so Jekyll copies it as it is instead of wrapping it in your site's layout.

### Test it locally first

```
bundle exec jekyll serve
```

Then open http://localhost:4000/games/book-sort/

Opening `index.html` straight from your file browser usually works too, but the Jekyll server is closest to how it runs on the real site.

### Linking to it

From any post or page:

```markdown
[Play Book Sort](/games/book-sort/)
```

Or embed it in a page:

```html
<iframe src="/games/book-sort/" title="Book Sort" style="width:100%;aspect-ratio:6/5;border:0"></iframe>
```

## Changing the game

Everything you're likely to edit is at the top of `game.js`:

- `GROUPS`: the book titles, one list per group.
- `ART`: which books use your drawings. Key is `"groupNumber:Title"` (groups count from 0).
  Put the cover and spine PNGs in `assets/`. Books not listed get a placeholder.
- `PILE_STAGES`: drawings for the shrinking pile, fullest to emptiest. `null` uses the
  trimmed placeholder.
- `COLOURS`: placeholder book colours.

Export art the same way as before: transparent background, cropped to the drawing.
