import type { ReactNode } from "react";
import Link from "next/link";

type IconName =
  | "records"
  | "share"
  | "doctor"
  | "prescription"
  | "pharmacy"
  | "wellness"
  | "calendar"
  | "assistant"
  | "arrow"
  | "shield"
  | "check"
  | "heart";

function Icon({
  name,
  className,
}: {
  name: IconName;
  className?: string;
}) {
  const paths: Record<IconName, ReactNode> = {
    records: (
      <>
        <path d="M7 3.75h7l4 4v12.5H7a2 2 0 0 1-2-2v-12.5a2 2 0 0 1 2-2Z" />
        <path d="M14 3.75v4h4M8.5 12h5M8.5 15.5h7" />
      </>
    ),
    share: (
      <>
        <circle cx="7" cy="12" r="2.5" />
        <circle cx="17" cy="6" r="2.5" />
        <circle cx="17" cy="18" r="2.5" />
        <path d="m9.2 10.8 5.5-3.5M9.2 13.2l5.5 3.5" />
      </>
    ),
    doctor: (
      <>
        <path d="M8 4.5a4 4 0 0 0-4 4v2a4 4 0 0 0 4 4h1v1a4 4 0 0 0 8 0v-1" />
        <circle cx="16" cy="7" r="3" />
        <path d="M16 5.5v3M14.5 7h3M13 21v-1a4 4 0 0 1 8 0v1M4 21v-1a4 4 0 0 1 8 0v1" />
      </>
    ),
    prescription: (
      <>
        <path d="M7 3.75h7l4 4v12.5H7a2 2 0 0 1-2-2v-12.5a2 2 0 0 1 2-2Z" />
        <path d="M14 3.75v4h4M8.5 12h7M12 9v6M8.5 17h3" />
      </>
    ),
    pharmacy: (
      <>
        <path d="M4 10.5h16M5.5 10.5v9h13v-9M4 10.5l2-6h12l2 6" />
        <path d="M10 19.5v-5h4v5M12 6.5v3M10.5 8h3" />
      </>
    ),
    wellness: (
      <>
        <path d="M20.2 8.7c0 5.2-8.2 10.3-8.2 10.3S3.8 13.9 3.8 8.7A4.2 4.2 0 0 1 12 6.8a4.2 4.2 0 0 1 8.2 1.9Z" />
        <path d="M7.5 11h2l1.2-2.2 2.1 4.4 1.2-2.2h2.5" />
      </>
    ),
    calendar: (
      <>
        <rect x="4" y="5.5" width="16" height="15" rx="2" />
        <path d="M8 3.5v4M16 3.5v4M4 9.5h16M8 13h2M14 13h2M8 16.5h2" />
      </>
    ),
    assistant: (
      <>
        <path d="M12 3.5a8.5 8.5 0 0 0-8.5 8.5v4a2 2 0 0 0 2 2H7v-6H5M12 3.5a8.5 8.5 0 0 1 8.5 8.5v4a2 2 0 0 1-2 2H17v-6h2M9 21h4" />
        <path d="M12 7v5l3 2" />
      </>
    ),
    arrow: (
      <>
        <path d="M5 12h14M13 6l6 6-6 6" />
      </>
    ),
    shield: (
      <>
        <path d="M12 21s7-3.5 7-9V5l-7-2.5L5 5v7c0 5.5 7 9 7 9Z" />
        <path d="m9 12 2 2 4-4" />
      </>
    ),
    check: <path d="m5 12 4 4L19 6" />,
    heart: (
      <>
        <path d="M20.2 8.7c0 5.2-8.2 10.3-8.2 10.3S3.8 13.9 3.8 8.7A4.2 4.2 0 0 1 12 6.8a4.2 4.2 0 0 1 8.2 1.9Z" />
      </>
    ),
  };

  return (
    <svg
      aria-hidden="true"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.7"
      viewBox="0 0 24 24"
    >
      {paths[name]}
    </svg>
  );
}

const capabilities: {
  icon: IconName;
  title: string;
  description: string;
}[] = [
  {
    icon: "records",
    title: "Unified health records",
    description:
      "Keep your health history, reports, and care details organized in one place.",
  },
  {
    icon: "share",
    title: "Consent-based sharing",
    description:
      "Choose what to share, who can see it, and when access should end.",
  },
  {
    icon: "doctor",
    title: "Verified doctor access",
    description:
      "Connect with care providers through a clear, patient-first experience.",
  },
  {
    icon: "prescription",
    title: "Digital prescriptions",
    description:
      "Keep prescriptions easy to find and ready to share with your care team.",
  },
  {
    icon: "pharmacy",
    title: "Pharmacy verification",
    description:
      "Give pharmacies a straightforward way to verify a shared prescription.",
  },
  {
    icon: "wellness",
    title: "Wellness check-ins",
    description:
      "Make space for regular reflections on how you’re feeling and doing.",
  },
  {
    icon: "calendar",
    title: "Appointment booking",
    description:
      "Find a time that works and keep upcoming appointments in view.",
  },
  {
    icon: "assistant",
    title: "Wellness assistant",
    description:
      "Get helpful guidance for everyday wellness questions and next steps.",
  },
];

const steps = [
  {
    number: "01",
    title: "Bring your health story together",
    description:
      "Organize important records, prescriptions, and wellness details in one personal space.",
  },
  {
    number: "02",
    title: "Choose who to involve",
    description:
      "Find care, book an appointment, or share selected information when you decide.",
  },
  {
    number: "03",
    title: "Stay connected to your care",
    description:
      "Keep track of follow-ups, check-ins, and the people supporting your wellbeing.",
  },
];

const portals: {
  label: string;
  title: string;
  description: string;
  href: string;
}[] = [
  {
    label: "For individuals",
    title: "Patient portal",
    description:
      "Your health information, appointments, and wellbeing tools—together in one place.",
    href: "/patient/dashboard",
  },
  {
    label: "For care teams",
    title: "Doctor portal",
    description:
      "A clear workspace to connect with patients and access records they choose to share.",
    href: "/doctor/dashboard",
  },
  {
    label: "For pharmacies",
    title: "Pharmacy portal",
    description:
      "A practical way to review prescription details shared by the patient.",
    href: "/pharmacy/dashboard",
  },
];

function Brand({ light = false }: { light?: boolean }) {
  return (
    <a
      aria-label="HealthBridge AI home"
      className={`brand${light ? " brand-light" : ""}`}
      href="#home"
    >
      <span className="brand-mark">
        <Icon name="heart" />
        <span className="brand-cross">+</span>
      </span>
      <span className="brand-name">
        HealthBridge<span className="brand-ai">-AI</span>
      </span>
    </a>
  );
}

export default function Home() {
  return (
    <>
      <header className="site-header">
        <nav aria-label="Main navigation" className="nav-shell">
          <Brand />
          <div className="nav-links">
            <a href="#features">Features</a>
            <a href="#how-it-works">How it works</a>
            <a href="#patient-portal">For patients</a>
            <a href="#doctor-portal">For doctors</a>
          </div>
          <div className="nav-actions">
            <a className="sign-in-link" href="#portals">
              Sign in
            </a>
            <a className="button button-small button-primary" href="#get-started">
              Get started <Icon name="arrow" />
            </a>
          </div>
        </nav>
      </header>

      <main>
        <section aria-labelledby="hero-title" className="hero-section" id="home">
          <div className="hero-shell">
            <div className="hero-copy">
              <p className="eyebrow">
                <span className="eyebrow-dot" />
                A more connected way to care
              </p>
              <h1 id="hero-title">
                Your health, <span>in good hands.</span>
              </h1>
              <p className="hero-description">
                Bring your health information, care team, and everyday
                wellbeing into one thoughtful experience—designed around you.
              </p>
              <div className="hero-actions">
                <a className="button button-primary" href="#get-started">
                  Explore HealthBridge <Icon name="arrow" />
                </a>
                <a className="button button-secondary" href="#how-it-works">
                  See how it works
                </a>
              </div>
              <div className="hero-reassurance">
                <span className="reassurance-icon">
                  <Icon name="shield" />
                </span>
                <p>
                  Your information. <strong>Your choice.</strong>
                </p>
              </div>
            </div>

            <div
              aria-label="Illustration of a connected personal health dashboard"
              className="hero-visual"
              role="img"
            >
              <div className="visual-orbit orbit-one" />
              <div className="visual-orbit orbit-two" />
              <div className="visual-dot dot-one" />
              <div className="visual-dot dot-two" />
              <div className="visual-dot dot-three" />

              <div className="health-card">
                <div className="health-card-top">
                  <div>
                    <span className="card-overline">YOUR HEALTHSPACE</span>
                    <p className="card-greeting">A little more connected.</p>
                  </div>
                  <span className="card-avatar" aria-hidden="true">
                    <Icon name="heart" />
                  </span>
                </div>
                <div className="card-divider" />
                <div className="health-card-content">
                  <div className="record-icon">
                    <Icon name="records" />
                  </div>
                  <div className="record-copy">
                    <span className="record-label">Health records</span>
                    <span className="record-subtitle">
                      Your information, organized
                    </span>
                  </div>
                  <span aria-hidden="true" className="record-arrow">
                    <Icon name="arrow" />
                  </span>
                </div>
                <div className="share-card">
                  <div className="share-icon">
                    <Icon name="share" />
                  </div>
                  <div className="share-copy">
                    <strong>You’re in control</strong>
                    <span>Share only when you choose</span>
                  </div>
                  <span className="share-status">
                    <Icon name="check" />
                  </span>
                </div>
                <div className="care-team-row">
                  <span className="care-team-icon">
                    <Icon name="doctor" />
                  </span>
                  <div>
                    <span className="record-label">Your care, connected</span>
                    <span className="record-subtitle">
                      People and tools in one place
                    </span>
                  </div>
                  <div aria-hidden="true" className="avatar-stack">
                    <span>A</span>
                    <span>M</span>
                    <span>+</span>
                  </div>
                </div>
              </div>

              <div className="floating-note note-records">
                <span className="note-icon note-icon-teal">
                  <Icon name="records" />
                </span>
                <span>
                  <strong>Health records</strong>
                  <small>All together</small>
                </span>
              </div>
              <div className="floating-note note-care">
                <span className="note-icon note-icon-green">
                  <Icon name="heart" />
                </span>
                <span>
                  <strong>Care that connects</strong>
                  <small>On your terms</small>
                </span>
              </div>
            </div>
          </div>
          <div aria-hidden="true" className="hero-bottom-line" />
        </section>

        <section aria-labelledby="features-title" className="section features-section" id="features">
          <div className="section-shell">
            <div className="section-heading">
              <p className="eyebrow">One platform, thoughtful care</p>
              <h2 id="features-title">
                The pieces of your health, <span>working together.</span>
              </h2>
              <p className="section-intro">
                A considered set of tools to help patients, providers, and
                pharmacies stay connected throughout the care journey.
              </p>
            </div>
            <div className="capabilities-grid">
              {capabilities.map((capability) => (
                <article className="capability" key={capability.title}>
                  <span className="capability-icon">
                    <Icon name={capability.icon} />
                  </span>
                  <h3>{capability.title}</h3>
                  <p>{capability.description}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section
          aria-labelledby="how-title"
          className="section how-section"
          id="how-it-works"
        >
          <div className="section-shell">
            <div className="how-heading">
              <div>
                <p className="eyebrow">Simple by design</p>
                <h2 id="how-title">
                  Care that feels <span>more connected.</span>
                </h2>
              </div>
              <p className="section-intro">
                HealthBridge brings your care journey into focus, without
                making it more complicated.
              </p>
            </div>
            <div className="steps-grid">
              {steps.map((step) => (
                <article className="step" key={step.number}>
                  <span className="step-number">{step.number}</span>
                  <div className="step-rule" />
                  <h3>{step.title}</h3>
                  <p>{step.description}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section
          aria-labelledby="portals-title"
          className="section portals-section"
          id="portals"
        >
          <div className="section-shell">
            <div className="section-heading">
              <p className="eyebrow">Made for every part of care</p>
              <h2 id="portals-title">
                A better experience for <span>everyone involved.</span>
              </h2>
            </div>
            <div className="portals-grid">
              {portals.map((portal, index) => (
                <article
                  className="portal-card"
                  id={
                    index === 0
                      ? "patient-portal"
                      : index === 1
                        ? "doctor-portal"
                        : "pharmacy-portal"
                  }
                  key={portal.title}
                >
                  <span className="portal-label">{portal.label}</span>
                  <h3>{portal.title}</h3>
                  <p>{portal.description}</p>
                  <Link className="text-link" href={portal.href}>
                    Discover the portal <Icon name="arrow" />
                  </Link>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section
          aria-labelledby="privacy-title"
          className="privacy-section"
          id="privacy"
        >
          <div className="privacy-shell">
            <div className="privacy-copy">
              <p className="eyebrow eyebrow-light">
                <span className="eyebrow-dot" />
                Privacy, by design
              </p>
              <h2 id="privacy-title">
                Your health story belongs <span>to you.</span>
              </h2>
              <p>
                Sharing your health information should always be your decision.
                HealthBridge is designed to put you in control of what you
                share and with whom.
              </p>
              <ul className="privacy-points">
                <li>
                  <Icon name="check" />
                  Choose what information to share
                </li>
                <li>
                  <Icon name="check" />
                  Decide who can access it
                </li>
                <li>
                  <Icon name="check" />
                  Share only when it feels right
                </li>
              </ul>
            </div>
            <div aria-hidden="true" className="privacy-art">
              <div className="privacy-ring ring-outer" />
              <div className="privacy-ring ring-inner" />
              <div className="privacy-lock">
                <Icon name="shield" />
                <span className="lock-check">
                  <Icon name="check" />
                </span>
              </div>
              <span className="privacy-label privacy-label-top">
                Your choice
              </span>
              <span className="privacy-label privacy-label-bottom">
                Your information
              </span>
            </div>
          </div>
        </section>

        <section
          aria-labelledby="get-started-title"
          className="closing-section"
          id="get-started"
        >
          <div className="closing-content">
            <span className="closing-icon">
              <Icon name="heart" />
            </span>
            <p className="eyebrow">A healthier connection starts here</p>
            <h2 id="get-started-title">
              Make room for care <span>that comes together.</span>
            </h2>
            <p>
              Explore a more considered way to manage health and wellbeing.
            </p>
            <a
              className="button button-primary"
              href="mailto:hello@healthbridge-ai.example"
            >
              Get in touch <Icon name="arrow" />
            </a>
            <small>
              A concept experience. Contact details and portals are placeholders.
            </small>
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <div className="footer-shell">
          <div className="footer-main">
            <div className="footer-brand">
              <Brand />
              <p>
                A more thoughtful way to bring health, care, and wellbeing
                together.
              </p>
            </div>
            <div className="footer-links">
              <div>
                <h2>Explore</h2>
                <a href="#features">Features</a>
                <a href="#how-it-works">How it works</a>
                <a href="#portals">Portals</a>
              </div>
              <div>
                <h2>For you</h2>
                <a href="#patient-portal">Patients</a>
                <a href="#doctor-portal">Doctors</a>
                <a href="#pharmacy-portal">Pharmacies</a>
              </div>
              <div>
                <h2>About</h2>
                <a href="#privacy">Privacy</a>
                <a href="mailto:hello@healthbridge-ai.example">Contact</a>
                <a href="#home">About HealthBridge</a>
              </div>
            </div>
          </div>
          <div className="footer-bottom">
            <span>© HealthBridge-AI</span>
            <span>Designed to bring care closer together.</span>
          </div>
        </div>
      </footer>
    </>
  );
}
