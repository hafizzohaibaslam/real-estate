# Sapphire Gardens - Interactive Real Estate Demo

An interactive real estate visualization platform showcasing a **fictional demo society** in Lahore, Pakistan. Built with Next.js, React Three Fiber, and modern web technologies.

**🏠 This is a demo application with synthetic data - not a real housing society.**

## Features

### Views
- **Masterplan (2D):** Beautiful illustrated vector site plan with roads, parks, and plot labels
- **3D Model:** Immersive 3D scene with houses, trees, water features, and walkable streets
- **Park View:** Close-up illustrated view of central park with surrounding plots
- **Walk Mode:** First-person exploration of the society streets

### Product Features
- **Search & Filter:** Find plots by block, size, type, status, price range, and features
- **Payment Calculator:** Calculate down payment and monthly installments
- **Plot Comparison:** Compare up to 3 plots side by side
- **Shortlist:** Save favorite plots (localStorage)
- **Share:** WhatsApp sharing with deep links per plot
- **Mobile-First:** Responsive design with touch controls and bottom sheets

## Quick Start

```bash
cd web
npm install
npm run dev
```

Open http://localhost:3000

## Vercel Deployment

Zero-config deployment - connect GitHub repo and deploy from `/web` directory.

```bash
cd web
npm run build  # Verify build passes locally
```

**No environment variables required.**

## Demo Data

The society data is **100% fictional** and generated for demonstration purposes:

- **Society:** Sapphire Gardens, Lahore (fictional)
- **Plots:** ~700 residential and commercial plots
- **Blocks:** A, B, C, D with realistic Pakistani planning
- **Road widths:** 100ft boulevard, 80/60ft avenues, 40/30ft streets
- **Plot sizes:** 5, 7, 10 marla, 1 kanal, 2 kanal (standard Pakistani sizes)
- **Amenities:** Parks, mosque, school, hospital, sports ground, lake
- **Prices:** Realistic Lahore market ranges (demo only)

All status badges, prices, and approval marks are **demo data for illustration only**.

## Project Structure

```
├── scripts/                 # Data generation
│   └── generate_society.ts  # Society generator (deterministic seed)
├── extraction/              # Legacy extraction scripts (reference only)
└── web/                     # Next.js app (deploy this)
    ├── src/
    │   ├── app/             # Pages and routes
    │   ├── components/      # React components
    │   └── store/           # Zustand state management
    └── public/data/         # Generated society.json
```

## Tech Stack

- **Frontend:** Next.js 16, React 19, TypeScript, Tailwind CSS
- **3D:** React Three Fiber v9, Three.js, @react-three/drei v10
- **State:** Zustand
- **Animation:** Framer Motion
- **Fonts:** Inter (Google Fonts)

## Regenerating Society Data

```bash
cd scripts
npx ts-node generate_society.ts
```

The generator uses a deterministic seed for reproducible output.

## License

MIT - Demo application for educational and portfolio purposes.

**Disclaimer:** This is a fictional demonstration. Any resemblance to real housing societies, prices, or availability is coincidental. Do not use for actual real estate transactions.
