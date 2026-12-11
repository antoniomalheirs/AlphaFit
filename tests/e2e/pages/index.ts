/**
 * Page Objects Index
 * 
 * Export all page objects for easy importing in tests.
 * 
 * Usage in tests:
 * import { LoginPage, ClientsPage } from "./pages";
 */

// Base
export { BasePage } from "./BasePage";

// Auth Pages
export { LoginPage } from "./LoginPage";
export { RegisterPage } from "./RegisterPage";
export { ForgotPasswordPage } from "./ForgotPasswordPage";

// App Pages
export { DashboardPage } from "./DashboardPage";
export { ClientsPage } from "./ClientsPage";
export { ClientTasksPage } from "./ClientTasksPage";
export { ExercisesPage } from "./ExercisesPage";
export { ProfilePage } from "./ProfilePage";
export { TodosPage } from "./TodosPage";
