import { RouterProvider, useRouter } from './lib/router';
import { StoreProvider } from './context/StoreContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { HomePage } from './pages/HomePage';
import { AllAppsPage } from './pages/AllAppsPage';
import { CategoriesPage } from './pages/CategoriesPage';
import { AppDetailsPage } from './pages/AppDetailsPage';
import { SearchResultsPage } from './pages/SearchResultsPage';
import {
  AboutPage,
  ContactPage,
  DisclaimerPage,
  NotFoundPage,
  PrivacyPolicyPage,
  TermsPage,
} from './pages/StaticPages';
import { AdminLoginPage } from './pages/AdminLoginPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';

function AppRoutes() {
  const { pathname } = useRouter();
  const normalized = pathname === '/' ? '/' : pathname.replace(/\/+$/, '');

  let content = <NotFoundPage />;

  if (normalized === '/') {
    content = <HomePage />;
  } else if (normalized === '/apps') {
    content = <AllAppsPage />;
  } else if (normalized.startsWith('/apps/')) {
    const slug = normalized.slice('/apps/'.length);
    if (slug && !slug.includes('/')) {
      content = <AppDetailsPage slug={slug} />;
    }
  } else if (normalized === '/categories') {
    content = <CategoriesPage />;
  } else if (normalized.startsWith('/categories/')) {
    const slug = normalized.slice('/categories/'.length);
    if (slug && !slug.includes('/')) {
      content = <CategoriesPage activeCategorySlug={slug} />;
    }
  } else if (normalized === '/search') {
    content = <SearchResultsPage />;
  } else if (normalized === '/about') {
    content = <AboutPage />;
  } else if (normalized === '/contact') {
    content = <ContactPage />;
  } else if (normalized === '/privacy') {
    content = <PrivacyPolicyPage />;
  } else if (normalized === '/terms') {
    content = <TermsPage />;
  } else if (normalized === '/disclaimer') {
    content = <DisclaimerPage />;
  } else if (normalized === '/admin/login') {
    content = <AdminLoginPage />;
  } else if (normalized === '/admin') {
    content = <AdminDashboardPage />;
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <Navbar />
      <main className="flex-1">{content}</main>
      <Footer />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <RouterProvider>
        <StoreProvider>
          <AppRoutes />
        </StoreProvider>
      </RouterProvider>
    </ErrorBoundary>
  );
}
