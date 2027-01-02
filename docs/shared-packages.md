# Shared packages

Generic library code lives in one repository shared across projects, not in this one. These are the families this
project references. None is wired into the code yet.

| Family | What it gives | Guide |
| --- | --- | --- |
| `payments` | .NET: Stripe and PayPal. Also built for Node as WebAssembly, from the same code | [payments](https://github.com/nullthewiser/packages/blob/main/docs/payments.md) |

## Build artifacts

Build only this one: run the
[Build packages](https://github.com/nullthewiser/packages/actions/workflows/build.yml) workflow with
`payments`, then download the artifact from the run.

The repository is private for now, so these links open only for people with access.
The workflow needs a build runner registered on that repository.
