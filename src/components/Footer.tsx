import { Link } from '../lib/router';

export function Footer() {
  return (
    <footer className="bg-white border-t border-slate-200 mt-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
          <div className="md:col-span-2">
            <Link
              to="/"
              className="inline-flex items-center gap-2.5 text-lg font-display font-bold text-slate-900"
            >
              <span className="w-7 h-7 rounded-lg bg-teal-700 text-white flex items-center justify-center font-display font-extrabold text-xs">
                A
              </span>
              ASH STORE
            </Link>
            <p className="mt-3 text-sm text-slate-600 max-w-md leading-relaxed">
              Independent Android app marketplace distributing authorized APK packages and official
              developer releases with transparent version metadata and verification status.
            </p>
          </div>

          <div>
            <h4 className="text-sm font-semibold text-slate-900 mb-3">Marketplace</h4>
            <ul className="space-y-2 text-sm text-slate-600">
              <li>
                <Link to="/apps" className="hover:text-teal-700 transition-colors">
                  All Applications
                </Link>
              </li>
              <li>
                <Link to="/categories" className="hover:text-teal-700 transition-colors">
                  Categories
                </Link>
              </li>
              <li>
                <Link to="/about" className="hover:text-teal-700 transition-colors">
                  About Us
                </Link>
              </li>
              <li>
                <Link to="/contact" className="hover:text-teal-700 transition-colors">
                  Contact Us
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="text-sm font-semibold text-slate-900 mb-3">Legal &amp; Safety</h4>
            <ul className="space-y-2 text-sm text-slate-600">
              <li>
                <Link to="/privacy" className="hover:text-teal-700 transition-colors">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link to="/terms" className="hover:text-teal-700 transition-colors">
                  Terms &amp; Conditions
                </Link>
              </li>
              <li>
                <Link to="/disclaimer" className="hover:text-teal-700 transition-colors">
                  Disclaimer
                </Link>
              </li>
              <li>
                <Link to="/admin/login" className="hover:text-teal-700 transition-colors">
                  Admin Console
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 pt-6 border-t border-slate-100 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-slate-500">
          <p>&copy; {new Date().getFullYear()} ASH STORE. Authorized Android app distribution only.</p>
          <p>Only verified or developer-authorized releases are listed.</p>
        </div>
      </div>
    </footer>
  );
}
