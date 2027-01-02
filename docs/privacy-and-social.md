# Privacy and social

## Defaults
| Thing | Default | To open up |
| --- | --- | --- |
| Who can see or visit a character | nobody | every guardian agrees |
| Gestures from friends | off | every guardian agrees |
| Meeting other characters | off | both homes agree, and are friends |
| Leaderboard | not listed | the player opts in |
| Open chat | off | not offered until there is moderation |

Closing a setting needs one guardian and applies at once. Blocking a person overrides every setting. Inviting a co-guardian requires being friends, and they must accept. Friends and blocking are Nakama's built-in features.

## Your data
**Settings, Your data** downloads a JSON copy of what the game holds about you, or deletes your account after you
type your friend code. Characters only you look after are removed; shared ones stay with the other guardians.
Reports, sanctions and the audit log are kept, and an account under moderation or holding a staff role cannot be
deleted. The AI provider key is never exported. Deleting also removes your API keys and signs you out. The sign-in service keeps its own record of your sign-in, which
this does not yet remove.

## Performance recording
Off unless switched on (Settings, Performance, or `?perf` or `?bench` on the address). It holds frame times, what
was drawn, error messages from the screens, and the device's browser, processor, memory, screen and graphics chip,
with a random session number and no name. The desktop app keeps it on your computer unless a collector is named. A
hosted game passes it to its operator's monitoring. See [diagnostics](diagnostics.md).

## Outside services
| Service | Gets | Default |
| --- | --- | --- |
| Open-Meteo (weather) | city name taken from the time zone, and your IP address | on; turn off in Settings |
| OpenFreeMap (map tiles) | map area and IP address | only after "Show the real map" |
| GitHub (newer desktop version) | IP address and app version | on in the installed Windows and AppImage builds; off with Work offline |

Language, units and city are detected on the device. The exact location is never requested.

Open-Meteo's free service is for non-commercial use. A paid or ad-funded release needs its paid plan or a self-hosted copy.

## Not built
Posting to social media. Chat with the character. When social posting is added: off by default, each account linked explicitly, and every post approved by a person.
