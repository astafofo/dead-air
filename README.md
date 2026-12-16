# Dead Air

An original, fiction-only 1998 surveillance-room investigation. Six illustrated feeds, a paper trail, and a stuck relay tell one continuous story about a decommissioned station's final night. There are no live cameras, real people, real locations, or random jumpscares.

**Planned live demo:** https://astafofo.github.io/dead-air/

## Features

- Six original SVG scene feeds with a fixed, authored clue sequence and a readable operator log.
- Shift documents, evidence index, persistent fictional equipment state, and three evidence-gated endings: archive the recording, isolate the local relay, or send a verified final all-clear.
- Progress is saved locally when browser storage is available; restart offers to erase the local investigation.
- Optional low ambient tone is generated in-browser only after opting in. The flash-reduction switch removes pulsing/scan effects; system reduced-motion preferences are also honored.

## Technologies

Semantic HTML, custom CSS, plain JavaScript, localStorage, and opt-in Web Audio API. VT323 and Share Tech Mono are loaded from Google Fonts when online; the app has no paid service or build dependency.

## Controls

- Select a feed and choose **Inspect selected feed**. The first trace establishes the local timestamp; later clues unlock in a fixed order.
- Open shift documents to read the fictional handover, maintenance slip, and paper log. Index relevant documents to add their evidence.
- The case disposition actions activate when their specific evidence requirements are met. Restart begins a fresh case after confirmation.
- **Ambience** is opt-in. **Low flash** toggles the optional pulsing indicator down; keyboard navigation and Escape work in the documents window.

## Local use

Open `index.html` directly or from a local static web server. No installation, build, account, microphone, or camera permission is needed.

## Limitations

This is a fictional, deterministic narrative interface, not a surveillance tool. Scene art is illustrative and feeds do not represent video. Browser storage may be disabled or cleared, in which case progress cannot persist. Audio tone support depends on browser Web Audio support. Google Fonts need an internet connection.

## Licensing

MIT. See [LICENSE](LICENSE).
