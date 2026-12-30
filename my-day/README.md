# My Day Language Learning

A web of French verbs. Tap a bubble four times to hear four sentences and open the next web.
On each outer bubble, hold EN for the English, or tap the arrows to hear the last sentence again (it counts as a tap and pays coins).
The menu changes the tense and the form (I, you, he, she, we, they).
Future progressive (`going`) is the two-verb future: "je vais marcher", in English "I will be walking".
In the present, every other sentence is "je suis en train de marcher", "I am walking" (`progressive` in `grammar.js`), with recordings in `present/now/`.
What to learn (menu): Verbs, Mix (a helping verb with a second verb, "je veux marcher": `MIX` in `grammar.js`, only "I", recordings in `audio/forms/je/`), Expressions (`tools/expressions.txt`, three levels) and Slang.

My verbs (menu): every verb with a star (up to 50, seen more often) and an X (turned off, never shown or asked).

Questions (button at the bottom): taps 1 to 3 ask the same question and the fourth answers it. A verb asks its next question when it comes back in a later web.
In Verbs, ten verbs have questions (`tools/questions.txt` for the present, `tools/questions-tenses.txt` for the other tenses in `ASKED`). In Expressions (present) and Mix, `wonder` in `grammar.js` makes up to three questions from the five sentences, and one of those sentences is the answer.

Tenses: the imperfect takes turns between "I was walking" and "I used to walk"; the subjunctive comes after "il faut que", "il est possible que" and similar. The subjunctive, past perfect and past conditional have no recordings for Expressions (`VERBS_ONLY` in `app.js`), to save space.
Edit emoji (hold a bubble for 3 seconds, or in the menu): four emojis for the verb (`tools/pictures.txt`) and four for the words after it (`tools/words.txt`).
Game types (menu): Tap and hear, Listen first, Say it yourself, Sound only and Read mode (the English shows while the French plays).

- `grammar.js` puts a verb into any tense and form. `sound.js` plays every sound. `app.js` is the web itself.
- `verbs.json`, `img/` and `audio/` are built by `tools/build.py` from the text files in `tools/`. Change the text there.
- Coins, the surprise quiz, the day timer and Kids mode are in `app.js`. Coins, the leaderboard, chosen emojis and the stories of finished days are saved in the browser.
  A real day on the leaderboard runs from 5:00 AM to 4:59 AM on the device's clock. Missed quiz verbs are asked again in a later quiz.
- `tools/pictures.txt` lists emojis for each verb, best first. `tools/links.txt` lists the linking words in My day story.
- Recordings: two free, open-source voices: Siwis (`lea`) from Kokoro-82M (Apache 2.0) and Tom (`tom`) from Piper (AGPL 3.0). "I" ("you" for commands) has
  both, in `audio/<voice>/`, and in each web they say two verbs each. The other forms are in `audio/forms/`, where each verb
  keeps one speaker. The spelling follows the voice ("allé", "allée"). The recordings are small on purpose (16 kHz, 16 to 18 kbit/s): the site has to stay under 1 GB. `times.json` says how long each sentence lasts.
  `grammar.js` decides who speaks.
- Pictures: Fluent Emoji by Microsoft, MIT licence.
- `intro.html` holds the six animated slides about how to play. `app.js` shows them in a frame on the first visit and from the menu.
