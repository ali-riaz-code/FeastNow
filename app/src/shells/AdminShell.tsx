import { NavLink, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { m } from "motion/react";
import { clearToken, redirectToLogin } from "../lib/session";
import { useMe } from "../AuthGate";
import { easeExpo } from "../lib/motion";
import { FeastNowWordmark } from "../components/FeastNowWordmark";
import { AppTicker } from "../components/AppTicker";
import { ADashboardScreen } from "../screens/admin/ADashboardScreen";
import { AApprovalsScreen } from "../screens/admin/AApprovalsScreen";
import { AUsersScreen } from "../screens/admin/AUsersScreen";
import { AModerationScreen } from "../screens/admin/AModerationScreen";
import { APromotionsScreen } from "../screens/admin/APromotionsScreen";
import { ASettingsScreen } from "../screens/admin/ASettingsScreen";

const NAV = [
  { to: "/", label: "Dashboard", end: true },
  { to: "/approvals", label: "Approvals", end: false },
  { to: "/users", label: "Users", end: false },
  { to: "/moderation", label: "Moderation", end: false },
  { to: "/promotions", label: "Promotions", end: false },
  { to: "/settings", label: "Settings", end: false },
];

function AdminHeader() {
  const me = useMe();
  return (
    <header className="admin-header">
      <div className="admin-header__brand"><FeastNowWordmark /></div>
      <nav className="admin-header__nav" aria-label="Administration">
        {NAV.map((n) => (
          <NavLink key={n.to} to={n.to} end={n.end}
            className={({ isActive }) => `admin-navlink${isActive ? " admin-navlink--active" : ""}`}>
            {({ isActive }) => (
              <>
                {isActive && (
                  <m.span className="admin-navlink__bar" layoutId="adminNav"
                    transition={{ type: "spring", stiffness: 520, damping: 38 }} aria-hidden="true" />
                )}
                {n.label}
              </>
            )}
          </NavLink>
        ))}
      </nav>
      <div className="admin-header__foot">
        <NavLink to="/settings" className="admin-header__me" title={me.email} aria-label={me.email}>
          <span className="admin-header__avatar" aria-hidden="true">
            {me.avatarUrl
              ? <img src={me.avatarUrl} alt="" />
              : <span className="serif">{me.name.split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase()}</span>}
          </span>
          <span className="admin-header__who">{me.email}</span>
        </NavLink>
        <button className="btn-logout" onClick={() => { clearToken(); redirectToLogin(); }}>Log out</button>
      </div>
    </header>
  );
}

export function AdminShell() {
  const location = useLocation();

  return (
    <div className="admin-shell">
      <AppTicker />
      <AdminHeader />
      <m.main className="admin-main" key={location.pathname}
        initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.32, ease: easeExpo }}>
        <Routes location={location}>
          <Route path="/" element={<ADashboardScreen />} />
          <Route path="/approvals" element={<AApprovalsScreen />} />
          <Route path="/users" element={<AUsersScreen />} />
          <Route path="/moderation" element={<AModerationScreen />} />
          <Route path="/promotions" element={<APromotionsScreen />} />
          <Route path="/settings" element={<ASettingsScreen />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </m.main>
    </div>
  );
}
