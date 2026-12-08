import React, { createContext, useContext, useState } from 'react';
import apiClient, { setAuthToken } from '../services/apiClient';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [activeTrip, setActiveTrip] = useState(null);
  const [activeRoute, setActiveRoute] = useState(null);
  const [activeFareRule, setActiveFareRule] = useState(null);

  async function login(username, password) {
    const res = await apiClient.post('/auth/login', { username, password });
    setAuthToken(res.data.token);
    setUser(res.data.user);
    return res.data.user;
  }

  async function startShift({ busId, routeId, direction = 'UP' }) {
    const res = await apiClient.post('/trips/start', { busId, routeId, direction });
    setActiveTrip(res.data.trip);
    setActiveRoute(res.data.route);
    setActiveFareRule(res.data.fareRule || null);
    return res.data;
  }

  async function endShift() {
    if (!activeTrip) return null;
    const res = await apiClient.post(`/trips/${activeTrip._id}/end`);
    setActiveTrip(null);
    setActiveRoute(null);
    setActiveFareRule(null);
    return res.data;
  }

  function logout() {
    setAuthToken(null);
    setUser(null);
    setActiveTrip(null);
    setActiveRoute(null);
    setActiveFareRule(null);
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        activeTrip,
        activeRoute,
        activeFareRule,
        setActiveTrip,
        login,
        startShift,
        endShift,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
