
import { Route, Routes } from "react-router-dom";

import Navbar from "./components/Navbar";

import Home from "./pages/Home";
import Library from "./pages/Library";
import Login from "./pages/Login";
import Search from "./pages/Search";
import Stats from "./pages/Stats";
import Game from "./pages/game";
import Profile from "./pages/Profile";
import Members from "./pages/Members";
import PublicProfile from "./pages/PublicProfile";
import Friends from "./pages/Friends";
import ActivityFeed from "./pages/ActivityFeed";
import ResetPassword from "./pages/ResetPassword";
import Rewards from "./pages/Rewards";

function App() {
  return (
    <>
      <Navbar />

      <Routes>
        {/* Home */}
        <Route path="/" element={<Home />} />

        {/* Library */}
        <Route path="/library" element={<Library />} />
        <Route path="/bibliotheque" element={<Library />} />

        {/* Search */}
        <Route path="/search" element={<Search />} />
        <Route path="/recherche" element={<Search />} />

        {/* Authentication */}
        <Route path="/login" element={<Login />} />
        <Route path="/connexion" element={<Login />} />
        <Route path="/reset-password" element={<ResetPassword />} />

        {/* Profile */}
        <Route path="/profile" element={<Profile />} />
        <Route path="/profil" element={<Profile />} />
        <Route
          path="/profile/:username"
          element={<PublicProfile />}
        />

        {/* Games */}
        <Route path="/game/:id" element={<Game />} />

        {/* Statistics */}
        <Route path="/statistics" element={<Stats />} />
        <Route path="/statistiques" element={<Stats />} />

        {/* Activity */}
        <Route path="/activity" element={<ActivityFeed />} />

        {/* Friends */}
        <Route path="/friends" element={<Friends />} />
        <Route path="/amis" element={<Friends />} />

        {/* Members */}
        <Route path="/members" element={<Members />} />
        <Route path="/membres" element={<Members />} />

        {/* Rewards */}
        <Route path="/rewards" element={<Rewards />} />
        <Route path="/recompenses" element={<Rewards />} />

        {/* Fallback */}
        <Route path="*" element={<Home />} />
      </Routes>
    </>
  );
}

export default App;
