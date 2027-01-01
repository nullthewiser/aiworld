# Architecture

## Components
```mermaid
flowchart LR
  subgraph Clients
    W[Web and desktop]
    M[Mobile]
    X[Xbox / bridge clients]
  end
  W -- "HTTPS REST" --> E[Traefik edge]
  E -- mTLS --> G[Gateway / BFF]
  G -- "OIDC over mTLS" --> I[Identity: OpenIddict]
  G -- "gRPC over mTLS" --> N[Nakama + sidecar]
  M -.->|"device sign-in, local stack only"| N
  N --> R[packages/domain: pure game rules]
  N -- "TLS + client cert" --> DB[(PostgreSQL)]
  I -- "TLS + client cert" --> DB
  G -. "OTLP over mTLS" .-> O[Grafana, Loki, Tempo, Prometheus]
  I -. "OTLP over mTLS" .-> O
```

Who may call whom, and how certificates are issued, is in [security](security.md).

## Layers
| Layer | Rule |
| --- | --- |
| Domain | Pure functions and data. No network, database or clock. |
| Backend | Loads, calls the domain, writes atomically. The only writer. |
| Clients | Ask; never decide points, coins or stats. |
| AI | Chooses among allowed actions; cannot set state. |

## Domain model
```mermaid
classDiagram
  Pet "1" --> "1..4" Guardian
  Pet "1" --> "0..*" Invite
  Guardian "1" --> "0..*" CareDay
  Pet : nature (fixed at birth)
  Pet : nurture (shaped by care)
  Pet : needs, purse, achievements
  Guardian : share of custody
```

## Rules
- **Age:** one real day is one day of life: baby, child (3), teen (10), adult (18), elder (50). Lifespan is about 55 to 85 days, then the animal retires to a memory garden.
- **Nature and nurture:** temperament is half fixed traits, half upbringing.
- **Parent factor:** visits compared with your custody share, and warm versus harsh actions, over seven days. Being single, a couple or co-parents is never scored by itself.
- **Absence:** needs and trust fall to a floor. Neglect never kills.
- **Fair play:** each action counts a limited number of times a day.
- **Tuning:** numbers, points and policies are data; see [changing the rules](rules.md).
- **Privacy:** closed by default; see [privacy and social](privacy-and-social.md).

## Economy
| Free | Costs coins |
| --- | --- |
| visit, forage, play, teach, comfort, scold, jobs | treat, toy, book |

Coins enter through a welcome grant, a daily visit bonus (wallet) and jobs (the animal's purse). They cannot be cashed out. Real money is not handled; selling coins later needs each store's in-app purchase system and legal review.

## API (Nakama RPCs)
`pet_create`, `pet_get`, `pet_care`, `pet_visit`, `pet_invite`, `pet_accept`, `pet_leave`, `pet_work`, `shop_buy`, `pet_setting`, `pet_gesture`, `pet_meet`, `prefs_set`. Leaderboard: `care_points`.

## Quality targets
| Concern | Approach |
| --- | --- |
| Cheating | server-only writes, daily caps |
| Concurrent guardians | version-checked writes; the client retries |
| Money-like safety | wallet and animal change together or not at all |
| Privacy | non-guardians see no needs, coins or guardian list |

## Still to design
Moving the world screen and AI decisions onto the backend (then retiring `apps/server` and `packages/core`), moderation, account deletion, notifications, cloud deployment of Nakama.
