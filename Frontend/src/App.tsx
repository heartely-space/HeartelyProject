import { useState } from 'react'
import { Link, Route, Routes } from 'react-router-dom'
import {
  ForgotPasswordPage,
  RegisterPage,
  ResendVerificationPage,
  ResetPasswordPage,
  SignInPage,
  VerifyEmailPage,
} from './auth/AuthPages'
import { useAuth } from './auth/AuthContext'
import './App.css'

const NAV_LINKS = ['How It Works', 'Stories', 'Long Distance', 'About']

function Nav() {
  const [open, setOpen] = useState(false)
  const [logoutError, setLogoutError] = useState('')
  const { user, loading, signOut } = useAuth()

  async function handleSignOut() {
    setLogoutError('')
    try {
      await signOut()
      setOpen(false)
    } catch {
      setLogoutError('Unable to sign out right now. Please try again.')
    }
  }

  return (
    <nav className="nav">
      <div className="nav-container">
        <a href="#" className="nav-logo">
          heartely
        </a>
        <div className="nav-links">
          {NAV_LINKS.map(l => (
            <a key={l} href={`#${l.toLowerCase().replace(/\s+/g, '-')}`} className="nav-link">
              {l}
            </a>
          ))}
          {!loading && !user && <Link to="/sign-in" className="nav-link">Sign in</Link>}
          {!loading && user && <button className="nav-link nav-logout" onClick={handleSignOut}>Sign out</button>}
        </div>
        {!loading && !user && <Link to="/register" className="nav-cta">Create account</Link>}
        {!loading && user && <span className="nav-user-name">{user.name}</span>}
        <button className="nav-toggle" onClick={() => setOpen(!open)} aria-label="Toggle menu">
          <svg width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2">
            {open
              ? <><path d="M6 6l12 12M6 18L18 6" /></>
              : <><path d="M4 6h16M4 12h16M4 18h16" /></>}
          </svg>
        </button>
      </div>
      {open && (
        <div className="nav-mobile">
          {NAV_LINKS.map(l => (
            <a key={l} href={`#${l.toLowerCase().replace(/\s+/g, '-')}`}
              className="nav-mobile-link" onClick={() => setOpen(false)}>
              {l}
            </a>
          ))}
          {!user && <Link to="/sign-in" className="nav-mobile-link" onClick={() => setOpen(false)}>Sign in</Link>}
          {!user && <Link to="/register" className="nav-mobile-cta" onClick={() => setOpen(false)}>Create account</Link>}
          {user && <button className="nav-mobile-cta" onClick={handleSignOut}>Sign out</button>}
          {logoutError && <p className="auth-error" role="alert">{logoutError}</p>}
        </div>
      )}
    </nav>
  )
}

function Hero() {
  return (
    <section className="hero">
      <div className="hero-bg">
        <div className="hero-blob-1" />
        <div className="hero-blob-2" />
      </div>

      <div className="hero-container">
        <div>
          <span className="hero-badge">
            Relationship Wellness
          </span>
          <h1 className="hero-title">
            Check in with your{' '}
            <em>heart</em>,<br />
            not just your phone.
          </h1>
          <p className="hero-subtitle">
            Heartely helps couples build emotional closeness through daily check-ins, guided conversations, and shared moments — no matter the distance.
          </p>
          <div className="hero-cta-group">
            <Link to="/register" className="hero-cta-primary">
              Start for free
              <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M3 8h10M9 4l4 4-4 4" /></svg>
            </Link>
            <a href="#how-it-works" className="hero-cta-secondary">
              See how it works
            </a>
          </div>
          <div className="hero-social-proof">
            <div className="hero-avatars">
              {[
                'photo-1544005313-94ddf0286df2',
                'photo-1507003211169-0a1dd7228f2d',
                'photo-1517841905240-472988babdf9',
              ].map((id, i) => (
                <img key={i} src={`https://images.unsplash.com/${id}?w=64&h=64&fit=crop&auto=format`}
                  alt="User" />
              ))}
            </div>
            <p className="hero-social-text">
              <strong>12,400+</strong> couples closer today
            </p>
          </div>
        </div>

        <div className="hero-image-container">
          <div className="hero-image-wrapper">
            <img
              src="https://images.unsplash.com/photo-1522098543979-ffc7f79a56c4?w=720&h=900&fit=crop&auto=format"
              alt="Couple sharing a tender moment"
              className="hero-image"
            />
            <div className="hero-image-overlay" />
          </div>
          <div className="hero-floating-card">
            <p className="hero-floating-card-label">Today's check-in</p>
            <p className="hero-floating-card-text">"How full does your heart feel right now?"</p>
            <div className="hero-hearts">
              {[1,2,3,4,5].map(n => (
                <div key={n} className={`hero-heart ${n <= 4 ? 'active' : 'inactive'}`}>
                  {n <= 4 ? '♥' : '○'}
                </div>
              ))}
            </div>
          </div>
          <div className="hero-streak-card">
            <p className="hero-streak-label">Streak</p>
            <p className="hero-streak-number">47</p>
            <p className="hero-streak-text">days together</p>
          </div>
        </div>
      </div>
    </section>
  )
}

const STEPS = [
  {
    num: '01',
    title: 'Daily Heart Check-In',
    body: 'Each morning, answer one tender question about how you\'re feeling. It takes 60 seconds and opens a window into your emotional world.',
    img: 'photo-1515377905703-c4788e51af15',
  },
  {
    num: '02',
    title: 'Receive Guided Conversations',
    body: 'Based on your check-in, Heartely surfaces prompts that help you and your partner talk about what matters — without the awkward silence.',
    img: 'photo-1516589091380-5d8e87df6999',
  },
  {
    num: '03',
    title: 'Share From the Heart',
    body: 'Send voice notes, drawings, or heartfelt text directly to your partner. No likes, no feeds — just the two of you.',
    img: 'photo-1542649035-3870e73a2c5d',
  },
  {
    num: '04',
    title: 'Build Your Love Story',
    body: 'Every moment is woven into a living story you can revisit together — a timeline of your relationship\'s emotional journey.',
    img: 'photo-1501196354995-cbb51c65aaea',
  },
]

function HowItWorks() {
  return (
    <section id="how-it-works" className="how-it-works">
      <div className="section-container">
        <div className="section-header">
          <span className="section-label">How it works</span>
          <h2 className="section-title">
            Four small rituals.<br />
            <em>Infinite closeness.</em>
          </h2>
        </div>

        <div className="steps-grid">
          {STEPS.map((step, i) => (
            <div key={i} className="step-card">
              <div className="step-image-container">
                <img
                  src={`https://images.unsplash.com/${step.img}?w=600&h=300&fit=crop&auto=format`}
                  alt={step.title}
                  className="step-image"
                />
                <div className="step-image-overlay" />
                <span className="step-number">
                  {step.num}
                </span>
              </div>
              <div className="step-content">
                <h3 className="step-title">{step.title}</h3>
                <p className="step-body">{step.body}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

const STORIES = [
  {
    quote: "Before Heartely, we'd go weeks without really talking. Now we check in every morning and it's become the best part of our day.",
    name: "Sofia & Marco",
    detail: "Together 3 years · Milan & London",
    img: 'photo-1522098543979-ffc7f79a56c4',
  },
  {
    quote: "The conversation prompts saved us. We thought we knew everything about each other. We didn't.",
    name: "James & Priya",
    detail: "Together 7 years · Toronto",
    img: 'photo-1474552226712-ac0f0961a954',
  },
  {
    quote: "I cried reading back through our story timeline on our anniversary. Two years of real moments, right there.",
    name: "Aisha & Daniel",
    detail: "Together 2 years · Nairobi & New York",
    img: 'photo-1529665253569-6d01c0eaf7b6',
  },
]

function Stories() {
  const [active, setActive] = useState(0)
  return (
    <section id="stories" className="stories-section">
      <div className="section-container">
        <div className="stories-header">
          <div>
            <span className="section-label">Stories</span>
            <h2 className="section-title">
              Couples who found<br />
              <em>their language</em>
            </h2>
          </div>
          <div className="stories-pagination">
            {STORIES.map((_, i) => (
              <button key={i} onClick={() => setActive(i)}
                className={`story-dot ${i === active ? 'active' : ''}`}
                aria-label={`Story ${i + 1}`} />
            ))}
          </div>
        </div>

        <div className="stories-content">
          <div className="story-image-container">
            <img
              key={active}
              src={`https://images.unsplash.com/${STORIES[active].img}?w=600&h=600&fit=crop&auto=format`}
              alt={STORIES[active].name}
              className="story-image"
            />
            <div className="story-image-caption">
              <p className="story-name">{STORIES[active].name}</p>
              <p className="story-detail">{STORIES[active].detail}</p>
            </div>
          </div>

          <div className="story-content-area">
            <blockquote className="story-quote">
              "{STORIES[active].quote}"
            </blockquote>
            <div className="story-hearts">{'♥ ♥ ♥ ♥ ♥'}</div>
            <div className="story-divider" />
            <div className="story-list">
              {STORIES.map((s, i) => (
                <button key={i} onClick={() => setActive(i)}
                  className={`story-button ${i === active ? 'active' : ''}`}>
                  <p className="story-button-name">{s.name}</p>
                  <p className="story-button-detail">{s.detail}</p>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

function LongDistance() {
  return (
    <section id="long-distance" className="long-distance-section">
      <div className="long-distance-container">
        <div>
          <span className="ld-badge">Long Distance</span>
          <h2 className="ld-title">
            Miles apart.<br />
            <em>Hearts together.</em>
          </h2>
          <p className="ld-description">
            Long-distance is hard. Heartely was built with it in mind — synchronized check-ins across time zones, countdown moments, and a shared space that makes the distance feel smaller.
          </p>
          <ul className="ld-features">
            {[
              'Time-zone aware daily check-ins',
              'Shared countdowns to your next meeting',
              'Async voice messages and drawings',
              'Morning & evening sync rituals',
            ].map(item => (
              <li key={item} className="ld-feature">
                <span className="ld-feature-icon">♥</span>
                <span className="ld-feature-text">{item}</span>
              </li>
            ))}
          </ul>
          <Link to="/register" className="ld-cta">
            Try free for 14 days
          </Link>
        </div>

        <div className="ld-demo-container">
          <div className="ld-demo-card">
            <img
              src="https://images.unsplash.com/photo-1470225620780-dba8ba36b745?w=600&h=700&fit=crop&auto=format"
              alt="Long distance connection"
              className="ld-demo-image"
            />
            <div className="ld-demo-content">
              <div className="ld-time-display">
                <div className="ld-time-info">
                  <p>You · London</p>
                  <p>11:42 PM</p>
                </div>
                <div className="ld-time-info-right">
                  <p>Sofia · Tokyo</p>
                  <p>7:42 AM</p>
                </div>
              </div>
              <div className="ld-divider" />
              <div className="ld-countdown">
                <p className="ld-countdown-label">Next time together</p>
                <div className="ld-countdown-grid">
                  {[['23', 'Days'], ['14', 'Hours'], ['07', 'Mins']].map(([n, l]) => (
                    <div key={l} className="ld-countdown-item">
                      <p className="ld-countdown-number">{n}</p>
                      <p className="ld-countdown-unit">{l}</p>
                    </div>
                  ))}
                </div>
              </div>
              <div className="ld-message">
                <p className="ld-message-text">"Just thinking of you before bed 🌙 How was your morning?"</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

const FEATURES = [
  { icon: '♥', title: 'Heart Check-In', body: 'Daily emotional temperature check — just one question, honestly answered.' },
  { icon: '💬', title: 'Guided Conversations', body: 'Prompts calibrated to where you both are emotionally, not generic icebreakers.' },
  { icon: '📖', title: 'Your Love Story', body: 'A living timeline of your relationship\'s emotional journey, beautifully told.' },
  { icon: '🔒', title: 'Fully Private', body: 'No feeds, no likes. Your love is yours alone — encrypted and never sold.' },
  { icon: '📜', title: 'Love Certificate', body: 'Mark milestones with a personal certificate you can print and keep forever.' },
  { icon: '🌍', title: 'Any Distance', body: 'Built for long-distance and local couples equally — closeness isn\'t geographic.' },
]

function Features() {
  return (
    <section className="features-section">
      <div className="section-container">
        <div className="features-header">
          <span className="section-label">Everything you need</span>
          <h2 className="section-title">
            Designed for real love,<br />
            <em>not perfect love</em>
          </h2>
        </div>
        <div className="features-grid">
          {FEATURES.map(f => (
            <div key={f.title} className="feature-card">
              <span className="feature-icon">{f.icon}</span>
              <h3 className="feature-title">{f.title}</h3>
              <p className="feature-body">{f.body}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

function Trust() {
  return (
    <section id="about" className="trust-section">
      <div className="trust-container">
        <div>
          <span className="trust-badge">Why trust us</span>
          <h2 className="trust-title">
            Built with care.<br />
            <em>Grounded in science.</em>
          </h2>
          <p className="trust-description">
            Heartely was developed with relationship therapists and emotional wellness researchers. Every prompt, every feature is grounded in Gottman Method principles and attachment theory.
          </p>
          <div className="trust-stats">
            {[
              { stat: '94%', label: 'report feeling more connected' },
              { stat: '3.2×', label: 'more meaningful conversations' },
              { stat: '47 days', label: 'average streak length' },
              { stat: '12K+', label: 'couples worldwide' },
            ].map(s => (
              <div key={s.stat} className="trust-stat-card">
                <p className="trust-stat-number">{s.stat}</p>
                <p className="trust-stat-label">{s.label}</p>
              </div>
            ))}
          </div>
        </div>
        <div className="trust-image-container">
          <img
            src="https://images.unsplash.com/photo-1491438590914-bc09fcaaf77a?w=600&h=750&fit=crop&auto=format"
            alt="Trust and connection"
            className="trust-image"
          />
          <div className="trust-testimonial">
            <p className="trust-quote">"The most intimate app I've ever used."</p>
            <p className="trust-author">— Dr. Elena Vasquez, Relationship Therapist</p>
          </div>
        </div>
      </div>
    </section>
  )
}

function CTA() {
  return (
    <section id="get-started" className="cta-section">
      <div className="cta-container">
        <h2 className="cta-title">
          Your love story<br />
          starts <em>today</em>
        </h2>
        <p className="cta-subtitle">
          Free for 14 days. No credit card required. Just you, your partner, and a little more heart.
        </p>
        <div className="cta-buttons">
          <Link to="/register" className="cta-button-primary">
            Begin your story free
          </Link>
          <a href="#how-it-works" className="cta-button-secondary">
            Learn more
          </a>
        </div>
        <p className="cta-footer-text">
          Available on iOS & Android · GDPR compliant · End-to-end encrypted
        </p>
      </div>
    </section>
  )
}

function Footer() {
  return (
    <footer className="footer">
      <div className="footer-content">
        <div>
          <p className="footer-brand-name">heartely</p>
          <p className="footer-brand-tagline">Emotional wellness for couples, built on love and science.</p>
        </div>
        <div className="footer-links">
          {[
            { title: 'Product', links: ['How It Works', 'Stories', 'Long Distance', 'Certificate'] },
            { title: 'Company', links: ['About', 'Blog', 'Careers', 'Press'] },
            { title: 'Legal', links: ['Privacy', 'Terms', 'Security', 'GDPR'] },
          ].map(col => (
            <div key={col.title}>
              <p className="footer-column-title">{col.title}</p>
              <ul className="footer-column-list">
                {col.links.map(l => (
                  <li key={l}><a href="#" className="footer-link">{l}</a></li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
      <div className="footer-bottom">
        <p className="footer-copyright">© 2026 Heartely Inc. Made with ♥</p>
        <p className="footer-copyright">All rights reserved</p>
      </div>
    </footer>
  )
}

function LandingPage() {
  return (
    <div className="app-container">
      <Nav />
      <Hero />
      <HowItWorks />
      <Stories />
      <LongDistance />
      <Features />
      <Trust />
      <CTA />
      <Footer />
    </div>
  )
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/sign-in" element={<SignInPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/verify-email" element={<VerifyEmailPage />} />
      <Route path="/verification/resend" element={<ResendVerificationPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />
      <Route path="*" element={<LandingPage />} />
    </Routes>
  )
}
