# React + Vite

## AI Health Assistant setup

The assistant uses Google's Gemini Developer API from the backend. Create an API key in Google AI Studio, then copy `backend/.env.example` to `backend/.env` and set `GEMINI_API_KEY`. The default model is `gemini-3.5-flash-lite`; change `GEMINI_MODEL` if needed. Keep the key in the backend environment only. The frontend sends authenticated chat requests to `/api/ai` and never receives the provider key.

Run the backend from the `backend` directory (`npm run dev`) and the frontend from the project root (`npm run dev`). The user must sign in through the backend. If the key is missing or Gemini is unavailable, the chat shows an error and does not return a demo answer. Chat history is stored in MongoDB under the authenticated user and only chat messages are sent to Gemini; saved medicines and medical history are not included.

See [Gemini API key setup](https://ai.google.dev/gemini-api/docs/api-key) and the [Gemini Developer API pricing](https://ai.google.dev/gemini-api/docs/pricing) for current account requirements, quotas, and pricing.

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and [`typescript-eslint`](https://typescript-eslint.io) in your project.
