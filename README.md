# Typewriter Practice Pacer

A desktop Brave extension for personal, ungraded practice on [Typewriter Edu](https://edu.typewriter.at/) and [Typewriter](https://at4.typewriter.at/). Pacer reads the lesson canvas and sends keystrokes to the lesson’s input field. Use it only where automation is allowed. Typewriter may record the activity.

## Install in Brave

1. [Download the main branch ZIP](https://github.com/cxebbxd-blip/Typewriter-Pacer/archive/refs/heads/main.zip) and extract it to a folder you’ll keep.
2. Open `brave://extensions` and enable **Developer mode**.
3. Click **Load unpacked**. Select **Typewriter-Pacer-main → typewriter-brave**, the folder containing `manifest.json`.
4. Refresh any open Typewriter tabs. Pin Pacer to the toolbar to stop a run from another tab.

To update, replace the files in the folder you loaded, click **Reload** on the extension card and refresh Typewriter. Keep only one copy installed.

## Run a lesson

Start the first practice lesson manually. Once its text appears, choose a pace and click **Start** in Pacer. The default is 40 WPM. Pick a preset or set a range from 29 to 120 WPM. Pacer counts five keystrokes per word. Typewriter’s score can differ.

Click **Stop**, press **Esc** in the lesson or click Pacer’s toolbar icon from any tab. Background typing is on by default and stays in the original lesson tab. A suspended or discarded tab cannot continue typing.

**Auto-start next lesson** is on by default for canvas lessons. After a successful lesson, you have **three seconds to click Stop** before Pacer continues. It looks for a clear German or English next-lesson control or follows the order of the public **Üben** list. If the result or destination is unclear, open the next lesson manually. Manual text runs end after the entered text.

## Settings and privacy

Open the sliders icon and choose **Save settings**. Pacer stores preferences locally in the current browser profile using the extension’s `storage` permission. It does not save manual text or typing history. Between lessons, a one-time handoff keeps the tab ID and relevant Typewriter URLs in worker memory for up to 25 seconds. The GitHub link in settings opens this repository.

- Select German/Austrian, Swiss German or US English to match the lesson keyboard.
- If letters or spaces are missing, switch **Input method** from Automatic to Keyboard events or Input event.
- **Manual text** accepts plain text. With **Named keys** enabled, tokens such as `[Space]`, `[Enter]` and `[Tab]` send individual key events to the lesson.
- **Fake mistakes** is off by default. If enabled, Typewriter can count the simulated errors.

## Development

Running the extension requires no build step. To run the local tests, install Node.js 20 or newer and npm, then run these commands from the repository root.

```sh
npm install
npm test
```

Tests use simulated lessons and browser events. Signed-in Edu lessons have not been validated end to end. Changes to Typewriter’s canvas or navigation can affect compatibility.

[Contributing](CONTRIBUTING.md) · [MIT license](LICENSE)
