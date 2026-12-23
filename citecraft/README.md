# CiteCraft

CiteCraft is the citation and bibliography tool in the Publications section of the portfolio. A small Python (FastAPI) service formats the citations, and the React page talks to it through the Express server. It needs no account and looks nothing up on other sites.

## Run it on your computer

Need Python 3.12 or newer, and Node.js with npm.

```powershell
py -3 -m venv citecraft\.venv
citecraft\.venv\Scripts\python.exe -m pip install -e citecraft[dev]
npm install
npm run dev
```

Open `http://localhost:3000`. The Express server starts the Python service on `127.0.0.1:8765` and passes `/api/citecraft/*` to it. The service listens on this computer only and keeps no records.

If your Python is not `py -3` (Windows) or `python3` (elsewhere), set `CITECRAFT_PYTHON` to its path before you start the site. `CITECRAFT_API_PORT` changes the port.

## Tests and checks

```powershell
npm run test:citecraft
citecraft\.venv\Scripts\python.exe -m ruff check citecraft
citecraft\.venv\Scripts\python.exe -m mypy --config-file citecraft\pyproject.toml
npm run lint
npm run build
```

Read [the CiteCraft notes](../docs/citecraft.md) before you rely on the output. The styles and the processor do not cover every rule of every edition, so check each citation against the source and the official style guide.

Your references are saved in the browser's local storage, and you can export them as a CiteCraft JSON file. Clearing the browser data deletes that copy. Nothing is sent to other sites.
