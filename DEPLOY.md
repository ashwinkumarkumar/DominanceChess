# Deployment Guide for Dominance Chess

Dominance Chess is built with **Bun** and **TypeScript** as a server-side application. It cannot be hosted on static sites like Netlify or GitHub Pages because it needs a running server to calculate bot moves and validate rules.

## Recommended: Railway (Easiest)

1.  **Push to GitHub**: Ensure this code is pushed to your GitHub repository.
2.  **Sign up/Login**: Go to [railway.app](https://railway.app/).
3.  **New Project**: Click "New Project" -> "Deploy from GitHub repo".
4.  **Select Repository**: Choose `DominanceChess`.
5.  **Done**: Railway will detect the `Dockerfile` automatically and deploy your app.

## Alternative: Render

1.  **Sign up/Login**: Go to [render.com](https://render.com/).
2.  **New Web Service**: Click "New" -> "Web Service".
3.  **Connect GitHub**: Select your repository.
4.  **Runtime**: Select **Docker**.
5.  **Deploy**: Click "Create Web Service".

## Local Docker Testing (Optional)

If you have Docker installed, you can test the build locally:

```bash
docker build -t evilchess .
docker run -p 3000:3000 evilchess
```

Then open `http://localhost:3000`.
