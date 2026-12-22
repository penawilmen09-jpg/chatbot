# WILMEN AI

Generador de textos con inteligencia artificial real (Google Gemini, plan gratuito) en español: correos, publicaciones, historias, guiones, descripciones e ideas de negocio.

La clave de Gemini se guarda solo en el servidor, en la variable `GEMINI_API_KEY`. Nunca se escribe en el código ni se sube a GitHub.

## Conseguir la clave gratuita (desde el teléfono)

1. Abre https://aistudio.google.com/apikey en Chrome e inicia sesión con tu cuenta de Google.
2. Acepta los términos si te los pide y pulsa **Crear clave de API** (Create API key). Elige o crea un proyecto.
3. Copia la clave. No actives facturación ni pagos: el plan gratuito no los necesita.

## Configurarla en GitHub Codespaces

1. En GitHub abre https://github.com/settings/codespaces (Settings → Codespaces).
2. En **Secrets** pulsa **New secret**. Nombre: `GEMINI_API_KEY`. Valor: la clave copiada.
3. En **Repository access** elige el repositorio `chatbot` y guarda.
4. Crea el Codespace (**Code → Codespaces → Create codespace on main**). Si ya tenías uno abierto, reconstrúyelo o créalo de nuevo para que lea el secreto.
5. Abre el puerto 3000 desde la pestaña **Puertos** y usa el generador.

Sin clave, la aplicación muestra un aviso en español en lugar de generar texto.

Variable opcional: `GEMINI_MODEL` (por defecto `gemini-2.5-flash`; si no está disponible, la app busca otro modelo Flash automáticamente).

## Juego: La culpa de Brayan

Juego de plataformas en un solo archivo, `public/juego.html`. Con la app en marcha se abre en `/juego.html`; también funciona abriendo el archivo directamente en el navegador.

---


<a href="https://chatbot.ai-sdk.dev/demo">
  <img alt="Chatbot" src="app/(chat)/opengraph-image.png">
  <h1 align="center">Chatbot</h1>
</a>

<p align="center">
    Chatbot (formerly AI Chatbot) is a free, open-source template built with Next.js and the AI SDK that helps you quickly build powerful chatbot applications.
</p>

<p align="center">
  <a href="https://chatbot.ai-sdk.dev/docs"><strong>Read Docs</strong></a> ·
  <a href="#features"><strong>Features</strong></a> ·
  <a href="#model-providers"><strong>Model Providers</strong></a> ·
  <a href="#deploy-your-own"><strong>Deploy Your Own</strong></a> ·
  <a href="#running-locally"><strong>Running locally</strong></a>
</p>
<br/>

## Features

- [Next.js](https://nextjs.org) App Router
  - Advanced routing for seamless navigation and performance
  - React Server Components (RSCs) and Server Actions for server-side rendering and increased performance
- [AI SDK](https://ai-sdk.dev/docs/introduction)
  - Unified API for generating text, structured objects, and tool calls with LLMs
  - Hooks for building dynamic chat and generative user interfaces
  - Supports OpenAI, Anthropic, Google, xAI, and other model providers via AI Gateway
- [shadcn/ui](https://ui.shadcn.com)
  - Styling with [Tailwind CSS](https://tailwindcss.com)
  - Component primitives from [Radix UI](https://radix-ui.com) for accessibility and flexibility
- Data Persistence
  - [Neon Serverless Postgres](https://vercel.com/marketplace/neon) for saving chat history and user data
  - [Vercel Blob](https://vercel.com/storage/blob) for efficient file storage
- [Auth.js](https://authjs.dev)
  - Simple and secure authentication

## Model Providers

This template uses the [Vercel AI Gateway](https://vercel.com/docs/ai-gateway) to access multiple AI models through a unified interface. Models are configured in `lib/ai/models.ts` with per-model provider routing. Included models: Mistral, Moonshot, DeepSeek, OpenAI, and xAI.

### AI Gateway Authentication

**For Vercel deployments**: Authentication is handled automatically via OIDC tokens.

**For non-Vercel deployments**: You need to provide an AI Gateway API key by setting the `AI_GATEWAY_API_KEY` environment variable in your `.env.local` file.

With the [AI SDK](https://ai-sdk.dev/docs/introduction), you can also switch to direct LLM providers like [OpenAI](https://openai.com), [Anthropic](https://anthropic.com), [Cohere](https://cohere.com/), and [many more](https://ai-sdk.dev/providers/ai-sdk-providers) with just a few lines of code.

## Deploy Your Own

You can deploy your own version of Chatbot to Vercel with one click:

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/templates/next.js/chatbot)

## Running locally

You will need to use the environment variables [defined in `.env.example`](.env.example) to run Chatbot. It's recommended you use [Vercel Environment Variables](https://vercel.com/docs/projects/environment-variables) for this, but a `.env` file is all that is necessary.

> Note: You should not commit your `.env` file or it will expose secrets that will allow others to control access to your various AI and authentication provider accounts.

1. Install Vercel CLI: `npm i -g vercel`
2. Link local instance with Vercel and GitHub accounts (creates `.vercel` directory): `vercel link`
3. Download your environment variables: `vercel env pull`

```bash
pnpm install
pnpm db:migrate # Setup database or apply latest database changes
pnpm dev
```

Your app template should now be running on [localhost:3000](http://localhost:3000).
