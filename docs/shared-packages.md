# Shared packages

Generic library code lives in one repository shared across projects, not in this one. These are the families this
project references. None is wired into the code yet.

| Family | What it gives | Guide |
| --- | --- | --- |
| `payments` | Stripe and PayPal behind one .NET interface | [payments](https://github.com/nullthewiser/packages/blob/ai/payments/docs/payments.md) |
| `proto` | gRPC contracts for permissions, audit, notifications and files | [contracts](https://github.com/nullthewiser/packages/blob/ai/payments/docs/proto.md) |

## Build artifacts

Build only these two: run the
[Build packages](https://github.com/nullthewiser/packages/actions/workflows/build.yml) workflow with
`payments proto`, then download the artifact from the run.

The repository is private for now, so these links open only for people with access. The workflow appears once it is
merged to that repository's `main` and a build runner is registered.
