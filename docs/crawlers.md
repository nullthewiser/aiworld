# Crawling policy

What search engines and AI crawlers may read.

| Where | Allowed | How |
| --- | --- | --- |
| The website and documentation | Yes, including by AI crawlers | Plain HTML, with a summary in [llms.txt](llms.txt) |
| The app's front page | Yes | |
| Screens about players, and the app's server addresses | No | `robots.txt` asks crawlers to stay away |

`robots.txt` is a request, not a lock. Player data is protected by sign-in: the server gives it to nobody
who has not signed in and been allowed to see it.
