// ---------------------------------------------------------------------------
// Multi-Renderer Portfolio Engine — Phase 1 Sandbox
//
// This file is the SINGLE SOURCE OF TRUTH for the sandbox proof of concept.
//
// The architecture separates three layers:
//   • Layer 0 — Evidence:   immutable artifacts (images, code, docs, video)
//   • Layer 1 — Narrative:  what the evidence means (problem / execution / insight)
//   • Layer 2 — Rendering:  how it is shown (classic | enhanced | museum…)
//
// The renderer and the active perspective ("lens") are state — never duplicated
// copy. Every renderer reads from the exact same objects below, so updating a
// description once updates it everywhere.
// ---------------------------------------------------------------------------

export type Perspective =
  | "builder"
  | "inventor"
  | "leader"
  | "creative"
  | "musician"
  | "curious";

export type Renderer = "classic" | "enhanced";

export type SecurityTier = "public" | "private";

export type EvidenceType = "image" | "code" | "document" | "video";

export type Maturity = "deployed" | "prototype" | "exploration";

// Mirrors the production MaturityTag dot colors so Classic matches the live site.
export const MATURITY_COLORS: Record<Maturity, string> = {
  deployed: "#3f6f12",
  prototype: "#2f74c0",
  exploration: "#b07515",
};

export interface Evidence {
  id: string;
  type: EvidenceType;
  /** Retained for data shape; every artifact is now presented fully open. */
  securityTier: SecurityTier;
  /** Optional uppercase eyebrow shown above the caption. */
  eyebrow?: string;
  /** Human-readable description of the artifact — always shown, fully open. */
  label: string;
  /** Path to the artifact. If an image is missing the UI reports its path. */
  path: string;
}

export interface Narrative {
  problem: string;
  execution: string;
  insight: string;
}

export interface SandboxProject {
  id: string;
  title: string;
  subtitle: string;
  type: string;
  status: string;
  /** Production index fields — let Classic mirror the live homepage rows. */
  summary: string;
  thumbLabel: string;
  maturity: Maturity;
  maturityLabel: string;
  href: string;
  /** Optional custom call-to-action label. Falls back to "Explore {title}". */
  ctaLabel?: string;
  /** Optional featured-artifact fields used when this project anchors the V2
   *  executive feed. All copy is drawn from existing vetted narrative/status. */
  featuredKicker?: string;
  featuredImage?: string;
  highlights?: string[];
  /** Foundation for future Attune tone modes (internal labels). Presentation is
   *  a static preview for now — the live tone slider is a later phase. */
  toneModes?: string[];
  metadata: {
    date: string;
    hardware: string;
    tags: string[];
  };
  perspectives: Perspective[];
  evidence: Evidence[];
  narrative: Narrative;
}

// ---------------------------------------------------------------------------
// Top-level positioning (Layer 1). iOS is now woven into the thesis so the
// native-mobile track sits alongside spatial, AI, and web work.
// ---------------------------------------------------------------------------

export const MASTER = {
  name: "Josh Rosenkranz",
  role: "Apple technologist and experience systems designer",
  thesis:
    "I turn long-term human observation into working systems — across Apple customer experience, technical troubleshooting, AI, spatial computing, games, teaching, and the web.",
  capabilities:
    "technical problem solving · product systems · coaching and facilitation · AI-assisted development · spatial interaction · creative technology",
};

// ---------------------------------------------------------------------------
// The lens definitions. "Perspective" and "Renderer" are independent controls,
// so any lens can be paired with any renderer without duplicating content.
// ---------------------------------------------------------------------------

export interface Lens {
  id: Perspective;
  label: string;
  blurb: string;
}

export const LENSES: Lens[] = [
  {
    id: "builder",
    label: "Builder",
    blurb: "Shipping prototypes — native iOS, visionOS, and the web.",
  },
  {
    id: "inventor",
    label: "Inventor",
    blurb: "New interaction models for spatial and emotionally-aware computing.",
  },
  {
    id: "leader",
    label: "Leader",
    blurb: "Scaling teams, training, and launch delivery across Apple retail.",
  },
  {
    id: "creative",
    label: "Creative",
    blurb: "Designing spaces where human expression takes the lead.",
  },
  {
    id: "musician",
    label: "Musician",
    blurb: "Engineering sound and the rooms where music gets made.",
  },
  {
    id: "curious",
    label: "Curious",
    blurb: "Browse everything — no particular lens.",
  },
];

// Node 1 — audience identities. Each maps to an underlying lens that drives the
// renderers' sorting/spotlight. (Contextual label swaps come later; for now the
// throne simply shows the chosen identity.)
export interface Identity {
  id: string;
  label: string;
  lens: Perspective;
}

export const IDENTITIES: Identity[] = [
  { id: "recruiter", label: "Recruiter", lens: "leader" },
  { id: "hiring-manager", label: "Hiring Manager", lens: "leader" },
  { id: "design-leader", label: "Design Leader", lens: "creative" },
  { id: "product-leader", label: "Product Leader", lens: "inventor" },
  { id: "engineering-manager", label: "Engineering Manager", lens: "builder" },
  { id: "career-experience-host", label: "Career Experience Host", lens: "leader" },
  { id: "music-collaborator", label: "Music Collaborator", lens: "musician" },
  { id: "curious-human", label: "Curious Human", lens: "curious" },
];

// Node 2 — site-version options. The control is a conceptual "Site" selector:
// the closed keycap reads "Site: New" / "Site: Classic" and the bloom presents
// each version with an icon and a short explanatory sublabel. V3/V4 remain on
// the roadmap, shown frosted. `navName` is the short word the closed keycap
// pairs with "Site:" — kept separate from the bloom `label` on purpose.
export interface ExperienceOption {
  id: string;
  label: string;
  navName?: string;
  icon?: string;
  sublabel?: string;
  renderer?: Renderer;
  available: boolean;
}

export const EXPERIENCES: ExperienceOption[] = [
  {
    id: "enhanced",
    label: "New Site",
    navName: "New",
    icon: "✨",
    sublabel: "Visual project showcase & adaptive prototypes",
    renderer: "enhanced",
    available: true,
  },
  {
    id: "classic",
    label: "Classic Site",
    navName: "Classic",
    icon: "🏛️",
    sublabel: "Original portfolio layout & core history",
    renderer: "classic",
    available: true,
  },
  { id: "museum", label: "Museum", available: false },
  { id: "roombridge", label: "Spatial Room", available: false },
];

// ---------------------------------------------------------------------------
// Layer 0 + Layer 1 — the project database.
//
// Content is drawn from the live case studies so the proof of concept makes no
// claims the real portfolio doesn't already make.
//
// Note on evidence paths:
//   • RoomBridge images exist in /public/work — they render for real.
//   • RelicWorld images point at the canonical case-study files in
//     /public/images/projects (relicworld-zone-reveal|carrying-state|
//     retry-lockout.png), the same verified screenshots the live /work/worldtag
//     Field Validation gallery renders. If an asset is ever absent the figure
//     collapses gracefully (no placeholder, no broken frame).
//   • Every artifact is presented fully open — no gated/vault treatment.
// ---------------------------------------------------------------------------

export const PORTFOLIO_DATABASE: SandboxProject[] = [
  {
    id: "universal-adaptive-crown",
    title: "Universal Adaptive Crown",
    subtitle: "An interactive lab for tactile navigation on the web.",
    type: "Interaction Design Prototype",
    status: "Live interaction lab · December 2026",
    summary:
      "Try an edge-on 3D dial that opens as you drag, scrolls with your finger, and lets you browse checkpoints before committing.",
    thumbLabel: "Interaction",
    maturity: "prototype",
    maturityLabel: "Interactive Prototype",
    href: "/work/universal-adaptive-crown?test=fullscreen",
    ctaLabel: "Try the Crown Lab",
    metadata: {
      date: "December 2026",
      hardware: "Web · touch and pointer",
      tags: ["Interaction Design", "Touch Gestures", "React", "TypeScript"],
    },
    perspectives: ["builder", "inventor", "leader", "creative", "curious"],
    evidence: [],
    narrative: {
      problem:
        "Scrolling works well for nearby content. Longer pages need a way to explore distant checkpoints without losing your place.",
      execution:
        "A single 3D dial translates and rotates into view as you drag from the edge. Vertical movement scrolls the page content. Holding the dial disengages the clutch so you can browse checkpoints and confirm one when ready.",
      insight:
        "The live controls let you compare how geometry, materials, scroll gain, and release tolerance change the feel of the same gesture.",
    },
  },
  {
    id: "contextual-browsing-history",
    title: "Contextual Browsing History",
    subtitle: "Revisit pages by their connection to the tab you’re in.",
    type: "Interaction Design Prototype",
    status: "Interactive demo with sample history · December 2026",
    summary:
      "Switch between sample tabs and use the Crown to find earlier visits about the same topic.",
    thumbLabel: "Browsing",
    maturity: "prototype",
    maturityLabel: "Interactive Prototype",
    href: "/work/universal-adaptive-crown?test=fullscreen&history=1",
    ctaLabel: "Try Contextual Browsing History",
    metadata: {
      date: "December 2026",
      hardware: "Web · touch and pointer",
      tags: ["Interaction Design", "Browser Navigation", "Information Architecture"],
    },
    perspectives: ["builder", "inventor", "leader", "creative", "curious"],
    evidence: [],
    narrative: {
      problem:
        "A chronological browser history makes it hard to pick up a research thread after visiting unrelated pages.",
      execution:
        "The prototype groups sample visits by their relationship to the current tab. Switch between the iPhone and headphone examples, then turn the Crown to revisit pages on each topic.",
      insight:
        "From the iPhone product page, a camera review from two days earlier is the next step back in the same thread.",
    },
  },
  {
    id: "roombridge",
    title: "RoomBridge",
    subtitle: "Familiar rooms become viewfinders and vehicles.",
    type: "spatial prototype",
    status: "Early visionOS prototype · built and tested on Apple Vision Pro",
    summary:
      "Familiar rooms become viewfinders and vehicles — anchoring, glass surfaces, and environment selection on Vision Pro.",
    thumbLabel: "Vision Pro",
    maturity: "prototype",
    maturityLabel: "Early visionOS prototype",
    href: "/work/roombridge",
    featuredKicker: "Spatial computing prototype for Apple Vision Pro",
    featuredImage: "/work/roombridge-surfaces.png",
    highlights: [
      "Built and tested on device",
      "32 spatial planes mapped in prototype capture",
      "Room-scale transformation system",
    ],
    metadata: {
      date: "June 2025",
      hardware: "Apple Vision Pro",
      tags: ["visionOS", "Spatial Anchors", "Interaction Design"],
    },
    perspectives: ["builder", "inventor", "creative", "curious"],
    evidence: [
      {
        id: "rb_01",
        type: "image",
        securityTier: "public",
        label: "Surface detection — 32 planes mapped across the studio.",
        path: "/work/roombridge-surfaces.png",
      },
      {
        id: "rb_02",
        type: "image",
        securityTier: "public",
        label: "An anchored glass panel floating over the desk.",
        path: "/work/roombridge-glass-panel.png",
      },
      {
        id: "rb_03",
        type: "image",
        securityTier: "public",
        label: "Anchored panels and spatial anchor points.",
        path: "/work/roombridge-anchors.png",
      },
      {
        id: "rb_04",
        type: "image",
        securityTier: "public",
        label: "The room as canvas — spatial points across the space.",
        path: "/work/roombridge-room.png",
      },
      {
        id: "rb_05",
        type: "document",
        securityTier: "public",
        label:
          "Complete Glass Elevator interaction storyboard and panel-anchor configurations.",
        path: "/assets/roombridge-elevator-spec.pdf",
      },
    ],
    narrative: {
      problem:
        "Spatial computing still mostly floats flat windows into your living room. RoomBridge asks a different question: what if the room itself became the interface — physically safe and fully mapped, but visually transformed into a vehicle, a viewport, or a destination?",
      execution:
        "I set up a dedicated visionOS workspace and, through AI-assisted development, built and tested the prototype on device. I directed the interaction model, the spatial anchoring behavior, the glass-surface treatment, and the Glass Elevator concept — then iterated against how it actually felt to wear and move through a transformed room.",
      insight:
        "Presence comes from anchoring to the real room, not replacing it. Safety and comfort are interaction requirements, not afterthoughts. And once the room becomes the canvas, gaze and voice carry far more of the experience than hand controls.",
    },
  },
  {
    id: "bunkerbattle",
    title: "BunkerBattle",
    subtitle: "A playable multiplayer game where Battleship becomes a physical space.",
    type: "multiplayer game systems & product prototype",
    status: "Published playable Roblox prototype · active 2026",
    summary:
      "A published Roblox multiplayer prototype built around physical court claiming, bunker placement, match lifecycle, telemetry, mobile play, and repeated playtesting.",
    thumbLabel: "Roblox",
    maturity: "prototype",
    maturityLabel: "Published playable prototype",
    href: "/work/bunkerbattle",
    featuredKicker: "Playable multiplayer system shaped by real play",
    featuredImage: "/images/projects/bunkerbattle-placement-clean.webp",
    highlights: [
      "Published Roblox experience with a complete human match loop",
      "Three recorded live matches produced 217 turns with four timeouts",
      "Telemetry, persistence, mobile interaction, and computer-opponent prototyping",
    ],
    metadata: {
      date: "Active 2026",
      hardware: "Roblox · mobile · desktop",
      tags: ["Game Systems", "Telemetry", "Mobile UX", "Playtesting", "GitHub Workflow"],
    },
    perspectives: ["builder", "inventor", "leader", "creative", "curious"],
    evidence: [
      {
        id: "bb_01",
        type: "image",
        securityTier: "public",
        eyebrow: "Published gameplay",
        label:
          "Mobile bunker-placement flow in the published Roblox experience, including the next-bunker prompt and computer-opponent option.",
        path: "/images/projects/bunkerbattle-placement-clean.webp",
      },
    ],
    narrative: {
      problem:
        "A simple Battleship-like mechanic becomes a systems problem once the board is a place people physically move through: claiming, private setup, readiness, turn communication, incomplete setup, quitting, persistence, mobile controls, and reset all have to work together.",
      execution:
        "I direct BunkerBattle's product behavior, rules, interaction model, priorities, acceptance criteria, playtests, telemetry, and iteration. Development is managed in GitHub with documented decisions and test plans, using AI coding agents as implementation partners.",
      insight:
        "The strongest rules are the ones that survive first-time players. Instrumenting live matches turns confusion, timing, and failure states into evidence for the next product decision.",
    },
  },
  {
    id: "relicworld",
    title: "RelicWorld",
    subtitle: "Field-tested spatial game rules built on noisy real-world location input.",
    type: "spatial game & interaction prototype",
    status: "Field-tested iOS prototype · 2025 to 2026",
    summary:
      "An iOS spatial prototype exploring road-aware placement, nested game zones, GPS hysteresis, carrying state, and interaction rules tested outdoors.",
    thumbLabel: "Spatial game",
    maturity: "prototype",
    maturityLabel: "Field-tested spatial prototype",
    href: "/work/worldtag",
    featuredKicker: "Spatial game systems tested in the real world",
    highlights: [
      "Road-aware target placement using walking-route geometry",
      "Nested zone and chamber state with hysteresis for GPS boundary jitter",
      "On-device field testing around real streets and physical movement",
    ],
    metadata: {
      date: "2025 to 2026",
      hardware: "iPhone · iOS",
      tags: ["SwiftUI", "MapKit", "Core Location", "Spatial Interaction"],
    },
    perspectives: ["builder", "inventor", "creative", "curious"],
    evidence: [
      {
        id: "rw_01",
        type: "image",
        securityTier: "public",
        eyebrow: "Field validation",
        label:
          "Zone reveal — the relic surfaces as you cross the inner chamber threshold.",
        path: "/images/projects/relicworld-zone-reveal.png",
      },
      {
        id: "rw_02",
        type: "image",
        securityTier: "public",
        eyebrow: "Field validation",
        label:
          "Carrying state — routing toward the nearest boundary exit with the relic.",
        path: "/images/projects/relicworld-carrying-state.png",
      },
      {
        id: "rw_03",
        type: "image",
        securityTier: "public",
        eyebrow: "Field validation",
        label:
          "Retry lockout — a compromised escape triggers the retry-lockout loop.",
        path: "/images/projects/relicworld-retry-lockout.png",
      },
      {
        id: "rw_04",
        type: "code",
        securityTier: "public",
        label:
          "The three-phase spatial state machine — Explore → Trigger → Escape — with dual hysteresis buffers.",
        path: "/assets/relicworld-spatial-state-machine.swift",
      },
    ],
    narrative: {
      problem:
        "Outdoor spatial play has to turn drifting GPS, roads, fences, headings, and physical movement into rules that feel stable and fair.",
      execution:
        "I evolved an iOS field prototype from coordinate proximity into a three-phase spatial state machine with route-aware placement, nested zones, contextual routing, and hysteresis buffers, then tested it on-device outdoors.",
      insight:
        "Presence and fairness depend on translating imperfect sensor data into interaction rules that feel deterministic to the person moving through them.",
    },
  },
  {
    id: "mindmeld",
    title: "MindMeld",
    subtitle: "AI systems forget how decisions were made. MindMeld doesn't.",
    type: "cross-AI prototype",
    status: "Active prototype",
    summary:
      "A user-owned reasoning archive queried live across Claude, Codex, and ChatGPT — preserving why decisions were made, not just what was decided.",
    thumbLabel: "Cross-AI",
    maturity: "prototype",
    maturityLabel: "Active prototype",
    href: "/work/mindmeld",
    metadata: {
      date: "Active prototype",
      hardware: "Web",
      tags: ["Claude", "Codex", "ChatGPT"],
    },
    perspectives: ["builder", "inventor", "curious"],
    evidence: [],
    narrative: {
      problem:
        "AI tools record what was decided but lose why — the reasoning evaporates, so you can't audit or build on past decisions across tools.",
      execution:
        "I'm prototyping MindMeld: a user-owned reasoning archive queried live across Claude, Codex, and ChatGPT, preserving the why behind each decision rather than only the outcome.",
      insight:
        "Owning the reasoning trail — not just the outputs — is what makes cross-AI work accountable and cumulative.",
    },
  },
  {
    id: "between",
    title: "Between",
    subtitle: "Agent-guided, mediated workflows.",
    type: "web application prototype",
    status: "Working prototype · Next.js + Supabase",
    summary:
      "Agent-guided, mediated workflows explored through a working Next.js and Supabase prototype.",
    thumbLabel: "AI workflow",
    maturity: "prototype",
    maturityLabel: "Working prototype",
    href: "/work/between",
    metadata: {
      date: "Deployed",
      hardware: "Web",
      tags: ["Next.js", "Supabase", "Agents"],
    },
    perspectives: ["builder", "leader", "curious"],
    evidence: [],
    narrative: {
      problem:
        "High-stakes conversations and workflows often break down without a neutral structure to guide both sides toward a fair outcome.",
      execution:
        "I directed and iterated Between as a Next.js and Supabase prototype — shaping the mediation model, product constraints, workflow state, testing, and interaction behavior.",
      insight:
        "An agent earns trust by mediating the process, not by deciding the outcome — the structure is the product.",
    },
  },
  {
    id: "mindhub",
    title: "MindHub",
    subtitle: "Memory and identity that persist across AI tools.",
    type: "AI continuity prototype",
    status: "Early AI continuity prototype",
    summary:
      "Memory and identity that persist across AI tools — threads, continuity, retrieval, and governance.",
    thumbLabel: "Architecture",
    maturity: "prototype",
    maturityLabel: "Early AI continuity prototype",
    href: "/work/mindhub",
    metadata: {
      date: "Prototype",
      hardware: "Web",
      tags: ["Continuity", "Retrieval", "Governance"],
    },
    perspectives: ["builder", "inventor", "curious"],
    evidence: [],
    narrative: {
      problem:
        "AI tools each keep their own short memory, so context, identity, and the reasoning behind past decisions reset every time you switch between them.",
      execution:
        "I prototyped a continuity layer — threads, retrieval, and governance — that lets memory and identity persist across tools rather than resetting with each one.",
      insight:
        "Continuity is a governance problem as much as a storage one: what persists, who controls it, and how it's retrieved matter more than raw capacity.",
    },
  },
  {
    id: "attune",
    title: "Attune",
    subtitle:
      "Understanding tone and emotional context before misunderstandings happen.",
    type: "emotional-awareness concept",
    status: "Design exploration",
    summary:
      "An emotional-awareness and communication concept — helping people read tone and emotional context, with consent and gentle modes built in.",
    thumbLabel: "System concept",
    maturity: "exploration",
    maturityLabel: "Design exploration",
    href: "/work/attune",
    featuredKicker: "An emotional-awareness and communication concept",
    highlights: [
      "Reads tone and emotional context",
      "Consent built in from the start",
      "Gentle modes when someone needs quiet",
    ],
    toneModes: ["Analytical", "Balanced", "Human"],
    metadata: {
      date: "Design exploration",
      hardware: "Concept",
      tags: ["Emotional context", "Consent", "Accessibility"],
    },
    perspectives: ["inventor", "creative", "curious"],
    evidence: [],
    narrative: {
      problem:
        "Most people know what they feel. Fewer know how those feelings affect the people around them. Attune explores ways technology might help people better understand tone and emotional context before misunderstandings happen.",
      execution:
        "I designed Attune: real-time tone controls, explicit emotional consent, and gentle modes that scale back density and pacing when a person needs quiet.",
      insight:
        "Consent and tone belong in the core infrastructure, not as an optimization layer bolted on afterward.",
    },
  },
  {
    id: "arrival-integrity",
    title: "Arrival Integrity",
    subtitle: "Protecting the last five minutes of the trip.",
    type: "maps concept",
    status: "Design exploration · concept and mockups",
    summary:
      "Protecting the last five minutes of a trip — parking, walk time, and a calmer arrival in Apple Maps.",
    thumbLabel: "Maps concept",
    maturity: "exploration",
    maturityLabel: "Design exploration",
    href: "/work/arrival-integrity",
    metadata: {
      date: "Design exploration",
      hardware: "Concept",
      tags: ["Maps", "Context", "Wayfinding"],
    },
    perspectives: ["inventor", "builder", "curious"],
    evidence: [],
    narrative: {
      problem:
        "Maps optimize the highway and then abandon you for the hardest part — parking, walking distance, and the messy last five minutes of actually arriving.",
      execution:
        "I designed Arrival Integrity: a context-aware layer that recalibrates pacing and guidance as you near the destination threshold, expressed as concept mockups in an Apple Maps idiom.",
      insight:
        "The trip isn't over when the route ends; the calm of the arrival is the part people actually remember.",
    },
  },
  {
    id: "companion-health",
    title: "Companion Health",
    subtitle: "Quiet care signals for the beings who can't speak for themselves.",
    type: "platform concept",
    status: "Design exploration",
    summary:
      "A consent-first wellness platform for pets and caregiving relationships — with PetTag as the hardware endpoint.",
    thumbLabel: "Platform concept",
    maturity: "exploration",
    maturityLabel: "Design exploration",
    href: "/work/companion-health",
    metadata: {
      date: "Design exploration",
      hardware: "Concept · PetTag",
      tags: ["Consent-first", "Wellness", "Hardware endpoint"],
    },
    perspectives: ["inventor", "creative", "curious"],
    evidence: [],
    narrative: {
      problem:
        "The beings most in need of care — pets, and people who can't advocate for themselves — can't tell you when something is wrong.",
      execution:
        "I explored Companion Health, a consent-first wellness platform with PetTag as the hardware endpoint, surfacing quiet care signals from those relationships.",
      insight:
        "Care technology has to earn trust through consent first; the signal is only useful if the relationship around it is respected.",
    },
  },
  {
    id: "apple-experience-systems",
    title: "Apple Experience Systems",
    subtitle: "Turning long-term human observation into real-world retail systems.",
    type: "operational systems & team leadership",
    status: "Apple Retail · Genius and Product Zone Lead · since 2007",
    summary:
      "Apple Retail professional since 2007, including Genius and Product Zone Lead experience — prototyping service interactions, training playbooks, and spatial readiness.",
    thumbLabel: "Retail systems",
    maturity: "deployed",
    maturityLabel: "Live operational · Apple retail",
    href: "#",
    featuredKicker: "Operational systems & team leadership in Apple Retail",
    highlights: [
      "Apple Retail professional since 2007",
      "Genius and Product Zone Lead experience",
      "Vision Pro launch readiness participation",
    ],
    metadata: {
      date: "Apple Retail · since 2007",
      hardware: "Genius Bar · sales floor",
      tags: ["Retail systems", "Team training", "Spatial readiness"],
    },
    perspectives: ["leader", "builder", "curious"],
    evidence: [],
    narrative: {
      problem:
        "Large consumer environments tend to treat support and onboarding as rigid scripts, which misses the subtle human cues that decide how a moment actually lands.",
      execution:
        "An Apple Retail professional since 2007, including Genius and Product Zone Lead experience, I've treated the sales floor and the Genius Bar as live test beds — prototyping service interactions and writing position statements and training playbooks for teammates. I participated in Apple Vision Pro launch readiness and customer-experience execution in Apple Retail.",
      insight:
        "An operational system is only as strong as its human interface; you scale excellence by giving a team lightweight frameworks to listen and adapt, not a stricter rulebook.",
    },
  },
  {
    id: "sonic-experience-design",
    title: "Sonic Experience Design",
    subtitle: "Engineering the room and the signal so human expression can take over.",
    type: "record production & live sound",
    status: "Berklee · producer, mix engineer, songwriter, bassist",
    summary:
      "Music background spanning Berklee College of Music, studio tracking, live production, mixing, bass, and songwriting — including work in professional studios such as Conway Studios.",
    thumbLabel: "Studio",
    maturity: "deployed",
    maturityLabel: "Career body of work",
    href: "#",
    metadata: {
      date: "Career body of work",
      hardware: "Studio · stage",
      tags: ["Berklee", "Mix engineering", "Bass"],
    },
    perspectives: ["musician", "creative", "curious"],
    evidence: [],
    narrative: {
      problem:
        "Music creation is a vulnerable, high-bandwidth state that stalls the moment the surrounding technical setup feels clinical or high-friction.",
      execution:
        "My music background includes Berklee College of Music, studio tracking, live production, mixing, bass performance, and songwriting, with work in professional studio environments including Conway Studios — sculpting the acoustic and technical environment so the gear disappears and the performance leads.",
      insight:
        "Mixing many live tracks is the same discipline as designing an asynchronous system: track parallel streams, predict their interactions, and shape one visceral result — make the system invisible so the human comes through.",
    },
  },
  {
    id: "ai-music-voice",
    title: "Voice & Generative Music Models",
    subtitle: "Custom vocal models and generative arrangement inside real audio workflows.",
    type: "AI audio R&D",
    status: "Active R&D · voice synthesis & generative music",
    summary:
      "AI music workflows — hands-on use of custom vocal model tools including Audimee, and generative AI music tools inside real production workflows.",
    thumbLabel: "AI audio",
    maturity: "prototype",
    maturityLabel: "Active R&D",
    href: "#",
    metadata: {
      date: "Active R&D",
      hardware: "DAW · local AI",
      tags: ["Audimee", "Voice models", "Generative music"],
    },
    perspectives: ["musician", "inventor", "creative", "curious"],
    evidence: [],
    narrative: {
      problem:
        "Generative audio tools mostly sit outside the real production workflow, with no continuity between a producer's intent and the model's output.",
      execution:
        "My AI music workflows include hands-on use of custom vocal model tools, including Audimee, and generative AI music tools inside real production (DAW) workflows — bringing voice synthesis and model training into the production loop rather than a separate sandbox.",
      insight:
        "The leverage isn't a one-off generation; it's continuity — a model that carries the producer's intent through the whole arrangement.",
    },
  },
  {
    // Self-referential meta node: the multi-renderer engine that renders this
    // very page, entered as a first-class case study with its own /work route.
    // (The public "Inside My Process" page still lives independently at
    // /how-i-work; this node now leads to its dedicated case study instead.)
    id: "systemic-portfolio",
    title: "Systemic Portfolio Engine",
    subtitle:
      "An adaptive portfolio platform that reshapes project evidence around reviewer intent.",
    type: "Bespoke Web Application and UI Architecture",
    status: "Live production system",
    summary:
      "A working portfolio platform built as a product surface, using one project database to feed multiple reviewer specific views, audience lenses, featured project routing, and responsive case study pages.",
    thumbLabel: "Architecture",
    maturity: "deployed",
    maturityLabel: "Production Release",
    href: "/work/systemic-portfolio",
    ctaLabel: "Explore the System Architecture",
    metadata: {
      date: "June 2026",
      hardware: "Web",
      tags: [
        "Next.js",
        "React",
        "TypeScript",
        "Tailwind",
        "Vercel",
        "Interface Systems",
      ],
    },
    perspectives: ["builder", "leader", "creative", "curious", "inventor"],
    evidence: [],
    narrative: {
      problem:
        "Most portfolio sites flatten complex work into a fixed sequence of cards, forcing every reviewer through the same low context path regardless of their role, priorities, or attention window.",
      execution:
        "Built a dual renderer portfolio system with a single source of truth feeding both a detailed narrative view and a compact executive brief. The interface uses audience lenses, dynamic featured project selection, reusable data structures, responsive case study routes, and a tuned visual system designed for fast scanning without hiding depth.",
      insight:
        "The portfolio became more than a presentation layer. It became a working proof of product thinking, information architecture, systems design, and taste under real constraints.",
    },
  },
];
