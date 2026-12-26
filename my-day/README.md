# My day

A web of French verbs. Tap a bubble four times to hear four sentences and open the next web.
The menu changes the tense and the form (I, you, he, she, we, they).

- `grammar.js` puts a verb into any tense and form. `sound.js` plays every sound. `app.js` is the web itself.
- `verbs.json`, `img/` and `audio/` are built by `tools/build.py` from the text files in `tools/`. Change the text there.
- Coins, the surprise quiz, the day timer and Kids mode are in `app.js`. Coins, the leaderboard, chosen emojis and the stories of finished days are saved in the browser.
  A real day on the leaderboard runs from 5:00 AM to 4:59 AM on the device's clock. Missed quiz verbs are asked again in a later quiz.
- `tools/pictures.txt` lists emojis for each verb, best first. The page offers four. `tools/links.txt` lists the linking words in My day story.
- Recordings: four free, open-source French voices from Piper: Tom, Siwis, Pierre and Jessica, credited in the menu.
  "I" ("you" for commands) has all four, in `audio/<voice>/`, and in each web every voice says one verb. The other forms are in
  `audio/forms/`, where each verb keeps one speaker. The spelling follows the voice ("allé", "allée"). `times.json` says how
  long each sentence lasts. `grammar.js` decides who speaks.
- Pictures: Fluent Emoji by Microsoft, MIT licence.
