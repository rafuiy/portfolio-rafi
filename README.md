# Night Drive Portfolio

A portfolio you drive through. Instead of a landing page, visitors steer a small red coupe around a looping road through a city at night. The buildings are dark silhouettes; the only bright things are billboards, and each billboard is a project. Drive up to one and its details slide in. The last billboard on the loop holds contact links.

Built with React, Three.js (via React Three Fiber) and Vite. No backend: everything is a static build.

## Features

- Low third-person chase camera that looks slightly up, so billboards sit in the upper half of the frame.
- On-screen joystick on every device, plus `WASD` / arrow keys on desktop.
- Looping road traced from a hand-drawn sketch, with trees, street lamps, signs, benches and two gas stations along it.
- Procedural low-poly city: towers in the back rows, houses, shops and warehouses near the road.
- Buildings between the camera and the car (or the nearest billboard) fade out so nothing blocks the view.
- Double-sided billboards that get brighter as you approach. Bloom only on billboards.
- Project popup with the photo and links only; the photo carries the project's name and story.
- "Semua project" list for visitors who would rather not drive.
- Contact billboard (email, LinkedIn, GitHub, Instagram) between the last project and project 01.
- Loading screen with the car driving along a progress line that only advances on real load steps.
- Respects `prefers-reduced-motion`.

## Getting started

Requires Node.js 22 or newer.

```bash
npm install
npm run dev       # dev server at http://localhost:5173
npm run build     # production build into dist/
npm run preview   # serve the production build locally
npm run check     # self-checks for the track geometry and smooth scrolling
```

`dist/` is a plain static site. Deploy it to any static host (GitHub Pages, Netlify, Vercel, Cloudflare Pages).

## Editing your content

All content lives in one file: [`src/data/content.json`](src/data/content.json).

### Projects

Each entry in `projects` becomes one billboard, in order around the loop:

| Field         | What it is                                                                  |
|---------------|-----------------------------------------------------------------------------|
| `id`          | Unique id, e.g. `project-01`                                                |
| `title`       | Project name                                                                |
| `role`        | Your role, shown top left in the popup                                      |
| `description` | Two or three sentences: the problem, what you built, the result             |
| `tech`        | List of technologies, shown as `React / Node.js / PostgreSQL`               |
| `image`       | Path to the project photo (see below), or `""` for the size placeholder     |
| `color`       | Project color, used for the placeholder and the light under the billboard   |
| `links.demo`  | Live demo URL, or `""` to hide                                              |
| `links.repo`  | Source code URL, or `""` to hide                                            |

Add or remove entries freely; billboards are spread evenly around the loop.

### Photos

Use **1600 × 800 px** images (2:1). The popup and the billboard both show photos at that ratio, so an image of that size needs no cropping setup.

1. Put the file in `public/projects/`, e.g. `public/projects/my-app.jpg`.
2. Set `"image": "/projects/my-app.jpg"` on the project.

Until an image is set, the billboard and popup show `1600 × 800` in a dashed frame. To change the size, edit `PHOTO_SIZE` in [`src/world/layout.js`](src/world/layout.js).

### Contact

The contact billboard shows `public/projects/contact.webp` (set in `src/world/layout.js`). Fill in `owner.links` (`email`, `linkedin`, `github`, `instagram`) for the contact popup; any link left empty is hidden.

## Tuning

| What                                      | Where                                                         |
|-------------------------------------------|---------------------------------------------------------------|
| Road shape                                | `SKETCH` points in `src/world/track.js`                       |
| Car speed, handling, camera position      | Constants at the top of `src/world/Car.jsx`                   |
| Popup open / close distance               | `OPEN_R`, `CLOSE_R` in `src/world/Car.jsx`                    |
| Billboard brightness ramp                 | `DIM`, `LIT`, `NEAR`, `FAR` in `src/world/Billboards.jsx`     |
| Building types, sizes, share of lit windows | `TYPES` in `src/world/City.jsx` (third value of `win`)      |
| Car body shape                            | `src/world/carBody.js`                                        |
| Popup / list wheel-scroll smoothness      | `EASE` in `src/ui/useSmoothWheel.js`                          |
| Bloom, fog, lighting                      | `src/App.jsx`                                                 |

## Project structure

```
src/
  App.jsx               Canvas, lighting, post-processing, popup state
  data/content.json     All projects and contact info
  styles.css            UI tokens and styles
  ui/                   Overlay UI: joystick, popup, project list, loader, icons
  world/
    track.js            Road curve and geometry helpers
    layout.js           Billboard placement, photo size, contact helpers
    Road.jsx            Road, shoulder, ground
    City.jsx            Procedural buildings, gas stations, occlusion fade
    Props.jsx           Trees, lamps, street furniture, signs
    Billboards.jsx      Billboards and their brightness ramp
    Car.jsx             Driving, camera, proximity detection
    carBody.js          Low-poly coupe body and its side silhouette
    textures.js         Canvas textures (windows, road, signs, posters)
    state.js            Shared per-frame state and keyboard input
scripts/                Self-checks run by `npm run check`
```

## Design

Visual rules (brightness hierarchy, colors, type, components, and a list of patterns to avoid) are in [`DESIGN.md`](DESIGN.md). Read it before changing the look.

## Stack

[React](https://react.dev) · [Three.js](https://threejs.org) · [React Three Fiber](https://r3f.docs.pmnd.rs) · [postprocessing](https://github.com/pmndrs/postprocessing) · [Vite](https://vite.dev) · [Plus Jakarta Sans](https://fonts.google.com/specimen/Plus+Jakarta+Sans)
