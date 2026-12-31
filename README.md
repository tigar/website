# Adam Tigar's Personal Site
I wanted to try out 11ty and deploy with Netlify instead of Github pages. For now I'm using a modified prebuilt theme but will write my own theme shortly.

Theme adapted from [eleventy-base-blog](https://github.com/11ty/eleventy-base-blog).


## Board game collection

`/collection/` is built from two files:

- `collection/bgg.json` comes from BoardGameGeek. `npm run pull-collection` replaces it.
- `collection/notes.json` is yours. `npm run edit-collection` opens an editor for it on your computer, which saves as you go. The pull only adds blank entries for new games.

An entry in `notes.json` can have any of these. Everything but `name` is optional:

```json
"93": {
  "name": "El Grande",
  "teachTime": "15-25",
  "tags": ["area majority", "auction"],
  "players": [3, 4, 5],
  "duration": { "minutes": "20-30", "basis": "per player" },
  "mode": "competitive"
}
```

- `teachTime` is `"1 minute"`, `"< 5"`, `"< 15"`, `"15-25"` or `"25+"`.
- `players` replaces the player counts BGG voters recommend.
- `duration.basis` is `"overall"` (the default) or `"per player"`. `minutes` is a number such as `45` or a range such as `"30-45"`. Without it, the BGG time is used.
- `mode` is `"co-op"` or `"competitive"`, and overrides what BGG says.

The pull needs Node 20.6 or later and a `.env` file with `BGG_USERNAME` and `BGG_TOKEN`. Tokens come from [BGG's applications page](https://boardgamegeek.com/applications).
