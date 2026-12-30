Typewriter Practice Pacer 0.4.0 for desktop Brave
https://github.com/cxebbxd-blip/Typewriter-Pacer

Use only for personal, ungraded practice where automation is allowed.
Typewriter may record input on edu.typewriter.at and at4.typewriter.at.

Install or update

1. Download and extract the main branch ZIP.
   https://github.com/cxebbxd-blip/Typewriter-Pacer/archive/refs/heads/main.zip
2. Open brave://extensions, enable Developer mode and click Load unpacked.
3. Select the typewriter-brave folder containing manifest.json. Keep that
   folder in place and refresh any open Typewriter tabs.

To update, replace the files in the folder already loaded, click Reload on
the extension card and refresh Typewriter. Keep only one copy installed.

Start and stop

Start the first practice lesson manually. When the text appears, choose a
pace and click Start in Pacer. The default is 40 WPM. Choose a preset or
set a range from 29 to 120 WPM. Five keystrokes count as one word for the
send rate. Typewriter may calculate its score differently.

Click Stop, press Esc in the lesson or click Pacer's toolbar icon from any
tab. Pin the icon for easy access. Background typing is on by default and
targets only the lesson tab. A suspended or discarded tab cannot run.

Auto-start next lesson is on by default for canvas lessons. After a successful
lesson, click Stop during the three-second countdown to cancel. Pacer looks
for an identifiable German or English next-lesson control or follows the
order on the public Üben list. If it cannot identify the next lesson, open
it manually. Manual text runs do not advance to another lesson.

Settings

Open the sliders icon and choose Save settings. Preferences stay in this
browser profile. Manual text is not saved. Select German/Austrian, Swiss
German or US English to match the keyboard. If a lesson misses input, try
Keyboard events or Input event instead of Automatic.

In Manual text, enable Named keys for individual lesson keys such as [Space],
[Enter], [Tab], [Backspace], [F1], [ArrowLeft] or [Numpad5]. Leave the option
off to type brackets literally. These events do not control other apps.

Fake mistakes is off by default. Typewriter can count simulated mistakes
even if a later keystroke corrects them.

Local tests use simulated lessons and browser events. Signed-in Edu lessons
have not been validated end to end. Changes to the lesson layout or navigation
can affect compatibility.

For development, run npm install and then npm test in the repository root.
Loading the extension itself requires no build step.
