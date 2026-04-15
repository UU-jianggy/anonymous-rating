import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/NotFound";
import { Route, Switch } from "wouter";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";
import Home from "./pages/Home";
import AdminLogin from "./pages/AdminLogin";
import Dashboard from "./pages/Dashboard";
import Departments from "./pages/Departments";
import Employees from "./pages/Employees";
import Groups from "./pages/Groups";
import Campaigns from "./pages/Campaigns";
import CampaignDetail from "./pages/CampaignDetail";
import Voters from "./pages/Voters";
import Reports from "./pages/Reports";
import AuditLogs from "./pages/AuditLogs";
import H5Entry from "./pages/H5Entry";
import H5Rating from "./pages/H5Rating";
import H5Result from "./pages/H5Result";

function Router() {
  return (
    <Switch>
      <Route path="/" component={Home} />
      <Route path="/admin/login" component={AdminLogin} />
      <Route path="/admin" component={Dashboard} />
      <Route path="/admin/departments" component={Departments} />
      <Route path="/admin/employees" component={Employees} />
      <Route path="/admin/groups" component={Groups} />
      <Route path="/admin/campaigns" component={Campaigns} />
      <Route path="/admin/campaigns/:id" component={CampaignDetail} />
      <Route path="/admin/voters/:campaignId" component={Voters} />
      <Route path="/admin/reports" component={Reports} />
      <Route path="/admin/audit-logs" component={AuditLogs} />
      {/* H5 Anonymous Rating */}
      <Route path="/h5/entry" component={H5Entry} />
      <Route path="/h5/entry/:token" component={H5Entry} />
      <Route path="/h5/rating" component={H5Rating} />
      <Route path="/h5/result" component={H5Result} />
      <Route path="/404" component={NotFound} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider defaultTheme="dark" switchable>
        <TooltipProvider>
          <Toaster />
          <Router />
        </TooltipProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;
