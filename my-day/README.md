# My day

A web of French verbs. Tap a bubble four times to hear four sentences and open the next web.
The menu changes the tense and the form (I, you, he, she, we, they).

- `grammar.js` puts a verb into any tense and form. `sound.js` plays every sound. `app.js` is the web itself.
- `verbs.json`, `img/` and `audio/` are built by `tools/build.py` from the text files in `tools/`. Change the text there.
- Coins, the surprise quiz, the day timer and Kids mode are in `app.js`. Coins, the leaderboard, chosen emojis and the stories of finished days are saved in the browser.
  A real day on the leaderboard runs from 5:00 AM to 4:59 AM on the device's clock. Missed quiz verbs are asked again in a later quiz.
- `tools/pictures.txt` lists emojis for each verb, best first. The page offers four. `tools/links.txt` lists the linking words in My day story.
- Recordings: "I" in every tense ("you" for commands), with two free, open-source French voices from Piper:
  "tom" (a man, `audio/`) and "siwis" (a woman, `audio/w/`, CC BY 4.0). In each web they say two verbs each, and the spelling
  follows the voice ("allé", "allée"). The other forms use the device's own French voice.
- Pictures: Fluent Emoji by Microsoft, MIT licence.
