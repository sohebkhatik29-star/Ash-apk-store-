import { useState } from 'react';
import { Menu, Search, Shield, X } from 'lucide-react';
import { Link, useRouter } from '../lib/router';
import { useStore } from '../context/StoreContext';
import { SearchBar } from './SearchBar';

export function Navbar() {
  const { pathname } = useRouter();
  const { isAdmin } = useStore();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);

  const navItems = [
    { label: 'Home', to: '/' },
    { label: 'All Apps', to: '/apps' },
    { label: 'Categories', to: '/categories' },
    { label: 'About', to: '/about' },
  ];

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4 lg:gap-8">
        <Link
          to="/"
          className="inline-flex items-center gap-2.5 text-lg font-display font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
        >
          <span className="w-8 h-8 rounded-lg bg-teal-700 text-white flex items-center justify-center font-display font-extrabold text-sm">
            A
          </span>
          ASH STORE
        </Link>

        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
          {navItems.map((item) => {
            const active =
              item.to === '/' ? pathname === '/' : pathname.startsWith(item.to);
            return (
              <Link
                key={item.to}
                to={item.to}
                className={`whitespace-nowrap shrink-0 py-1 transition-colors border-b-2 ${
                  active
                    ? 'text-teal-700 border-teal-700'
                    : 'border-transparent hover:text-slate-900'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="hidden lg:block flex-1 max-w-sm">
          <SearchBar placeholder="Search apps (e.g. Story TV)..." />
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              setMobileSearchOpen((prev) => !prev);
              setMobileOpen(false);
            }}
            aria-label="Toggle search"
            className="lg:hidden p-2.5 rounded-lg text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <Search className="w-5 h-5" />
          </button>

          <Link
            to={isAdmin ? '/admin' : '/admin/login'}
            className="hidden sm:inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-medium hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
          >
            <Shield className="w-3.5 h-3.5" />
            {isAdmin ? 'Admin Panel' : 'Admin'}
          </Link>

          <button
            type="button"
            onClick={() => {
              setMobileOpen((prev) => !prev);
              setMobileSearchOpen(false);
            }}
            aria-label="Toggle navigation menu"
            className="md:hidden p-2.5 rounded-lg text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {mobileSearchOpen && (
        <div className="lg:hidden px-4 pb-3 pt-2 border-t border-slate-100 bg-white">
          <SearchBar
            placeholder="Search apps, developers..."
            onAfterNavigate={() => setMobileSearchOpen(false)}
          />
        </div>
      )}

      {mobileOpen && (
        <div className="md:hidden border-t border-slate-200 bg-white px-4 py-4 space-y-1">
          {navItems.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              onClick={() => setMobileOpen(false)}
              className="block px-3 py-2.5 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-50 hover:text-teal-700"
            >
              {item.label}
            </Link>
          ))}
          <Link
            to="/contact"
            onClick={() => setMobileOpen(false)}
            className="block px-3 py-2.5 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-50 hover:text-teal-700"
          >
            Contact Us
          </Link>
          <div className="pt-2 border-t border-slate-100">
            <Link
              to={isAdmin ? '/admin' : '/admin/login'}
              onClick={() => setMobileOpen(false)}
              className="flex items-center justify-center gap-2 w-full px-4 py-2.5 rounded-lg bg-slate-900 text-white text-sm font-medium"
            >
              <Shield className="w-4 h-4" />
              {isAdmin ? 'Admin Panel' : 'Admin Login'}
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
