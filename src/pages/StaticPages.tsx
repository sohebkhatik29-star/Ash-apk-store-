import React, { useEffect, useState } from 'react';
import { CheckCircle2, Mail, Send, ShieldCheck } from 'lucide-react';
import { Link } from '../lib/router';
import { applySeoMeta } from '../lib/seo';
import { submitContactMessage } from '../lib/db';

export function AboutPage() {
  useEffect(() => {
    applySeoMeta({
      title: 'About Us – Authorized Android App Distribution | ASH STORE',
      description:
        'Learn how ASH STORE curates, verifies, and distributes authorized Android applications with transparent release metadata.',
      path: '/about',
    });
  }, []);

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12 space-y-8">
      <div className="space-y-3">
        <h1 className="font-display text-3xl font-bold text-slate-900">About ASH STORE</h1>
        <p className="text-base text-slate-600 leading-relaxed">
          ASH STORE is an independent Android web marketplace focused on clear release
          metadata, fast discovery across mobile and desktop browsers, and strictly authorized
          software distribution.
        </p>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-5 text-sm sm:text-base text-slate-600 leading-relaxed">
        <h2 className="font-display text-xl font-bold text-slate-900 flex items-center gap-2">
          <ShieldCheck className="w-5 h-5 text-teal-700" />
          Our Distribution &amp; Verification Standards
        </h2>
        <p>
          Every application listed on ASH STORE must be submitted with verified distribution
          permission from the developer or rights holder. We strictly reject pirated, cracked,
          or unauthorized modified packages.
        </p>
        <p>
          Rather than making misleading automated claims, every listing displays an explicit
          verification status (<strong className="text-slate-900">Verified</strong>,{' '}
          <strong className="text-slate-900">Pending Review</strong>, or{' '}
          <strong className="text-slate-900">Rejected</strong>), exact version number, file size,
          Android compatibility, and SHA-256 checksums for hosted APK packages.
        </p>
      </div>
    </div>
  );
}

export function ContactPage() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    applySeoMeta({
      title: 'Contact Us – Developer Inquiries & Support | ASH STORE',
      description:
        'Contact ASH STORE administrators to submit authorized Android applications, report broken links, or request takedowns.',
      path: '/contact',
    });
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (name.trim().length < 2) {
      setError('Please enter your name (at least 2 characters).');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Please enter a valid email address.');
      return;
    }
    if (subject.trim().length < 3) {
      setError('Please enter a subject.');
      return;
    }
    if (message.trim().length < 10) {
      setError('Please enter a message of at least 10 characters.');
      return;
    }

    setSubmitting(true);
    try {
      await submitContactMessage({ name, email, subject, message });
      setSubmitted(true);
      setName('');
      setEmail('');
      setSubject('');
      setMessage('');
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to send your message right now. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12 space-y-8">
      <div className="space-y-2">
        <h1 className="font-display text-3xl font-bold text-slate-900">Contact Us</h1>
        <p className="text-sm sm:text-base text-slate-600">
          Submit developer app requests, report unavailable packages, or contact ASH STORE
          administration directly.
        </p>
      </div>

      {submitted ? (
        <div className="bg-white border border-emerald-200 rounded-2xl p-8 text-center space-y-4">
          <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <h2 className="font-display text-xl font-bold text-slate-900">Message Received</h2>
          <p className="text-sm text-slate-600 max-w-md mx-auto">
            Your message has been securely saved to the ASH STORE Admin Inbox for review.
          </p>
          <button
            type="button"
            onClick={() => setSubmitted(false)}
            className="px-4 py-2 rounded-lg bg-teal-700 text-white text-sm font-medium hover:bg-teal-800 cursor-pointer"
          >
            Send Another Message
          </button>
        </div>
      ) : (
        <form
          onSubmit={handleSubmit}
          className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-5"
        >
          {error && (
            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-800">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="contact-name" className="block text-xs font-medium text-slate-700 mb-1.5">
                Your Name
              </label>
              <input
                id="contact-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Jane Developer"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-teal-700"
              />
            </div>
            <div>
              <label htmlFor="contact-email" className="block text-xs font-medium text-slate-700 mb-1.5">
                Email Address
              </label>
              <input
                id="contact-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-teal-700"
              />
            </div>
          </div>

          <div>
            <label htmlFor="contact-subject" className="block text-xs font-medium text-slate-700 mb-1.5">
              Subject
            </label>
            <input
              id="contact-subject"
              type="text"
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="App submission, broken link report, or copyright inquiry"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-teal-700"
            />
          </div>

          <div>
            <label htmlFor="contact-message" className="block text-xs font-medium text-slate-700 mb-1.5">
              Message
            </label>
            <textarea
              id="contact-message"
              rows={5}
              required
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Provide details including app name, official developer website, or question..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-teal-700"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-teal-700 text-white text-sm font-medium hover:bg-teal-800 disabled:opacity-60 transition-colors cursor-pointer"
          >
            {submitting ? <Mail className="w-4 h-4 animate-pulse" /> : <Send className="w-4 h-4" />}
            {submitting ? 'Sending...' : 'Send Message'}
          </button>
        </form>
      )}
    </div>
  );
}

export function PrivacyPolicyPage() {
  useEffect(() => {
    applySeoMeta({
      title: 'Privacy Policy | ASH STORE',
      description: 'Read how ASH STORE handles visitor privacy, download counters, and contact form data.',
      path: '/privacy',
    });
  }, []);

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12 space-y-6">
      <h1 className="font-display text-3xl font-bold text-slate-900">Privacy Policy</h1>
      <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-4 text-sm sm:text-base text-slate-600 leading-relaxed">
        <p>
          ASH STORE allows visitors to browse, search, and access public Android application
          listings without creating an account or submitting personal data.
        </p>
        <p>
          When you click a Download button, ASH STORE increments an aggregate download counter for
          that application. We do not collect device IMEI numbers, contacts, or precise location
          data.
        </p>
        <p>
          Information submitted voluntarily via the Contact Us page (name, email address, and
          message) is stored securely in our protected database and accessible only to authorized
          ASH STORE administrators for responding to your inquiry.
        </p>
        <p>
          Third-party applications downloaded from external developer URLs are governed by their
          respective developers&apos; privacy policies, which we link directly on app detail pages
          whenever provided.
        </p>
      </div>
    </div>
  );
}

export function TermsPage() {
  useEffect(() => {
    applySeoMeta({
      title: 'Terms and Conditions | ASH STORE',
      description: 'Terms and conditions governing the use of ASH STORE and authorized Android app downloads.',
      path: '/terms',
    });
  }, []);

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12 space-y-6">
      <h1 className="font-display text-3xl font-bold text-slate-900">Terms &amp; Conditions</h1>
      <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-4 text-sm sm:text-base text-slate-600 leading-relaxed">
        <p>
          By accessing ASH STORE, you agree to use the platform strictly for lawful discovery and
          authorized installation of Android software.
        </p>
        <p>
          Publishers and administrators may only upload or link applications for which they hold
          explicit legal distribution rights or open-source licensing permissions.
        </p>
        <p>
          ASH STORE reserves the right to unpublish, reject, or remove any application listing at any
          time upon notice of copyright infringement, policy violation, or security concern.
        </p>
      </div>
    </div>
  );
}

export function DisclaimerPage() {
  useEffect(() => {
    applySeoMeta({
      title: 'Disclaimer – Safety & Copyright Notice | ASH STORE',
      description: 'Read ASH STORE safety verification disclosure, copyright compliance policy, and external link disclaimer.',
      path: '/disclaimer',
    });
  }, []);

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12 space-y-6">
      <h1 className="font-display text-3xl font-bold text-slate-900">Disclaimer</h1>
      <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-4 text-sm sm:text-base text-slate-600 leading-relaxed">
        <p>
          All trademarks, logos, and application names displayed on ASH STORE belong to their
          respective owners and developers.
        </p>
        <p>
          ASH STORE does not host or promote pirated, cracked, patched, or unauthorized modified APK
          files. Listings marked &ldquo;Pending Review&rdquo; have not completed manual review and
          are not represented as virus-free. Users should always verify APK signatures and download
          only from trusted developers.
        </p>
        <p>
          If you are a copyright holder and believe a listing requires review or removal, please
          reach out through our{' '}
          <Link to="/contact" className="text-teal-700 font-medium hover:underline">
            Contact Us
          </Link>{' '}
          page for prompt action.
        </p>
      </div>
    </div>
  );
}

export function NotFoundPage() {
  useEffect(() => {
    applySeoMeta({
      title: '404 Page Not Found | ASH STORE',
      description: 'The requested page could not be found on ASH STORE.',
      path: window.location.pathname,
      noIndex: true,
    });
  }, []);

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-16 text-center">
      <div className="bg-white border border-slate-200 rounded-2xl p-10 space-y-4">
        <p className="font-mono text-xs font-semibold text-teal-700">404</p>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900">
          Page Not Found
        </h1>
        <p className="text-sm text-slate-600 max-w-md mx-auto">
          The page or application URL you entered does not exist or may have been moved.
        </p>
        <div className="pt-2 flex flex-wrap justify-center gap-3">
          <Link
            to="/"
            className="px-5 py-2.5 rounded-xl bg-teal-700 text-white text-sm font-medium hover:bg-teal-800"
          >
            Return Home
          </Link>
          <Link
            to="/apps"
            className="px-5 py-2.5 rounded-xl border border-slate-200 text-slate-700 text-sm font-medium hover:bg-slate-50"
          >
            Browse All Apps
          </Link>
        </div>
      </div>
    </div>
  );
}
