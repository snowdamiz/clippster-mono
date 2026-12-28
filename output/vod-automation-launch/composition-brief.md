# Composition brief

- **Output:** `index.html` (one composition, `film`), 1920×1080, 60 fps, 39 s.
- **UI source:** the production Vue components, mounted by `source/harness/` with a mocked desktop shell and mock rows. `source/harness/capture.py` drives them and saves each state's DOM; `scripts/bake.py` writes `compositions/ui.js` and `ui.css`. Nothing in the interface was redrawn.
- **Components used:** TitleBar, DashboardSidebar, CreatorProfilesView, CreatorCard, VodAutomation (Modal, Field, Select, Switch, Input, Alert, Button, PlatformLogo), DownloadCard, ProjectWorkspaceDialog (VideoControls, MediaPanel, ClipsTabView, Timeline).
- **Copy that must stay verbatim:** every string inside the app UI.
- **Motion graphics, not app screens:** the filmstrip and AI-scan timeline, the four-step sequence, the minimized app icon, highlight rings and titles.
- **Gate:** `npx hyperframes check .` with zero errors.
