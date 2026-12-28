# Camp Checklist

An installable camping checklist app that works offline. It includes four lists:

- **Pre-trip:** preparations before leaving home.
- **Packing:** essential gear and supplies, grouped by category.
- **Arrival:** numbered steps for setting up camp.
- **Departure:** numbered steps for packing up and leaving.

Arrival and departure steps are completed in order by default. Turn off **Complete in order** to check off steps in any order. Choose tent camping, RV or camper, or car camping to show the appropriate items.

Use **Edit list** to edit, delete, or reorder items. Trip details, notes, and progress are saved in the browser on the current device. Settings include backup export and import, and an option to start a new trip while keeping customized lists.

## Run locally

Requires Node.js 22 or later and Python 3. No package installation is needed.

```sh
npm start
npm run build
npm test
```

Open `http://127.0.0.1:8000`. Serve the contents of `public/` over HTTPS to use installation and offline features on a phone.

## Install on a phone

- **iPhone or iPad:** Open the app in Safari, tap Share, then **Add to Home Screen**.
- **Android:** Open the app in Chrome and choose **Install app** or **Add to Home screen** from the browser menu.

Open the app while online once before leaving so it can save the files needed for offline use.
