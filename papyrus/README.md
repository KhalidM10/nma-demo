# NMA Solutions, papyrus version

A second design for the NMA Solutions website demo. The idea: every kingdom needed a messenger, a guard and a scribe, which are NMA's three services: telecommunications, cybersecurity and software.

Plain HTML, CSS and JavaScript. There is no build step and there are no libraries. All the art is drawn in code.

## Run it

```sh
python3 -m http.server
```

Then open <http://localhost:8000/papyrus/> from the root of the repository.

## Files

| File | What it holds |
| --- | --- |
| `index.html` | Every section, its text and its styles |
| `app.js` | The torchlit wall, the stone logo, the three demos and the scroll transitions |
| `glyphs.js` | Hieroglyph outlines |
| `logo/` | The logo in gold (for dark backgrounds) and ink (for light ones) |

## Before it goes live for NMA

- The service lists and the partner wording need NMA's approval.
- The contact form copies the letter. It does not send it.

## Credits

Designed and built by [Khalid Rabe](https://maskamyll.com).

Hieroglyph outlines come from Noto Sans Egyptian Hieroglyphs, under the SIL Open Font License 1.1.
