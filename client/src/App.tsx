import { Redirect, Switch, Route, useLocation } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ThemeProvider } from "@/lib/theme-provider";
import { ThemeToggle } from "@/components/theme-toggle";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/app-sidebar";
import { useAuth } from "@/hooks/use-auth";
import Login from "@/pages/login";
import NotFound from "@/pages/not-found";
import Dashboard from "@/pages/dashboard";
import MobileDashboard from "@/pages/mobile-dashboard";
import Customers from "@/pages/customers";
import CustomerDetail from "@/pages/customer-detail";
import Schedule from "@/pages/schedule";
import TechnicianWork from "@/pages/technician-work";
import NoAccess from "@/pages/no-access";
import { canOpenPage, opensOnTechView } from "@/lib/page-access";
import ServiceTicketReview from "@/pages/service-ticket-review";
import Services from "@/pages/services";
import Opportunities from "@/pages/opportunities";
import Invoices from "@/pages/invoices";
import Payments from "@/pages/payments";
import Communications from "@/pages/communications";
import Reports from "@/pages/reports";
import Settings from "@/pages/settings";
import PayInvoicePage from "@/pages/pay-invoice";
import SetPasswordPage from "@/pages/set-password";
import { PAY_LINK_PAGE_PREFIX } from "@shared/pay-link";
import { SET_PASSWORD_PAGE_PREFIX } from "@shared/user-login";

function Router() {
  const { user } = useAuth();
  const [location] = useLocation();
  // Pass 57 (C5.10): a bookmark or a link to a screen this role may not open says so instead of showing an empty one.
  if (!canOpenPage(user?.role, location)) return <NoAccess />;
  return (
    <Switch>
      <Route path="/">{opensOnTechView(user?.role) ? <Redirect to="/tech" replace /> : <Dashboard />}</Route>
      <Route path="/mobile-dashboard" component={MobileDashboard} />
      <Route path="/customers" component={Customers} />
      <Route path="/customers/:id" component={CustomerDetail} />
      <Route path="/schedule" component={Schedule} />
      <Route path="/tech" component={TechnicianWork} />
      <Route path="/service-ticket-review" component={ServiceTicketReview} />
      <Route path="/services" component={Services} />
      <Route path="/opportunities" component={Opportunities} />
      <Route path="/invoices" component={Invoices} />
      <Route path="/payments" component={Payments} />
      <Route path="/communications" component={Communications} />
      <Route path="/reports" component={Reports} />
      <Route path="/settings" component={Settings} />
      <Route component={NotFound} />
    </Switch>
  );
}

function AppLayout() {
  const [location] = useLocation();
  const { user, isLoading } = useAuth();
  const isFullscreenDashboard = location === "/mobile-dashboard";

  if (isLoading) {
    return null;
  }

  if (!user) {
    return <Login />;
  }

  if (isFullscreenDashboard) {
    return <Router />;
  }

  const style = {
    "--sidebar-width": "16rem",
    "--sidebar-width-icon": "3rem",
  };

  return (
    <SidebarProvider style={style as React.CSSProperties}>
      <div className="flex h-screen w-full">
        <AppSidebar />
        <div className="flex flex-col flex-1 min-w-0">
          <header className="flex items-center justify-between gap-2 p-2 border-b sticky top-0 z-50 bg-background">
            <SidebarTrigger data-testid="button-sidebar-toggle" />
            <ThemeToggle />
          </header>
          <main className="flex-1 overflow-auto">
            <Router />
          </main>
        </div>
      </div>
    </SidebarProvider>
  );
}

function App() {
  // Pass 44 (C6.2d): the "pay this invoice" page was the first screen outside
  // the login gate. It is decided HERE, before AppLayout, so the auth query
  // (and every query behind it) never runs for a customer holding a link -
  // the page talks only to the public /public/pay routes, by the token.
  const [location] = useLocation();
  if (location.startsWith(PAY_LINK_PAGE_PREFIX) && location.length > PAY_LINK_PAGE_PREFIX.length) {
    return <PayInvoicePage token={location.slice(PAY_LINK_PAGE_PREFIX.length).split("/")[0]} />;
  }
  // Pass 56 (C5.9): the page an invite or a password reset opens - outside the gate for the same reason.
  if (location.startsWith(SET_PASSWORD_PAGE_PREFIX) && location.length > SET_PASSWORD_PAGE_PREFIX.length) {
    return <SetPasswordPage token={location.slice(SET_PASSWORD_PAGE_PREFIX.length).split("/")[0]} />;
  }
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <TooltipProvider>
          <AppLayout />
          <Toaster />
        </TooltipProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}

export default App;
