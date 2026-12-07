# CLAUDE.md — MODO 2 Web Project

## 1. Project Overview & Business Rules
- **Project:** Official landing page and management portal for **MODO 2** (Zaragoza, Aragón).
- **Core Business Rules:**
  - **Official Name:** Always **MODO 2** (never "ASOCIACIÓN MODO 2").
  - **Public Address:** **Zaragoza, Aragón** (no Monzalbarba or country suffix).

## 2. Tech Stack, Folder Structure & Data Flow
- **Framework:** Astro 5 (`astro.config.mjs`) with Tailwind CSS (`@astrojs/tailwind`).
- **Directory Structure:**
  - `src/pages/index.astro`: Main single-page landing with fixed sidebar navigation and video carousel Hero.
  - `src/components/`:
    - `FilosofiaSede00.astro`: Manifesto, Founder status, Sede 00 / Parque 7 zones breakdown.
    - `CifrasPatrocinadoresFaq.astro`: Impact numbers, sponsors benefits, social media widgets, FAQ accordions.
    - `Airframe.astro`: AIRFRAME national alliance module and allied association placeholder cards.
    - `CalendarioActividades.astro`: Operational calendar module for park use and activities.
    - `TransparenciaInscripcion.astro`: Unified lead form.
  - `src/config/site.ts`: Centralized configuration for slots, contacts, social links, and media assets.
  - `functions/api/solicitud.ts`: Cloudflare Pages Function handling lead form submissions (`POST`), syncing contacts with **Brevo CRM (v3)** and sending transactional emails to Directiva and user.
  - `public/docs/` & `public/media/`: Official PDF statutes, H.264 video clips, and high-contrast imagery.

## 3. Design Guidelines (`DESIGN.md`)
- **Aesthetic:** High-performance technical precision, eSports inspired (Movistar KOI / UCAM vibe), HUD/OSD telemetry overlays. Zero generic AI gradients or drop shadows.
- **Color Palette:**
  - Background: `#090A0D` (Deep carbon)
  - Blocks/Cards: `#12141A` (Matte anthracite)
  - Accent / Action: `#f5d033` (Technical yellow)
  - Text: `#D1D5DB` (Technical off-white)
  - Borders: `1px` solid `#26282E`
- **Typography:**
  - Headings: *Barlow Condensed* (Display, uppercase, bold)
  - Body: *Space Grotesk* (Modern readability)
  - Telemetry / Code / Badges: *JetBrains Mono* (OSD precision)

## 4. Useful Commands
* **Install dependencies:** `npm install`
* **Development server:** `npm run dev`
* **Production build:** `npm run build`
* **Preview production build:** `npm run preview`

## 5. Strict Workflow & Governance Rules
1. **No Assumptions:** Never assume business rules or unstated requirements; always verify against project docs or ask the user.
2. **File Modification Limit:** Always request explicit confirmation before modifying more than 2 files in a single turn.
3. **Style & Consistency:** Strictly adhere to `DESIGN.md` and existing Astro/Tailwind component patterns.
4. **Build Verification:** Always run `npm run build` and verify successful compilation before marking any task as complete.
5. **Security & Tooling:**
   - **NVIDIA SkillSpector:** Guard hook configured (`.claude/hooks/skillspector-guard.sh` registered in `.claude/settings.json` under PreToolUse for Bash) to inspect external repository clones and MCP installations.
   - **Specialized Skills:**
     - `impeccable`: Frontend review, UI polish, and design system adherence.
     - `claudemen`: Cross-session persistent memory management (`memory/`).
     - `taste`: Aesthetic judgment and visual refinement.
     - `mirofish`: Functional end-to-end web testing and verification.
