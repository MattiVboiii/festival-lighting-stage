# Security

Festival Lighting Studio is a client-side public beta. Projects and audio stay in the browser.

## Reporting

If you find a security issue, do not open a public ticket with exploit details. Contact the maintainers privately and include:

- A description of the issue
- Steps to reproduce
- The browser and app version

## Scope notes

- The app does not authenticate users or store server-side project data.
- WASM analysis workers and models are served from the same origin as the app.
- Treat imported audio and project files as untrusted local input.
