# HoneyTrace — dark gold interface

This frontend is based on the uploaded Stage F project. The service, mock fixtures, role permissions, storage key, forms, public batch history, package.json and package-lock.json are preserved. All interface copy is English. Stage E now adds a real MetaMask browser-extension connection in the header; see STAGE_E_METAMASK.md for setup and checks. The business workflow still uses the mock service.

## Install in the existing repository

1. Commit the current work in VS Code before copying.
2. Extract the ZIP outside the repository.
3. Merge the included frontend folder into the existing frontend folder. Replace matching files; keep existing files and local node_modules. Do not put frontend inside another frontend folder.
4. From frontend, run npm run dev. No new dependency is needed. On a new computer, run npm ci first.
5. Use the URL printed by Vite. Keep the same localhost origin and port when checking existing demo data, because localStorage belongs to the origin.

The archive omits node_modules, dist, environment files and Git history. The development server and your mock data remain local.

## Design and motion

- Charcoal surfaces, amber gold accents and a photographic honey background integrated into the homepage.
- A single optimized WebP background; real HTML text, buttons, search, icons and navigation remain above it.
- Staggered title entrance, one gold shimmer, gentle background movement, button feedback and an animated overview pathway.
- Consistent dark forms, tables, role workspaces, public batch details and history.
- No visible motion button. The photo makes one gentle four-second entrance and then stays still.
- Reduced-motion settings disable CSS animation and prevent video from being mounted.
- Responsive layouts for narrow screens; horizontal overflow stays inside data tables.
- The homepage batch count reads the mock service instead of a hardcoded production statistic.

The overview pathway illustrates the accepted route. A particular batch's state and history are always read from the service.

## Video background

This version includes the honey photograph, not a generated flowing-honey video. A short entrance movement animates the photograph once. The video request is separate and requires approval of its Weave credit charge.

When the approved MP4 is ready:

1. Put it at public/media/honey-background.mp4.
2. Open src/config/heroMedia.js and change videoSrc from null to '/media/honey-background.mp4'.
3. Refresh and test playback, reduced motion and fallback to the photo.

A null videoSrc deliberately makes no request for a missing MP4. The video component supports muted, inline, looping playback and shows the poster while loading or if playback fails. Text is never embedded into the video. Generating a clip does not guarantee a perfect loop; inspect the join and refine it if necessary before enabling it.

## Verification

Run from frontend:

    node --test tests/contractService.test.mjs tests/walletService.test.mjs
    npm run lint
    npm run build

Validation performed for this delivery:

- All 14 service acceptance tests and 15 wallet-state tests passed.
- Production build passed with React 19, React Router 7 and Vite 8.
- JSDOM UI checks passed for routes, public lookup, creation, accepted five-step workflow, rejection, admin roles, persistence and reset.
- Absence of the motion button, changes to reduced-motion preference, optional-video error fallback, and suppression of video in reduced-motion mode passed component checks.
- Oxlint 1.90.0 completed with no errors and one existing Date-during-render warning in the unchanged BatchActionForm.jsx.
- No Arabic text was found in the delivered source.

A live visual browser review could not be completed because the cloud browser could not access the local development server. Review the final layout on your own machine at desktop and mobile widths. Video decoding and the visual loop join must also be checked once the real MP4 exists.

## Manual checks before committing

- Home: image appears, title enters, no motion button is shown, and search opens a batch.
- Visitor: batches 1, 5 and 6 show their expected histories; invalid IDs show a clear error.
- Demo actors: create a batch and move it through analysis, packaging, distribution and sale.
- Rejection: a reason is required and a rejected batch cannot proceed.
- Refresh: demo records remain, and Visitor becomes the selected actor again.
- Narrow viewport: text, controls and navigation remain usable; tables may scroll within their containers.
- Keyboard: links and controls have a visible focus indicator.

Use the VS Code Source Control interface and Command Palette for Git. Suggested commit message:

    feat: add basic MetaMask wallet connection

Stage the source and the new public/media image. Exclude ZIP archives, node_modules and dist.

## Typography revision

The colors and original honey photograph are retained. Only typography and the removal of the motion control were requested in this revision.

| Role | Font |
|---|---|
| Main hero and editorial section headings | Cormorant Garamond, with italic emphasis on Golden |
| Page headings, navigation, brand and buttons | Manrope |
| Descriptions, forms and tables | DM Sans |
| Blockchain addresses and code | System monospace |

Four local Latin WOFF2 files are bundled in public/fonts. Font license notices are in the same folder. The app loads them locally through src/fonts.css and does not request Google Fonts at runtime.
