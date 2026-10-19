import { lazy, Suspense } from "react";
import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import Landing from "./components/Landing.jsx";
import { captureInstallPrompt } from "./components/InstallTip.jsx";
import "./styles.css";

// Adresser: /g/{id}/... en grupp, /admin/... hantera grupper (se AdminPage), / startsidan.
// Admin laddas bara när den behövs.
const AdminPage=lazy(()=>import("./components/AdminPage.jsx"));
const group=location.pathname.match(/^\/g\/([A-Za-z0-9_-]+)/);
captureInstallPrompt();

createRoot(document.getElementById("root")).render(
  group ? <App id={group[1]}/>
  : /^\/admin(\/|$)/.test(location.pathname) ? <Suspense fallback={<div className="loading">Laddar…</div>}><AdminPage/></Suspense>
  : <Landing/>
);
