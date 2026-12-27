import { useLocation, Link } from "wouter";
import {
  LayoutDashboard,
  Users,
  Calendar,
  ClipboardList,
  FileText,
  MessageSquare,
  BarChart3,
  Settings,
  Bug,
  Target,
  Wrench,
  Banknote,
  LogOut,
} from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarHeader,
  SidebarFooter,
} from "@/components/ui/sidebar";
import { Button } from "@/components/ui/button";
import { ChangePasswordButton } from "@/components/change-password-dialog";
import { useAuth } from "@/hooks/use-auth";
import { canOpenPage, opensOnTechView } from "@/lib/page-access";
import { useDeclinedChargeAlertCount, useReturnedPaymentAlerts } from "@/lib/returned-payments";

const mainNav = [
  { title: "Dashboard", url: "/", icon: LayoutDashboard },
  { title: "Customers", url: "/customers", icon: Users },
  { title: "Schedule", url: "/schedule", icon: Calendar },
  { title: "Tech View", url: "/tech", icon: Wrench },
  { title: "Service History", url: "/services", icon: ClipboardList },
  { title: "Opportunities", url: "/opportunities", icon: Target },
];

const operationsNav = [
  { title: "Ticket Review", url: "/service-ticket-review", icon: ClipboardList },
  { title: "Invoices", url: "/invoices", icon: FileText },
  { title: "Payments", url: "/payments", icon: Banknote },
  { title: "Communications", url: "/communications", icon: MessageSquare },
  { title: "Reports", url: "/reports", icon: BarChart3 },
];

const systemNav = [
  { title: "Settings", url: "/settings", icon: Settings },
];

export function AppSidebar() {
  const [location] = useLocation();
  const { user, logout } = useAuth();
  // Pass 49 (C6.5): returned payments nobody has settled or resolved yet.
  const { data: returnedAlerts } = useReturnedPaymentAlerts();
  const returnedCount = returnedAlerts?.length ?? 0;
  // Pass 51b (6d): and the declined automatic charges - one red count for every failed payment waiting on the office.
  const declinedCount = useDeclinedChargeAlertCount();
  const failedCount = returnedCount + declinedCount;
  const failedTitle = [
    returnedCount ? `${returnedCount} returned ${returnedCount === 1 ? "payment" : "payments"}` : null,
    declinedCount ? `${declinedCount} declined automatic ${declinedCount === 1 ? "charge" : "charges"}` : null,
  ].filter(Boolean).join(" and ");

  // Pass 57 (C5.10): only the screens this role may open; the Dashboard is the office's.
  const visible = (item: { url: string }) => (item.url === "/" ? !opensOnTechView(user?.role) : canOpenPage(user?.role, item.url));

  const isActive = (url: string) => {
    if (url === "/") return location === "/";
    return location.startsWith(url);
  };

  return (
    <Sidebar>
      <SidebarHeader className="p-4">
        <Link href="/" data-testid="link-home">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-md bg-primary">
              <Bug className="h-4 w-4 text-primary-foreground" />
            </div>
            <div>
              <h2 className="text-sm font-semibold leading-none tracking-tight">PestFlow</h2>
              <p className="text-xs text-muted-foreground mt-0.5">Pest Control CRM</p>
            </div>
          </div>
        </Link>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Main</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {mainNav.filter(visible).map((item) => (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton asChild isActive={isActive(item.url)}>
                    <Link href={item.url} data-testid={`link-nav-${item.title.toLowerCase()}`}>
                      <item.icon className="h-4 w-4" />
                      <span>{item.title}</span>
                    </Link>
                  </SidebarMenuButton>
                  {item.url === "/opportunities" && failedCount > 0 ? (
                    <SidebarMenuBadge className="bg-destructive text-white" title={`${failedTitle} ${failedCount === 1 ? "needs" : "need"} follow-up`} data-testid="badge-nav-returned-payments">{failedCount}</SidebarMenuBadge>
                  ) : null}
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
        <SidebarGroup>
          <SidebarGroupLabel>Operations</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {operationsNav.filter(visible).map((item) => (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton asChild isActive={isActive(item.url)}>
                    <Link href={item.url} data-testid={`link-nav-${item.title.toLowerCase()}`}>
                      <item.icon className="h-4 w-4" />
                      <span>{item.title}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
        <SidebarGroup>
          <SidebarGroupLabel>System</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {systemNav.map((item) => (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton asChild isActive={isActive(item.url)}>
                    <Link href={item.url} data-testid={`link-nav-${item.title.toLowerCase()}`}>
                      <item.icon className="h-4 w-4" />
                      <span>{item.title}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter className="p-4">
        {user && (
          <div className="mb-2 flex items-center justify-between gap-2">
            <p className="truncate text-xs font-medium" data-testid="text-current-user">
              {user.firstName} {user.lastName}
            </p>
            <div className="flex shrink-0 items-center gap-1">
              <ChangePasswordButton email={user.email} />
              <Button
                variant="ghost"
                size="icon"
                className="h-6 w-6"
                onClick={() => logout()}
                title="Sign out"
                aria-label="Sign out"
                data-testid="button-logout"
              >
                <LogOut className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        )}
        <p className="text-xs text-muted-foreground">PestFlow v1.0</p>
      </SidebarFooter>
    </Sidebar>
  );
}
