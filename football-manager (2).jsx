import { useState, useEffect, useCallback, useRef, useMemo } from "react";

// ============================================================
// MULTIPLAYER ENGINE — window.storage shared mode
// shared:true means ALL users of this artifact share the same
// storage bucket, so room codes work across any device/browser.
// ============================================================
const POLL_MS = 3000;

function genPid()  { return "p_" + Math.random().toString(36).substring(2,14); }
function genCode() { return Math.random().toString(36).substring(2,8).toUpperCase(); }

async function sGet(key) {
  try {
    const r = await window.storage.get(key, true);   // shared=true
    if (!r || r.value === undefined) return null;
    return JSON.parse(r.value);
  } catch(e) {
    console.warn("sGet failed", key, e);
    return null;
  }
}

async function sSet(key, val) {
  try {
    await window.storage.set(key, JSON.stringify(val), true);  // shared=true
    return true;
  } catch(e) {
    console.warn("sSet failed", key, e);
    return false;
  }
}

async function sDel(key) {
  try { await window.storage.delete(key, true); } catch {}
}

// Test that shared storage actually works on this device
async function testStorage() {
  const testKey = "fm_test";
  const ok = await sSet(testKey, { ts: Date.now() });
  if (!ok) return false;
  const r = await sGet(testKey);
  return !!r;
}

// ============================================================
// DATA LAYER - Real teams, real players, formations
// ============================================================

const REAL_TEAMS = [
  // ── Premier League (20 teams) ──
  { id: 1,   name: "Manchester City",     shortName: "MCI", league: "Premier League",  country: "England",     rating: 90, budget: 150, color: "#6CABDD", badge: "🔵" },
  { id: 2,   name: "Arsenal",             shortName: "ARS", league: "Premier League",  country: "England",     rating: 86, budget: 120, color: "#EF0107", badge: "🔴" },
  { id: 3,   name: "Liverpool",           shortName: "LIV", league: "Premier League",  country: "England",     rating: 87, budget: 130, color: "#C8102E", badge: "🔴" },
  { id: 4,   name: "Chelsea",             shortName: "CHE", league: "Premier League",  country: "England",     rating: 83, budget: 140, color: "#034694", badge: "🔵" },
  { id: 5,   name: "Manchester United",   shortName: "MUN", league: "Premier League",  country: "England",     rating: 82, budget: 110, color: "#DA020E", badge: "🔴" },
  { id: 6,   name: "Tottenham",           shortName: "TOT", league: "Premier League",  country: "England",     rating: 80, budget: 80,  color: "#132257", badge: "⚪" },
  { id: 7,   name: "Newcastle",           shortName: "NEW", league: "Premier League",  country: "England",     rating: 79, budget: 100, color: "#241F20", badge: "⚫" },
  { id: 8,   name: "Aston Villa",         shortName: "AVL", league: "Premier League",  country: "England",     rating: 78, budget: 70,  color: "#95BFE5", badge: "🟣" },
  { id: 21,  name: "Brighton",            shortName: "BHA", league: "Premier League",  country: "England",     rating: 77, budget: 60,  color: "#0057B8", badge: "🔵" },
  { id: 22,  name: "West Ham",            shortName: "WHU", league: "Premier League",  country: "England",     rating: 76, budget: 55,  color: "#7A263A", badge: "🔴" },
  { id: 23,  name: "Brentford",           shortName: "BRE", league: "Premier League",  country: "England",     rating: 74, budget: 40,  color: "#E30613", badge: "🔴" },
  { id: 24,  name: "Fulham",              shortName: "FUL", league: "Premier League",  country: "England",     rating: 73, budget: 38,  color: "#FFFFFF", badge: "⚪" },
  { id: 25,  name: "Wolves",              shortName: "WOL", league: "Premier League",  country: "England",     rating: 73, budget: 35,  color: "#FDB913", badge: "🟡" },
  { id: 26,  name: "Crystal Palace",      shortName: "CRY", league: "Premier League",  country: "England",     rating: 72, budget: 30,  color: "#1B458F", badge: "🔵" },
  { id: 27,  name: "Everton",             shortName: "EVE", league: "Premier League",  country: "England",     rating: 71, budget: 28,  color: "#003399", badge: "🔵" },
  { id: 28,  name: "Nottm Forest",        shortName: "NFO", league: "Premier League",  country: "England",     rating: 72, budget: 32,  color: "#DD0000", badge: "🔴" },
  { id: 29,  name: "Leicester City",      shortName: "LEI", league: "Premier League",  country: "England",     rating: 71, budget: 30,  color: "#003090", badge: "🔵" },
  { id: 30,  name: "Bournemouth",         shortName: "BOU", league: "Premier League",  country: "England",     rating: 70, budget: 25,  color: "#DA291C", badge: "🔴" },
  { id: 31,  name: "Southampton",         shortName: "SOU", league: "Premier League",  country: "England",     rating: 68, budget: 20,  color: "#D71920", badge: "🔴" },
  { id: 32,  name: "Ipswich Town",        shortName: "IPS", league: "Premier League",  country: "England",     rating: 67, budget: 18,  color: "#003087", badge: "🔵" },
  // ── La Liga (20 teams) ──
  { id: 9,   name: "Real Madrid",         shortName: "RMA", league: "La Liga",         country: "Spain",       rating: 92, budget: 200, color: "#FEBE10", badge: "⚪" },
  { id: 10,  name: "Barcelona",           shortName: "BAR", league: "La Liga",         country: "Spain",       rating: 88, budget: 160, color: "#A50044", badge: "🔴" },
  { id: 11,  name: "Atletico Madrid",     shortName: "ATM", league: "La Liga",         country: "Spain",       rating: 85, budget: 90,  color: "#CB3524", badge: "🔴" },
  { id: 33,  name: "Real Sociedad",       shortName: "RSO", league: "La Liga",         country: "Spain",       rating: 79, budget: 45,  color: "#0070B8", badge: "🔵" },
  { id: 34,  name: "Villarreal",          shortName: "VIL", league: "La Liga",         country: "Spain",       rating: 78, budget: 42,  color: "#FFCC00", badge: "🟡" },
  { id: 35,  name: "Athletic Club",       shortName: "ATH", league: "La Liga",         country: "Spain",       rating: 77, budget: 38,  color: "#EE2523", badge: "🔴" },
  { id: 36,  name: "Real Betis",          shortName: "BET", league: "La Liga",         country: "Spain",       rating: 76, budget: 35,  color: "#00954C", badge: "🟢" },
  { id: 37,  name: "Sevilla",             shortName: "SEV", league: "La Liga",         country: "Spain",       rating: 78, budget: 50,  color: "#D4AF37", badge: "⚪" },
  { id: 38,  name: "Valencia",            shortName: "VAL", league: "La Liga",         country: "Spain",       rating: 74, budget: 28,  color: "#FF7F00", badge: "🟠" },
  { id: 39,  name: "Girona",              shortName: "GIR", league: "La Liga",         country: "Spain",       rating: 75, budget: 30,  color: "#CC0000", badge: "🔴" },
  { id: 40,  name: "Celta Vigo",          shortName: "CEL", league: "La Liga",         country: "Spain",       rating: 72, budget: 22,  color: "#95C5E2", badge: "🔵" },
  { id: 41,  name: "Osasuna",             shortName: "OSA", league: "La Liga",         country: "Spain",       rating: 72, budget: 22,  color: "#D62828", badge: "🔴" },
  { id: 42,  name: "Getafe",              shortName: "GET", league: "La Liga",         country: "Spain",       rating: 71, budget: 20,  color: "#0C479D", badge: "🔵" },
  { id: 43,  name: "Rayo Vallecano",      shortName: "RAY", league: "La Liga",         country: "Spain",       rating: 70, budget: 18,  color: "#CC0000", badge: "🔴" },
  { id: 44,  name: "Las Palmas",          shortName: "LPA", league: "La Liga",         country: "Spain",       rating: 68, budget: 15,  color: "#FFD700", badge: "🟡" },
  { id: 45,  name: "Mallorca",            shortName: "MAL", league: "La Liga",         country: "Spain",       rating: 69, budget: 16,  color: "#C8102E", badge: "🔴" },
  { id: 46,  name: "Alaves",              shortName: "ALA", league: "La Liga",         country: "Spain",       rating: 67, budget: 14,  color: "#003087", badge: "🔵" },
  { id: 47,  name: "Leganes",             shortName: "LEG", league: "La Liga",         country: "Spain",       rating: 66, budget: 12,  color: "#1A3668", badge: "🔵" },
  { id: 48,  name: "Espanyol",            shortName: "ESP", league: "La Liga",         country: "Spain",       rating: 67, budget: 14,  color: "#003DA5", badge: "🔵" },
  { id: 49,  name: "Valladolid",          shortName: "VLD", league: "La Liga",         country: "Spain",       rating: 65, budget: 10,  color: "#6B2FA0", badge: "🟣" },
  // ── Bundesliga (18 teams) ──
  { id: 12,  name: "Bayern Munich",       shortName: "BAY", league: "Bundesliga",      country: "Germany",     rating: 90, budget: 170, color: "#DC052D", badge: "🔴" },
  { id: 13,  name: "Borussia Dortmund",   shortName: "BVB", league: "Bundesliga",      country: "Germany",     rating: 83, budget: 80,  color: "#FDE100", badge: "🟡" },
  { id: 50,  name: "Bayer Leverkusen",    shortName: "B04", league: "Bundesliga",      country: "Germany",     rating: 85, budget: 90,  color: "#E32221", badge: "🔴" },
  { id: 51,  name: "RB Leipzig",          shortName: "RBL", league: "Bundesliga",      country: "Germany",     rating: 83, budget: 75,  color: "#DD0741", badge: "🔴" },
  { id: 52,  name: "Eintracht Frankfurt", shortName: "SGE", league: "Bundesliga",      country: "Germany",     rating: 79, budget: 50,  color: "#E1000F", badge: "🔴" },
  { id: 53,  name: "Freiburg",            shortName: "SCF", league: "Bundesliga",      country: "Germany",     rating: 76, budget: 35,  color: "#E1000F", badge: "🔴" },
  { id: 54,  name: "Union Berlin",        shortName: "FCU", league: "Bundesliga",      country: "Germany",     rating: 74, budget: 28,  color: "#EB1923", badge: "🔴" },
  { id: 55,  name: "Gladbach",            shortName: "BMG", league: "Bundesliga",      country: "Germany",     rating: 75, budget: 30,  color: "#000000", badge: "⚫" },
  { id: 56,  name: "Wolfsburg",           shortName: "WOB", league: "Bundesliga",      country: "Germany",     rating: 74, budget: 32,  color: "#65B32E", badge: "🟢" },
  { id: 57,  name: "Stuttgart",           shortName: "VFB", league: "Bundesliga",      country: "Germany",     rating: 77, budget: 40,  color: "#E32221", badge: "🔴" },
  { id: 58,  name: "Hoffenheim",          shortName: "TSG", league: "Bundesliga",      country: "Germany",     rating: 73, budget: 25,  color: "#1C63B7", badge: "🔵" },
  { id: 59,  name: "Mainz",              shortName: "M05", league: "Bundesliga",       country: "Germany",     rating: 72, budget: 22,  color: "#C3161C", badge: "🔴" },
  { id: 60,  name: "Augsburg",            shortName: "FCA", league: "Bundesliga",      country: "Germany",     rating: 70, budget: 18,  color: "#BA3733", badge: "🔴" },
  { id: 61,  name: "Werder Bremen",       shortName: "SVW", league: "Bundesliga",      country: "Germany",     rating: 71, budget: 20,  color: "#1D9053", badge: "🟢" },
  { id: 62,  name: "Heidenheim",          shortName: "FCH", league: "Bundesliga",      country: "Germany",     rating: 69, budget: 15,  color: "#CC0000", badge: "🔴" },
  { id: 63,  name: "Holstein Kiel",       shortName: "KIE", league: "Bundesliga",      country: "Germany",     rating: 67, budget: 12,  color: "#003087", badge: "🔵" },
  { id: 64,  name: "St. Pauli",           shortName: "STP", league: "Bundesliga",      country: "Germany",     rating: 68, budget: 14,  color: "#8B2828", badge: "🟤" },
  { id: 65,  name: "Bochum",              shortName: "BOC", league: "Bundesliga",      country: "Germany",     rating: 66, budget: 11,  color: "#005DA0", badge: "🔵" },
  // ── Serie A (20 teams) ──
  { id: 15,  name: "Inter Milan",         shortName: "INT", league: "Serie A",         country: "Italy",       rating: 86, budget: 100, color: "#010E80", badge: "🔵" },
  { id: 16,  name: "AC Milan",            shortName: "MIL", league: "Serie A",         country: "Italy",       rating: 84, budget: 90,  color: "#FB090B", badge: "🔴" },
  { id: 17,  name: "Juventus",            shortName: "JUV", league: "Serie A",         country: "Italy",       rating: 83, budget: 85,  color: "#000000", badge: "⚫" },
  { id: 18,  name: "Napoli",              shortName: "NAP", league: "Serie A",         country: "Italy",       rating: 82, budget: 75,  color: "#087AC6", badge: "🔵" },
  { id: 66,  name: "AS Roma",             shortName: "ROM", league: "Serie A",         country: "Italy",       rating: 80, budget: 60,  color: "#8E1F2F", badge: "🔴" },
  { id: 67,  name: "Lazio",               shortName: "LAZ", league: "Serie A",         country: "Italy",       rating: 79, budget: 55,  color: "#87CEEB", badge: "🔵" },
  { id: 68,  name: "Atalanta",            shortName: "ATA", league: "Serie A",         country: "Italy",       rating: 81, budget: 65,  color: "#1C4DA1", badge: "🔵" },
  { id: 69,  name: "Fiorentina",          shortName: "FIO", league: "Serie A",         country: "Italy",       rating: 76, budget: 40,  color: "#4B0082", badge: "🟣" },
  { id: 70,  name: "Bologna",             shortName: "BOL", league: "Serie A",         country: "Italy",       rating: 75, budget: 35,  color: "#003DA5", badge: "🔵" },
  { id: 71,  name: "Torino",              shortName: "TOR", league: "Serie A",         country: "Italy",       rating: 73, budget: 25,  color: "#8B1A1A", badge: "🔴" },
  { id: 72,  name: "Udinese",             shortName: "UDI", league: "Serie A",         country: "Italy",       rating: 70, budget: 18,  color: "#000000", badge: "⚫" },
  { id: 73,  name: "Genoa",               shortName: "GEN", league: "Serie A",         country: "Italy",       rating: 69, budget: 16,  color: "#CC0000", badge: "🔴" },
  { id: 74,  name: "Cagliari",            shortName: "CAG", league: "Serie A",         country: "Italy",       rating: 68, budget: 15,  color: "#CC0000", badge: "🔴" },
  { id: 75,  name: "Lecce",               shortName: "LEC", league: "Serie A",         country: "Italy",       rating: 67, budget: 12,  color: "#FFD700", badge: "🟡" },
  { id: 76,  name: "Empoli",              shortName: "EMP", league: "Serie A",         country: "Italy",       rating: 67, budget: 12,  color: "#003DA5", badge: "🔵" },
  { id: 77,  name: "Parma",               shortName: "PAR", league: "Serie A",         country: "Italy",       rating: 68, budget: 14,  color: "#FFD700", badge: "🟡" },
  { id: 78,  name: "Hellas Verona",       shortName: "HEL", league: "Serie A",         country: "Italy",       rating: 66, budget: 11,  color: "#FFD700", badge: "🟡" },
  { id: 79,  name: "Como",                shortName: "COM", league: "Serie A",         country: "Italy",       rating: 65, budget: 20,  color: "#003DA5", badge: "🔵" },
  { id: 80,  name: "Venezia",             shortName: "VEN", league: "Serie A",         country: "Italy",       rating: 64, budget: 10,  color: "#FF6600", badge: "🟠" },
  { id: 81,  name: "Monza",               shortName: "MOZ", league: "Serie A",         country: "Italy",       rating: 68, budget: 22,  color: "#CC0000", badge: "🔴" },
  // ── Ligue 1 (18 teams) ──
  { id: 14,  name: "PSG",                 shortName: "PSG", league: "Ligue 1",         country: "France",      rating: 89, budget: 180, color: "#004170", badge: "🔵" },
  { id: 82,  name: "Monaco",              shortName: "ASM", league: "Ligue 1",         country: "France",      rating: 80, budget: 65,  color: "#CC0000", badge: "🔴" },
  { id: 83,  name: "Lyon",                shortName: "OL",  league: "Ligue 1",         country: "France",      rating: 78, budget: 50,  color: "#CC0000", badge: "🔴" },
  { id: 84,  name: "Marseille",           shortName: "OM",  league: "Ligue 1",         country: "France",      rating: 77, budget: 55,  color: "#2B9FE8", badge: "🔵" },
  { id: 85,  name: "Lille",               shortName: "LIL", league: "Ligue 1",         country: "France",      rating: 76, budget: 42,  color: "#CC0000", badge: "🔴" },
  { id: 86,  name: "Nice",                shortName: "NIC", league: "Ligue 1",         country: "France",      rating: 74, budget: 38,  color: "#CC0000", badge: "🔴" },
  { id: 87,  name: "Lens",                shortName: "RCL", league: "Ligue 1",         country: "France",      rating: 74, budget: 32,  color: "#FFD700", badge: "🟡" },
  { id: 88,  name: "Rennes",              shortName: "REN", league: "Ligue 1",         country: "France",      rating: 73, budget: 28,  color: "#CC0000", badge: "🔴" },
  { id: 89,  name: "Brest",               shortName: "SB29",league: "Ligue 1",         country: "France",      rating: 72, budget: 22,  color: "#CC0000", badge: "🔴" },
  { id: 90,  name: "Reims",               shortName: "STA", league: "Ligue 1",         country: "France",      rating: 70, budget: 20,  color: "#CC0000", badge: "🔴" },
  { id: 91,  name: "Strasbourg",          shortName: "RCS", league: "Ligue 1",         country: "France",      rating: 70, budget: 18,  color: "#003DA5", badge: "🔵" },
  { id: 92,  name: "Toulouse",            shortName: "TFC", league: "Ligue 1",         country: "France",      rating: 69, budget: 16,  color: "#6B2FA0", badge: "🟣" },
  { id: 93,  name: "Nantes",              shortName: "FCN", league: "Ligue 1",         country: "France",      rating: 69, budget: 15,  color: "#FFD700", badge: "🟡" },
  { id: 94,  name: "Montpellier",         shortName: "MHSC",league: "Ligue 1",         country: "France",      rating: 68, budget: 14,  color: "#003DA5", badge: "🔵" },
  { id: 95,  name: "Le Havre",            shortName: "HAC", league: "Ligue 1",         country: "France",      rating: 66, budget: 11,  color: "#003DA5", badge: "🔵" },
  { id: 96,  name: "Auxerre",             shortName: "AJA", league: "Ligue 1",         country: "France",      rating: 65, budget: 10,  color: "#003DA5", badge: "🔵" },
  { id: 97,  name: "Saint-Etienne",       shortName: "ASSE",league: "Ligue 1",         country: "France",      rating: 64, budget: 9,   color: "#007A33", badge: "🟢" },
  { id: 98,  name: "Angers",              shortName: "SCO", league: "Ligue 1",         country: "France",      rating: 63, budget: 8,   color: "#000000", badge: "⚫" },
  // ── Eredivisie (18 teams) ──
  { id: 19,  name: "Ajax",                shortName: "AJX", league: "Eredivisie",      country: "Netherlands", rating: 79, budget: 60,  color: "#D2122E", badge: "🔴" },
  { id: 99,  name: "PSV Eindhoven",       shortName: "PSV", league: "Eredivisie",      country: "Netherlands", rating: 82, budget: 70,  color: "#CC0000", badge: "🔴" },
  { id: 100, name: "Feyenoord",           shortName: "FEY", league: "Eredivisie",      country: "Netherlands", rating: 79, budget: 55,  color: "#CC0000", badge: "🔴" },
  { id: 101, name: "AZ Alkmaar",          shortName: "AZ",  league: "Eredivisie",      country: "Netherlands", rating: 75, budget: 35,  color: "#CC0000", badge: "🔴" },
  { id: 102, name: "FC Twente",           shortName: "FCT", league: "Eredivisie",      country: "Netherlands", rating: 73, budget: 25,  color: "#CC0000", badge: "🔴" },
  { id: 103, name: "FC Utrecht",          shortName: "FCU", league: "Eredivisie",      country: "Netherlands", rating: 72, budget: 22,  color: "#CC0000", badge: "🔴" },
  { id: 104, name: "NEC Nijmegen",        shortName: "NEC", league: "Eredivisie",      country: "Netherlands", rating: 70, budget: 18,  color: "#CC0000", badge: "🔴" },
  { id: 105, name: "Heerenveen",          shortName: "SCH", league: "Eredivisie",      country: "Netherlands", rating: 69, budget: 14,  color: "#003DA5", badge: "🔵" },
  { id: 106, name: "Sparta Rotterdam",    shortName: "SPA", league: "Eredivisie",      country: "Netherlands", rating: 68, budget: 13,  color: "#CC0000", badge: "🔴" },
  { id: 107, name: "Go Ahead Eagles",     shortName: "GAE", league: "Eredivisie",      country: "Netherlands", rating: 68, budget: 12,  color: "#FFD700", badge: "🟡" },
  { id: 108, name: "Groningen",           shortName: "FCG", league: "Eredivisie",      country: "Netherlands", rating: 67, budget: 11,  color: "#007A33", badge: "🟢" },
  { id: 109, name: "Almere City",         shortName: "ACI", league: "Eredivisie",      country: "Netherlands", rating: 66, budget: 10,  color: "#CC0000", badge: "🔴" },
  { id: 110, name: "Willem II",           shortName: "WIL", league: "Eredivisie",      country: "Netherlands", rating: 67, budget: 11,  color: "#CC0000", badge: "🔴" },
  { id: 111, name: "Fortuna Sittard",     shortName: "FOR", league: "Eredivisie",      country: "Netherlands", rating: 65, budget: 9,   color: "#FFD700", badge: "🟡" },
  { id: 112, name: "RKC Waalwijk",        shortName: "RKC", league: "Eredivisie",      country: "Netherlands", rating: 64, budget: 8,   color: "#003DA5", badge: "🔵" },
  { id: 113, name: "Heracles",            shortName: "HER", league: "Eredivisie",      country: "Netherlands", rating: 65, budget: 9,   color: "#000000", badge: "⚫" },
  { id: 114, name: "PEC Zwolle",          shortName: "PEC", league: "Eredivisie",      country: "Netherlands", rating: 64, budget: 8,   color: "#003DA5", badge: "🔵" },
  { id: 115, name: "NAC Breda",           shortName: "NAC", league: "Eredivisie",      country: "Netherlands", rating: 63, budget: 7,   color: "#FFD700", badge: "🟡" },
  // ── Primeira Liga (18 teams) ──
  { id: 20,  name: "Porto",               shortName: "POR", league: "Primeira Liga",   country: "Portugal",    rating: 78, budget: 55,  color: "#003087", badge: "🔵" },
  { id: 116, name: "Benfica",             shortName: "SLB", league: "Primeira Liga",   country: "Portugal",    rating: 80, budget: 65,  color: "#CC0000", badge: "🔴" },
  { id: 117, name: "Sporting CP",         shortName: "SCP", league: "Primeira Liga",   country: "Portugal",    rating: 79, budget: 60,  color: "#007A33", badge: "🟢" },
  { id: 118, name: "Braga",               shortName: "SCB", league: "Primeira Liga",   country: "Portugal",    rating: 74, budget: 28,  color: "#CC0000", badge: "🔴" },
  { id: 119, name: "Vitoria Guimaraes",   shortName: "VIT", league: "Primeira Liga",   country: "Portugal",    rating: 70, budget: 18,  color: "#000000", badge: "⚫" },
  { id: 120, name: "Famalicao",           shortName: "FAM", league: "Primeira Liga",   country: "Portugal",    rating: 67, budget: 11,  color: "#CC0000", badge: "🔴" },
  { id: 121, name: "Rio Ave",             shortName: "RAV", league: "Primeira Liga",   country: "Portugal",    rating: 66, budget: 10,  color: "#007A33", badge: "🟢" },
  { id: 122, name: "Estoril",             shortName: "EST", league: "Primeira Liga",   country: "Portugal",    rating: 65, budget: 9,   color: "#FFD700", badge: "🟡" },
  { id: 123, name: "Casa Pia",            shortName: "CPA", league: "Primeira Liga",   country: "Portugal",    rating: 64, budget: 8,   color: "#003DA5", badge: "🔵" },
  { id: 124, name: "Boavista",            shortName: "BOA", league: "Primeira Liga",   country: "Portugal",    rating: 65, budget: 9,   color: "#000000", badge: "⚫" },
  { id: 125, name: "Gil Vicente",         shortName: "GIL", league: "Primeira Liga",   country: "Portugal",    rating: 64, budget: 8,   color: "#003DA5", badge: "🔵" },
  { id: 126, name: "Moreirense",          shortName: "MOR", league: "Primeira Liga",   country: "Portugal",    rating: 63, budget: 7,   color: "#007A33", badge: "🟢" },
  { id: 127, name: "Arouca",              shortName: "ARO", league: "Primeira Liga",   country: "Portugal",    rating: 62, budget: 6,   color: "#FFD700", badge: "🟡" },
  { id: 128, name: "Farense",             shortName: "FAR", league: "Primeira Liga",   country: "Portugal",    rating: 61, budget: 5,   color: "#CC0000", badge: "🔴" },
  { id: 129, name: "Nacional",            shortName: "NAC", league: "Primeira Liga",   country: "Portugal",    rating: 61, budget: 5,   color: "#003DA5", badge: "🔵" },
  { id: 130, name: "Estrela Amadora",     shortName: "STR", league: "Primeira Liga",   country: "Portugal",    rating: 60, budget: 4,   color: "#CC0000", badge: "🔴" },
  { id: 131, name: "AVS",                 shortName: "AVS", league: "Primeira Liga",   country: "Portugal",    rating: 60, budget: 4,   color: "#000000", badge: "⚫" },
  { id: 132, name: "Vizela",              shortName: "VIZ", league: "Primeira Liga",   country: "Portugal",    rating: 59, budget: 3,   color: "#007A33", badge: "🟢" },
];

const REAL_PLAYERS = [
  // ── MAN CITY (id:1) ──
  { id:1,   name:"Ederson",                teamId:1,   position:"GK",  age:30, nationality:"Brazil",       overall:89, potential:89, value:45,  wage:220, pace:58, shooting:20, passing:78, dribbling:45, defending:87, physical:78, morale:90, fitness:100, contract:3 },
  { id:2,   name:"Erling Haaland",         teamId:1,   position:"ST",  age:24, nationality:"Norway",       overall:91, potential:95, value:180, wage:350, pace:89, shooting:93, passing:65, dribbling:80, defending:45, physical:88, morale:90, fitness:100, contract:3 },
  { id:3,   name:"Kevin De Bruyne",        teamId:1,   position:"CAM", age:33, nationality:"Belgium",      overall:91, potential:91, value:60,  wage:400, pace:76, shooting:86, passing:95, dribbling:88, defending:64, physical:78, morale:88, fitness:100, contract:1 },
  { id:4,   name:"Phil Foden",             teamId:1,   position:"CAM", age:24, nationality:"England",      overall:88, potential:92, value:130, wage:280, pace:83, shooting:83, passing:85, dribbling:90, defending:60, physical:65, morale:92, fitness:100, contract:4 },
  { id:5,   name:"Rodri",                  teamId:1,   position:"CDM", age:28, nationality:"Spain",        overall:91, potential:92, value:120, wage:320, pace:67, shooting:72, passing:89, dribbling:82, defending:87, physical:84, morale:90, fitness:100, contract:3 },
  { id:6,   name:"Ruben Dias",             teamId:1,   position:"CB",  age:27, nationality:"Portugal",     overall:88, potential:91, value:90,  wage:250, pace:75, shooting:50, passing:78, dribbling:70, defending:90, physical:85, morale:89, fitness:100, contract:5 },
  { id:7,   name:"Manuel Akanji",          teamId:1,   position:"CB",  age:29, nationality:"Switzerland",  overall:84, potential:86, value:55,  wage:180, pace:76, shooting:42, passing:72, dribbling:66, defending:85, physical:82, morale:86, fitness:100, contract:4 },
  { id:8,   name:"Kyle Walker",            teamId:1,   position:"RB",  age:34, nationality:"England",      overall:83, potential:83, value:20,  wage:190, pace:88, shooting:60, passing:74, dribbling:72, defending:82, physical:82, morale:82, fitness:100, contract:2 },
  { id:9,   name:"Josko Gvardiol",         teamId:1,   position:"LB",  age:22, nationality:"Croatia",      overall:83, potential:91, value:80,  wage:170, pace:79, shooting:55, passing:73, dribbling:70, defending:84, physical:83, morale:88, fitness:100, contract:5 },
  { id:10,  name:"Bernardo Silva",         teamId:1,   position:"CM",  age:30, nationality:"Portugal",     overall:87, potential:88, value:70,  wage:290, pace:82, shooting:78, passing:88, dribbling:88, defending:72, physical:68, morale:87, fitness:100, contract:3 },
  { id:11,  name:"Jack Grealish",          teamId:1,   position:"LW",  age:28, nationality:"England",      overall:83, potential:86, value:55,  wage:250, pace:78, shooting:74, passing:78, dribbling:87, defending:58, physical:68, morale:80, fitness:90,  contract:4 },
  { id:12,  name:"Jeremy Doku",            teamId:1,   position:"RW",  age:22, nationality:"Belgium",      overall:82, potential:90, value:70,  wage:160, pace:95, shooting:74, passing:72, dribbling:88, defending:55, physical:66, morale:87, fitness:100, contract:5 },
  { id:13,  name:"Matheus Nunes",          teamId:1,   position:"CM",  age:26, nationality:"Portugal",     overall:80, potential:85, value:50,  wage:140, pace:74, shooting:68, passing:78, dribbling:80, defending:68, physical:74, morale:82, fitness:100, contract:4 },
  // ── ARSENAL (id:2) ──
  { id:14,  name:"David Raya",             teamId:2,   position:"GK",  age:29, nationality:"Spain",        overall:84, potential:87, value:40,  wage:160, pace:52, shooting:18, passing:70, dribbling:38, defending:84, physical:74, morale:86, fitness:100, contract:4 },
  { id:15,  name:"Bukayo Saka",            teamId:2,   position:"RW",  age:22, nationality:"England",      overall:87, potential:93, value:140, wage:300, pace:87, shooting:82, passing:82, dribbling:88, defending:72, physical:70, morale:94, fitness:100, contract:5 },
  { id:16,  name:"Martin Odegaard",        teamId:2,   position:"CAM", age:25, nationality:"Norway",       overall:87, potential:90, value:100, wage:280, pace:78, shooting:82, passing:89, dribbling:87, defending:68, physical:70, morale:91, fitness:100, contract:4 },
  { id:17,  name:"Declan Rice",            teamId:2,   position:"CM",  age:25, nationality:"England",      overall:86, potential:90, value:110, wage:290, pace:76, shooting:70, passing:82, dribbling:78, defending:87, physical:88, morale:88, fitness:100, contract:5 },
  { id:18,  name:"Gabriel Martinelli",     teamId:2,   position:"LW",  age:22, nationality:"Brazil",       overall:84, potential:91, value:90,  wage:200, pace:91, shooting:82, passing:75, dribbling:83, defending:65, physical:76, morale:90, fitness:100, contract:4 },
  { id:19,  name:"William Saliba",         teamId:2,   position:"CB",  age:23, nationality:"France",       overall:86, potential:92, value:95,  wage:220, pace:80, shooting:45, passing:75, dribbling:65, defending:89, physical:83, morale:90, fitness:100, contract:4 },
  { id:20,  name:"Gabriel Magalhaes",      teamId:2,   position:"CB",  age:26, nationality:"Brazil",       overall:84, potential:88, value:70,  wage:190, pace:72, shooting:62, passing:68, dribbling:60, defending:87, physical:86, morale:87, fitness:100, contract:4 },
  { id:21,  name:"Ben White",              teamId:2,   position:"RB",  age:26, nationality:"England",      overall:82, potential:86, value:55,  wage:170, pace:75, shooting:52, passing:74, dribbling:70, defending:82, physical:76, morale:86, fitness:100, contract:4 },
  { id:22,  name:"Oleksandr Zinchenko",    teamId:2,   position:"LB",  age:27, nationality:"Ukraine",      overall:81, potential:84, value:35,  wage:150, pace:72, shooting:62, passing:80, dribbling:76, defending:76, physical:65, morale:82, fitness:95,  contract:3 },
  { id:23,  name:"Thomas Partey",          teamId:2,   position:"CDM", age:30, nationality:"Ghana",        overall:82, potential:83, value:30,  wage:180, pace:70, shooting:66, passing:78, dribbling:74, defending:84, physical:84, morale:78, fitness:85,  contract:2 },
  { id:24,  name:"Leandro Trossard",       teamId:2,   position:"LW",  age:29, nationality:"Belgium",      overall:81, potential:83, value:40,  wage:160, pace:80, shooting:78, passing:75, dribbling:80, defending:60, physical:68, morale:82, fitness:95,  contract:3 },
  { id:25,  name:"Kai Havertz",            teamId:2,   position:"ST",  age:25, nationality:"Germany",      overall:82, potential:87, value:65,  wage:200, pace:74, shooting:78, passing:78, dribbling:80, defending:64, physical:76, morale:80, fitness:100, contract:4 },
  { id:26,  name:"Jakub Kiwior",           teamId:2,   position:"CB",  age:24, nationality:"Poland",       overall:79, potential:85, value:30,  wage:110, pace:72, shooting:40, passing:68, dribbling:58, defending:80, physical:78, morale:80, fitness:100, contract:4 },
  // ── LIVERPOOL (id:3) ──
  { id:27,  name:"Alisson Becker",         teamId:3,   position:"GK",  age:32, nationality:"Brazil",       overall:90, potential:90, value:50,  wage:250, pace:58, shooting:20, passing:76, dribbling:42, defending:90, physical:80, morale:90, fitness:100, contract:3 },
  { id:28,  name:"Mohamed Salah",          teamId:3,   position:"RW",  age:32, nationality:"Egypt",        overall:90, potential:90, value:70,  wage:380, pace:87, shooting:90, passing:81, dribbling:89, defending:62, physical:75, morale:86, fitness:100, contract:1 },
  { id:29,  name:"Virgil van Dijk",        teamId:3,   position:"CB",  age:32, nationality:"Netherlands",  overall:88, potential:88, value:45,  wage:270, pace:79, shooting:60, passing:83, dribbling:73, defending:91, physical:90, morale:87, fitness:100, contract:1 },
  { id:30,  name:"Trent Alexander-Arnold", teamId:3,   position:"RB",  age:25, nationality:"England",      overall:87, potential:90, value:80,  wage:260, pace:78, shooting:76, passing:91, dribbling:79, defending:73, physical:73, morale:85, fitness:100, contract:1 },
  { id:31,  name:"Luis Diaz",              teamId:3,   position:"LW",  age:27, nationality:"Colombia",     overall:84, potential:88, value:85,  wage:220, pace:90, shooting:79, passing:76, dribbling:87, defending:65, physical:72, morale:88, fitness:100, contract:3 },
  { id:32,  name:"Dominik Szoboszlai",     teamId:3,   position:"CM",  age:23, nationality:"Hungary",      overall:83, potential:89, value:75,  wage:200, pace:79, shooting:78, passing:82, dribbling:84, defending:68, physical:74, morale:86, fitness:100, contract:5 },
  { id:33,  name:"Darwin Nunez",           teamId:3,   position:"ST",  age:24, nationality:"Uruguay",      overall:82, potential:88, value:75,  wage:220, pace:89, shooting:80, passing:68, dribbling:78, defending:48, physical:82, morale:80, fitness:95,  contract:4 },
  { id:34,  name:"Andy Robertson",         teamId:3,   position:"LB",  age:30, nationality:"Scotland",     overall:84, potential:85, value:40,  wage:190, pace:78, shooting:60, passing:82, dribbling:74, defending:82, physical:76, morale:85, fitness:100, contract:3 },
  { id:35,  name:"Ibrahima Konate",        teamId:3,   position:"CB",  age:25, nationality:"France",       overall:83, potential:88, value:60,  wage:170, pace:82, shooting:45, passing:65, dribbling:62, defending:84, physical:86, morale:84, fitness:95,  contract:4 },
  { id:36,  name:"Ryan Gravenberch",       teamId:3,   position:"CM",  age:22, nationality:"Netherlands",  overall:81, potential:88, value:60,  wage:150, pace:78, shooting:65, passing:78, dribbling:76, defending:72, physical:78, morale:84, fitness:100, contract:4 },
  { id:37,  name:"Cody Gakpo",             teamId:3,   position:"LW",  age:25, nationality:"Netherlands",  overall:82, potential:88, value:65,  wage:170, pace:82, shooting:80, passing:74, dribbling:82, defending:60, physical:72, morale:83, fitness:100, contract:4 },
  { id:38,  name:"Alexis Mac Allister",    teamId:3,   position:"CM",  age:25, nationality:"Argentina",    overall:84, potential:87, value:70,  wage:200, pace:74, shooting:74, passing:82, dribbling:78, defending:78, physical:74, morale:87, fitness:100, contract:5 },
  // ── CHELSEA (id:4) ──
  { id:39,  name:"Robert Sanchez",         teamId:4,   position:"GK",  age:26, nationality:"Spain",        overall:78, potential:84, value:25,  wage:110, pace:52, shooting:14, passing:65, dribbling:35, defending:78, physical:75, morale:76, fitness:100, contract:4 },
  { id:40,  name:"Cole Palmer",            teamId:4,   position:"CAM", age:22, nationality:"England",      overall:85, potential:92, value:110, wage:240, pace:76, shooting:83, passing:83, dribbling:86, defending:58, physical:68, morale:91, fitness:100, contract:5 },
  { id:41,  name:"Nicolas Jackson",        teamId:4,   position:"ST",  age:23, nationality:"Senegal",      overall:81, potential:88, value:70,  wage:200, pace:88, shooting:80, passing:68, dribbling:80, defending:50, physical:78, morale:85, fitness:100, contract:4 },
  { id:42,  name:"Enzo Fernandez",         teamId:4,   position:"CM",  age:23, nationality:"Argentina",    overall:82, potential:88, value:75,  wage:220, pace:72, shooting:72, passing:83, dribbling:78, defending:76, physical:72, morale:78, fitness:100, contract:6 },
  { id:43,  name:"Reece James",            teamId:4,   position:"RB",  age:25, nationality:"England",      overall:84, potential:87, value:65,  wage:200, pace:78, shooting:72, passing:78, dribbling:75, defending:84, physical:80, morale:78, fitness:70,  contract:5 },
  { id:44,  name:"Marc Cucurella",         teamId:4,   position:"LB",  age:26, nationality:"Spain",        overall:80, potential:83, value:35,  wage:160, pace:75, shooting:52, passing:72, dribbling:72, defending:79, physical:72, morale:78, fitness:100, contract:4 },
  { id:45,  name:"Levi Colwill",           teamId:4,   position:"CB",  age:21, nationality:"England",      overall:79, potential:88, value:55,  wage:130, pace:76, shooting:42, passing:68, dribbling:62, defending:80, physical:78, morale:84, fitness:100, contract:5 },
  { id:46,  name:"Moises Caicedo",         teamId:4,   position:"CDM", age:22, nationality:"Ecuador",      overall:83, potential:89, value:80,  wage:190, pace:75, shooting:62, passing:76, dribbling:72, defending:84, physical:82, morale:82, fitness:100, contract:7 },
  { id:47,  name:"Romeo Lavia",            teamId:4,   position:"CDM", age:20, nationality:"Belgium",      overall:79, potential:89, value:58,  wage:130, pace:72, shooting:58, passing:76, dribbling:72, defending:82, physical:76, morale:84, fitness:85,  contract:5 },
  { id:48,  name:"Christopher Nkunku",     teamId:4,   position:"CAM", age:26, nationality:"France",       overall:83, potential:87, value:65,  wage:200, pace:82, shooting:82, passing:78, dribbling:85, defending:58, physical:72, morale:78, fitness:80,  contract:5 },
  { id:49,  name:"Malo Gusto",             teamId:4,   position:"RB",  age:21, nationality:"France",       overall:78, potential:86, value:40,  wage:120, pace:82, shooting:52, passing:68, dribbling:72, defending:76, physical:74, morale:82, fitness:100, contract:5 },
  // ── MAN UNITED (id:5) ──
  { id:50,  name:"Andre Onana",            teamId:5,   position:"GK",  age:28, nationality:"Cameroon",     overall:83, potential:86, value:35,  wage:180, pace:55, shooting:16, passing:74, dribbling:40, defending:83, physical:76, morale:74, fitness:100, contract:4 },
  { id:51,  name:"Marcus Rashford",        teamId:5,   position:"LW",  age:26, nationality:"England",      overall:82, potential:86, value:60,  wage:290, pace:90, shooting:78, passing:72, dribbling:84, defending:58, physical:74, morale:68, fitness:95,  contract:3 },
  { id:52,  name:"Bruno Fernandes",        teamId:5,   position:"CAM", age:29, nationality:"Portugal",     overall:85, potential:87, value:65,  wage:290, pace:74, shooting:82, passing:87, dribbling:83, defending:66, physical:72, morale:72, fitness:100, contract:3 },
  { id:53,  name:"Rasmus Hojlund",         teamId:5,   position:"ST",  age:21, nationality:"Denmark",      overall:80, potential:89, value:70,  wage:180, pace:86, shooting:79, passing:65, dribbling:76, defending:44, physical:78, morale:82, fitness:95,  contract:5 },
  { id:54,  name:"Lisandro Martinez",      teamId:5,   position:"CB",  age:26, nationality:"Argentina",    overall:83, potential:87, value:55,  wage:190, pace:72, shooting:48, passing:68, dribbling:64, defending:86, physical:82, morale:82, fitness:80,  contract:4 },
  { id:55,  name:"Mason Mount",            teamId:5,   position:"CM",  age:25, nationality:"England",      overall:79, potential:84, value:40,  wage:180, pace:74, shooting:74, passing:80, dribbling:78, defending:62, physical:68, morale:68, fitness:75,  contract:5 },
  { id:56,  name:"Kobbie Mainoo",          teamId:5,   position:"CM",  age:19, nationality:"England",      overall:79, potential:89, value:55,  wage:80,  pace:74, shooting:68, passing:76, dribbling:80, defending:70, physical:68, morale:88, fitness:100, contract:4 },
  { id:57,  name:"Luke Shaw",              teamId:5,   position:"LB",  age:29, nationality:"England",      overall:81, potential:82, value:25,  wage:190, pace:72, shooting:55, passing:74, dribbling:68, defending:78, physical:72, morale:72, fitness:65,  contract:3 },
  { id:58,  name:"Diogo Dalot",            teamId:5,   position:"RB",  age:25, nationality:"Portugal",     overall:81, potential:84, value:40,  wage:160, pace:80, shooting:60, passing:74, dribbling:74, defending:78, physical:72, morale:80, fitness:100, contract:4 },
  { id:59,  name:"Victor Lindelof",        teamId:5,   position:"CB",  age:30, nationality:"Sweden",       overall:79, potential:80, value:18,  wage:150, pace:72, shooting:42, passing:66, dribbling:58, defending:80, physical:76, morale:74, fitness:95,  contract:2 },
  { id:60,  name:"Alejandro Garnacho",     teamId:5,   position:"LW",  age:20, nationality:"Argentina",    overall:79, potential:88, value:55,  wage:100, pace:88, shooting:74, passing:68, dribbling:82, defending:50, physical:66, morale:84, fitness:100, contract:5 },
  // ── TOTTENHAM (id:6) ──
  { id:61,  name:"Guglielmo Vicario",      teamId:6,   position:"GK",  age:27, nationality:"Italy",        overall:82, potential:86, value:35,  wage:130, pace:52, shooting:16, passing:68, dribbling:36, defending:82, physical:74, morale:84, fitness:100, contract:4 },
  { id:62,  name:"Son Heung-min",          teamId:6,   position:"LW",  age:32, nationality:"South Korea",  overall:87, potential:87, value:40,  wage:280, pace:85, shooting:88, passing:80, dribbling:86, defending:58, physical:72, morale:86, fitness:100, contract:2 },
  { id:63,  name:"James Maddison",         teamId:6,   position:"CAM", age:27, nationality:"England",      overall:84, potential:87, value:65,  wage:200, pace:72, shooting:79, passing:86, dribbling:84, defending:62, physical:67, morale:82, fitness:95,  contract:3 },
  { id:64,  name:"Heung-min Son",          teamId:6,   position:"LW",  age:32, nationality:"South Korea",  overall:87, potential:87, value:40,  wage:275, pace:85, shooting:87, passing:79, dribbling:85, defending:58, physical:71, morale:86, fitness:100, contract:2 },
  { id:65,  name:"Cristian Romero",        teamId:6,   position:"CB",  age:26, nationality:"Argentina",    overall:85, potential:88, value:70,  wage:190, pace:78, shooting:52, passing:68, dribbling:65, defending:87, physical:84, morale:84, fitness:90,  contract:4 },
  { id:66,  name:"Pedro Porro",            teamId:6,   position:"RB",  age:25, nationality:"Spain",        overall:82, potential:86, value:50,  wage:150, pace:82, shooting:68, passing:76, dribbling:74, defending:78, physical:74, morale:84, fitness:100, contract:4 },
  { id:67,  name:"Destiny Udogie",         teamId:6,   position:"LB",  age:22, nationality:"Italy",        overall:80, potential:87, value:45,  wage:110, pace:84, shooting:55, passing:70, dribbling:72, defending:78, physical:76, morale:84, fitness:100, contract:5 },
  { id:68,  name:"Micky van de Ven",       teamId:6,   position:"CB",  age:23, nationality:"Netherlands",  overall:82, potential:89, value:65,  wage:140, pace:90, shooting:48, passing:70, dribbling:65, defending:82, physical:78, morale:86, fitness:90,  contract:5 },
  { id:69,  name:"Yves Bissouma",          teamId:6,   position:"CDM", age:28, nationality:"Mali",         overall:80, potential:82, value:28,  wage:150, pace:72, shooting:62, passing:74, dribbling:74, defending:82, physical:82, morale:76, fitness:95,  contract:3 },
  { id:70,  name:"Dejan Kulusevski",       teamId:6,   position:"RW",  age:24, nationality:"Sweden",       overall:81, potential:85, value:55,  wage:160, pace:78, shooting:74, passing:76, dribbling:80, defending:60, physical:72, morale:82, fitness:100, contract:4 },
  { id:71,  name:"Richarlison",            teamId:6,   position:"ST",  age:27, nationality:"Brazil",       overall:80, potential:83, value:40,  wage:180, pace:80, shooting:80, passing:65, dribbling:76, defending:52, physical:80, morale:72, fitness:78,  contract:3 },
  // ── NEWCASTLE (id:7) ──
  { id:72,  name:"Nick Pope",              teamId:7,   position:"GK",  age:32, nationality:"England",      overall:83, potential:84, value:22,  wage:130, pace:50, shooting:15, passing:65, dribbling:35, defending:83, physical:76, morale:84, fitness:100, contract:3 },
  { id:73,  name:"Alexander Isak",         teamId:7,   position:"ST",  age:25, nationality:"Sweden",       overall:85, potential:90, value:90,  wage:220, pace:88, shooting:84, passing:72, dribbling:83, defending:50, physical:76, morale:88, fitness:100, contract:4 },
  { id:74,  name:"Bruno Guimaraes",        teamId:7,   position:"CDM", age:26, nationality:"Brazil",       overall:85, potential:89, value:80,  wage:210, pace:73, shooting:72, passing:86, dribbling:82, defending:84, physical:82, morale:89, fitness:100, contract:4 },
  { id:75,  name:"Kieran Trippier",        teamId:7,   position:"RB",  age:33, nationality:"England",      overall:83, potential:83, value:18,  wage:160, pace:68, shooting:70, passing:84, dribbling:70, defending:80, physical:72, morale:86, fitness:100, contract:2 },
  { id:76,  name:"Fabian Schar",           teamId:7,   position:"CB",  age:32, nationality:"Switzerland",  overall:80, potential:80, value:12,  wage:120, pace:68, shooting:62, passing:70, dribbling:60, defending:81, physical:78, morale:82, fitness:95,  contract:2 },
  { id:77,  name:"Joelinton",              teamId:7,   position:"CM",  age:28, nationality:"Brazil",       overall:80, potential:82, value:30,  wage:140, pace:78, shooting:68, passing:72, dribbling:76, defending:76, physical:86, morale:84, fitness:100, contract:3 },
  { id:78,  name:"Anthony Gordon",         teamId:7,   position:"LW",  age:23, nationality:"England",      overall:80, potential:87, value:60,  wage:140, pace:84, shooting:74, passing:70, dribbling:80, defending:62, physical:72, morale:82, fitness:100, contract:5 },
  { id:79,  name:"Harvey Barnes",          teamId:7,   position:"LW",  age:26, nationality:"England",      overall:79, potential:83, value:35,  wage:120, pace:86, shooting:74, passing:68, dribbling:78, defending:56, physical:68, morale:82, fitness:95,  contract:4 },
  { id:80,  name:"Dan Burn",               teamId:7,   position:"CB",  age:31, nationality:"England",      overall:76, potential:77, value:10,  wage:90,  pace:65, shooting:44, passing:62, dribbling:55, defending:78, physical:80, morale:82, fitness:100, contract:2 },
  { id:81,  name:"Sandro Tonali",          teamId:7,   position:"CM",  age:24, nationality:"Italy",        overall:82, potential:88, value:65,  wage:160, pace:70, shooting:68, passing:82, dribbling:78, defending:80, physical:76, morale:76, fitness:100, contract:5 },
  // ── ASTON VILLA (id:8) ──
  { id:82,  name:"Emiliano Martinez",      teamId:8,   position:"GK",  age:31, nationality:"Argentina",    overall:87, potential:87, value:45,  wage:200, pace:55, shooting:18, passing:68, dribbling:35, defending:87, physical:80, morale:88, fitness:100, contract:3 },
  { id:83,  name:"Ollie Watkins",          teamId:8,   position:"ST",  age:28, nationality:"England",      overall:84, potential:87, value:70,  wage:180, pace:85, shooting:83, passing:74, dribbling:78, defending:52, physical:78, morale:87, fitness:100, contract:3 },
  { id:84,  name:"Leon Bailey",            teamId:8,   position:"RW",  age:26, nationality:"Jamaica",      overall:80, potential:84, value:38,  wage:140, pace:90, shooting:74, passing:68, dribbling:82, defending:52, physical:68, morale:80, fitness:90,  contract:3 },
  { id:85,  name:"Youri Tielemans",        teamId:8,   position:"CM",  age:27, nationality:"Belgium",      overall:82, potential:84, value:35,  wage:160, pace:68, shooting:74, passing:83, dribbling:76, defending:72, physical:72, morale:82, fitness:100, contract:4 },
  { id:86,  name:"Pau Torres",             teamId:8,   position:"CB",  age:27, nationality:"Spain",        overall:82, potential:86, value:45,  wage:150, pace:72, shooting:48, passing:74, dribbling:66, defending:84, physical:80, morale:84, fitness:100, contract:5 },
  { id:87,  name:"Ezri Konsa",             teamId:8,   position:"CB",  age:26, nationality:"England",      overall:81, potential:85, value:45,  wage:140, pace:76, shooting:44, passing:64, dribbling:58, defending:83, physical:80, morale:84, fitness:100, contract:5 },
  { id:88,  name:"Lucas Digne",            teamId:8,   position:"LB",  age:31, nationality:"France",       overall:79, potential:80, value:15,  wage:130, pace:72, shooting:62, passing:76, dribbling:70, defending:76, physical:68, morale:78, fitness:95,  contract:2 },
  { id:89,  name:"Morgan Rogers",          teamId:8,   position:"CAM", age:21, nationality:"England",      overall:77, potential:87, value:35,  wage:80,  pace:78, shooting:70, passing:74, dribbling:80, defending:56, physical:68, morale:85, fitness:100, contract:4 },
  { id:90,  name:"John McGinn",            teamId:8,   position:"CM",  age:29, nationality:"Scotland",     overall:80, potential:82, value:25,  wage:130, pace:70, shooting:72, passing:76, dribbling:72, defending:72, physical:80, morale:84, fitness:100, contract:3 },
  // ── REAL MADRID (id:9) ──
  { id:91,  name:"Thibaut Courtois",       teamId:9,   position:"GK",  age:32, nationality:"Belgium",      overall:90, potential:90, value:40,  wage:300, pace:55, shooting:20, passing:74, dribbling:42, defending:90, physical:82, morale:86, fitness:85,  contract:4 },
  { id:92,  name:"Vinicius Jr",            teamId:9,   position:"LW",  age:23, nationality:"Brazil",       overall:91, potential:95, value:180, wage:420, pace:95, shooting:86, passing:78, dribbling:92, defending:60, physical:73, morale:90, fitness:100, contract:4 },
  { id:93,  name:"Jude Bellingham",        teamId:9,   position:"CAM", age:20, nationality:"England",      overall:89, potential:96, value:180, wage:350, pace:80, shooting:85, passing:87, dribbling:87, defending:78, physical:82, morale:93, fitness:100, contract:5 },
  { id:94,  name:"Kylian Mbappe",          teamId:9,   position:"ST",  age:25, nationality:"France",       overall:91, potential:94, value:200, wage:500, pace:97, shooting:90, passing:80, dribbling:92, defending:55, physical:80, morale:85, fitness:100, contract:4 },
  { id:95,  name:"Luka Modric",            teamId:9,   position:"CM",  age:38, nationality:"Croatia",      overall:85, potential:85, value:15,  wage:300, pace:67, shooting:76, passing:90, dribbling:86, defending:70, physical:66, morale:88, fitness:100, contract:1 },
  { id:96,  name:"Antonio Rudiger",        teamId:9,   position:"CB",  age:31, nationality:"Germany",      overall:85, potential:85, value:40,  wage:240, pace:80, shooting:52, passing:72, dribbling:62, defending:88, physical:88, morale:86, fitness:100, contract:3 },
  { id:97,  name:"Dani Carvajal",          teamId:9,   position:"RB",  age:32, nationality:"Spain",        overall:84, potential:84, value:25,  wage:230, pace:72, shooting:65, passing:80, dribbling:74, defending:84, physical:74, morale:86, fitness:90,  contract:3 },
  { id:98,  name:"Ferland Mendy",          teamId:9,   position:"LB",  age:29, nationality:"France",       overall:83, potential:85, value:40,  wage:210, pace:84, shooting:52, passing:70, dribbling:70, defending:83, physical:78, morale:82, fitness:95,  contract:3 },
  { id:99,  name:"Eduardo Camavinga",      teamId:9,   position:"CM",  age:21, nationality:"France",       overall:83, potential:92, value:90,  wage:200, pace:78, shooting:68, passing:80, dribbling:82, defending:76, physical:74, morale:86, fitness:100, contract:6 },
  { id:100, name:"Aurelien Tchouameni",    teamId:9,   position:"CDM", age:24, nationality:"France",       overall:84, potential:90, value:90,  wage:210, pace:76, shooting:64, passing:78, dribbling:74, defending:84, physical:82, morale:84, fitness:100, contract:5 },
  { id:101, name:"Rodrygo",               teamId:9,   position:"RW",  age:23, nationality:"Brazil",       overall:84, potential:90, value:100, wage:230, pace:86, shooting:82, passing:78, dribbling:88, defending:58, physical:68, morale:86, fitness:100, contract:5 },
  { id:102, name:"Eder Militao",           teamId:9,   position:"CB",  age:26, nationality:"Brazil",       overall:85, potential:88, value:70,  wage:220, pace:80, shooting:48, passing:68, dribbling:62, defending:87, physical:84, morale:82, fitness:80,  contract:5 },
  // ── BARCELONA (id:10) ──
  { id:103, name:"Marc-Andre ter Stegen",  teamId:10,  position:"GK",  age:32, nationality:"Germany",      overall:88, potential:88, value:30,  wage:260, pace:55, shooting:18, passing:80, dribbling:45, defending:88, physical:76, morale:80, fitness:75,  contract:3 },
  { id:104, name:"Pedri",                  teamId:10,  position:"CM",  age:21, nationality:"Spain",        overall:87, potential:93, value:120, wage:260, pace:74, shooting:76, passing:88, dribbling:90, defending:73, physical:66, morale:90, fitness:100, contract:4 },
  { id:105, name:"Gavi",                   teamId:10,  position:"CM",  age:19, nationality:"Spain",        overall:85, potential:92, value:110, wage:240, pace:75, shooting:70, passing:86, dribbling:87, defending:78, physical:72, morale:92, fitness:100, contract:5 },
  { id:106, name:"Robert Lewandowski",     teamId:10,  position:"ST",  age:35, nationality:"Poland",       overall:87, potential:87, value:30,  wage:380, pace:72, shooting:92, passing:79, dribbling:78, defending:50, physical:82, morale:82, fitness:100, contract:2 },
  { id:107, name:"Frenkie de Jong",        teamId:10,  position:"CDM", age:26, nationality:"Netherlands",  overall:85, potential:89, value:80,  wage:260, pace:72, shooting:68, passing:87, dribbling:84, defending:80, physical:76, morale:83, fitness:100, contract:3 },
  { id:108, name:"Raphinha",               teamId:10,  position:"RW",  age:27, nationality:"Brazil",       overall:84, potential:87, value:70,  wage:230, pace:88, shooting:80, passing:76, dribbling:84, defending:62, physical:68, morale:84, fitness:100, contract:4 },
  { id:109, name:"Lamine Yamal",           teamId:10,  position:"RW",  age:17, nationality:"Spain",        overall:82, potential:96, value:120, wage:60,  pace:88, shooting:76, passing:78, dribbling:88, defending:55, physical:60, morale:92, fitness:100, contract:6 },
  { id:110, name:"Ronald Araujo",          teamId:10,  position:"CB",  age:25, nationality:"Uruguay",      overall:85, potential:88, value:75,  wage:200, pace:82, shooting:55, passing:68, dribbling:62, defending:87, physical:88, morale:84, fitness:80,  contract:5 },
  { id:111, name:"Jules Kounde",           teamId:10,  position:"RB",  age:25, nationality:"France",       overall:84, potential:87, value:65,  wage:190, pace:84, shooting:52, passing:74, dribbling:72, defending:85, physical:78, morale:82, fitness:100, contract:5 },
  { id:112, name:"Alejandro Balde",        teamId:10,  position:"LB",  age:20, nationality:"Spain",        overall:81, potential:89, value:60,  wage:110, pace:90, shooting:52, passing:72, dribbling:74, defending:78, physical:70, morale:87, fitness:100, contract:6 },
  { id:113, name:"Ferran Torres",          teamId:10,  position:"LW",  age:24, nationality:"Spain",        overall:79, potential:83, value:35,  wage:160, pace:82, shooting:76, passing:70, dribbling:76, defending:58, physical:68, morale:76, fitness:95,  contract:3 },
  // ── ATLETICO MADRID (id:11) ──
  { id:114, name:"Jan Oblak",              teamId:11,  position:"GK",  age:31, nationality:"Slovenia",     overall:90, potential:90, value:35,  wage:240, pace:52, shooting:18, passing:68, dribbling:38, defending:90, physical:80, morale:86, fitness:100, contract:3 },
  { id:115, name:"Antoine Griezmann",      teamId:11,  position:"CAM", age:33, nationality:"France",       overall:86, potential:86, value:35,  wage:280, pace:78, shooting:87, passing:82, dribbling:84, defending:68, physical:72, morale:86, fitness:100, contract:2 },
  { id:116, name:"Alvaro Morata",          teamId:11,  position:"ST",  age:31, nationality:"Spain",        overall:81, potential:82, value:22,  wage:200, pace:78, shooting:82, passing:72, dribbling:72, defending:52, physical:78, morale:78, fitness:100, contract:2 },
  { id:117, name:"Koke",                   teamId:11,  position:"CM",  age:32, nationality:"Spain",        overall:81, potential:81, value:15,  wage:190, pace:66, shooting:68, passing:82, dribbling:76, defending:72, physical:70, morale:84, fitness:100, contract:2 },
  { id:118, name:"Jose Gimenez",           teamId:11,  position:"CB",  age:29, nationality:"Uruguay",      overall:82, potential:83, value:28,  wage:160, pace:72, shooting:50, passing:64, dribbling:58, defending:84, physical:84, morale:80, fitness:90,  contract:3 },
  { id:119, name:"Mario Hermoso",          teamId:11,  position:"CB",  age:28, nationality:"Spain",        overall:80, potential:82, value:22,  wage:140, pace:70, shooting:52, passing:68, dribbling:62, defending:82, physical:76, morale:78, fitness:100, contract:1 },
  { id:120, name:"Nahuel Molina",          teamId:11,  position:"RB",  age:26, nationality:"Argentina",    overall:80, potential:84, value:30,  wage:130, pace:80, shooting:62, passing:72, dribbling:70, defending:78, physical:72, morale:82, fitness:100, contract:4 },
  { id:121, name:"Samuel Lino",            teamId:11,  position:"LW",  age:24, nationality:"Brazil",       overall:78, potential:85, value:28,  wage:110, pace:88, shooting:70, passing:66, dribbling:78, defending:54, physical:68, morale:80, fitness:100, contract:4 },
  { id:122, name:"Marcos Llorente",        teamId:11,  position:"CM",  age:29, nationality:"Spain",        overall:81, potential:82, value:30,  wage:160, pace:80, shooting:70, passing:76, dribbling:76, defending:74, physical:76, morale:80, fitness:100, contract:3 },
  { id:123, name:"Rodrigo De Paul",        teamId:11,  position:"CM",  age:30, nationality:"Argentina",    overall:82, potential:83, value:30,  wage:170, pace:74, shooting:72, passing:82, dribbling:78, defending:76, physical:78, morale:82, fitness:100, contract:3 },
  // ── BAYERN MUNICH (id:12) ──
  { id:124, name:"Manuel Neuer",           teamId:12,  position:"GK",  age:38, nationality:"Germany",      overall:86, potential:86, value:8,   wage:280, pace:55, shooting:20, passing:76, dribbling:45, defending:86, physical:76, morale:82, fitness:90,  contract:2 },
  { id:125, name:"Harry Kane",             teamId:12,  position:"ST",  age:30, nationality:"England",      overall:90, potential:91, value:100, wage:450, pace:70, shooting:93, passing:82, dribbling:78, defending:60, physical:83, morale:87, fitness:100, contract:3 },
  { id:126, name:"Jamal Musiala",          teamId:12,  position:"CAM", age:21, nationality:"Germany",      overall:87, potential:94, value:130, wage:280, pace:84, shooting:82, passing:84, dribbling:92, defending:65, physical:70, morale:93, fitness:100, contract:4 },
  { id:127, name:"Joshua Kimmich",         teamId:12,  position:"CM",  age:29, nationality:"Germany",      overall:88, potential:89, value:75,  wage:310, pace:72, shooting:73, passing:89, dribbling:80, defending:85, physical:78, morale:87, fitness:100, contract:3 },
  { id:128, name:"Leroy Sane",             teamId:12,  position:"RW",  age:28, nationality:"Germany",      overall:84, potential:86, value:60,  wage:260, pace:92, shooting:78, passing:76, dribbling:86, defending:56, physical:68, morale:76, fitness:90,  contract:3 },
  { id:129, name:"Leon Goretzka",          teamId:12,  position:"CM",  age:29, nationality:"Germany",      overall:83, potential:85, value:45,  wage:230, pace:74, shooting:74, passing:80, dribbling:76, defending:78, physical:84, morale:78, fitness:85,  contract:3 },
  { id:130, name:"Thomas Muller",          teamId:12,  position:"CAM", age:34, nationality:"Germany",      overall:83, potential:83, value:12,  wage:240, pace:68, shooting:79, passing:84, dribbling:74, defending:70, physical:68, morale:86, fitness:100, contract:2 },
  { id:131, name:"Min-jae Kim",            teamId:12,  position:"CB",  age:27, nationality:"South Korea",  overall:86, potential:88, value:70,  wage:210, pace:80, shooting:48, passing:68, dribbling:60, defending:88, physical:88, morale:84, fitness:100, contract:5 },
  { id:132, name:"Dayot Upamecano",        teamId:12,  position:"CB",  age:25, nationality:"France",       overall:82, potential:87, value:55,  wage:190, pace:80, shooting:45, passing:66, dribbling:60, defending:83, physical:82, morale:76, fitness:100, contract:4 },
  { id:133, name:"Alphonso Davies",        teamId:12,  position:"LB",  age:23, nationality:"Canada",       overall:84, potential:88, value:70,  wage:190, pace:97, shooting:56, passing:72, dribbling:80, defending:78, physical:72, morale:84, fitness:100, contract:2 },
  { id:134, name:"Konrad Laimer",          teamId:12,  position:"CM",  age:26, nationality:"Austria",      overall:81, potential:84, value:40,  wage:150, pace:80, shooting:62, passing:74, dribbling:74, defending:78, physical:82, morale:82, fitness:100, contract:4 },
  // ── BVB (id:13) ──
  { id:135, name:"Gregor Kobel",           teamId:13,  position:"GK",  age:26, nationality:"Switzerland",  overall:83, potential:87, value:55,  wage:160, pace:58, shooting:20, passing:72, dribbling:40, defending:85, physical:78, morale:85, fitness:100, contract:3 },
  { id:136, name:"Karim Adeyemi",          teamId:13,  position:"LW",  age:22, nationality:"Germany",      overall:80, potential:87, value:50,  wage:130, pace:93, shooting:75, passing:66, dribbling:78, defending:52, physical:68, morale:80, fitness:100, contract:4 },
  { id:137, name:"Niklas Fullkrug",        teamId:13,  position:"ST",  age:31, nationality:"Germany",      overall:81, potential:82, value:18,  wage:130, pace:68, shooting:83, passing:62, dribbling:64, defending:48, physical:82, morale:82, fitness:95,  contract:2 },
  { id:138, name:"Julian Brandt",          teamId:13,  position:"CAM", age:28, nationality:"Germany",      overall:82, potential:84, value:40,  wage:160, pace:74, shooting:74, passing:83, dribbling:82, defending:62, physical:68, morale:80, fitness:100, contract:3 },
  { id:139, name:"Emre Can",               teamId:13,  position:"CDM", age:30, nationality:"Germany",      overall:79, potential:80, value:16,  wage:130, pace:70, shooting:66, passing:74, dribbling:68, defending:78, physical:82, morale:78, fitness:100, contract:2 },
  { id:140, name:"Nico Schlotterbeck",     teamId:13,  position:"CB",  age:24, nationality:"Germany",      overall:81, potential:87, value:50,  wage:140, pace:74, shooting:48, passing:70, dribbling:62, defending:82, physical:80, morale:80, fitness:100, contract:4 },
  { id:141, name:"Mats Hummels",           teamId:13,  position:"CB",  age:35, nationality:"Germany",      overall:80, potential:80, value:5,   wage:140, pace:65, shooting:52, passing:74, dribbling:62, defending:82, physical:78, morale:82, fitness:95,  contract:1 },
  { id:142, name:"Marco Reus",             teamId:13,  position:"CAM", age:35, nationality:"Germany",      overall:78, potential:78, value:3,   wage:180, pace:72, shooting:74, passing:78, dribbling:80, defending:55, physical:62, morale:82, fitness:85,  contract:1 },
  { id:143, name:"Marcel Sabitzer",        teamId:13,  position:"CM",  age:30, nationality:"Austria",      overall:80, potential:81, value:20,  wage:130, pace:74, shooting:72, passing:78, dribbling:76, defending:72, physical:74, morale:78, fitness:100, contract:3 },
  // ── PSG (id:14) ──
  { id:144, name:"Gianluigi Donnarumma",   teamId:14,  position:"GK",  age:25, nationality:"Italy",        overall:88, potential:91, value:65,  wage:230, pace:58, shooting:18, passing:72, dribbling:40, defending:88, physical:80, morale:82, fitness:100, contract:4 },
  { id:145, name:"Ousmane Dembele",        teamId:14,  position:"RW",  age:27, nationality:"France",       overall:85, potential:88, value:70,  wage:300, pace:93, shooting:81, passing:76, dribbling:89, defending:60, physical:72, morale:78, fitness:95,  contract:3 },
  { id:146, name:"Marquinhos",             teamId:14,  position:"CB",  age:29, nationality:"Brazil",       overall:86, potential:87, value:50,  wage:280, pace:74, shooting:50, passing:78, dribbling:68, defending:88, physical:82, morale:89, fitness:100, contract:3 },
  { id:147, name:"Fabian Ruiz",            teamId:14,  position:"CM",  age:27, nationality:"Spain",        overall:83, potential:86, value:50,  wage:200, pace:68, shooting:74, passing:84, dribbling:78, defending:70, physical:72, morale:82, fitness:100, contract:4 },
  { id:148, name:"Achraf Hakimi",          teamId:14,  position:"RB",  age:25, nationality:"Morocco",      overall:85, potential:88, value:70,  wage:220, pace:90, shooting:68, passing:78, dribbling:78, defending:80, physical:74, morale:86, fitness:100, contract:5 },
  { id:149, name:"Lucas Hernandez",        teamId:14,  position:"LB",  age:28, nationality:"France",       overall:81, potential:83, value:30,  wage:160, pace:78, shooting:48, passing:68, dribbling:66, defending:82, physical:78, morale:76, fitness:75,  contract:3 },
  { id:150, name:"Warren Zaire-Emery",     teamId:14,  position:"CM",  age:18, nationality:"France",       overall:78, potential:92, value:60,  wage:60,  pace:76, shooting:68, passing:78, dribbling:78, defending:68, physical:68, morale:88, fitness:100, contract:5 },
  { id:151, name:"Vitinha",                teamId:14,  position:"CDM", age:24, nationality:"Portugal",     overall:82, potential:87, value:60,  wage:190, pace:72, shooting:66, passing:84, dribbling:82, defending:72, physical:68, morale:84, fitness:100, contract:5 },
  { id:152, name:"Nuno Mendes",            teamId:14,  position:"LB",  age:22, nationality:"Portugal",     overall:82, potential:89, value:65,  wage:160, pace:88, shooting:52, passing:72, dribbling:74, defending:80, physical:70, morale:84, fitness:85,  contract:5 },
  { id:153, name:"Bradley Barcola",        teamId:14,  position:"LW",  age:21, nationality:"France",       overall:80, potential:89, value:55,  wage:130, pace:90, shooting:74, passing:70, dribbling:82, defending:54, physical:66, morale:84, fitness:100, contract:5 },
  // ── INTER MILAN (id:15) ──
  { id:154, name:"Yann Sommer",            teamId:15,  position:"GK",  age:35, nationality:"Switzerland",  overall:84, potential:84, value:12,  wage:160, pace:52, shooting:16, passing:68, dribbling:36, defending:84, physical:72, morale:86, fitness:100, contract:2 },
  { id:155, name:"Lautaro Martinez",       teamId:15,  position:"ST",  age:26, nationality:"Argentina",    overall:87, potential:90, value:100, wage:320, pace:80, shooting:87, passing:74, dribbling:83, defending:58, physical:80, morale:89, fitness:100, contract:3 },
  { id:156, name:"Nicolo Barella",         teamId:15,  position:"CM",  age:27, nationality:"Italy",        overall:86, potential:89, value:80,  wage:270, pace:74, shooting:74, passing:86, dribbling:83, defending:81, physical:80, morale:87, fitness:100, contract:4 },
  { id:157, name:"Marcus Thuram",          teamId:15,  position:"ST",  age:26, nationality:"France",       overall:84, potential:88, value:70,  wage:220, pace:86, shooting:82, passing:70, dribbling:78, defending:52, physical:82, morale:86, fitness:100, contract:5 },
  { id:158, name:"Hakan Calhanoglu",       teamId:15,  position:"CDM", age:30, nationality:"Turkey",       overall:84, potential:85, value:35,  wage:200, pace:68, shooting:76, passing:86, dribbling:78, defending:76, physical:72, morale:84, fitness:100, contract:3 },
  { id:159, name:"Alessandro Bastoni",     teamId:15,  position:"CB",  age:24, nationality:"Italy",        overall:85, potential:89, value:75,  wage:200, pace:74, shooting:48, passing:78, dribbling:68, defending:86, physical:80, morale:87, fitness:100, contract:5 },
  { id:160, name:"Stefan de Vrij",         teamId:15,  position:"CB",  age:32, nationality:"Netherlands",  overall:82, potential:82, value:15,  wage:160, pace:68, shooting:48, passing:70, dribbling:60, defending:83, physical:78, morale:82, fitness:100, contract:2 },
  { id:161, name:"Federico Dimarco",       teamId:15,  position:"LB",  age:26, nationality:"Italy",        overall:82, potential:86, value:50,  wage:160, pace:76, shooting:66, passing:76, dribbling:70, defending:80, physical:72, morale:84, fitness:100, contract:5 },
  { id:162, name:"Denzel Dumfries",        teamId:15,  position:"RB",  age:28, nationality:"Netherlands",  overall:81, potential:83, value:35,  wage:150, pace:84, shooting:62, passing:70, dribbling:70, defending:78, physical:80, morale:80, fitness:100, contract:4 },
  { id:163, name:"Kristjan Asllani",       teamId:15,  position:"CDM", age:22, nationality:"Albania",      overall:78, potential:86, value:30,  wage:80,  pace:72, shooting:60, passing:78, dribbling:74, defending:74, physical:68, morale:82, fitness:100, contract:5 },
  { id:164, name:"Matteo Darmian",         teamId:15,  position:"RB",  age:34, nationality:"Italy",        overall:77, potential:77, value:6,   wage:120, pace:72, shooting:52, passing:66, dribbling:64, defending:78, physical:70, morale:82, fitness:95,  contract:2 },
  // ── AC MILAN (id:16) ──
  { id:165, name:"Mike Maignan",           teamId:16,  position:"GK",  age:28, nationality:"France",       overall:87, potential:89, value:50,  wage:190, pace:58, shooting:18, passing:72, dribbling:40, defending:87, physical:78, morale:88, fitness:100, contract:4 },
  { id:166, name:"Rafael Leao",            teamId:16,  position:"LW",  age:24, nationality:"Portugal",     overall:86, potential:91, value:100, wage:240, pace:94, shooting:80, passing:74, dribbling:88, defending:56, physical:72, morale:82, fitness:100, contract:5 },
  { id:167, name:"Theo Hernandez",         teamId:16,  position:"LB",  age:26, nationality:"France",       overall:85, potential:88, value:75,  wage:210, pace:88, shooting:66, passing:74, dribbling:76, defending:80, physical:76, morale:84, fitness:100, contract:5 },
  { id:168, name:"Youssouf Fofana",        teamId:16,  position:"CM",  age:25, nationality:"France",       overall:82, potential:87, value:50,  wage:160, pace:78, shooting:66, passing:78, dribbling:74, defending:82, physical:82, morale:82, fitness:100, contract:5 },
  { id:169, name:"Tijjani Reijnders",      teamId:16,  position:"CM",  age:25, nationality:"Netherlands",  overall:82, potential:87, value:55,  wage:160, pace:76, shooting:70, passing:80, dribbling:78, defending:74, physical:74, morale:84, fitness:100, contract:5 },
  { id:170, name:"Christian Pulisic",      teamId:16,  position:"RW",  age:26, nationality:"USA",          overall:82, potential:85, value:40,  wage:160, pace:82, shooting:78, passing:74, dribbling:82, defending:60, physical:66, morale:82, fitness:90,  contract:4 },
  { id:171, name:"Fikayo Tomori",          teamId:16,  position:"CB",  age:26, nationality:"England",      overall:82, potential:86, value:45,  wage:160, pace:82, shooting:48, passing:64, dribbling:60, defending:83, physical:82, morale:82, fitness:100, contract:4 },
  { id:172, name:"Malick Thiaw",           teamId:16,  position:"CB",  age:22, nationality:"Germany",      overall:80, potential:88, value:45,  wage:110, pace:80, shooting:44, passing:60, dribbling:56, defending:81, physical:82, morale:82, fitness:100, contract:5 },
  { id:173, name:"Alvaro Morata",          teamId:16,  position:"ST",  age:31, nationality:"Spain",        overall:81, potential:82, value:20,  wage:180, pace:78, shooting:82, passing:72, dribbling:72, defending:52, physical:78, morale:76, fitness:100, contract:2 },
  { id:174, name:"Emerson Royal",          teamId:16,  position:"RB",  age:25, nationality:"Brazil",       overall:78, potential:82, value:25,  wage:120, pace:80, shooting:56, passing:68, dribbling:68, defending:76, physical:76, morale:78, fitness:100, contract:4 },
  // ── JUVENTUS (id:17) ──
  { id:175, name:"Wojciech Szczesny",      teamId:17,  position:"GK",  age:33, nationality:"Poland",       overall:83, potential:83, value:8,   wage:170, pace:50, shooting:15, passing:66, dribbling:35, defending:83, physical:72, morale:78, fitness:100, contract:1 },
  { id:176, name:"Dusan Vlahovic",         teamId:17,  position:"ST",  age:24, nationality:"Serbia",       overall:84, potential:89, value:80,  wage:280, pace:78, shooting:87, passing:64, dribbling:73, defending:48, physical:84, morale:80, fitness:100, contract:2 },
  { id:177, name:"Federico Chiesa",        teamId:17,  position:"RW",  age:26, nationality:"Italy",        overall:83, potential:87, value:65,  wage:220, pace:86, shooting:79, passing:73, dribbling:83, defending:63, physical:73, morale:79, fitness:90,  contract:1 },
  { id:178, name:"Gleison Bremer",         teamId:17,  position:"CB",  age:27, nationality:"Brazil",       overall:84, potential:87, value:60,  wage:180, pace:78, shooting:50, passing:66, dribbling:60, defending:86, physical:84, morale:84, fitness:90,  contract:5 },
  { id:179, name:"Adrien Rabiot",          teamId:17,  position:"CM",  age:29, nationality:"France",       overall:82, potential:83, value:22,  wage:180, pace:74, shooting:70, passing:80, dribbling:74, defending:74, physical:80, morale:72, fitness:100, contract:1 },
  { id:180, name:"Nicolo Fagioli",         teamId:17,  position:"CM",  age:23, nationality:"Italy",        overall:78, potential:87, value:40,  wage:80,  pace:68, shooting:66, passing:80, dribbling:74, defending:70, physical:66, morale:76, fitness:100, contract:4 },
  { id:181, name:"Filip Kostic",           teamId:17,  position:"LW",  age:31, nationality:"Serbia",       overall:79, potential:80, value:14,  wage:130, pace:78, shooting:70, passing:74, dribbling:74, defending:62, physical:72, morale:74, fitness:100, contract:2 },
  { id:182, name:"Manuel Locatelli",       teamId:17,  position:"CDM", age:26, nationality:"Italy",        overall:80, potential:83, value:30,  wage:140, pace:66, shooting:62, passing:80, dribbling:70, defending:78, physical:72, morale:78, fitness:100, contract:5 },
  { id:183, name:"Alex Sandro",            teamId:17,  position:"LB",  age:33, nationality:"Brazil",       overall:76, potential:76, value:4,   wage:130, pace:70, shooting:52, passing:70, dribbling:66, defending:76, physical:70, morale:72, fitness:90,  contract:1 },
  // ── NAPOLI (id:18) ──
  { id:184, name:"Alex Meret",             teamId:18,  position:"GK",  age:27, nationality:"Italy",        overall:82, potential:85, value:25,  wage:130, pace:52, shooting:15, passing:65, dribbling:35, defending:82, physical:74, morale:82, fitness:100, contract:4 },
  { id:185, name:"Victor Osimhen",         teamId:18,  position:"ST",  age:25, nationality:"Nigeria",      overall:87, potential:91, value:100, wage:300, pace:91, shooting:86, passing:64, dribbling:78, defending:44, physical:86, morale:82, fitness:90,  contract:3 },
  { id:186, name:"Khvicha Kvaratskhelia",  teamId:18,  position:"LW",  age:23, nationality:"Georgia",      overall:86, potential:92, value:100, wage:200, pace:88, shooting:82, passing:78, dribbling:90, defending:58, physical:68, morale:88, fitness:100, contract:4 },
  { id:187, name:"Piotr Zielinski",        teamId:18,  position:"CM",  age:29, nationality:"Poland",       overall:82, potential:84, value:28,  wage:180, pace:72, shooting:76, passing:84, dribbling:80, defending:66, physical:68, morale:80, fitness:100, contract:2 },
  { id:188, name:"Giovanni Di Lorenzo",    teamId:18,  position:"RB",  age:30, nationality:"Italy",        overall:82, potential:83, value:22,  wage:150, pace:76, shooting:60, passing:76, dribbling:72, defending:82, physical:72, morale:84, fitness:100, contract:3 },
  { id:189, name:"Amir Rrahmani",          teamId:18,  position:"CB",  age:30, nationality:"Kosovo",       overall:80, potential:81, value:18,  wage:130, pace:72, shooting:48, passing:64, dribbling:58, defending:82, physical:78, morale:80, fitness:100, contract:3 },
  { id:190, name:"Stanislav Lobotka",      teamId:18,  position:"CDM", age:29, nationality:"Slovakia",     overall:83, potential:85, value:30,  wage:160, pace:66, shooting:62, passing:84, dribbling:78, defending:78, physical:68, morale:82, fitness:100, contract:4 },
  { id:191, name:"Giacomo Raspadori",      teamId:18,  position:"ST",  age:24, nationality:"Italy",        overall:79, potential:85, value:40,  wage:110, pace:74, shooting:78, passing:72, dribbling:76, defending:48, physical:66, morale:80, fitness:100, contract:5 },
  // ── AJAX (id:19) ──
  { id:192, name:"Diant Ramaj",            teamId:19,  position:"GK",  age:22, nationality:"Germany",      overall:76, potential:84, value:15,  wage:60,  pace:50, shooting:14, passing:62, dribbling:32, defending:76, physical:72, morale:78, fitness:100, contract:4 },
  { id:193, name:"Steven Bergwijn",        teamId:19,  position:"RW",  age:26, nationality:"Netherlands",  overall:80, potential:83, value:28,  wage:130, pace:84, shooting:76, passing:72, dribbling:80, defending:56, physical:68, morale:78, fitness:100, contract:3 },
  { id:194, name:"Kenneth Taylor",         teamId:19,  position:"CM",  age:22, nationality:"Netherlands",  overall:77, potential:85, value:30,  wage:70,  pace:74, shooting:66, passing:78, dribbling:76, defending:70, physical:70, morale:80, fitness:100, contract:4 },
  { id:195, name:"Branco van den Boomen",  teamId:19,  position:"CM",  age:28, nationality:"Netherlands",  overall:76, potential:79, value:15,  wage:70,  pace:62, shooting:68, passing:78, dribbling:70, defending:62, physical:62, morale:76, fitness:100, contract:3 },
  // ── PORTO (id:20) ──
  { id:196, name:"Diogo Costa",            teamId:20,  position:"GK",  age:24, nationality:"Portugal",     overall:83, potential:89, value:50,  wage:110, pace:54, shooting:17, passing:70, dribbling:38, defending:83, physical:74, morale:86, fitness:100, contract:5 },
  { id:197, name:"Wendell",                teamId:20,  position:"LB",  age:30, nationality:"Brazil",       overall:79, potential:80, value:10,  wage:90,  pace:76, shooting:56, passing:72, dribbling:68, defending:78, physical:68, morale:78, fitness:100, contract:2 },
  { id:198, name:"Evanilson",              teamId:20,  position:"ST",  age:24, nationality:"Brazil",       overall:79, potential:86, value:35,  wage:90,  pace:82, shooting:79, passing:62, dribbling:74, defending:44, physical:76, morale:80, fitness:100, contract:3 },
  // ── BRIGHTON (id:21) ──
  { id:199, name:"Bart Verbruggen",        teamId:21,  position:"GK",  age:21, nationality:"Netherlands",  overall:78, potential:87, value:28,  wage:80,  pace:52, shooting:14, passing:66, dribbling:34, defending:78, physical:72, morale:82, fitness:100, contract:5 },
  { id:200, name:"Joao Pedro",             teamId:21,  position:"ST",  age:22, nationality:"Brazil",       overall:82, potential:89, value:55,  wage:150, pace:80, shooting:82, passing:72, dribbling:80, defending:48, physical:74, morale:85, fitness:100, contract:4 },
  { id:201, name:"Simon Adingra",          teamId:21,  position:"RW",  age:22, nationality:"Ivory Coast",  overall:79, potential:87, value:35,  wage:90,  pace:90, shooting:72, passing:68, dribbling:82, defending:54, physical:66, morale:82, fitness:100, contract:4 },
  { id:202, name:"James Milner",           teamId:21,  position:"CM",  age:38, nationality:"England",      overall:74, potential:74, value:2,   wage:80,  pace:66, shooting:62, passing:76, dribbling:66, defending:70, physical:66, morale:86, fitness:90,  contract:1 },
  { id:203, name:"Danny Welbeck",          teamId:21,  position:"ST",  age:33, nationality:"England",      overall:75, potential:75, value:3,   wage:90,  pace:78, shooting:74, passing:64, dribbling:70, defending:46, physical:74, morale:80, fitness:85,  contract:1 },
  // ── WEST HAM (id:22) ──
  { id:204, name:"Alphonse Areola",        teamId:22,  position:"GK",  age:31, nationality:"France",       overall:80, potential:81, value:14,  wage:110, pace:52, shooting:15, passing:65, dribbling:35, defending:80, physical:74, morale:78, fitness:100, contract:3 },
  { id:205, name:"Jarrod Bowen",           teamId:22,  position:"RW",  age:27, nationality:"England",      overall:82, potential:85, value:50,  wage:160, pace:86, shooting:79, passing:74, dribbling:82, defending:62, physical:74, morale:85, fitness:100, contract:3 },
  { id:206, name:"Lucas Paqueta",          teamId:22,  position:"CAM", age:26, nationality:"Brazil",       overall:82, potential:85, value:55,  wage:180, pace:76, shooting:74, passing:82, dribbling:84, defending:60, physical:70, morale:78, fitness:100, contract:4 },
  { id:207, name:"Mohammed Kudus",         teamId:22,  position:"RW",  age:23, nationality:"Ghana",        overall:81, potential:87, value:50,  wage:130, pace:82, shooting:76, passing:72, dribbling:83, defending:58, physical:70, morale:82, fitness:100, contract:5 },
  { id:208, name:"Kurt Zouma",             teamId:22,  position:"CB",  age:29, nationality:"France",       overall:79, potential:80, value:16,  wage:140, pace:74, shooting:48, passing:60, dribbling:58, defending:82, physical:84, morale:72, fitness:100, contract:3 },
  // ── BAYER LEVERKUSEN (id:50) ──
  { id:209, name:"Lukasz Hradecky",        teamId:50,  position:"GK",  age:34, nationality:"Finland",      overall:81, potential:81, value:8,   wage:130, pace:52, shooting:16, passing:66, dribbling:35, defending:81, physical:72, morale:84, fitness:100, contract:2 },
  { id:210, name:"Florian Wirtz",          teamId:50,  position:"CAM", age:21, nationality:"Germany",      overall:87, potential:94, value:130, wage:250, pace:77, shooting:80, passing:87, dribbling:91, defending:62, physical:67, morale:92, fitness:100, contract:4 },
  { id:211, name:"Granit Xhaka",           teamId:50,  position:"CDM", age:31, nationality:"Switzerland",  overall:83, potential:84, value:25,  wage:200, pace:62, shooting:71, passing:84, dribbling:74, defending:81, physical:80, morale:84, fitness:100, contract:3 },
  { id:212, name:"Victor Boniface",        teamId:50,  position:"ST",  age:23, nationality:"Nigeria",      overall:83, potential:89, value:65,  wage:180, pace:87, shooting:82, passing:68, dribbling:80, defending:48, physical:82, morale:85, fitness:95,  contract:4 },
  { id:213, name:"Alejandro Grimaldo",     teamId:50,  position:"LB",  age:28, nationality:"Spain",        overall:83, potential:85, value:45,  wage:160, pace:82, shooting:66, passing:78, dribbling:74, defending:80, physical:70, morale:84, fitness:100, contract:4 },
  { id:214, name:"Jonathan Tah",           teamId:50,  position:"CB",  age:28, nationality:"Germany",      overall:83, potential:85, value:50,  wage:160, pace:78, shooting:48, passing:70, dribbling:62, defending:84, physical:82, morale:82, fitness:100, contract:2 },
  { id:215, name:"Exequiel Palacios",      teamId:50,  position:"CM",  age:25, nationality:"Argentina",    overall:80, potential:84, value:30,  wage:130, pace:72, shooting:66, passing:78, dribbling:76, defending:74, physical:72, morale:80, fitness:100, contract:3 },
  { id:216, name:"Amine Adli",             teamId:50,  position:"RW",  age:24, nationality:"France",       overall:78, potential:84, value:25,  wage:100, pace:84, shooting:72, passing:68, dribbling:80, defending:52, physical:64, morale:80, fitness:100, contract:4 },
  { id:217, name:"Jonas Hofmann",          teamId:50,  position:"RM",  age:31, nationality:"Germany",      overall:79, potential:80, value:14,  wage:120, pace:76, shooting:72, passing:74, dribbling:74, defending:62, physical:68, morale:82, fitness:100, contract:3 },
  // ── RB LEIPZIG (id:51) ──
  { id:218, name:"Peter Gulacsi",          teamId:51,  position:"GK",  age:33, nationality:"Hungary",      overall:82, potential:82, value:10,  wage:140, pace:52, shooting:15, passing:66, dribbling:35, defending:82, physical:72, morale:82, fitness:100, contract:2 },
  { id:219, name:"Lois Openda",            teamId:51,  position:"ST",  age:24, nationality:"Belgium",      overall:83, potential:88, value:65,  wage:160, pace:91, shooting:82, passing:68, dribbling:80, defending:48, physical:76, morale:84, fitness:100, contract:3 },
  { id:220, name:"Xavi Simons",            teamId:51,  position:"CAM", age:21, nationality:"Netherlands",  overall:83, potential:92, value:80,  wage:170, pace:82, shooting:77, passing:84, dribbling:88, defending:65, physical:68, morale:88, fitness:100, contract:3 },
  { id:221, name:"Dani Olmo",              teamId:51,  position:"CAM", age:26, nationality:"Spain",        overall:84, potential:87, value:65,  wage:190, pace:78, shooting:78, passing:84, dribbling:84, defending:68, physical:70, morale:84, fitness:100, contract:3 },
  { id:222, name:"Willi Orban",            teamId:51,  position:"CB",  age:31, nationality:"Hungary",      overall:79, potential:79, value:10,  wage:110, pace:70, shooting:48, passing:66, dribbling:58, defending:80, physical:78, morale:80, fitness:100, contract:2 },
  { id:223, name:"Mohamed Simakan",        teamId:51,  position:"CB",  age:23, nationality:"France",       overall:80, potential:86, value:40,  wage:110, pace:82, shooting:44, passing:64, dribbling:62, defending:81, physical:78, morale:80, fitness:100, contract:4 },
  { id:224, name:"Benjamin Sesko",         teamId:51,  position:"ST",  age:21, nationality:"Slovenia",     overall:80, potential:90, value:55,  wage:100, pace:82, shooting:80, passing:62, dribbling:72, defending:44, physical:82, morale:84, fitness:100, contract:5 },
  // ── MONACO (id:82) ──
  { id:225, name:"Philipp Kohn",           teamId:82,  position:"GK",  age:25, nationality:"Switzerland",  overall:78, potential:84, value:18,  wage:80,  pace:52, shooting:14, passing:64, dribbling:34, defending:78, physical:72, morale:80, fitness:100, contract:4 },
  { id:226, name:"Wissam Ben Yedder",      teamId:82,  position:"ST",  age:34, nationality:"France",       overall:82, potential:82, value:12,  wage:200, pace:70, shooting:87, passing:74, dribbling:80, defending:44, physical:64, morale:78, fitness:90,  contract:1 },
  { id:227, name:"Takumi Minamino",        teamId:82,  position:"CAM", age:29, nationality:"Japan",        overall:79, potential:80, value:16,  wage:110, pace:82, shooting:74, passing:74, dribbling:76, defending:62, physical:68, morale:80, fitness:100, contract:3 },
  { id:228, name:"Denis Zakaria",          teamId:82,  position:"CDM", age:27, nationality:"Switzerland",  overall:79, potential:81, value:18,  wage:110, pace:76, shooting:60, passing:72, dribbling:68, defending:78, physical:82, morale:76, fitness:100, contract:3 },
  // ── LYON (id:83) ──
  { id:229, name:"Lucas Perri",            teamId:83,  position:"GK",  age:26, nationality:"Brazil",       overall:78, potential:84, value:15,  wage:80,  pace:52, shooting:14, passing:64, dribbling:34, defending:78, physical:70, morale:80, fitness:100, contract:3 },
  { id:230, name:"Alexandre Lacazette",    teamId:83,  position:"ST",  age:33, nationality:"France",       overall:82, potential:82, value:10,  wage:180, pace:70, shooting:85, passing:76, dribbling:77, defending:48, physical:72, morale:80, fitness:90,  contract:2 },
  { id:231, name:"Rayan Cherki",           teamId:83,  position:"CAM", age:20, nationality:"France",       overall:79, potential:91, value:55,  wage:70,  pace:80, shooting:74, passing:80, dribbling:84, defending:55, physical:64, morale:84, fitness:100, contract:4 },
  { id:232, name:"Ainsley Maitland-Niles", teamId:83,  position:"CM",  age:26, nationality:"England",      overall:75, potential:78, value:8,   wage:80,  pace:80, shooting:58, passing:70, dribbling:70, defending:68, physical:68, morale:72, fitness:100, contract:2 },
  // ── MARSEILLE (id:84) ──
  { id:233, name:"Pau Lopez",              teamId:84,  position:"GK",  age:29, nationality:"Spain",        overall:79, potential:82, value:18,  wage:100, pace:52, shooting:15, passing:66, dribbling:35, defending:79, physical:72, morale:76, fitness:100, contract:3 },
  { id:234, name:"Mason Greenwood",        teamId:84,  position:"RW",  age:23, nationality:"England",      overall:82, potential:87, value:45,  wage:160, pace:82, shooting:84, passing:72, dribbling:83, defending:50, physical:72, morale:73, fitness:100, contract:3 },
  { id:235, name:"Pierre-Emerick Aubameyang",teamId:84,position:"ST",  age:35, nationality:"Gabon",        overall:79, potential:79, value:5,   wage:150, pace:85, shooting:82, passing:60, dribbling:74, defending:40, physical:70, morale:72, fitness:85,  contract:1 },
  { id:236, name:"Geoffrey Kondogbia",     teamId:84,  position:"CDM", age:31, nationality:"France",       overall:78, potential:79, value:12,  wage:110, pace:72, shooting:58, passing:70, dribbling:66, defending:78, physical:80, morale:74, fitness:100, contract:2 },
  // ── LILLE (id:85) ──
  { id:237, name:"Lucas Chevalier",        teamId:85,  position:"GK",  age:23, nationality:"France",       overall:78, potential:87, value:22,  wage:70,  pace:52, shooting:14, passing:66, dribbling:34, defending:78, physical:72, morale:82, fitness:100, contract:4 },
  { id:238, name:"Jonathan David",         teamId:85,  position:"ST",  age:24, nationality:"Canada",       overall:84, potential:88, value:60,  wage:130, pace:82, shooting:85, passing:68, dribbling:78, defending:44, physical:72, morale:86, fitness:100, contract:2 },
  { id:239, name:"Angel Gomes",            teamId:85,  position:"CAM", age:24, nationality:"England",      overall:78, potential:84, value:22,  wage:80,  pace:72, shooting:68, passing:78, dribbling:78, defending:60, physical:62, morale:80, fitness:100, contract:3 },
  // ── AS ROMA (id:66) ──
  { id:240, name:"Mile Svilar",            teamId:66,  position:"GK",  age:24, nationality:"Serbia",       overall:79, potential:85, value:22,  wage:90,  pace:52, shooting:14, passing:66, dribbling:34, defending:79, physical:72, morale:80, fitness:100, contract:4 },
  { id:241, name:"Paulo Dybala",           teamId:66,  position:"CAM", age:30, nationality:"Argentina",    overall:85, potential:86, value:35,  wage:240, pace:77, shooting:85, passing:84, dribbling:88, defending:56, physical:68, morale:83, fitness:88,  contract:2 },
  { id:242, name:"Romelu Lukaku",          teamId:66,  position:"ST",  age:31, nationality:"Belgium",      overall:83, potential:83, value:30,  wage:250, pace:80, shooting:85, passing:68, dribbling:75, defending:50, physical:90, morale:76, fitness:90,  contract:2 },
  { id:243, name:"Lorenzo Pellegrini",     teamId:66,  position:"CAM", age:27, nationality:"Italy",        overall:81, potential:84, value:28,  wage:160, pace:72, shooting:74, passing:82, dribbling:78, defending:66, physical:72, morale:78, fitness:100, contract:4 },
  { id:244, name:"Gianluca Mancini",       teamId:66,  position:"CB",  age:28, nationality:"Italy",        overall:79, potential:81, value:22,  wage:120, pace:70, shooting:50, passing:64, dribbling:58, defending:80, physical:78, morale:80, fitness:100, contract:3 },
  // ── LAZIO (id:67) ──
  { id:245, name:"Ivan Provedel",          teamId:67,  position:"GK",  age:30, nationality:"Italy",        overall:80, potential:81, value:12,  wage:110, pace:52, shooting:14, passing:66, dribbling:35, defending:80, physical:72, morale:82, fitness:100, contract:3 },
  { id:246, name:"Mattia Zaccagni",        teamId:67,  position:"LW",  age:29, nationality:"Italy",        overall:81, potential:83, value:28,  wage:140, pace:80, shooting:77, passing:74, dribbling:82, defending:58, physical:70, morale:82, fitness:100, contract:3 },
  { id:247, name:"Ciro Immobile",          teamId:67,  position:"ST",  age:34, nationality:"Italy",        overall:82, potential:82, value:10,  wage:200, pace:76, shooting:88, passing:68, dribbling:72, defending:44, physical:72, morale:78, fitness:85,  contract:2 },
  { id:248, name:"Sergej Milinkovic-Savic",teamId:67,  position:"CM",  age:29, nationality:"Serbia",       overall:83, potential:84, value:30,  wage:200, pace:72, shooting:74, passing:82, dribbling:78, defending:70, physical:82, morale:80, fitness:100, contract:3 },
  // ── ATALANTA (id:68) ──
  { id:249, name:"Juan Musso",             teamId:68,  position:"GK",  age:30, nationality:"Argentina",    overall:82, potential:83, value:18,  wage:130, pace:52, shooting:15, passing:66, dribbling:35, defending:82, physical:72, morale:82, fitness:100, contract:3 },
  { id:250, name:"Ademola Lookman",        teamId:68,  position:"LW",  age:26, nationality:"Nigeria",      overall:84, potential:88, value:55,  wage:160, pace:88, shooting:82, passing:73, dribbling:86, defending:55, physical:70, morale:86, fitness:100, contract:3 },
  { id:251, name:"Teun Koopmeiners",       teamId:68,  position:"CM",  age:26, nationality:"Netherlands",  overall:84, potential:87, value:60,  wage:170, pace:72, shooting:78, passing:85, dribbling:80, defending:79, physical:78, morale:85, fitness:100, contract:3 },
  { id:252, name:"Gianluca Scamacca",      teamId:68,  position:"ST",  age:25, nationality:"Italy",        overall:81, potential:87, value:40,  wage:130, pace:76, shooting:82, passing:66, dribbling:72, defending:46, physical:82, morale:80, fitness:90,  contract:4 },
  { id:253, name:"Marten de Roon",         teamId:68,  position:"CDM", age:33, nationality:"Netherlands",  overall:79, potential:79, value:8,   wage:130, pace:62, shooting:62, passing:74, dribbling:68, defending:80, physical:76, morale:82, fitness:100, contract:2 },
  // ── PSV (id:99) ──
  { id:254, name:"Walter Benitez",         teamId:99,  position:"GK",  age:32, nationality:"Argentina",    overall:80, potential:80, value:8,   wage:100, pace:52, shooting:14, passing:64, dribbling:34, defending:80, physical:70, morale:80, fitness:100, contract:2 },
  { id:255, name:"Johan Bakayoko",         teamId:99,  position:"RW",  age:21, nationality:"Belgium",      overall:80, potential:88, value:40,  wage:110, pace:93, shooting:74, passing:71, dribbling:85, defending:52, physical:68, morale:85, fitness:100, contract:3 },
  { id:256, name:"Luuk de Jong",           teamId:99,  position:"ST",  age:34, nationality:"Netherlands",  overall:80, potential:80, value:8,   wage:130, pace:65, shooting:83, passing:68, dribbling:65, defending:48, physical:82, morale:82, fitness:95,  contract:1 },
  { id:257, name:"Joey Veerman",           teamId:99,  position:"CM",  age:25, nationality:"Netherlands",  overall:80, potential:85, value:30,  wage:90,  pace:66, shooting:70, passing:82, dribbling:74, defending:68, physical:66, morale:82, fitness:100, contract:3 },
  { id:258, name:"Olivier Boscagli",       teamId:99,  position:"CB",  age:26, nationality:"France",       overall:78, potential:82, value:20,  wage:80,  pace:70, shooting:46, passing:68, dribbling:60, defending:79, physical:74, morale:80, fitness:100, contract:3 },
  // ── FEYENOORD (id:100) ──
  { id:259, name:"Timon Wellenreuther",    teamId:100, position:"GK",  age:28, nationality:"Germany",      overall:78, potential:81, value:12,  wage:80,  pace:52, shooting:14, passing:64, dribbling:34, defending:78, physical:70, morale:78, fitness:100, contract:3 },
  { id:260, name:"Santiago Gimenez",       teamId:100, position:"ST",  age:23, nationality:"Mexico",       overall:82, potential:88, value:55,  wage:130, pace:79, shooting:84, passing:66, dribbling:78, defending:46, physical:76, morale:87, fitness:100, contract:3 },
  { id:261, name:"Quinten Timber",         teamId:100, position:"CM",  age:22, nationality:"Netherlands",  overall:78, potential:86, value:28,  wage:70,  pace:76, shooting:64, passing:76, dribbling:74, defending:72, physical:72, morale:82, fitness:100, contract:4 },
  { id:262, name:"Igor Paixao",            teamId:100, position:"LW",  age:25, nationality:"Brazil",       overall:79, potential:84, value:25,  wage:80,  pace:86, shooting:72, passing:68, dribbling:78, defending:52, physical:66, morale:80, fitness:100, contract:3 },
  // ── BENFICA (id:116) ──
  { id:263, name:"Odysseas Vlachodimos",   teamId:116, position:"GK",  age:29, nationality:"Greece",       overall:81, potential:83, value:14,  wage:110, pace:52, shooting:14, passing:66, dribbling:35, defending:81, physical:72, morale:80, fitness:100, contract:3 },
  { id:264, name:"Angel Di Maria",         teamId:116, position:"RW",  age:36, nationality:"Argentina",    overall:81, potential:81, value:5,   wage:180, pace:78, shooting:80, passing:85, dribbling:83, defending:56, physical:62, morale:80, fitness:85,  contract:1 },
  { id:265, name:"Fredrik Aursnes",        teamId:116, position:"CDM", age:28, nationality:"Norway",       overall:79, potential:82, value:22,  wage:90,  pace:74, shooting:62, passing:74, dribbling:70, defending:78, physical:74, morale:80, fitness:100, contract:3 },
  { id:266, name:"Orkun Kokcu",            teamId:116, position:"CAM", age:23, nationality:"Turkey",       overall:80, potential:86, value:40,  wage:100, pace:72, shooting:72, passing:80, dribbling:78, defending:62, physical:66, morale:82, fitness:100, contract:5 },
  // ── SPORTING CP (id:117) ──
  { id:267, name:"Antonio Adan",           teamId:117, position:"GK",  age:36, nationality:"Spain",        overall:78, potential:78, value:3,   wage:90,  pace:50, shooting:14, passing:63, dribbling:33, defending:78, physical:70, morale:78, fitness:95,  contract:1 },
  { id:268, name:"Viktor Gyokeres",        teamId:117, position:"ST",  age:25, nationality:"Sweden",       overall:87, potential:90, value:95,  wage:200, pace:84, shooting:88, passing:70, dribbling:80, defending:50, physical:85, morale:90, fitness:100, contract:3 },
  { id:269, name:"Pedro Goncalves",        teamId:117, position:"CAM", age:26, nationality:"Portugal",     overall:82, potential:85, value:40,  wage:120, pace:76, shooting:78, passing:78, dribbling:82, defending:58, physical:66, morale:84, fitness:100, contract:3 },
  { id:270, name:"Morten Hjulmand",        teamId:117, position:"CDM", age:25, nationality:"Denmark",      overall:80, potential:84, value:35,  wage:100, pace:68, shooting:60, passing:76, dribbling:68, defending:80, physical:76, morale:80, fitness:100, contract:4 },
  // ── FREE AGENTS (teamId:0) — from Wonderkids DB + notable unattached players ──
  // Wonderkids from leagues outside top 7 → free agents
  { id:271, name:"Roony Bardghji",       teamId:0, position:"RW",  age:19, nationality:"Sweden",      overall:78, potential:92, value:0, wage:0, pace:90, shooting:72, passing:74, dribbling:87, defending:48, physical:62, morale:88, fitness:100, contract:0 },
  { id:272, name:"Antonio Nusa",         teamId:0, position:"LW",  age:20, nationality:"Norway",      overall:76, potential:90, value:0, wage:0, pace:88, shooting:70, passing:72, dribbling:85, defending:46, physical:64, morale:86, fitness:100, contract:0 },
  { id:273, name:"Sverre Nypan",         teamId:0, position:"CM",  age:18, nationality:"Norway",      overall:72, potential:90, value:0, wage:0, pace:74, shooting:66, passing:76, dribbling:78, defending:62, physical:66, morale:85, fitness:100, contract:0 },
  { id:274, name:"Arthur Vermeeren",     teamId:0, position:"CDM", age:20, nationality:"Belgium",     overall:76, potential:89, value:0, wage:0, pace:70, shooting:60, passing:76, dribbling:72, defending:80, physical:74, morale:84, fitness:100, contract:0 },
  { id:275, name:"Jorrel Hato",          teamId:0, position:"CB",  age:19, nationality:"Netherlands", overall:74, potential:88, value:0, wage:0, pace:76, shooting:44, passing:68, dribbling:62, defending:78, physical:74, morale:83, fitness:100, contract:0 },
  { id:276, name:"Mika Godts",           teamId:0, position:"LW",  age:20, nationality:"Belgium",     overall:75, potential:88, value:0, wage:0, pace:88, shooting:68, passing:68, dribbling:82, defending:44, physical:62, morale:83, fitness:100, contract:0 },
  { id:277, name:"Noah Darvich",         teamId:0, position:"CAM", age:18, nationality:"Germany",     overall:70, potential:89, value:0, wage:0, pace:76, shooting:68, passing:76, dribbling:80, defending:52, physical:60, morale:82, fitness:100, contract:0 },
  { id:278, name:"Franco Mastantuono",   teamId:0, position:"CAM", age:17, nationality:"Argentina",   overall:70, potential:91, value:0, wage:0, pace:72, shooting:66, passing:74, dribbling:82, defending:48, physical:58, morale:82, fitness:100, contract:0 },
  { id:279, name:"Claudio Echeverri",    teamId:0, position:"CAM", age:19, nationality:"Argentina",   overall:73, potential:89, value:0, wage:0, pace:78, shooting:70, passing:76, dribbling:84, defending:50, physical:62, morale:83, fitness:100, contract:0 },
  { id:280, name:"Vitor Roque",          teamId:0, position:"ST",  age:20, nationality:"Brazil",      overall:74, potential:88, value:0, wage:0, pace:82, shooting:76, passing:62, dribbling:74, defending:40, physical:76, morale:82, fitness:100, contract:0 },
  { id:281, name:"Estevao Willian",      teamId:0, position:"RW",  age:18, nationality:"Brazil",      overall:72, potential:92, value:0, wage:0, pace:88, shooting:68, passing:70, dribbling:86, defending:44, physical:60, morale:84, fitness:100, contract:0 },
  { id:282, name:"Endrick",             teamId:0, position:"ST",  age:19, nationality:"Brazil",      overall:74, potential:90, value:0, wage:0, pace:84, shooting:78, passing:60, dribbling:76, defending:38, physical:76, morale:83, fitness:100, contract:0 },
  { id:283, name:"Youssoufa Moukoko",    teamId:0, position:"ST",  age:21, nationality:"Germany",     overall:74, potential:87, value:0, wage:0, pace:80, shooting:76, passing:62, dribbling:72, defending:38, physical:70, morale:78, fitness:100, contract:0 },
  { id:284, name:"Elye Wahi",           teamId:0, position:"ST",  age:22, nationality:"France",      overall:76, potential:87, value:0, wage:0, pace:86, shooting:78, passing:64, dribbling:76, defending:40, physical:72, morale:80, fitness:100, contract:0 },
  // Notable unattached veterans
  { id:285, name:"Neymar Jr",            teamId:0, position:"LW",  age:33, nationality:"Brazil",      overall:84, potential:84, value:0, wage:0, pace:84, shooting:80, passing:84, dribbling:90, defending:38, physical:60, morale:72, fitness:70,  contract:0 },
  { id:286, name:"N'Golo Kante",         teamId:0, position:"CDM", age:34, nationality:"France",      overall:82, potential:82, value:0, wage:0, pace:74, shooting:60, passing:76, dribbling:74, defending:87, physical:80, morale:82, fitness:80,  contract:0 },
  { id:287, name:"Karim Benzema",        teamId:0, position:"ST",  age:37, nationality:"France",      overall:82, potential:82, value:0, wage:0, pace:66, shooting:86, passing:80, dribbling:80, defending:44, physical:74, morale:76, fitness:75,  contract:0 },
  { id:288, name:"Toni Kroos",           teamId:0, position:"CM",  age:35, nationality:"Germany",     overall:83, potential:83, value:0, wage:0, pace:60, shooting:74, passing:92, dribbling:78, defending:68, physical:64, morale:80, fitness:78,  contract:0 },
  { id:289, name:"Ilkay Gundogan",       teamId:0, position:"CM",  age:34, nationality:"Germany",     overall:82, potential:82, value:0, wage:0, pace:66, shooting:74, passing:85, dribbling:78, defending:70, physical:68, morale:80, fitness:82,  contract:0 },
  { id:290, name:"James Rodriguez",      teamId:0, position:"CAM", age:33, nationality:"Colombia",    overall:78, potential:78, value:0, wage:0, pace:66, shooting:76, passing:87, dribbling:80, defending:48, physical:60, morale:74, fitness:76,  contract:0 },
  { id:291, name:"Isco",                teamId:0, position:"CAM", age:32, nationality:"Spain",       overall:79, potential:79, value:0, wage:0, pace:68, shooting:72, passing:85, dribbling:85, defending:54, physical:60, morale:76, fitness:80,  contract:0 },
  { id:292, name:"Sergio Ramos",         teamId:0, position:"CB",  age:38, nationality:"Spain",       overall:78, potential:78, value:0, wage:0, pace:64, shooting:60, passing:68, dribbling:62, defending:82, physical:80, morale:74, fitness:72,  contract:0 },
  { id:293, name:"David Alaba",          teamId:0, position:"CB",  age:32, nationality:"Austria",     overall:81, potential:81, value:0, wage:0, pace:72, shooting:56, passing:76, dribbling:70, defending:83, physical:76, morale:78, fitness:80,  contract:0 },
  { id:294, name:"Edinson Cavani",       teamId:0, position:"ST",  age:38, nationality:"Uruguay",     overall:75, potential:75, value:0, wage:0, pace:70, shooting:82, passing:64, dribbling:70, defending:44, physical:74, morale:74, fitness:70,  contract:0 },
  { id:295, name:"Mathys Tel",           teamId:0, position:"ST",  age:20, nationality:"France",      overall:76, potential:89, value:0, wage:0, pace:84, shooting:76, passing:64, dribbling:76, defending:40, physical:72, morale:82, fitness:100, contract:0 },
  // ── PREMIER LEAGUE ADDITIONS ──
  { id:296, name:"Oscar Bobb",           teamId:1,  position:"RW",  age:22, nationality:"Norway",         overall:78, potential:87, value:50,  wage:120, pace:90, shooting:72, passing:72, dribbling:80, defending:52, physical:66, morale:82, fitness:100, contract:4 },
  { id:297, name:"Rico Lewis",           teamId:1,  position:"RB",  age:21, nationality:"England",        overall:79, potential:88, value:40,  wage:100, pace:80, shooting:64, passing:76, dribbling:74, defending:78, physical:74, morale:82, fitness:100, contract:5 },
  { id:298, name:"Harvey Elliott",       teamId:3,  position:"CAM", age:22, nationality:"England",        overall:79, potential:87, value:45,  wage:110, pace:82, shooting:80, passing:80, dribbling:82, defending:58, physical:66, morale:84, fitness:100, contract:4 },
  { id:299, name:"Jarell Quansah",       teamId:3,  position:"CB",  age:22, nationality:"England",        overall:76, potential:86, value:30,  wage:90,  pace:78, shooting:44, passing:68, dribbling:62, defending:80, physical:80, morale:80, fitness:100, contract:4 },
  { id:300, name:"Conor Bradley",        teamId:3,  position:"RB",  age:22, nationality:"N.Ireland",      overall:77, potential:86, value:38,  wage:100, pace:82, shooting:56, passing:74, dribbling:72, defending:78, physical:74, morale:82, fitness:100, contract:4 },
  { id:301, name:"Simon Adingra",        teamId:21, position:"LW",  age:23, nationality:"Ivory Coast",    overall:79, potential:87, value:42,  wage:110, pace:88, shooting:76, passing:72, dribbling:82, defending:54, physical:68, morale:80, fitness:100, contract:4 },
  { id:302, name:"Bart Verbruggen",      teamId:21, position:"GK",  age:23, nationality:"Netherlands",    overall:80, potential:88, value:35,  wage:110, pace:55, shooting:16, passing:68, dribbling:40, defending:82, physical:76, morale:82, fitness:100, contract:4 },
  { id:303, name:"Evan Ferguson",        teamId:21, position:"ST",  age:20, nationality:"Ireland",        overall:79, potential:89, value:45,  wage:110, pace:80, shooting:80, passing:66, dribbling:74, defending:44, physical:78, morale:84, fitness:100, contract:4 },
  { id:304, name:"Carlos Baleba",        teamId:21, position:"CDM", age:21, nationality:"Cameroon",       overall:78, potential:87, value:35,  wage:100, pace:76, shooting:60, passing:74, dribbling:70, defending:80, physical:78, morale:80, fitness:100, contract:4 },
  { id:305, name:"Tino Livramento",      teamId:7,  position:"RB",  age:22, nationality:"England",        overall:77, potential:86, value:32,  wage:90,  pace:84, shooting:56, passing:72, dribbling:74, defending:76, physical:72, morale:80, fitness:100, contract:4 },
  { id:306, name:"Morgan Gibbs-White",   teamId:28, position:"CAM", age:25, nationality:"England",        overall:82, potential:87, value:55,  wage:160, pace:80, shooting:78, passing:82, dribbling:82, defending:60, physical:70, morale:84, fitness:100, contract:4 },
  { id:307, name:"Taiwo Awoniyi",        teamId:28, position:"ST",  age:27, nationality:"Nigeria",        overall:79, potential:83, value:42,  wage:140, pace:80, shooting:80, passing:62, dribbling:72, defending:44, physical:80, morale:82, fitness:100, contract:3 },
  { id:308, name:"Antonee Robinson",     teamId:24, position:"LB",  age:27, nationality:"USA",            overall:80, potential:84, value:38,  wage:130, pace:82, shooting:56, passing:74, dribbling:70, defending:76, physical:74, morale:80, fitness:100, contract:3 },
  { id:309, name:"Lucas Paqueta",        teamId:22, position:"CAM", age:28, nationality:"Brazil",         overall:83, potential:87, value:65,  wage:200, pace:78, shooting:76, passing:82, dribbling:84, defending:58, physical:72, morale:78, fitness:100, contract:3 },
  { id:310, name:"Mohammed Kudus",       teamId:22, position:"RW",  age:25, nationality:"Ghana",          overall:82, potential:87, value:58,  wage:160, pace:86, shooting:78, passing:74, dribbling:84, defending:56, physical:72, morale:82, fitness:100, contract:3 },
  { id:311, name:"Pedro Neto",           teamId:25, position:"RW",  age:25, nationality:"Portugal",       overall:82, potential:87, value:55,  wage:150, pace:88, shooting:76, passing:78, dribbling:84, defending:56, physical:68, morale:80, fitness:90,  contract:3 },
  { id:312, name:"Matheus Cunha",        teamId:25, position:"CF",  age:26, nationality:"Brazil",         overall:82, potential:87, value:55,  wage:150, pace:82, shooting:80, passing:74, dribbling:84, defending:52, physical:72, morale:82, fitness:100, contract:3 },
  { id:313, name:"Rayan Ait-Nouri",      teamId:25, position:"LB",  age:24, nationality:"Algeria",        overall:80, potential:86, value:42,  wage:120, pace:84, shooting:58, passing:74, dribbling:70, defending:78, physical:74, morale:82, fitness:100, contract:3 },
  { id:314, name:"Michael Olise",        teamId:26, position:"RW",  age:23, nationality:"France",         overall:83, potential:90, value:65,  wage:160, pace:88, shooting:80, passing:78, dribbling:86, defending:54, physical:68, morale:84, fitness:100, contract:5 },
  { id:315, name:"Eberechi Eze",         teamId:26, position:"CAM", age:27, nationality:"England",        overall:83, potential:88, value:55,  wage:160, pace:80, shooting:78, passing:82, dribbling:84, defending:58, physical:68, morale:82, fitness:100, contract:4 },
  { id:316, name:"Jean-Philippe Mateta", teamId:26, position:"ST",  age:28, nationality:"France",         overall:82, potential:85, value:52,  wage:150, pace:80, shooting:82, passing:66, dribbling:74, defending:46, physical:80, morale:82, fitness:100, contract:3 },
  { id:317, name:"Jacob Ramsey",         teamId:8,  position:"CM",  age:24, nationality:"England",        overall:80, potential:87, value:45,  wage:130, pace:78, shooting:72, passing:76, dribbling:78, defending:68, physical:72, morale:82, fitness:100, contract:4 },
  { id:318, name:"Joao Palhinha",        teamId:24, position:"CDM", age:30, nationality:"Portugal",       overall:85, potential:87, value:60,  wage:190, pace:72, shooting:62, passing:76, dribbling:70, defending:86, physical:86, morale:84, fitness:100, contract:3 },
  // ── SERIE A ADDITIONS ──
  { id:319, name:"Davide Frattesi",      teamId:33, position:"CM",  age:25, nationality:"Italy",          overall:81, potential:86, value:45,  wage:140, pace:76, shooting:72, passing:76, dribbling:74, defending:72, physical:78, morale:82, fitness:100, contract:4 },
  { id:320, name:"Giacomo Raspadori",    teamId:36, position:"CF",  age:25, nationality:"Italy",          overall:80, potential:86, value:42,  wage:130, pace:78, shooting:80, passing:72, dribbling:76, defending:46, physical:68, morale:82, fitness:100, contract:4 },
  { id:321, name:"Yunus Musah",          teamId:34, position:"CM",  age:22, nationality:"USA",            overall:78, potential:86, value:38,  wage:110, pace:82, shooting:68, passing:76, dribbling:78, defending:70, physical:76, morale:82, fitness:100, contract:4 },
  { id:322, name:"Tommaso Baldanzi",     teamId:38, position:"CAM", age:22, nationality:"Italy",          overall:77, potential:87, value:35,  wage:100, pace:78, shooting:72, passing:76, dribbling:80, defending:52, physical:64, morale:82, fitness:100, contract:4 },
  { id:323, name:"Nicola Zalewski",      teamId:38, position:"LW",  age:23, nationality:"Poland",         overall:77, potential:85, value:30,  wage:100, pace:84, shooting:70, passing:72, dribbling:78, defending:56, physical:66, morale:80, fitness:100, contract:3 },
  { id:324, name:"Marco Carnesecchi",    teamId:37, position:"GK",  age:25, nationality:"Italy",          overall:80, potential:87, value:35,  wage:110, pace:52, shooting:14, passing:66, dribbling:38, defending:80, physical:72, morale:82, fitness:100, contract:4 },
  { id:325, name:"Giorgio Scalvini",     teamId:37, position:"CB",  age:21, nationality:"Italy",          overall:79, potential:89, value:40,  wage:110, pace:76, shooting:46, passing:70, dribbling:66, defending:82, physical:78, morale:84, fitness:100, contract:4 },
  { id:326, name:"Matteo Ruggeri",       teamId:37, position:"LB",  age:23, nationality:"Italy",          overall:77, potential:85, value:28,  wage:90,  pace:78, shooting:52, passing:72, dribbling:68, defending:76, physical:72, morale:80, fitness:100, contract:4 },
  { id:327, name:"Samuel Iling-Junior",  teamId:35, position:"LW",  age:21, nationality:"England",        overall:76, potential:86, value:28,  wage:90,  pace:88, shooting:70, passing:68, dribbling:80, defending:52, physical:64, morale:80, fitness:100, contract:4 },
  { id:328, name:"Fabio Miretti",        teamId:35, position:"CM",  age:22, nationality:"Italy",          overall:77, potential:86, value:30,  wage:95,  pace:74, shooting:68, passing:76, dribbling:76, defending:66, physical:68, morale:80, fitness:100, contract:4 },
  { id:329, name:"Dean Huijsen",         teamId:35, position:"CB",  age:20, nationality:"Spain",          overall:75, potential:88, value:32,  wage:90,  pace:78, shooting:46, passing:68, dribbling:62, defending:78, physical:76, morale:82, fitness:100, contract:4 },
  { id:330, name:"Nicolo Rovella",       teamId:41, position:"CDM", age:24, nationality:"Italy",          overall:79, potential:85, value:35,  wage:110, pace:72, shooting:62, passing:78, dribbling:72, defending:80, physical:74, morale:80, fitness:100, contract:4 },
  { id:331, name:"Gustav Isaksen",       teamId:41, position:"RW",  age:24, nationality:"Denmark",        overall:78, potential:85, value:32,  wage:100, pace:86, shooting:74, passing:70, dribbling:80, defending:52, physical:66, morale:80, fitness:100, contract:4 },
  { id:332, name:"Michael Kayode",       teamId:39, position:"RB",  age:21, nationality:"Italy",          overall:76, potential:86, value:25,  wage:85,  pace:84, shooting:54, passing:68, dribbling:72, defending:74, physical:72, morale:80, fitness:100, contract:4 },
  { id:333, name:"Matteo Guendouzi",     teamId:41, position:"CM",  age:26, nationality:"France",         overall:82, potential:85, value:42,  wage:140, pace:74, shooting:66, passing:80, dribbling:74, defending:76, physical:76, morale:78, fitness:100, contract:3 },
];

const POSITIONS = ["GK", "RB", "CB", "LB", "CDM", "CM", "CAM", "RM", "LM", "RW", "LW", "ST", "CF"];
const FORMATIONS = {
  "4-3-3": { name: "4-3-3", positions: ["GK","RB","CB","CB","LB","CM","CM","CM","RW","ST","LW"], style: "Attacking" },
  "4-4-2": { name: "4-4-2", positions: ["GK","RB","CB","CB","LB","RM","CM","CM","LM","ST","ST"], style: "Balanced" },
  "4-2-3-1": { name: "4-2-3-1", positions: ["GK","RB","CB","CB","LB","CDM","CDM","CAM","CAM","CAM","ST"], style: "Possession" },
  "3-5-2": { name: "3-5-2", positions: ["GK","CB","CB","CB","RM","CM","CDM","CM","LM","ST","ST"], style: "Pressing" },
  "5-3-2": { name: "5-3-2", positions: ["GK","RB","CB","CB","CB","LB","CM","CM","CM","ST","ST"], style: "Defensive" },
  "4-5-1": { name: "4-5-1", positions: ["GK","RB","CB","CB","LB","RM","CM","CDM","CM","LM","ST"], style: "Defensive" },
};

const TACTICS = ["Tiki-Taka", "Gegenpressing", "Counter-Attack", "Park the Bus", "High Press", "Route One", "Possession Play", "Wing Play"];

// Each team plays every other team home AND away = (n-1)*2 matches per team
// Rounds (gameweeks) = (n-1)*2 for full double round-robin
// We advance one gameweek per week button press
function leagueSeasonLength(leagueName) {
  const n = REAL_TEAMS.filter(t => t.league === leagueName).length;
  return (n - 1) * 2; // 20 teams = 38gw, 18 teams = 34gw, 16 teams = 30gw
}

const SEASON_LENGTHS = {};
["Premier League","La Liga","Bundesliga","Serie A","Ligue 1","Eredivisie","Primeira Liga"].forEach(l => {
  SEASON_LENGTHS[l] = leagueSeasonLength(l);
});
// Overall season ends when longest league finishes
function maxSeasonWeeks() { return Math.max(...Object.values(SEASON_LENGTHS)); }

function getPlayers() {
  return REAL_PLAYERS;
}

function pickRandom(arr) { return arr[Math.floor(Math.random()*arr.length)]; }

function simulateMatch(homeTeam, awayTeam, homePlayers, awayPlayers) {
  const homeAvg = homePlayers.length > 0 ? homePlayers.reduce((s,p) => s+p.overall, 0)/homePlayers.length : 70;
  const awayAvg = awayPlayers.length > 0 ? awayPlayers.reduce((s,p) => s+p.overall, 0)/awayPlayers.length : 70;
  const diff = (homeTeam.rating - awayTeam.rating)*0.08 + (homeAvg - awayAvg)*0.12 + 0.3;
  const homeGoals = Math.max(0, Math.round(Math.random()*3.2 + diff*0.4));
  const awayGoals = Math.max(0, Math.round(Math.random()*3.2 - diff*0.3));
  const events = [];
  const hAttack  = homePlayers.filter(p => ["ST","CF","LW","RW","CAM","CM"].includes(p.position));
  const aAttack  = awayPlayers.filter(p => ["ST","CF","LW","RW","CAM","CM"].includes(p.position));
  const hMid     = homePlayers.filter(p => ["CM","CAM","CDM","LM","RM"].includes(p.position));
  const aMid     = awayPlayers.filter(p => ["CM","CAM","CDM","LM","RM"].includes(p.position));
  const hPool    = hAttack.length ? hAttack : homePlayers;
  const aPool    = aAttack.length ? aAttack : awayPlayers;
  const hAssPool = hMid.length ? hMid : homePlayers;
  const aAssPool = aMid.length ? aMid : awayPlayers;
  // Compute per-player ratings: GKs get bonus for clean sheets
  const homeRating = {};
  const awayRating = {};
  homePlayers.forEach(p => { homeRating[p.id] = 6.0 + Math.random()*0.8; });
  awayPlayers.forEach(p => { awayRating[p.id] = 6.0 + Math.random()*0.8; });
  if (awayGoals===0 && homePlayers[0]) homeRating[homePlayers[0].id] = (homeRating[homePlayers[0].id]||6)+1.2;
  if (homeGoals===0 && awayPlayers[0]) awayRating[awayPlayers[0].id] = (awayRating[awayPlayers[0].id]||6)+1.2;
  for (let i=0;i<homeGoals;i++) {
    const s = pickRandom(hPool); const a = pickRandom(hAssPool);
    if (s) { events.push({ minute:1+Math.floor(Math.random()*90), teamId:homeTeam.id, player:s.name, scorerId:s.id, assistId:a&&a.id!==s.id?a.id:null }); homeRating[s.id]=(homeRating[s.id]||6)+0.7; if(a&&a.id!==s.id)homeRating[a.id]=(homeRating[a.id]||6)+0.4; }
  }
  for (let i=0;i<awayGoals;i++) {
    const s = pickRandom(aPool); const a = pickRandom(aAssPool);
    if (s) { events.push({ minute:1+Math.floor(Math.random()*90), teamId:awayTeam.id, player:s.name, scorerId:s.id, assistId:a&&a.id!==s.id?a.id:null }); awayRating[s.id]=(awayRating[s.id]||6)+0.7; if(a&&a.id!==s.id)awayRating[a.id]=(awayRating[a.id]||6)+0.4; }
  }
  events.sort((a,b) => a.minute-b.minute);
  return { homeScore:homeGoals, awayScore:awayGoals, events, homeRating, awayRating, homeClean:awayGoals===0, awayClean:homeGoals===0 };
}

function posColor(pos) {
  if (pos==="GK") return "#5c6bc0";
  if (["RB","LB","CB","RWB","LWB"].includes(pos)) return "#1976d2";
  if (["CDM","CM","CAM","RM","LM"].includes(pos)) return "#388e3c";
  return "#c62828";
}
function statColor(v) { return v>=85?"#ffd54f":v>=75?"#4caf50":v>=65?"#90caf9":"#90a4ae"; }

const PITCH_POSITIONS = {
  "4-3-3":  [[50,90],[15,70],[35,70],[65,70],[85,70],[25,50],[50,50],[75,50],[15,20],[50,15],[85,20]],
  "4-4-2":  [[50,90],[15,70],[35,70],[65,70],[85,70],[15,45],[38,45],[62,45],[85,45],[35,15],[65,15]],
  "4-2-3-1":[[50,90],[15,70],[35,70],[65,70],[85,70],[35,58],[65,58],[20,35],[50,30],[80,35],[50,12]],
  "3-5-2":  [[50,90],[20,72],[50,72],[80,72],[15,50],[38,50],[60,50],[85,50],[50,38],[30,15],[70,15]],
  "5-3-2":  [[50,90],[10,68],[28,68],[50,68],[72,68],[90,68],[25,45],[50,45],[75,45],[35,15],[65,15]],
  "4-5-1":  [[50,90],[15,70],[35,70],[65,70],[85,70],[10,45],[30,45],[50,45],[70,45],[90,45],[50,12]],
};

function PitchView({ lineup, formation, allPlayers }) {
  const positions = PITCH_POSITIONS[formation] || PITCH_POSITIONS["4-3-3"];
  const formDef = FORMATIONS[formation];
  return (
    <div style={{position:"relative",width:"100%",maxWidth:340,margin:"0 auto"}}>
      <svg viewBox="0 0 100 105" style={{width:"100%",display:"block"}}>
        <rect x="0" y="0" width="100" height="105" fill="#1a3a1a"/>
        {[0,1,2,3,4,5,6].map(i=>(
          <rect key={i} x="0" y={i*15} width="100" height="15" fill={i%2===0?"#1e4020":"#1a3a1a"} opacity="0.5"/>
        ))}
        <rect x="2" y="2" width="96" height="101" fill="none" stroke="#2d5a2d" strokeWidth="0.5"/>
        <line x1="2" y1="52.5" x2="98" y2="52.5" stroke="#2d5a2d" strokeWidth="0.5"/>
        <circle cx="50" cy="52.5" r="9" fill="none" stroke="#2d5a2d" strokeWidth="0.5"/>
        <rect x="25" y="2" width="50" height="14" fill="none" stroke="#2d5a2d" strokeWidth="0.5"/>
        <rect x="25" y="89" width="50" height="14" fill="none" stroke="#2d5a2d" strokeWidth="0.5"/>
        <rect x="37" y="2" width="26" height="6" fill="none" stroke="#2d5a2d" strokeWidth="0.5"/>
        <rect x="37" y="97" width="26" height="6" fill="none" stroke="#2d5a2d" strokeWidth="0.5"/>
      </svg>
      <div style={{position:"absolute",inset:0}}>
        {positions.map((pos,i) => {
          const pid = lineup[i];
          const player = pid ? allPlayers.find(p=>p.id===pid) : null;
          const posLabel = formDef?.positions[i] || "";
          return (
            <div key={i} style={{position:"absolute",left:`${pos[0]}%`,top:`${pos[1]}%`,transform:"translate(-50%,-50%)",textAlign:"center",zIndex:2}}>
              <div style={{width:28,height:28,borderRadius:"50%",background:posColor(posLabel),border:"2px solid rgba(255,255,255,0.7)",display:"flex",alignItems:"center",justifyContent:"center",fontSize:9,fontWeight:900,color:"#fff",margin:"0 auto",boxShadow:"0 2px 8px rgba(0,0,0,0.5)"}}>
                {player ? player.overall : posLabel.slice(0,2)}
              </div>
              {player && <div style={{fontSize:7,color:"#fff",marginTop:1,textShadow:"0 1px 3px rgba(0,0,0,0.9)",maxWidth:40,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{player.name.split(" ").pop()}</div>}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ============================================================
// MULTIPLAYER ENGINE
// ============================================================

// ============================================================
// CUP COMPETITION SYSTEM
// ============================================================
const CUP_CONFIGS = {
  UCL: {
    name: "UEFA Champions League", emoji: "🏆", color: "#1a237e", accent: "#5c6bc0", badge: "★",
    qualSpots: { "Premier League":4,"La Liga":4,"Bundesliga":4,"Serie A":4,"Ligue 1":2,"Eredivisie":2,"Primeira Liga":2 },
    groups: 8, groupSize: 4,
  },
  UEL: {
    name: "UEFA Europa League", emoji: "🟠", color: "#b84a00", accent: "#ff9800", badge: "◆",
    qualSpots: { "Premier League":2,"La Liga":2,"Bundesliga":2,"Serie A":2,"Ligue 1":2,"Eredivisie":2,"Primeira Liga":2 },
    groups: 8, groupSize: 4,
  },
  UECL: {
    name: "UEFA Conference League", emoji: "🟢", color: "#1b5e20", accent: "#66bb6a", badge: "●",
    qualSpots: { "Premier League":1,"La Liga":1,"Bundesliga":1,"Serie A":1,"Ligue 1":1,"Eredivisie":1,"Primeira Liga":1 },
  },
};

function shuffle(arr) {
  const a=[...arr];
  for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}
  return a;
}

function getQualifiers(leagues, cup) {
  const configs = {
    UCL: { lg_spots: {"Premier League":4,"La Liga":4,"Bundesliga":4,"Serie A":4,"Ligue 1":2,"Eredivisie":2,"Primeira Liga":2}, startPos: 0 },
    UEL: { lg_spots: {"Premier League":2,"La Liga":2,"Bundesliga":2,"Serie A":2,"Ligue 1":2,"Eredivisie":2,"Primeira Liga":2}, startPos: 4 },
    UECL:{ lg_spots: {"Premier League":1,"La Liga":1,"Bundesliga":1,"Serie A":1,"Ligue 1":1,"Eredivisie":1,"Primeira Liga":1}, startPos: 6 },
  };
  const cfg = configs[cup];
  if (!cfg) return [];
  const teams = [];
  Object.entries(cfg.lg_spots).forEach(([lg, n]) => {
    const lgObj = leagues[lg];
    const table = ([...(lgObj?.table || lgObj || [])]).sort((a,b)=>b.points-a.points||b.gd-a.gd||b.gf-a.gf);
    table.slice(cfg.startPos, cfg.startPos + n).forEach(e => teams.push(e.teamId));
  });
  return teams;
}

function buildKORound(teams) {
  const matches=[];
  for(let i=0;i<teams.length-1;i+=2){
    matches.push({ home:teams[i],away:teams[i+1],homeScore:null,awayScore:null,played:false });
  }
  return matches;
}

function initCup(cup, leagues) {
  const qualTeams = getQualifiers(leagues, cup);
  const shuffled = shuffle(qualTeams);

  if (cup === "UECL") {
    const r16 = buildKORound(shuffled.slice(0,16));
    return { cup, phase:"Round of 16", groups:null, ko:{"Round of 16":r16}, eliminated:[], winner:null };
  }
  // Group stage (UCL/UEL)
  const groups = {};
  const gs = CUP_CONFIGS[cup].groupSize;
  const numGroups = CUP_CONFIGS[cup].groups;
  const letters = "ABCDEFGH";
  for(let g=0;g<numGroups;g++){
    const gTeams = shuffled.slice(g*gs,(g+1)*gs);
    const table = gTeams.map(tid=>({ teamId:tid, played:0,won:0,drawn:0,lost:0,gf:0,ga:0,gd:0,points:0 }));
    const matches = [];
    for(let i=0;i<gTeams.length;i++) for(let j=i+1;j<gTeams.length;j++){
      matches.push({ home:gTeams[i],away:gTeams[j],homeScore:null,awayScore:null,played:false,matchday:Math.floor(matches.length/2)+1 });
    }
    groups[letters[g]] = { teams:gTeams, table, matches };
  }
  return { cup, phase:"Group Stage", groups, ko:{}, eliminated:[], winner:null };
}

function simulateCupMatch(homeId, awayId, deltas) {
  const allP = resolvePlayers(deltas);
  const ht = REAL_TEAMS.find(t=>t.id===homeId)||{id:homeId,name:"TBD",rating:75};
  const at = REAL_TEAMS.find(t=>t.id===awayId)||{id:awayId,name:"TBD",rating:75};
  const hp = allP.filter(p=>p.teamId===homeId).slice(0,11);
  const ap = allP.filter(p=>p.teamId===awayId).slice(0,11);
  return simulateMatch(ht,at,hp,ap);
}

function advanceCupGroupStage(cupState, deltas) {
  const letters = Object.keys(cupState.groups||{});
  let played = false;
  letters.forEach(g=>{
    const grp = cupState.groups[g];
    const unplayed = grp.matches.filter(m=>!m.played);
    if(unplayed.length===0) return;
    const md = Math.min(...unplayed.map(m=>m.matchday));
    unplayed.filter(m=>m.matchday===md).forEach(m=>{
      const res = simulateCupMatch(m.home, m.away, deltas);
      m.homeScore=res.homeScore; m.awayScore=res.awayScore; m.played=true; played=true;
      const he=grp.table.find(e=>e.teamId===m.home);
      const ae=grp.table.find(e=>e.teamId===m.away);
      if(he&&ae){
        he.played++;ae.played++;
        he.gf+=res.homeScore;he.ga+=res.awayScore;ae.gf+=res.awayScore;ae.ga+=res.homeScore;
        he.gd=he.gf-he.ga;ae.gd=ae.gf-ae.ga;
        if(res.homeScore>res.awayScore){he.won++;he.points+=3;ae.lost++;}
        else if(res.awayScore>res.homeScore){ae.won++;ae.points+=3;he.lost++;}
        else{he.drawn++;he.points++;ae.drawn++;ae.points++;}
      }
    });
  });
  const allDone = letters.every(g=>cupState.groups[g].matches.every(m=>m.played));
  if(allDone){
    const advancers = [];
    letters.forEach(g=>{
      const sorted = [...cupState.groups[g].table].sort((a,b)=>b.points-a.points||b.gd-a.gd||b.gf-a.gf);
      advancers.push(sorted[0].teamId, sorted[1].teamId);
      sorted.slice(2).forEach(e=>{ if(!cupState.eliminated.includes(e.teamId)) cupState.eliminated.push(e.teamId); });
    });
    const r16 = buildKORound(shuffle(advancers));
    cupState.ko["Round of 16"]=r16; cupState.phase="Round of 16";
  }
  return played;
}

function advanceCupKO(cupState, deltas) {
  const KO_ORDER = ["Round of 16","Quarter-Finals","Semi-Finals","Final"];
  const current = cupState.phase;
  if(!KO_ORDER.includes(current)) return false;
  const matches = cupState.ko[current]||[];
  const unplayed = matches.filter(m=>!m.played);
  if(unplayed.length===0){
    const winners = matches.map(m=>{
      if(m.homeScore>m.awayScore) return m.home;
      if(m.awayScore>m.homeScore) return m.away;
      return Math.random()<0.5?m.home:m.away;
    });
    matches.forEach(m=>{
      const loser = winners.includes(m.home)?m.away:m.home;
      if(!cupState.eliminated.includes(loser)) cupState.eliminated.push(loser);
    });
    const nextPhase = KO_ORDER[KO_ORDER.indexOf(current)+1];
    if(!nextPhase||winners.length===1){ cupState.winner=winners[0]; cupState.phase="Complete"; return true; }
    cupState.ko[nextPhase]=buildKORound(shuffle(winners)); cupState.phase=nextPhase; return true;
  }
  const m = unplayed[0];
  const res = simulateCupMatch(m.home, m.away, deltas);
  m.homeScore=res.homeScore; m.awayScore=res.awayScore; m.played=true;
  return true;
}

function stepCup(cupState, deltas) {
  if(!cupState||cupState.winner) return false;
  if(cupState.phase==="Group Stage") return advanceCupGroupStage(cupState, deltas);
  return advanceCupKO(cupState, deltas);
}

// Seeded RNG (kept for market price variation)
function mulberry32(seed) {
  return function() {
    seed |= 0; seed = seed + 0x6D2B79F5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

// World state stored in shared storage
function createWorldState() {
  const rng = mulberry32(99);
  const finances = {};
  REAL_TEAMS.forEach(t => { finances[t.id] = { budget: t.budget * 1_000_000 }; });
  const leagues = {};
  ["Premier League","La Liga","Bundesliga","Ligue 1","Serie A","Eredivisie","Primeira Liga"].forEach(l => {
    leagues[l] = initLeague(l);
  });
  // All players available on market
  const allP = getPlayers();
  const marketIds = allP.map(p => ({
    id: p.id,
    askingPrice: p.teamId === 0 ? 0 : Math.floor(p.value * (0.9 + rng() * 0.3)) * 1_000_000,
    isFreeAgent: p.teamId === 0,
  }));
  const cups = {
    UCL: initCup("UCL", leagues),
    UEL: initCup("UEL", leagues),
    UECL: initCup("UECL", leagues),
  };
  return {
    finances, leagues, marketIds,
    deltas: {},
    cups,
    week: 1, season: 1, history: [], chat: []
  };
}

// Generate fixtures for a given gameweek index without storing all fixtures in state.
// Uses the circle-method to deterministically produce the same schedule every time.
function getGameweekFixtures(leagueName, gwIndex) {
  const teams = REAL_TEAMS.filter(t => t.league === leagueName);
  const ids = teams.map(t => t.id);
  if (ids.length % 2 !== 0) ids.push(null); // dummy bye
  const n = ids.length;
  const totalGWs = (n - 1) * 2; // full double round-robin
  if (gwIndex < 0 || gwIndex >= totalGWs) return [];
  const isReturn = gwIndex >= n - 1;
  const round = gwIndex % (n - 1);
  const arr = ids.slice();
  // Rotate arr `round` times (fix index 0, rotate the rest)
  for (let r = 0; r < round; r++) arr.splice(1, 0, arr.pop());
  const pairs = [];
  for (let i = 0; i < n / 2; i++) {
    if (arr[i] !== null && arr[n - 1 - i] !== null) {
      pairs.push(isReturn
        ? { home: arr[n - 1 - i], away: arr[i] }
        : { home: arr[i], away: arr[n - 1 - i] }
      );
    }
  }
  return pairs;
}

function initLeague(leagueName) {
  const teams = REAL_TEAMS.filter(t => t.league === leagueName);
  return {
    table: teams.map(team => ({
      teamId: team.id, played: 0, won: 0, drawn: 0, lost: 0, gf: 0, ga: 0, gd: 0, points: 0,
    })),
    gameweek: 0, // next gameweek index to play (no fixtures stored — generated on demand)
    totalGWs: (teams.length % 2 === 0 ? teams.length - 1 : teams.length) * 2,
  };
}

// Merge base players with stored deltas for local use
function resolvePlayers(deltas = {}) {
  return getPlayers().map(p => {
    const d = deltas[p.id];
    return d ? { ...p, ...d } : p;
  });
}

// ============================================================
// ROOT COMPONENT
// ============================================================
export default function FootballManager() {
  const [screen, setScreen]           = useState("lobby");
  const [roomCode, setRoomCode]       = useState("");
  const [myPid]                       = useState(() => "p_"+Math.random().toString(36).slice(2,12));
  const [managerName, setManagerName] = useState("");
  const [isHost, setIsHost]           = useState(false);
  const [lobbyError, setLobbyError]   = useState("");
  const [joining, setJoining]         = useState(false);

  async function createRoom() {
    if (!managerName.trim()) { setLobbyError("Enter your manager name"); return; }
    setJoining(true); setLobbyError("");
    const code = genCode();
    const room = {
      code, hostPid: myPid, started: false,
      world: null,
      players: [{ pid: myPid, name: managerName, teamId: null, ready: false, seen: Date.now(), formation:"4-3-3", tactic:"Possession Play", lineup:[], training:"Balanced" }],
      chat: [],
    };
    const ok = await sSet("room:"+code, room);
    if (!ok) { setLobbyError("Storage unavailable — try refreshing"); setJoining(false); return; }
    setRoomCode(code); setIsHost(true);
    setScreen("pick"); setJoining(false);
  }

  async function joinRoom(code) {
    if (!managerName.trim()) { setLobbyError("Enter your manager name"); return; }
    const id = code.trim().toUpperCase();
    if (!id) { setLobbyError("Enter the 6-letter room code"); return; }
    setJoining(true); setLobbyError("");
    const room = await sGet("room:"+id);
    if (!room) { setLobbyError("Room not found — check the code"); setJoining(false); return; }
    if (room.started) { setLobbyError("Game already in progress"); setJoining(false); return; }
    room.players.push({ pid: myPid, name: managerName, teamId: null, ready: false, seen: Date.now(), formation:"4-3-3", tactic:"Possession Play", lineup:[], training:"Balanced" });
    await sSet("room:"+id, room);
    setRoomCode(id); setIsHost(false);
    setScreen("pick"); setJoining(false);
  }

  if (screen === "lobby") return <LobbyScreen name={managerName} setName={setManagerName} onCreate={createRoom} onJoin={joinRoom} error={lobbyError} loading={joining} />;
  if (screen === "pick")  return <TeamPick roomCode={roomCode} myPid={myPid} isHost={isHost} onStart={() => setScreen("game")} />;
  return <Game roomCode={roomCode} myPid={myPid} isHost={isHost} managerName={managerName} />;
}

// ─── Lobby ──────────────────────────────────────────────────

// ============================================================
// PLAYER ROLES DATA
// ============================================================
const PLAYER_ROLES = {
  GK:  [
    { name:"Goalkeeper",     key:"GK",  desc:"Standard shot-stopper. Stays on line, commands area, distributes sensibly.", attrs:["defending","physical"] },
    { name:"Sweeper Keeper", key:"SK",  desc:"Sweeps behind the high defensive line, comfortable with feet. Acts as an extra outfield player.", attrs:["pace","passing","defending"] },
  ],
  CB:  [
    { name:"Centre-Back",       key:"CB",  desc:"Defensive rock. Wins aerial duels, blocks, clears danger. First priority is defending.", attrs:["defending","physical"] },
    { name:"Ball-Playing Def",  key:"BPD", desc:"Reads the game and brings the ball out confidently. Comfortable driving into midfield with possession.", attrs:["passing","defending","dribbling"] },
    { name:"Stopper",           key:"STO", desc:"Steps out aggressively to challenge attackers before they turn. Dominant in duels.", attrs:["defending","pace","physical"] },
    { name:"Libero",            key:"LIB", desc:"Deep playmaker who carries the ball forward into midfield. High technical skill required.", attrs:["passing","dribbling","defending"] },
  ],
  RB:  [
    { name:"Full-Back",       key:"FB",  desc:"Disciplined wide defender. Covers the flank, tracks back diligently.", attrs:["defending","pace"] },
    { name:"Wing-Back",       key:"WB",  desc:"Advanced wide player who bombs up and down the flank. More attacking than a standard fullback.", attrs:["pace","dribbling","defending"] },
    { name:"Inverted FB",     key:"IFB", desc:"Tucks inside to support central midfield rather than overlapping. Adds numerical superiority in the centre.", attrs:["passing","defending","dribbling"] },
  ],
  LB:  [
    { name:"Full-Back",       key:"FB",  desc:"Disciplined wide defender. Covers the flank, tracks back diligently.", attrs:["defending","pace"] },
    { name:"Wing-Back",       key:"WB",  desc:"Advanced wide player who bombs up and down the flank. More attacking than a standard fullback.", attrs:["pace","dribbling","defending"] },
    { name:"Inverted FB",     key:"IFB", desc:"Tucks inside to support central midfield rather than overlapping. Adds numerical superiority in the centre.", attrs:["passing","defending","dribbling"] },
  ],
  CDM: [
    { name:"Defensive Mid",       key:"DM",  desc:"Protective screen in front of the defence. Breaks up play and limits opposition creativity.", attrs:["defending","physical"] },
    { name:"Deep Lying Playmaker",key:"DLP", desc:"Dictates tempo from deep with precise passing. The metronome of the team.", attrs:["passing","dribbling"] },
    { name:"Carrilero",           key:"CAR", desc:"Hard-working shuttle mid who covers vast ground on both sides of the ball.", attrs:["passing","defending","physical"] },
  ],
  CM:  [
    { name:"Box to Box",   key:"BBM", desc:"Engine room. Arrives into the box to score and defends when the opposition has possession.", attrs:["physical","shooting","defending"] },
    { name:"Central Mid",  key:"CM",  desc:"Well-rounded contributor who links play between defence and attack.", attrs:["passing","physical"] },
    { name:"Mezzala",      key:"MEZ", desc:"Advanced mid who bursts into the box from deeper positions, creating overloads.", attrs:["dribbling","shooting","passing"] },
    { name:"Carrilero",    key:"CAR", desc:"Disciplined shuttle player who holds shape and covers for fullbacks.", attrs:["passing","defending"] },
  ],
  CAM: [
    { name:"Att Midfielder",  key:"AM",  desc:"Creative hub. Connects midfield and attack with incisive passing and clever movement.", attrs:["passing","dribbling"] },
    { name:"Shadow Striker",  key:"SS",  desc:"Runs in behind the defence. More like a second striker than a classic ten.", attrs:["shooting","dribbling","pace"] },
    { name:"Enganche",        key:"ENG", desc:"Deep-lying forward playmaker. Drops to feet to receive, then dictates with vision.", attrs:["passing","dribbling"] },
  ],
  LM:  [
    { name:"Wide Mid", key:"WM",  desc:"Disciplined wide midfielder who tracks back and provides width.", attrs:["pace","defending","passing"] },
    { name:"Winger",   key:"WIN", desc:"Hugs the touchline, drives at full-backs and delivers early crosses.", attrs:["pace","dribbling"] },
  ],
  RM:  [
    { name:"Wide Mid", key:"WM",  desc:"Disciplined wide midfielder who tracks back and provides width.", attrs:["pace","defending","passing"] },
    { name:"Winger",   key:"WIN", desc:"Hugs the touchline, drives at full-backs and delivers early crosses.", attrs:["pace","dribbling"] },
  ],
  LW:  [
    { name:"Winger",        key:"WIN", desc:"Wide attacker who stays wide, beats the full-back and whips in crosses.", attrs:["pace","dribbling"] },
    { name:"Inside Forward",key:"IF",  desc:"Cuts inside onto stronger foot to shoot or play penetrating passes.", attrs:["shooting","dribbling","pace"] },
  ],
  RW:  [
    { name:"Winger",        key:"WIN", desc:"Wide attacker who stays wide, beats the full-back and whips in crosses.", attrs:["pace","dribbling"] },
    { name:"Inside Forward",key:"IF",  desc:"Cuts inside onto stronger foot to shoot or play penetrating passes.", attrs:["shooting","dribbling","pace"] },
  ],
  ST:  [
    { name:"Striker",       key:"ST",  desc:"Traditional centre-forward. Holds up play, links with midfield and finishes.", attrs:["shooting","physical"] },
    { name:"Target Man",    key:"TM",  desc:"Powerful focal point. Wins aerial duels and lays off for runners.", attrs:["physical","shooting"] },
    { name:"False 9",       key:"F9",  desc:"Drops deep to create space, drawing defenders out of position.", attrs:["passing","dribbling","shooting"] },
    { name:"Poacher",       key:"POA", desc:"Pure finisher who lurks in the danger zone waiting for half-chances.", attrs:["shooting","pace"] },
    { name:"Pressing Fwd",  key:"PF",  desc:"High-energy forward who leads the press and closes down from the front.", attrs:["pace","physical","defending"] },
  ],
  CF:  [
    { name:"Complete Fwd",  key:"CF",  desc:"All-round forward with technical quality to do everything.", attrs:["shooting","passing","dribbling"] },
    { name:"Poacher",       key:"POA", desc:"Pure finisher who lurks in the danger zone waiting for half-chances.", attrs:["shooting","pace"] },
  ],
};

const PLAYER_INSTR_OPTS = {
  passing:    { label:"Passing",     icon:"🎯", opts:["Shorter","Default","More Direct"] },
  risks:      { label:"Risk Taking", icon:"⚡", opts:["Fewer Risks","Default","More Risks"] },
  movement:   { label:"Movement",    icon:"🏃", opts:["Hold Position","Default","Roam Freely"] },
  channels:   { label:"Channels",    icon:"↗️", opts:["Stay Wide","Default","Move into Channels"] },
  shooting:   { label:"Shooting",    icon:"🔥", opts:["Shoot Less","Default","Shoot More"] },
  crossing:   { label:"Crossing",    icon:"📐", opts:["Cross Less","Default","Cross More"] },
  cutInside:  { label:"Cut Inside",  icon:"↩️", opts:["Stay Wide","Default","Cut Inside"] },
  tackling:   { label:"Tackling",    icon:"💪", opts:["Easier","Default","Tackle Harder"] },
  marking:    { label:"Marking",     icon:"🎯", opts:["Looser","Default","Mark Tighter"] },
  pressing:   { label:"Pressing",    icon:"⚡", opts:["Press Less","Default","Press More"] },
};

const CUSTOM_FORMATION_TEMPLATE = { name:"Custom", positions:["GK","CB","CB","LB","RB","CM","CM","CAM","LW","RW","ST"] };

// ============================================================
// ADVANCED TACTICS COMPONENT
// ============================================================
function AdvancedTactics({ formation, setFormation, tactic, setTactic, lineup, setLineup,
  players, myPlayers, teamInstructions, setTeamInstructions,
  playerRoles, setPlayerRoles, playerInstructions, setPlayerInstructions }) {

  const [sub, setSub] = useState("formation");
  const [selectedSlot, setSelectedSlot] = useState(null);
  const [hoveredSlot, setHoveredSlot] = useState(null);
  const [dragSlot, setDragSlot] = useState(null);
  const [possShape, setPossShape] = useState("in"); // in | out
  const [savedPresets, setSavedPresets] = useState({});
  const [presetName, setPresetName] = useState("");
  const [showSaveBox, setShowSaveBox] = useState(false);
  const [mirrored, setMirrored] = useState(false);
  const [customPositions, setCustomPositions] = useState(null); // null = use FORMATIONS, array = custom

  function setTI(key, val) { setTeamInstructions(t => ({...t,[key]:val})); }

  const formPositions = (customPositions || FORMATIONS[formation]?.positions || []);

  const PITCH_COORDS = {
    "4-3-3":   [[50,88],[12,68],[34,68],[66,68],[88,68],[25,48],[50,48],[75,48],[14,18],[50,12],[86,18]],
    "4-4-2":   [[50,88],[12,68],[34,68],[66,68],[88,68],[12,44],[37,44],[63,44],[88,44],[34,14],[66,14]],
    "4-2-3-1": [[50,88],[12,68],[34,68],[66,68],[88,68],[34,56],[66,56],[18,34],[50,28],[82,34],[50,10]],
    "3-5-2":   [[50,88],[18,70],[50,70],[82,70],[12,48],[36,48],[60,48],[84,48],[50,36],[30,13],[70,13]],
    "5-3-2":   [[50,88],[8,66],[26,66],[50,66],[74,66],[92,66],[25,44],[50,44],[75,44],[34,13],[66,13]],
    "4-5-1":   [[50,88],[12,68],[34,68],[66,68],[88,68],[8,44],[28,44],[50,44],[72,44],[92,44],[50,10]],
  };
  const rawCoords = PITCH_COORDS[formation] || PITCH_COORDS["4-3-3"];
  const pitchCoords = mirrored ? rawCoords.map(([x,y]) => [100-x, y]) : rawCoords;

  function roleFamiliarity(playerId, pos) {
    const p = players.find(x => x.id === playerId);
    if (!p) return 0;
    if (p.position === pos) return 100;
    const near = { GK:[], RB:["CB","RWB"], LB:["CB","LWB"], CB:["CDM","RB","LB"], CDM:["CB","CM"],
      CM:["CDM","CAM","RM","LM"], CAM:["CM","ST","RW","LW"], RW:["RM","CAM","RB"], LW:["LM","CAM","LB"],
      RM:["RW","CM"], LM:["LW","CM"], ST:["CF","CAM"], CF:["ST","CAM"] };
    return (near[pos]||[]).includes(p.position) ? 65 : 35;
  }

  function famColor(f) { return f >= 90 ? "#4caf50" : f >= 60 ? "#ffd54f" : "#ef5350"; }

  // ── Drag-drop swap
  function handleDrop(targetSlot) {
    if (dragSlot === null || dragSlot === targetSlot) { setDragSlot(null); return; }
    const newLU = [...lineup];
    [newLU[dragSlot], newLU[targetSlot]] = [newLU[targetSlot], newLU[dragSlot]];
    setLineup(newLU);
    setDragSlot(null);
  }

  // ── Save preset
  function savePreset() {
    if (!presetName.trim()) return;
    setSavedPresets(p => ({...p, [presetName.trim()]: { formation, lineup: [...lineup], roles: {...playerRoles}, instructions: {...teamInstructions} }}));
    setPresetName(""); setShowSaveBox(false);
  }
  function loadPreset(name) {
    const p = savedPresets[name];
    if (!p) return;
    setFormation(p.formation); setLineup(p.lineup); setPlayerRoles(p.roles); setTeamInstructions(p.instructions);
  }

  // ─────────────────────────── SUB-COMPONENTS ────────────────────────────

  function Toggle({ label, value, onChange, color="#4caf50", small=false }) {
    return (
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:small?"4px 0":"7px 0",borderBottom:"1px solid rgba(30,45,74,.8)"}}>
        <span style={{fontSize:small?10:11,color:"#90caf9"}}>{label}</span>
        <div onClick={()=>onChange(!value)} style={{width:34,height:18,borderRadius:9,background:value?color:"#1e2d4a",cursor:"pointer",transition:"background .2s",position:"relative",flexShrink:0}}>
          <div style={{position:"absolute",top:2,left:value?16:2,width:14,height:14,borderRadius:"50%",background:"#fff",transition:"left .2s",boxShadow:"0 1px 3px rgba(0,0,0,.4)"}}/>
        </div>
      </div>
    );
  }

  function TriBtn({ label, opts, value, onChange }) {
    return (
      <div style={{marginBottom:9}}>
        <div style={{fontSize:9,color:"#546e7a",letterSpacing:.8,marginBottom:4,textTransform:"uppercase"}}>{label}</div>
        <div style={{display:"flex",borderRadius:6,overflow:"hidden",border:"1px solid #1e2d4a"}}>
          {opts.map(o=>(
            <button key={o} onClick={()=>onChange(o)} style={{flex:1,padding:"5px 2px",border:"none",background:value===o?"#1565c0":"#0b1424",color:value===o?"#fff":"#546e7a",fontFamily:"'Barlow Condensed',sans-serif",fontWeight:700,fontSize:9,letterSpacing:.3,cursor:"pointer",transition:"all .15s",whiteSpace:"nowrap",borderRight:"1px solid #1e2d4a"}}>
              {o}
            </button>
          ))}
        </div>
      </div>
    );
  }

  function AttrBar({ label, val }) {
    return (
      <div style={{marginBottom:5}}>
        <div style={{display:"flex",justifyContent:"space-between",marginBottom:2}}>
          <span style={{fontSize:9,color:"#546e7a",textTransform:"capitalize"}}>{label}</span>
          <span style={{fontSize:9,fontWeight:700,color:statColor(val)}}>{val}</span>
        </div>
        <div style={{background:"#0d1b2e",borderRadius:2,height:4,overflow:"hidden"}}>
          <div style={{height:4,borderRadius:2,width:`${val}%`,background:statColor(val),transition:"width .6s"}}/>
        </div>
      </div>
    );
  }

  // ─────────────────────────── PITCH SVG ─────────────────────────────────
  function TacticsPitch({ editable=false }) {
    return (
      <div style={{position:"relative",width:"100%",paddingBottom:"138%"}}>
        <div style={{position:"absolute",inset:0}}>
          {/* Pitch background */}
          <svg viewBox="0 0 100 138" style={{width:"100%",height:"100%",display:"block",borderRadius:6}}>
            <defs>
              <linearGradient id="pitchGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#0a1f0d"/>
                <stop offset="100%" stopColor="#0d2410"/>
              </linearGradient>
            </defs>
            <rect width="100" height="138" fill="url(#pitchGrad)" rx="4"/>
            {/* Stripe pattern */}
            {[0,1,2,3,4,5,6,7,8].map(i=>(
              <rect key={i} x="0" y={i*16} width="100" height="16" fill={i%2===0?"rgba(255,255,255,.025)":"transparent"}/>
            ))}
            {/* Lines */}
            <rect x="2" y="2" width="96" height="134" fill="none" stroke="rgba(255,255,255,.15)" strokeWidth=".6" rx="2"/>
            <line x1="2" y1="69" x2="98" y2="69" stroke="rgba(255,255,255,.15)" strokeWidth=".5"/>
            <circle cx="50" cy="69" r="11" fill="none" stroke="rgba(255,255,255,.12)" strokeWidth=".5"/>
            <circle cx="50" cy="69" r=".8" fill="rgba(255,255,255,.4)"/>
            {/* Penalty areas */}
            <rect x="22" y="2" width="56" height="19" fill="none" stroke="rgba(255,255,255,.12)" strokeWidth=".5"/>
            <rect x="22" y="117" width="56" height="19" fill="none" stroke="rgba(255,255,255,.12)" strokeWidth=".5"/>
            <rect x="36" y="2" width="28" height="8" fill="none" stroke="rgba(255,255,255,.1)" strokeWidth=".4"/>
            <rect x="36" y="128" width="28" height="8" fill="none" stroke="rgba(255,255,255,.1)" strokeWidth=".4"/>
            {/* Corner arcs */}
            {[[2,2],[98,2],[2,136],[98,136]].map(([cx,cy],i)=>(
              <circle key={i} cx={cx} cy={cy} r="3" fill="none" stroke="rgba(255,255,255,.08)" strokeWidth=".4"/>
            ))}
            {/* Focus play overlay */}
            {teamInstructions.focusPlay==="Left"&&<rect x="2" y="20" width="30" height="90" fill="rgba(76,175,80,.06)" stroke="#4caf50" strokeWidth=".3" strokeDasharray="2,1"/>}
            {teamInstructions.focusPlay==="Right"&&<rect x="68" y="20" width="30" height="90" fill="rgba(76,175,80,.06)" stroke="#4caf50" strokeWidth=".3" strokeDasharray="2,1"/>}
            {teamInstructions.focusPlay==="Center"&&<rect x="33" y="20" width="34" height="90" fill="rgba(76,175,80,.06)" stroke="#4caf50" strokeWidth=".3" strokeDasharray="2,1"/>}
            {/* Pressing intensity heatmap at top */}
            {teamInstructions.pressingInt==="High"&&<rect x="2" y="2" width="96" height="35" fill="rgba(239,83,80,.06)" stroke="rgba(239,83,80,.15)" strokeWidth=".3" strokeDasharray="3,2"/>}
          </svg>
          {/* Player tokens */}
          {pitchCoords.map(([px,py],i) => {
            const pid = lineup[i];
            const pl = pid ? players.find(p => p.id === pid) : null;
            const fpos = formPositions[i] || "";
            const fam = pid ? roleFamiliarity(pid, fpos) : 100;
            const ring = pid ? famColor(fam) : "#2d4a6a";
            const isSelected = selectedSlot === i;
            const isDragging = dragSlot === i;
            return (
              <div key={i}
                draggable={!!pl && editable}
                onDragStart={()=>{ setDragSlot(i); setSelectedSlot(i); }}
                onDragOver={e=>e.preventDefault()}
                onDrop={()=>handleDrop(i)}
                onClick={()=>setSelectedSlot(isSelected?null:i)}
                onMouseEnter={()=>setHoveredSlot(i)}
                onMouseLeave={()=>setHoveredSlot(null)}
                style={{position:"absolute",left:`${px}%`,top:`${py*138/100}%`,transform:`translate(-50%,-50%)${isSelected?" scale(1.25)":""}`,textAlign:"center",zIndex:isSelected?10:2,cursor:editable?"grab":"pointer",transition:"transform .15s",opacity:isDragging?.5:1}}>
                {/* Heat zone glow */}
                {pl&&<div style={{position:"absolute",inset:-8,borderRadius:"50%",background:`radial-gradient(circle,${posColor(fpos)}22 0%,transparent 70%)`,zIndex:-1}}/>}
                <div style={{width:28,height:28,borderRadius:"50%",background:pl?`linear-gradient(135deg,${posColor(fpos)},${posColor(fpos)}88)`:"#1e2d4a",border:`2.5px solid ${isSelected?"#4fc3f7":ring}`,display:"flex",alignItems:"center",justifyContent:"center",fontSize:9,fontWeight:900,color:"#fff",margin:"0 auto",boxShadow:isSelected?`0 0 14px rgba(79,195,247,.7)`:`0 2px 8px rgba(0,0,0,.6)`,transition:"all .15s"}}>
                  {pl?pl.overall:fpos.slice(0,2)}
                </div>
                <div style={{fontSize:6.5,color:"#fff",marginTop:1.5,textShadow:"0 1px 4px rgba(0,0,0,.9)",maxWidth:40,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap",lineHeight:1.1,fontWeight:700}}>
                  {pl ? pl.name.split(" ").pop() : fpos}
                </div>
                {/* Hover tooltip */}
                {hoveredSlot===i&&pl&&(
                  <div style={{position:"absolute",top:32,left:"50%",transform:"translateX(-50%)",background:"#0a1020",border:"1px solid #4fc3f7",borderRadius:6,padding:"5px 8px",fontSize:9,whiteSpace:"nowrap",zIndex:99,color:"#e8eaf6",pointerEvents:"none",boxShadow:"0 4px 16px rgba(0,0,0,.6)"}}>
                    <div style={{fontWeight:700,fontSize:10,marginBottom:2}}>{pl.name}</div>
                    <div style={{color:"#546e7a"}}>{pl.position} · OVR <span style={{color:"#ffd54f",fontWeight:700}}>{pl.overall}</span></div>
                    <div style={{color:famColor(fam),marginTop:1}}>Fit: {fam}%</div>
                    {editable&&<div style={{color:"#4fc3f7",marginTop:2,fontSize:8}}>Drag to swap position</div>}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // ─────────────────────────── TABS ─────────────────────────────────────
  const SUBS = [
    {k:"formation",   label:"⚽ Formation"},
    {k:"roles",       label:"🎭 Roles"},
    {k:"instructions",label:"📋 Instructions"},
    {k:"attacking",   label:"⚔️ Attacking"},
    {k:"defending",   label:"🛡 Defending"},
    {k:"transition",  label:"⚡ Transition"},
    {k:"pressing",    label:"🔥 Pressing"},
    {k:"buildup",     label:"🏗 Build-Up"},
  ];

  return (
    <div className="fade" style={{fontFamily:"'Barlow Condensed',sans-serif"}}>
      <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:12,flexWrap:"wrap",gap:8}}>
        <h2 style={{fontSize:20,fontWeight:900,letterSpacing:1.5,margin:0,color:"#e8eaf6"}}>TACTICS</h2>
        <div style={{display:"flex",gap:6,alignItems:"center",flexWrap:"wrap"}}>
          <span style={{fontSize:10,color:"#546e7a"}}>Shape:</span>
          {["in","out"].map(s=>(
            <button key={s} onClick={()=>setPossShape(s)} style={{padding:"3px 10px",border:"1px solid",borderColor:possShape===s?"#4fc3f7":"#1e2d4a",borderRadius:4,background:possShape===s?"rgba(79,195,247,.12)":"transparent",color:possShape===s?"#4fc3f7":"#546e7a",fontFamily:"'Barlow Condensed',sans-serif",fontWeight:700,fontSize:10,cursor:"pointer"}}>
              {s==="in"?"In Possession":"Out of Possession"}
            </button>
          ))}
          <button onClick={()=>setMirrored(m=>!m)} style={{padding:"3px 10px",border:`1px solid ${mirrored?"#ffd54f":"#1e2d4a"}`,borderRadius:4,background:mirrored?"rgba(255,213,79,.08)":"transparent",color:mirrored?"#ffd54f":"#546e7a",fontFamily:"'Barlow Condensed',sans-serif",fontWeight:700,fontSize:10,cursor:"pointer"}}>↔ Mirror</button>
        </div>
      </div>

      {/* Sub-nav */}
      <div style={{display:"flex",gap:3,marginBottom:14,flexWrap:"wrap",paddingBottom:10,borderBottom:"1px solid #1e2d4a"}}>
        {SUBS.map(s=>(
          <button key={s.k} onClick={()=>setSub(s.k)} style={{padding:"5px 11px",border:"none",borderRadius:5,background:sub===s.k?"linear-gradient(135deg,#1565c0,#0d47a1)":"rgba(255,255,255,.04)",color:sub===s.k?"#fff":"#6b7db3",fontFamily:"'Barlow Condensed',sans-serif",fontWeight:700,fontSize:11,letterSpacing:.4,cursor:"pointer",transition:"all .15s",whiteSpace:"nowrap",boxShadow:sub===s.k?"0 2px 8px rgba(21,101,192,.3)":"none"}}>
            {s.label}
          </button>
        ))}
      </div>

      {/* ━━━━━━━━━━━━━━━ FORMATION ━━━━━━━━━━━━━━━ */}
      {sub==="formation" && (
        <div style={{display:"grid",gridTemplateColumns:"minmax(0,1.1fr) minmax(0,0.9fr)",gap:16}}>
          {/* Left column */}
          <div>
            <div className="card" style={{marginBottom:12}}>
              <div style={{fontSize:10,color:"#546e7a",letterSpacing:1,marginBottom:8}}>PRESET FORMATIONS</div>
              <div style={{display:"flex",flexWrap:"wrap",gap:6,marginBottom:14}}>
                {Object.keys(FORMATIONS).map(f=>(
                  <button key={f} onClick={()=>{setFormation(f);setCustomPositions(null);}} style={{padding:"6px 14px",border:"none",borderRadius:6,background:formation===f&&!customPositions?"linear-gradient(135deg,#1565c0,#0d47a1)":"rgba(255,255,255,.05)",color:formation===f&&!customPositions?"#fff":"#90caf9",fontFamily:"'Barlow Condensed',sans-serif",fontWeight:900,fontSize:13,cursor:"pointer",transition:"all .15s",border:formation===f&&!customPositions?"none":"1px solid rgba(255,255,255,.1)"}}>
                    {f}
                  </button>
                ))}
                <button onClick={()=>setCustomPositions([...CUSTOM_FORMATION_TEMPLATE.positions])} style={{padding:"6px 14px",border:"none",borderRadius:6,background:customPositions?"linear-gradient(135deg,#6a1b9a,#4a148c)":"rgba(255,255,255,.05)",color:customPositions?"#fff":"#90a4ae",fontFamily:"'Barlow Condensed',sans-serif",fontWeight:900,fontSize:13,cursor:"pointer",border:customPositions?"none":"1px solid rgba(255,255,255,.1)"}}>
                  ✏️ Custom
                </button>
              </div>

              {/* Playing style */}
              <div style={{fontSize:10,color:"#546e7a",letterSpacing:1,marginBottom:8}}>PLAYING STYLE</div>
              <div style={{display:"flex",flexWrap:"wrap",gap:5,marginBottom:10}}>
                {TACTICS.map(t=>(
                  <button key={t} onClick={()=>setTactic(t)} style={{padding:"4px 10px",border:"none",borderRadius:5,background:tactic===t?"linear-gradient(135deg,#e65100,#f57c00)":"rgba(255,255,255,.04)",color:tactic===t?"#fff":"#90a4ae",fontFamily:"'Barlow Condensed',sans-serif",fontWeight:700,fontSize:10,cursor:"pointer",transition:"all .15s",border:tactic===t?"none":"1px solid rgba(255,255,255,.07)"}}>
                    {t}
                  </button>
                ))}
              </div>

              {/* Presets */}
              <div style={{borderTop:"1px solid #1e2d4a",paddingTop:10,marginTop:4}}>
                <div style={{display:"flex",gap:6,alignItems:"center",marginBottom:6}}>
                  <div style={{fontSize:10,color:"#546e7a",letterSpacing:1}}>SAVED PRESETS</div>
                  <button onClick={()=>setShowSaveBox(s=>!s)} style={{padding:"2px 8px",border:"1px solid #4caf50",borderRadius:4,background:"transparent",color:"#4caf50",fontFamily:"'Barlow Condensed',sans-serif",fontWeight:700,fontSize:9,cursor:"pointer"}}>+ Save</button>
                </div>
                {showSaveBox&&(
                  <div style={{display:"flex",gap:6,marginBottom:8}}>
                    <input value={presetName} onChange={e=>setPresetName(e.target.value)} placeholder="Preset name…" style={{flex:1,padding:"4px 8px",background:"#0d1b2e",border:"1px solid #1e3a5f",borderRadius:4,color:"#e8eaf6",fontSize:11,fontFamily:"'Barlow Condensed',sans-serif"}}/>
                    <button onClick={savePreset} style={{padding:"4px 10px",border:"none",borderRadius:4,background:"#4caf50",color:"#fff",fontFamily:"'Barlow Condensed',sans-serif",fontWeight:700,fontSize:10,cursor:"pointer"}}>Save</button>
                  </div>
                )}
                {Object.keys(savedPresets).length===0 ? (
                  <div style={{fontSize:10,color:"#2d4a6a",fontStyle:"italic"}}>No presets saved yet</div>
                ) : (
                  <div style={{display:"flex",flexWrap:"wrap",gap:5}}>
                    {Object.keys(savedPresets).map(name=>(
                      <button key={name} onClick={()=>loadPreset(name)} style={{padding:"3px 9px",border:"1px solid #1976d2",borderRadius:4,background:"rgba(25,118,210,.1)",color:"#90caf9",fontFamily:"'Barlow Condensed',sans-serif",fontWeight:700,fontSize:10,cursor:"pointer"}}>
                        {name} ({savedPresets[name].formation})
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Custom formation editor */}
            {customPositions&&(
              <div className="card" style={{marginBottom:12,borderColor:"#6a1b9a"}}>
                <div style={{fontSize:10,color:"#ce93d8",letterSpacing:1,marginBottom:8}}>CUSTOM FORMATION EDITOR</div>
                <div style={{fontSize:9,color:"#546e7a",marginBottom:8}}>Edit positions in slot order (GK first)</div>
                {customPositions.map((pos,i)=>(
                  <div key={i} style={{display:"flex",alignItems:"center",gap:8,marginBottom:5}}>
                    <span style={{fontSize:9,color:"#546e7a",width:16,textAlign:"right"}}>{i+1}.</span>
                    <select value={pos} onChange={e=>{const cp=[...customPositions];cp[i]=e.target.value;setCustomPositions(cp);}} style={{flex:1,padding:"3px 6px",background:"#0d1b2e",border:"1px solid #1e2d4a",borderRadius:4,color:"#e8eaf6",fontSize:11,fontFamily:"'Barlow Condensed',sans-serif"}}>
                      {["GK","RB","LB","CB","RWB","LWB","CDM","CM","CAM","RM","LM","RW","LW","ST","CF"].map(p=><option key={p} value={p}>{p}</option>)}
                    </select>
                  </div>
                ))}
              </div>
            )}

            {/* Starting XI slot list */}
            <div className="card">
              <div style={{fontSize:10,color:"#546e7a",letterSpacing:1,marginBottom:8}}>STARTING XI <span style={{color:"#2d4a6a"}}>— drag tokens on pitch to swap</span></div>
              {formPositions.map((pos,i)=>{
                const pid=lineup[i]; const pl=pid?players.find(p=>p.id===pid):null;
                const fam=pid?roleFamiliarity(pid,pos):0;
                return (
                  <div key={i}
                    draggable={!!pl} onDragStart={()=>setDragSlot(i)}
                    onDragOver={e=>e.preventDefault()} onDrop={()=>handleDrop(i)}
                    onClick={()=>setSelectedSlot(selectedSlot===i?null:i)}
                    style={{display:"flex",alignItems:"center",gap:7,marginBottom:4,padding:"4px 7px",background:selectedSlot===i?"#0d2040":dragSlot===i?"#1a1040":"#0b1424",borderRadius:5,cursor:"grab",border:`1px solid ${selectedSlot===i?"#4fc3f7":dragSlot===i?"#9c27b0":"transparent"}`,transition:"all .12s"}}>
                    <span style={{display:"inline-block",padding:"2px 5px",borderRadius:6,fontSize:8,fontWeight:700,background:posColor(pos),color:"#fff",minWidth:28,textAlign:"center"}}>{pos}</span>
                    <div style={{flex:1}}>
                      <div style={{fontWeight:700,fontSize:11,color:pl?"#e8eaf6":"#546e7a"}}>{pl?pl.name:"— Empty"}</div>
                      {pl&&<div style={{fontSize:8,color:famColor(fam)}}>Fit: {fam}%</div>}
                    </div>
                    {pl&&<span style={{color:"#ffd54f",fontWeight:900,fontSize:12}}>{pl.overall}</span>}
                    <select style={{fontSize:9,padding:"2px 3px",width:115,background:"#111827",color:"#e8eaf6",border:"1px solid #1e2d4a",borderRadius:4}} value={pid||""} onClick={e=>e.stopPropagation()} onChange={e=>{const n=[...lineup];n[i]=e.target.value?parseInt(e.target.value):null;setLineup(n);}}>
                      <option value="">— pick —</option>
                      {myPlayers.sort((a,b)=>b.overall-a.overall).map(p=><option key={p.id} value={p.id}>{p.name} ({p.position}) {p.overall}</option>)}
                    </select>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right: interactive pitch */}
          <div>
            <div className="card" style={{padding:10}}>
              <div style={{fontSize:10,color:"#546e7a",letterSpacing:1,marginBottom:8}}>INTERACTIVE PITCH <span style={{color:"#2d4a6a",fontSize:9}}>— {possShape==="in"?"In Possession":"Out of Possession"} shape</span></div>
              <TacticsPitch editable={true}/>
              {/* Legend */}
              <div style={{display:"flex",justifyContent:"center",gap:10,marginTop:8,flexWrap:"wrap"}}>
                {[["#4caf50","High Fit 90+"],["#ffd54f","OK Fit 60+"],["#ef5350","Low Fit <60"]].map(([c,l])=>(
                  <div key={l} style={{display:"flex",alignItems:"center",gap:4,fontSize:9,color:"#546e7a"}}>
                    <div style={{width:8,height:8,borderRadius:"50%",border:`2px solid ${c}`}}/>{l}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ━━━━━━━━━━━━━━━ ROLES ━━━━━━━━━━━━━━━ */}
      {sub==="roles" && (
        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:16}}>
          <div className="card">
            <div style={{fontSize:11,fontWeight:700,color:"#90caf9",letterSpacing:1,marginBottom:12}}>ASSIGN PLAYER ROLES</div>
            {formPositions.map((pos,i)=>{
              const pid=lineup[i]; const pl=pid?players.find(p=>p.id===pid):null;
              const roles=PLAYER_ROLES[pos]||[{name:pos,key:pos,desc:"Standard role.",attrs:[]}];
              const cur=playerRoles[i]||roles[0]?.name;
              return (
                <div key={i} onClick={()=>setSelectedSlot(selectedSlot===i?null:i)} style={{marginBottom:8,padding:"8px 10px",background:selectedSlot===i?"#0d2040":"#0b1424",borderRadius:6,cursor:"pointer",border:`1px solid ${selectedSlot===i?"#4fc3f7":"transparent"}`,transition:"all .15s"}}>
                  <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:pl?6:0}}>
                    <span style={{display:"inline-block",padding:"2px 7px",borderRadius:8,fontSize:9,fontWeight:700,background:posColor(pos),color:"#fff"}}>{pos}</span>
                    <span style={{fontWeight:700,fontSize:12,color:pl?"#e8eaf6":"#546e7a",flex:1}}>{pl?.name||"— Empty"}</span>
                    {pl&&<span style={{fontSize:10,color:"#4fc3f7",fontWeight:700}}>{cur}</span>}
                  </div>
                  {pl&&(
                    <div style={{display:"flex",flexWrap:"wrap",gap:4}}>
                      {roles.map(role=>(
                        <button key={role.key} onClick={e=>{e.stopPropagation();setPlayerRoles(r=>({...r,[i]:role.name}));}}
                          style={{padding:"2px 7px",border:"none",borderRadius:4,background:cur===role.name?"linear-gradient(135deg,#1565c0,#0d47a1)":"rgba(255,255,255,.05)",color:cur===role.name?"#fff":"#90a4ae",fontFamily:"'Barlow Condensed',sans-serif",fontWeight:700,fontSize:9,cursor:"pointer",transition:"all .15s",border:cur===role.name?"none":"1px solid rgba(255,255,255,.07)"}}>
                          {role.name}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Role detail panel */}
          <div>
            {selectedSlot!==null&&lineup[selectedSlot]?(()=>{
              const pos=formPositions[selectedSlot];
              const pl=players.find(p=>p.id===lineup[selectedSlot]);
              const roles=PLAYER_ROLES[pos]||[];
              const curName=playerRoles[selectedSlot]||roles[0]?.name;
              const roleData=roles.find(r=>r.name===curName)||roles[0];
              const fam=pl?roleFamiliarity(pl.id,pos):0;
              return pl&&roleData?(
                <div>
                  <div className="card" style={{marginBottom:12}}>
                    <div style={{display:"flex",gap:12,alignItems:"flex-start",marginBottom:12}}>
                      <div style={{width:48,height:48,borderRadius:"50%",background:`linear-gradient(135deg,${posColor(pos)},${posColor(pos)}88)`,display:"flex",alignItems:"center",justifyContent:"center",fontWeight:900,fontSize:18,color:"#fff",flexShrink:0}}>{pl.overall}</div>
                      <div>
                        <div style={{fontWeight:900,fontSize:16,color:"#e8eaf6"}}>{pl.name}</div>
                        <div style={{fontSize:11,color:"#546e7a"}}>{pos} — <span style={{color:"#4fc3f7",fontWeight:700}}>{curName}</span></div>
                        <div style={{fontSize:10,color:"#546e7a"}}>{pl.nationality} · {pl.age}y</div>
                      </div>
                    </div>
                    <div style={{background:"#0b1424",borderRadius:6,padding:10,marginBottom:12,borderLeft:"3px solid #4fc3f7"}}>
                      <div style={{fontSize:9,color:"#4fc3f7",letterSpacing:1,marginBottom:4,textTransform:"uppercase"}}>Role Description</div>
                      <div style={{fontSize:11,color:"#cdd7e0",lineHeight:1.7}}>{roleData.desc}</div>
                    </div>
                    <div style={{fontSize:9,color:"#546e7a",letterSpacing:.8,marginBottom:8,textTransform:"uppercase"}}>Key Attributes</div>
                    <div style={{marginBottom:12}}>
                      {roleData.attrs.map(attr=>(
                        <AttrBar key={attr} label={attr} val={pl[attr]||0}/>
                      ))}
                    </div>
                    <div style={{fontSize:9,color:"#546e7a",letterSpacing:.8,marginBottom:6,textTransform:"uppercase"}}>Role Familiarity</div>
                    <div style={{background:"#0b1424",borderRadius:6,height:12,overflow:"hidden",marginBottom:4}}>
                      <div style={{height:12,borderRadius:6,width:`${fam}%`,background:`linear-gradient(90deg,${famColor(fam)},${famColor(fam)}aa)`,transition:"width .8s",display:"flex",alignItems:"center",paddingLeft:6}}>
                        <span style={{fontSize:8,color:"#fff",fontWeight:700,whiteSpace:"nowrap"}}>{fam >= 30 ? fam+"%" : ""}</span>
                      </div>
                    </div>
                    <div style={{fontSize:10,color:famColor(fam)}}>{fam}% familiar — {fam>=90?"Natural position":fam>=60?"Adjacent position":"Unfamiliar position"}</div>
                  </div>
                  {/* All attributes overview */}
                  <div className="card">
                    <div style={{fontSize:9,color:"#546e7a",letterSpacing:.8,marginBottom:8,textTransform:"uppercase"}}>Full Attribute Overview</div>
                    <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:4}}>
                      {["pace","shooting","passing","dribbling","defending","physical"].map(attr=>(
                        <div key={attr} style={{background:"#0b1424",borderRadius:4,padding:"5px 8px",border:`1px solid ${roleData.attrs.includes(attr)?"rgba(79,195,247,.3)":"transparent"}`}}>
                          <div style={{fontSize:8,color:roleData.attrs.includes(attr)?"#4fc3f7":"#546e7a",textTransform:"capitalize",letterSpacing:.4,marginBottom:2}}>{attr}{roleData.attrs.includes(attr)?" ★":""}</div>
                          <div style={{fontSize:17,fontWeight:900,color:statColor(pl[attr]||0)}}>{pl[attr]||0}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              ):null;
            })():
            <div className="card" style={{textAlign:"center",padding:48,color:"#546e7a"}}>
              <div style={{fontSize:40,marginBottom:8}}>🎭</div>
              <div style={{fontSize:12,fontWeight:700}}>Select a slot to assign roles</div>
              <div style={{fontSize:10,marginTop:4}}>Click any player slot on the left</div>
            </div>}
          </div>
        </div>
      )}

      {/* ━━━━━━━━━━━━━━━ PLAYER INSTRUCTIONS ━━━━━━━━━━━━━━━ */}
      {sub==="instructions" && (
        <div style={{display:"grid",gridTemplateColumns:"190px 1fr",gap:16}}>
          {/* Player list */}
          <div className="card" style={{padding:8}}>
            <div style={{fontSize:9,color:"#546e7a",letterSpacing:.8,marginBottom:8,textTransform:"uppercase"}}>Select Player</div>
            {formPositions.map((pos,i)=>{
              const pid=lineup[i]; const pl=pid?players.find(p=>p.id===pid):null;
              const hasCustom=pl&&Object.keys((playerInstructions[pl.id]||{})).some(k=>(playerInstructions[pl.id][k])!==undefined&&(playerInstructions[pl.id][k])!=="Default");
              return (
                <div key={i} onClick={()=>pl&&setSelectedSlot(i)} style={{padding:"5px 7px",borderRadius:5,marginBottom:3,cursor:pl?"pointer":"default",background:selectedSlot===i?"#0d2040":"transparent",border:`1px solid ${selectedSlot===i?"#4fc3f7":"transparent"}`,transition:"all .12s"}}>
                  <div style={{display:"flex",gap:5,alignItems:"center"}}>
                    <span style={{display:"inline-block",padding:"1px 5px",borderRadius:5,fontSize:8,fontWeight:700,background:posColor(pos),color:"#fff"}}>{pos}</span>
                    <span style={{fontSize:11,color:pl?"#e8eaf6":"#546e7a",fontWeight:pl?700:400,flex:1,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{pl?.name.split(" ").pop()||"Empty"}</span>
                    {hasCustom&&<span style={{fontSize:8,color:"#4fc3f7",fontWeight:700}}>●</span>}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Instructions panel */}
          {selectedSlot!==null&&lineup[selectedSlot]?(()=>{
            const pl=players.find(p=>p.id===lineup[selectedSlot]);
            const pi=playerInstructions[pl?.id]||{};
            function setPi(key,val){setPlayerInstructions(p=>({...p,[pl.id]:{...(p[pl.id]||{}),[key]:val}}));}
            return pl?(
              <div className="card">
                <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:16}}>
                  <div style={{width:40,height:40,borderRadius:"50%",background:`linear-gradient(135deg,${posColor(formPositions[selectedSlot])},${posColor(formPositions[selectedSlot])}88)`,display:"flex",alignItems:"center",justifyContent:"center",fontWeight:900,fontSize:14,color:"#fff"}}>{pl.overall}</div>
                  <div>
                    <div style={{fontWeight:900,fontSize:15,color:"#e8eaf6"}}>{pl.name}</div>
                    <div style={{color:"#546e7a",fontSize:10}}>{formPositions[selectedSlot]} · {playerRoles[selectedSlot]||"Standard Role"}</div>
                  </div>
                  <button onClick={()=>setPlayerInstructions(p=>({...p,[pl.id]:{}}))} style={{marginLeft:"auto",padding:"4px 10px",border:"1px solid rgba(255,255,255,.1)",borderRadius:5,background:"transparent",color:"#546e7a",fontFamily:"'Barlow Condensed',sans-serif",fontSize:9,cursor:"pointer"}}>Reset All</button>
                </div>
                <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10}}>
                  {Object.entries(PLAYER_INSTR_OPTS).map(([key,{label,icon,opts}])=>{
                    const cur=pi[key]||opts[Math.floor(opts.length/2)];
                    return (
                      <div key={key} style={{background:"#0b1424",borderRadius:6,padding:8}}>
                        <div style={{fontSize:9,color:"#546e7a",letterSpacing:.5,marginBottom:5,textTransform:"uppercase"}}>{icon} {label}</div>
                        <div style={{display:"flex",borderRadius:5,overflow:"hidden",border:"1px solid #1e2d4a"}}>
                          {opts.map(o=>(
                            <button key={o} onClick={()=>setPi(key,o)} style={{flex:1,padding:"5px 2px",border:"none",borderRight:"1px solid #1e2d4a",background:cur===o?o===opts[0]?"#c62828":o===opts[opts.length-1]?"#1565c0":"#2e7d32":"#0b1424",color:cur===o?"#fff":"#546e7a",fontFamily:"'Barlow Condensed',sans-serif",fontWeight:700,fontSize:8,cursor:"pointer",transition:"all .12s",lineHeight:1.3}}>
                              {o}
                            </button>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ):null;
          })():
          <div className="card" style={{textAlign:"center",padding:60,color:"#546e7a"}}>
            <div style={{fontSize:40,marginBottom:8}}>📋</div>
            <div style={{fontSize:12,fontWeight:700}}>Select a player on the left</div>
            <div style={{fontSize:10,marginTop:4}}>to set individual instructions</div>
          </div>}
        </div>
      )}

      {/* ━━━━━━━━━━━━━━━ ATTACKING ━━━━━━━━━━━━━━━ */}
      {sub==="attacking" && (
        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:16}}>
          <div className="card">
            <div style={{fontSize:11,fontWeight:700,color:"#ef5350",letterSpacing:1,marginBottom:12}}>⚔️ ATTACKING STYLE</div>
            <TriBtn label="Passing Style" opts={["Short","Mixed","Direct"]} value={teamInstructions.passingStyle} onChange={v=>setTI("passingStyle",v)}/>
            <TriBtn label="Tempo" opts={["Slow","Normal","High"]} value={teamInstructions.tempo} onChange={v=>setTI("tempo",v)}/>
            <TriBtn label="Attacking Width" opts={["Narrow","Normal","Wide"]} value={teamInstructions.width} onChange={v=>setTI("width",v)}/>
            <TriBtn label="Creative Freedom" opts={["Rigid","Normal","Expressive"]} value={teamInstructions.creativeF} onChange={v=>setTI("creativeF",v)}/>
            <TriBtn label="Crossing Style" opts={["Early","Mixed","Whipped"]} value={teamInstructions.crossingStyle} onChange={v=>setTI("crossingStyle",v)}/>
            <TriBtn label="Through Balls" opts={["Rarely","Normal","Often"]} value={teamInstructions.throughBalls} onChange={v=>setTI("throughBalls",v)}/>
          </div>
          <div className="card">
            <div style={{fontSize:11,fontWeight:700,color:"#ef5350",letterSpacing:1,marginBottom:12}}>ATTACKING TOGGLES</div>
            <Toggle label="Work Ball Into Box" value={!!teamInstructions.workBallIntoBox} onChange={v=>setTI("workBallIntoBox",v)} color="#e65100"/>
            <Toggle label="Shoot On Sight" value={!!teamInstructions.shootOnSight} onChange={v=>setTI("shootOnSight",v)} color="#e65100"/>
            <Toggle label="Overlap Left" value={!!teamInstructions.overlapLeft} onChange={v=>setTI("overlapLeft",v)} color="#1976d2"/>
            <Toggle label="Overlap Right" value={!!teamInstructions.overlapRight} onChange={v=>setTI("overlapRight",v)} color="#1976d2"/>
            <Toggle label="Underlap Left" value={!!teamInstructions.underlapLeft} onChange={v=>setTI("underlapLeft",v)} color="#7b1fa2"/>
            <Toggle label="Underlap Right" value={!!teamInstructions.underlapRight} onChange={v=>setTI("underlapRight",v)} color="#7b1fa2"/>
            <div style={{marginTop:14,padding:"10px 12px",background:"#0b1424",borderRadius:6,borderLeft:"3px solid #e65100"}}>
              <div style={{fontSize:9,color:"#e65100",letterSpacing:.8,marginBottom:5,textTransform:"uppercase"}}>Style Summary</div>
              <div style={{fontSize:10,color:"#cdd7e0",lineHeight:1.8}}>
                <span style={{color:"#fff",fontWeight:700}}>{tactic}</span> ·  {teamInstructions.passingStyle} pass ·  {teamInstructions.tempo} tempo ·  {teamInstructions.width} shape
                {teamInstructions.workBallIntoBox?" · 📦 Work into box":""}
                {teamInstructions.shootOnSight?" · 🔥 Shoot on sight":""}
                {teamInstructions.overlapLeft?" · ↙ Overlap L":""}
                {teamInstructions.overlapRight?" · ↘ Overlap R":""}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ━━━━━━━━━━━━━━━ DEFENDING ━━━━━━━━━━━━━━━ */}
      {sub==="defending" && (
        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:16}}>
          <div className="card">
            <div style={{fontSize:11,fontWeight:700,color:"#42a5f5",letterSpacing:1,marginBottom:12}}>🛡 DEFENSIVE SHAPE</div>
            <TriBtn label="Defensive Line Height" opts={["Deep","Standard","High"]} value={teamInstructions.defLine} onChange={v=>setTI("defLine",v)}/>
            <TriBtn label="Line of Engagement" opts={["Low","Mid","High"]} value={teamInstructions.lineOfEngagement} onChange={v=>setTI("lineOfEngagement",v)}/>
            <TriBtn label="Pressing Intensity" opts={["Low","Medium","High"]} value={teamInstructions.pressingInt} onChange={v=>setTI("pressingInt",v)}/>
            <TriBtn label="Tackling Intensity" opts={["Easy","Normal","Hard"]} value={teamInstructions.tacklingInt} onChange={v=>setTI("tacklingInt",v)}/>
            <TriBtn label="Marking System" opts={["Zonal","Mixed","Man Mark"]} value={teamInstructions.markingSystem} onChange={v=>setTI("markingSystem",v)}/>
            <Toggle label="Offside Trap" value={!!teamInstructions.offsideTrap} onChange={v=>setTI("offsideTrap",v)} color="#f57f17"/>
          </div>
          <div className="card">
            <div style={{fontSize:11,fontWeight:700,color:"#42a5f5",letterSpacing:1,marginBottom:12}}>LINE VISUALIZER</div>
            <div style={{position:"relative",height:180,background:"#0b1424",borderRadius:6,overflow:"hidden",marginBottom:12}}>
              <svg viewBox="0 0 100 120" style={{width:"100%",height:"100%"}}>
                <rect width="100" height="120" fill="#0a1a0c"/>
                {[0,1,2,3,4,5,6].map(i=><rect key={i} x="0" y={i*20} width="100" height="20" fill={i%2===0?"rgba(255,255,255,.02)":"transparent"}/>)}
                <rect x="3" y="3" width="94" height="114" fill="none" stroke="rgba(255,255,255,.1)" strokeWidth=".5"/>
                <line x1="3" y1="60" x2="97" y2="60" stroke="rgba(255,255,255,.1)" strokeWidth=".4"/>
                {/* Defensive line */}
                {(()=>{
                  const y=teamInstructions.defLine==="Deep"?90:teamInstructions.defLine==="High"?40:70;
                  return <line x1="5" y1={y} x2="95" y2={y} stroke="#4fc3f7" strokeWidth="1.5" strokeDasharray="4,2"/>;
                })()}
                {/* Line of engagement */}
                {(()=>{
                  const y=teamInstructions.lineOfEngagement==="Low"?75:teamInstructions.lineOfEngagement==="High"?25:50;
                  return <line x1="5" y1={y} x2="95" y2={y} stroke="#ef5350" strokeWidth="1" strokeDasharray="3,2" opacity=".6"/>;
                })()}
                {/* Defenders */}
                {[20,40,60,80].map((x,i)=>{
                  const y=teamInstructions.defLine==="Deep"?90:teamInstructions.defLine==="High"?40:70;
                  return <circle key={i} cx={x} cy={y-4} r="4" fill="#1976d2" stroke="rgba(255,255,255,.3)" strokeWidth=".8"/>;
                })}
              </svg>
              <div style={{position:"absolute",bottom:6,right:6,fontSize:8,color:"rgba(79,195,247,.7)"}}>— Def Line</div>
              <div style={{position:"absolute",bottom:16,right:6,fontSize:8,color:"rgba(239,83,80,.7)"}}>— Engagement</div>
            </div>
            <div style={{padding:"10px 12px",background:"#0b1424",borderRadius:6,borderLeft:"3px solid #1976d2"}}>
              <div style={{fontSize:9,color:"#1976d2",letterSpacing:.8,marginBottom:5,textTransform:"uppercase"}}>Defensive Summary</div>
              <div style={{fontSize:10,color:"#cdd7e0",lineHeight:1.8}}>
                {teamInstructions.defLine} line · {teamInstructions.lineOfEngagement} engagement · {teamInstructions.pressingInt} press · {teamInstructions.markingSystem}
                {teamInstructions.offsideTrap?" · 🏳 Offside trap":""}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ━━━━━━━━━━━━━━━ TRANSITION ━━━━━━━━━━━━━━━ */}
      {sub==="transition" && (
        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:16}}>
          <div className="card">
            <div style={{fontSize:11,fontWeight:700,color:"#ffca28",letterSpacing:1,marginBottom:12}}>⚡ LOSING POSSESSION</div>
            <div style={{fontSize:9,color:"#546e7a",marginBottom:10}}>What to do immediately after losing the ball</div>
            <Toggle label="Counter-Press — win ball back immediately" value={!!teamInstructions.counterPress} onChange={v=>{setTI("counterPress",v);if(v){setTI("regroup",false);setTI("holdShape",false);}}} color="#ef5350"/>
            <Toggle label="Regroup — fall back into defensive shape" value={!!teamInstructions.regroup} onChange={v=>{setTI("regroup",v);if(v){setTI("counterPress",false);}}} color="#1976d2"/>
            <Toggle label="Hold Shape — maintain attacking positions" value={!!teamInstructions.holdShape} onChange={v=>{setTI("holdShape",v);if(v){setTI("counterPress",false);}}} color="#7b1fa2"/>
          </div>
          <div className="card">
            <div style={{fontSize:11,fontWeight:700,color:"#66bb6a",letterSpacing:1,marginBottom:12}}>⚡ WINNING POSSESSION</div>
            <div style={{fontSize:9,color:"#546e7a",marginBottom:10}}>How to transition when winning the ball back</div>
            <Toggle label="Counter Attack — exploit space immediately" value={!!teamInstructions.counterAttack} onChange={v=>setTI("counterAttack",v)} color="#ef5350"/>
            <Toggle label="Fast Distribution — get ball forward quickly" value={!!teamInstructions.fastDistribution} onChange={v=>{setTI("fastDistribution",v);if(v)setTI("slowDown",false);}} color="#66bb6a"/>
            <Toggle label="Slow Down Play — keep possession & reset" value={!!teamInstructions.slowDown} onChange={v=>{setTI("slowDown",v);if(v)setTI("fastDistribution",false);}} color="#1976d2"/>
          </div>
        </div>
      )}

      {/* ━━━━━━━━━━━━━━━ PRESSING ━━━━━━━━━━━━━━━ */}
      {sub==="pressing" && (
        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:16}}>
          <div className="card">
            <div style={{fontSize:11,fontWeight:700,color:"#ef5350",letterSpacing:1,marginBottom:12}}>🔥 PRESSING SYSTEM</div>
            <TriBtn label="Pressing Intensity" opts={["Low","Medium","High"]} value={teamInstructions.pressingInt} onChange={v=>setTI("pressingInt",v)}/>
            <TriBtn label="Trigger Press" opts={["GK Pass","Short Pass","Any Pass"]} value={teamInstructions.pressingTrigger||"Short Pass"} onChange={v=>setTI("pressingTrigger",v)}/>
            <TriBtn label="Press Trap" opts={["None","Force Wide","Force Central"]} value={teamInstructions.pressTrap||"None"} onChange={v=>setTI("pressTrap",v)}/>
            <div style={{marginTop:10,fontSize:10,color:"#546e7a",letterSpacing:.8,marginBottom:8,textTransform:"uppercase"}}>Press Specific Positions</div>
            {["Goalkeeper","Centre-Backs","Full-Backs","Defensive Mids","Centre-Mids"].map(target=>{
              const k="press_"+target.replace(/[- ]/g,"_");
              return <Toggle key={target} label={"Press "+target} value={!!teamInstructions[k]} onChange={v=>setTI(k,v)} color="#ef5350" small/>;
            })}
          </div>
          <div className="card">
            <div style={{fontSize:11,fontWeight:700,color:"#ef5350",letterSpacing:1,marginBottom:10}}>🗺 PRESSING HEATMAP</div>
            <div style={{position:"relative",height:220,borderRadius:6,overflow:"hidden",marginBottom:12}}>
              <svg viewBox="0 0 100 140" style={{width:"100%",height:"100%"}}>
                <rect width="100" height="140" fill="#0a1a0c"/>
                {[0,1,2,3,4,5,6,7,8].map(i=><rect key={i} x="0" y={i*16} width="100" height="16" fill={i%2===0?"rgba(255,255,255,.02)":"transparent"}/>)}
                <rect x="2" y="2" width="96" height="136" fill="none" stroke="rgba(255,255,255,.1)" strokeWidth=".5"/>
                <line x1="2" y1="70" x2="98" y2="70" stroke="rgba(255,255,255,.1)" strokeWidth=".4"/>
                {/* Zones based on intensity */}
                {(()=>{
                  const hi=teamInstructions.pressingInt;
                  const zones=[
                    {y:2, h:35, label:"High Zone", op:hi==="High"?.55:hi==="Medium"?.25:.08},
                    {y:37, h:35, label:"Mid Zone",  op:hi==="High"?.35:hi==="Medium"?.55:.2},
                    {y:72, h:35, label:"Low Zone",  op:hi==="High"?.1:hi==="Medium"?.2:.5},
                    {y:107, h:31, label:"Own Half", op:.05},
                  ];
                  return zones.map(z=>(
                    <g key={z.y}>
                      <rect x="2" y={z.y} width="96" height={z.h} fill={`rgba(239,83,80,${z.op})`}/>
                      <text x="50" y={z.y+z.h/2+3} textAnchor="middle" fill={`rgba(255,255,255,${Math.min(z.op*2.5,.7)})`} fontSize="6" fontWeight="700">{z.label}</text>
                    </g>
                  ));
                })()}
                {/* Press trap overlay */}
                {teamInstructions.pressTrap==="Force Wide"&&<>
                  <rect x="2" y="2" width="25" height="136" fill="rgba(255,213,79,.08)" stroke="#ffd54f" strokeWidth=".4" strokeDasharray="2,1"/>
                  <rect x="73" y="2" width="25" height="136" fill="rgba(255,213,79,.08)" stroke="#ffd54f" strokeWidth=".4" strokeDasharray="2,1"/>
                </>}
                {teamInstructions.pressTrap==="Force Central"&&
                  <rect x="33" y="2" width="34" height="136" fill="rgba(255,213,79,.08)" stroke="#ffd54f" strokeWidth=".4" strokeDasharray="2,1"/>}
              </svg>
              <div style={{position:"absolute",top:6,right:8,fontSize:8,color:"rgba(239,83,80,.7)",fontWeight:700}}>{teamInstructions.pressingInt} Press</div>
              {teamInstructions.pressTrap!=="None"&&teamInstructions.pressTrap&&<div style={{position:"absolute",bottom:6,right:8,fontSize:8,color:"rgba(255,213,79,.8)",fontWeight:700}}>Trap: {teamInstructions.pressTrap}</div>}
            </div>
            <div style={{fontSize:9,color:"#546e7a",marginTop:4}}>Darker red = higher pressing intensity in that zone</div>
          </div>
        </div>
      )}

      {/* ━━━━━━━━━━━━━━━ BUILD-UP ━━━━━━━━━━━━━━━ */}
      {sub==="buildup" && (
        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:16}}>
          <div className="card">
            <div style={{fontSize:11,fontWeight:700,color:"#66bb6a",letterSpacing:1,marginBottom:12}}>🏗 BUILD-UP CONTROLS</div>
            <Toggle label="Play Out Of Defense" value={!!teamInstructions.playOutOfDefense} onChange={v=>setTI("playOutOfDefense",v)} color="#4caf50"/>
            <Toggle label="Long Ball Distribution" value={!!teamInstructions.longBallDist} onChange={v=>setTI("longBallDist",v)} color="#e65100"/>
            <Toggle label="Build Through Midfield" value={!!teamInstructions.buildThroughMid} onChange={v=>setTI("buildThroughMid",v)} color="#4fc3f7"/>
            <div style={{marginTop:10}}>
              <TriBtn label="Focus Play Channel" opts={["Left","Center","Right"]} value={teamInstructions.focusPlay||"Center"} onChange={v=>setTI("focusPlay",v)}/>
            </div>
            {/* Target player */}
            <div style={{marginTop:10}}>
              <div style={{fontSize:9,color:"#546e7a",letterSpacing:.8,marginBottom:6,textTransform:"uppercase"}}>Target Player (build through)</div>
              <select value={teamInstructions.targetPlayerId||""} onChange={e=>setTI("targetPlayerId",e.target.value?parseInt(e.target.value):null)} style={{width:"100%",padding:"6px 8px",background:"#0b1424",border:"1px solid #1e2d4a",borderRadius:5,color:"#e8eaf6",fontSize:11,fontFamily:"'Barlow Condensed',sans-serif"}}>
                <option value="">— None (auto) —</option>
                {myPlayers.sort((a,b)=>b.overall-a.overall).map(p=><option key={p.id} value={p.id}>{p.name} ({p.position})</option>)}
              </select>
              {teamInstructions.targetPlayerId&&(()=>{
                const tp=players.find(p=>p.id===teamInstructions.targetPlayerId);
                return tp?<div style={{marginTop:6,padding:"5px 8px",background:"#0b1424",borderRadius:5,fontSize:10,color:"#4fc3f7"}}>Building through: <strong>{tp.name}</strong> ({tp.position})</div>:null;
              })()}
            </div>
          </div>
          <div className="card">
            <div style={{fontSize:11,fontWeight:700,color:"#66bb6a",letterSpacing:1,marginBottom:10}}>PASSING LANE OVERLAY</div>
            <div style={{position:"relative",height:220,background:"#0b1424",borderRadius:6,overflow:"hidden",marginBottom:10}}>
              <svg viewBox="0 0 100 140" style={{width:"100%",height:"100%"}}>
                <rect width="100" height="140" fill="#0a1a0c"/>
                {[0,1,2,3,4,5,6,7,8].map(i=><rect key={i} x="0" y={i*16} width="100" height="16" fill={i%2===0?"rgba(255,255,255,.02)":"transparent"}/>)}
                <rect x="2" y="2" width="96" height="136" fill="none" stroke="rgba(255,255,255,.1)" strokeWidth=".5"/>
                <line x1="2" y1="70" x2="98" y2="70" stroke="rgba(255,255,255,.1)" strokeWidth=".4"/>
                {/* Passing lane overlays */}
                {teamInstructions.buildThroughMid&&<ellipse cx="50" cy="90" rx="20" ry="15" fill="rgba(79,195,247,.08)" stroke="#4fc3f7" strokeWidth=".5" strokeDasharray="3,2"/>}
                {teamInstructions.focusPlay==="Left"&&<rect x="2" y="20" width="28" height="100" fill="rgba(76,175,80,.07)" stroke="#4caf50" strokeWidth=".4" strokeDasharray="2,1"/>}
                {teamInstructions.focusPlay==="Right"&&<rect x="70" y="20" width="28" height="100" fill="rgba(76,175,80,.07)" stroke="#4caf50" strokeWidth=".4" strokeDasharray="2,1"/>}
                {teamInstructions.focusPlay==="Center"&&<rect x="30" y="20" width="40" height="100" fill="rgba(76,175,80,.07)" stroke="#4caf50" strokeWidth=".4" strokeDasharray="2,1"/>}
                {teamInstructions.longBallDist&&(
                  <>
                    <line x1="30" y1="120" x2="15" y2="30" stroke="rgba(255,87,34,.4)" strokeWidth=".8" strokeDasharray="3,2"/>
                    <line x1="50" y1="120" x2="50" y2="25" stroke="rgba(255,87,34,.4)" strokeWidth=".8" strokeDasharray="3,2"/>
                    <line x1="70" y1="120" x2="85" y2="30" stroke="rgba(255,87,34,.4)" strokeWidth=".8" strokeDasharray="3,2"/>
                  </>
                )}
                {/* Player dots — GK + CB layer + mid layer */}
                {[[50,128],[22,110],[50,112],[78,110],[25,88],[50,88],[75,88],[50,60],[25,45],[75,45],[50,28]].slice(0,formPositions.length).map(([x,y],i)=>{
                  const pid=lineup[i]; const pl=pid?players.find(p=>p.id===pid):null;
                  const pos=formPositions[i]||"";
                  return <circle key={i} cx={x} cy={y} r="4" fill={pl?posColor(pos):"#1e2d4a"} stroke="rgba(255,255,255,.3)" strokeWidth=".8"/>;
                })}
              </svg>
            </div>
            <div style={{fontSize:9,color:"#546e7a",lineHeight:1.6}}>
              {teamInstructions.focusPlay} channel · {teamInstructions.playOutOfDefense?"Play from back":"Direct"}
              {teamInstructions.longBallDist?" · Long balls":""}
              {teamInstructions.buildThroughMid?" · Via midfield":""}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}



function LobbyScreen({ name, setName, onCreate, onJoin, error, loading }) {
  const [joinCode, setJoinCode] = useState("");
  const [mode, setMode] = useState("");
  return (
    <div style={{fontFamily:"'Barlow Condensed',sans-serif",background:"#050a14",minHeight:"100vh",display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",gap:24,padding:20}}>
      <link href="https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@300;400;600;700;900&display=swap" rel="stylesheet"/>
      <style>{`
        @keyframes floatBall{0%,100%{transform:translateY(0)}50%{transform:translateY(-14px)}}
        .lb{border:none;padding:13px 32px;border-radius:8px;font-family:'Barlow Condensed',sans-serif;font-weight:900;font-size:14px;letter-spacing:2px;text-transform:uppercase;cursor:pointer;transition:all .2s;width:100%}
        .lb-in{background:#0d1b2e;color:#e8eaf6;border:1px solid #1e3a5f;border-radius:8px;padding:12px 16px;font-family:'Barlow Condensed',sans-serif;font-size:16px;outline:none;width:100%;box-sizing:border-box;text-align:center}
        .lb-in:focus{border-color:#4fc3f7}
      `}</style>
      <div style={{fontSize:72,animation:"floatBall 3s ease-in-out infinite"}}>⚽</div>
      <div style={{textAlign:"center"}}>
        <div style={{fontSize:52,fontWeight:900,letterSpacing:4,background:"linear-gradient(135deg,#4fc3f7,#1565c0)",WebkitBackgroundClip:"text",WebkitTextFillColor:"transparent"}}>FOOTBALL</div>
        <div style={{fontSize:18,fontWeight:300,letterSpacing:10,color:"#4fc3f7"}}>MANAGER</div>
        <div style={{fontSize:10,letterSpacing:4,color:"#1e3a5f",marginTop:2}}>MULTIPLAYER EDITION</div>
      </div>
      <div style={{background:"#0d1b2e",border:"1px solid #1e3a5f",borderRadius:12,padding:28,width:"100%",maxWidth:380,display:"flex",flexDirection:"column",gap:12}}>
        <div>
          <div style={{fontSize:10,color:"#546e7a",letterSpacing:2,marginBottom:6,textAlign:"center"}}>YOUR NAME</div>
          <input className="lb-in" placeholder="Manager name..." value={name} onChange={e=>setName(e.target.value)} onKeyDown={e=>e.key==="Enter"&&!mode&&onCreate()} />
        </div>
        {!mode && <>
          <button className="lb" style={{background:"linear-gradient(135deg,#1565c0,#0d47a1)",color:"#fff"}} onClick={()=>setMode("create")}>🏟 HOST A GAME</button>
          <button className="lb" style={{background:"linear-gradient(135deg,#1b5e20,#2e7d32)",color:"#fff"}} onClick={()=>setMode("join")}>🚪 JOIN FRIEND'S GAME</button>
          <button className="lb" style={{background:"rgba(255,255,255,.06)",color:"#90caf9",border:"1px solid rgba(255,255,255,.1)"}} onClick={onCreate}>⚡ SOLO PLAY</button>
        </>}
        {mode==="create" && <>
          <div style={{background:"rgba(79,195,247,.08)",border:"1px solid rgba(79,195,247,.2)",borderRadius:8,padding:"10px 12px",fontSize:11,color:"#90caf9",lineHeight:1.6}}>
            1. Click <strong style={{color:"#4fc3f7"}}>CREATE GAME</strong> below<br/>
            2. A <strong style={{color:"#4fc3f7"}}>Room Code</strong> will appear — tap it to copy<br/>
            3. Send it to your friends. They paste it on the Join screen.
          </div>
          <button className="lb" style={{background:"linear-gradient(135deg,#1565c0,#0d47a1)",color:"#fff"}} onClick={onCreate} disabled={loading}>{loading?"Creating room…":"🏟 CREATE GAME"}</button>
          <button className="lb" style={{background:"rgba(255,255,255,.06)",color:"#90caf9",border:"1px solid rgba(255,255,255,.1)"}} onClick={()=>setMode("")}>← BACK</button>
        </>}
        {mode==="join" && <>
          <div style={{fontSize:11,color:"#546e7a",textAlign:"center",marginBottom:2}}>Paste the room code your host sent you</div>
          <input className="lb-in" placeholder="ENTER CODE" value={joinCode} onChange={e=>setJoinCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g,""))} maxLength={6} style={{letterSpacing:8,fontSize:28,fontWeight:900,textAlign:"center"}} onKeyDown={e=>e.key==="Enter"&&onJoin(joinCode)} />
          <button className="lb" style={{background:"linear-gradient(135deg,#1b5e20,#2e7d32)",color:"#fff"}} onClick={()=>onJoin(joinCode)} disabled={loading||!joinCode.trim()}>{loading?"Joining…":"🚪 JOIN GAME"}</button>
          <button className="lb" style={{background:"rgba(255,255,255,.06)",color:"#90caf9",border:"1px solid rgba(255,255,255,.1)"}} onClick={()=>setMode("")}>← BACK</button>
        </>}
        {error && <div style={{color:"#ef5350",textAlign:"center",fontWeight:700,fontSize:13}}>{error}</div>}
      </div>
      <div style={{display:"flex",gap:20,fontSize:10,color:"#1e3a5f",letterSpacing:1}}>
        <span>⚽ 130+ TEAMS</span><span>👤 270+ REAL PLAYERS</span><span>🌐 CROSS-DEVICE</span>
      </div>
    </div>
  );
}

// ─── Team Pick (live lobby) ──────────────────────────────────
function TeamPick({ roomCode, myPid, isHost, onStart }) {
  const [room, setRoom]           = useState(null);
  const [picked, setPicked]       = useState(null);
  const [confirmed, setConfirmed] = useState(false);
  const [league, setLeague]       = useState("Premier League");
  const [starting, setStarting]   = useState(false);
  const pollRef = useRef(null);

  useEffect(() => {
    const poll = async () => {
      const r = await sGet("room:"+roomCode);
      if (!r) return;
      const mi = r.players.findIndex(p=>p.pid===myPid);
      if (mi>=0) { r.players[mi].seen = Date.now(); await sSet("room:"+roomCode, r); }
      setRoom(r);
      if (r.started) onStart();
    };
    poll();
    pollRef.current = setInterval(poll, 2500);
    return () => clearInterval(pollRef.current);
  }, [roomCode, myPid]);

  const takenIds = (room?.players||[]).filter(p=>p.pid!==myPid&&p.teamId).map(p=>p.teamId);
  const leagues  = [...new Set(REAL_TEAMS.map(t=>t.league))];

  async function confirmTeam() {
    if (!picked || confirmed) return;
    setStarting(true);
    const r = await sGet("room:"+roomCode);
    if (!r) { setStarting(false); return; }
    const mi = r.players.findIndex(p=>p.pid===myPid);
    if (mi>=0) { r.players[mi].teamId = picked.id; r.players[mi].ready = true; }
    // Solo play or host with only themselves: auto-start immediately
    const onlinePlayers = r.players.filter(p => Date.now() - p.seen < 15000);
    if (isHost && onlinePlayers.length <= 1) {
      r.world = createWorldState();
      r.started = true;
      await sSet("room:"+roomCode, r);
      setStarting(false);
      return;
    }
    await sSet("room:"+roomCode, r);
    setConfirmed(true);
    setStarting(false);
  }

  async function startGame() {
    setStarting(true);
    const r = await sGet("room:"+roomCode);
    if (!r) { setStarting(false); return; }
    r.world = createWorldState();
    r.started = true;
    await sSet("room:"+roomCode, r);
    setStarting(false);
  }

  const online = (room?.players||[]).filter(p=>Date.now()-p.seen<12000);
  const allPicked = online.length>0 && online.every(p=>p.teamId);

  return (
    <div style={{fontFamily:"'Barlow Condensed',sans-serif",background:"#050a14",minHeight:"100vh",color:"#e8eaf6",padding:16}}>
      <link href="https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@400;700;900&display=swap" rel="stylesheet"/>
      <style>{`
        .tc{background:#0d1b2e;border:2px solid #1e2d4a;border-radius:10px;padding:12px;cursor:pointer;transition:all .15s;text-align:center}
        .tc:hover:not(.taken){border-color:#4fc3f7;transform:translateY(-2px)}
        .tc.sel{border-color:#4fc3f7;background:#0d2040;box-shadow:0 0 18px rgba(79,195,247,.15)}
        .tc.taken{opacity:.3;cursor:not-allowed}
        .pbtn{padding:8px 18px;border-radius:6px;border:none;cursor:pointer;font-family:'Barlow Condensed',sans-serif;font-weight:700;font-size:12px;letter-spacing:1px;text-transform:uppercase;transition:all .15s}
      `}</style>

      {/* Header */}
      <div style={{background:"#0d1b2e",border:"1px solid #1e2d4a",borderRadius:10,padding:"12px 16px",marginBottom:16,display:"flex",alignItems:"center",gap:20,flexWrap:"wrap"}}>
        <div>
          <div style={{fontSize:10,color:"#546e7a",letterSpacing:2,marginBottom:6}}>ROOM CODE — SHARE WITH FRIENDS</div>
          <div style={{fontSize:36,fontWeight:900,letterSpacing:10,color:"#4fc3f7"}}>{roomCode}</div>
        </div>
        <div style={{height:40,width:1,background:"#1e2d4a"}}/>
        <div style={{flex:1}}>
          <div style={{fontSize:10,color:"#546e7a",letterSpacing:1,marginBottom:6}}>PLAYERS ONLINE</div>
          <div style={{display:"flex",gap:8,flexWrap:"wrap"}}>
            {(room?.players||[]).map(p=>{
              const t = REAL_TEAMS.find(t=>t.id===p.teamId);
              const isOnline = Date.now()-p.seen < 12000;
              return (
                <div key={p.pid} style={{background:"#111827",borderRadius:6,padding:"4px 10px",fontSize:12,fontWeight:700,border:`1px solid ${p.pid===myPid?"#4fc3f7":"#1e2d4a"}`}}>
                  <span style={{color:isOnline?"#4caf50":"#546e7a",marginRight:4}}>●</span>
                  {p.name}{t?` → ${t.shortName}`:""}{p.ready?" ✓":""}
                </div>
              );
            })}
          </div>
        </div>
        {confirmed && (
          <div style={{display:"flex",alignItems:"center",gap:10}}>
            <div style={{color:"#4caf50",fontWeight:700,fontSize:13}}>✅ Locked in! Waiting for host…</div>
          </div>
        )}
        {isHost && confirmed && (
          <button className="pbtn" style={{background:"linear-gradient(135deg,#1565c0,#0d47a1)",color:"#fff",padding:"10px 24px",fontSize:13}} onClick={startGame} disabled={starting}>
            {starting ? "Starting…" : "▶ START GAME"}
          </button>
        )}
        {isHost && !confirmed && allPicked && online.length > 1 && (
          <div style={{fontSize:11,color:"#ffd54f"}}>⚠ Lock in your team to start</div>
        )}
      </div>

      {!confirmed && <>
        {/* League tabs */}
        <div style={{display:"flex",gap:6,marginBottom:14,flexWrap:"wrap"}}>
          {leagues.map(l=>(
            <button key={l} className="pbtn" style={{background:league===l?"linear-gradient(135deg,#1565c0,#0d47a1)":"rgba(255,255,255,.05)",color:league===l?"#fff":"#90caf9",border:league===l?"none":"1px solid rgba(255,255,255,.1)",fontSize:10,padding:"5px 12px"}} onClick={()=>setLeague(l)}>{l}</button>
          ))}
        </div>
        {/* Teams grid */}
        <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(130px,1fr))",gap:10,marginBottom:20}}>
          {REAL_TEAMS.filter(t=>t.league===league).map(t=>{
            const taken = takenIds.includes(t.id);
            return (
              <div key={t.id} className={`tc${picked?.id===t.id?" sel":""}${taken?" taken":""}`} onClick={()=>!taken&&setPicked(t)}>
                <div style={{fontSize:28}}>{t.badge}</div>
                <div style={{fontWeight:900,fontSize:13,marginTop:4}}>{t.name}</div>
                <div style={{fontSize:10,color:"#546e7a",marginBottom:6}}>{t.country}</div>
                <div style={{display:"flex",justifyContent:"space-between",fontSize:11}}>
                  <span style={{color:"#ffd54f",fontWeight:700}}>⭐{t.rating}</span>
                  <span style={{color:"#4caf50",fontWeight:700}}>€{t.budget}M</span>
                </div>
                {taken && <div style={{color:"#ef5350",fontSize:10,marginTop:4,fontWeight:700}}>TAKEN</div>}
              </div>
            );
          })}
        </div>
        {/* Sticky bottom confirm bar */}
        <div style={{position:"sticky",bottom:0,background:"#050a14",borderTop:"2px solid #1e2d4a",padding:"14px 0",marginTop:10}}>
          {!picked ? (
            <div style={{textAlign:"center",color:"#546e7a",fontSize:13,padding:10}}>👆 Select a team above to continue</div>
          ) : (
            <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",flexWrap:"wrap",gap:12,maxWidth:600,margin:"0 auto",padding:"0 16px"}}>
              <div style={{display:"flex",alignItems:"center",gap:10}}>
                <span style={{fontSize:32}}>{picked.badge}</span>
                <div>
                  <div style={{fontWeight:900,fontSize:16,color:"#4fc3f7"}}>{picked.name}</div>
                  <div style={{fontSize:11,color:"#90a4ae"}}>{picked.league} · ⭐{picked.rating} · €{picked.budget}M budget</div>
                </div>
              </div>
              <button className="pbtn" style={{background:"linear-gradient(135deg,#1b5e20,#2e7d32)",color:"#fff",padding:"14px 40px",fontSize:16,borderRadius:8,letterSpacing:1}} onClick={confirmTeam} disabled={starting}>
                {starting ? "⏳ Starting…" : isHost && online.length <= 1 ? "▶ KICK OFF!" : "✅ LOCK IN TEAM"}
              </button>
            </div>
          )}
        </div>
      </>}
    </div>
  );
}

// ─── Main Game ───────────────────────────────────────────────
function Game({ roomCode, myPid, isHost, managerName }) {
  const [world, setWorld]             = useState(null);
  const [room, setRoom]               = useState(null);
  const [myTeamId, setMyTeamId]       = useState(null);
  const [tab, setTab]                 = useState("squad");
  const [formation, setFormation]     = useState("4-3-3");
  const [tactic, setTactic]           = useState("Possession Play");
  const [lineup, setLineup]           = useState([]);
  const [training, setTraining]       = useState("Balanced");
  const [toasts, setToasts]           = useState([]);
  const [showResult, setShowResult]   = useState(null);
  const [showSeasonEnd, setShowSeasonEnd] = useState(null);
  const [scoutTarget, setScoutTarget] = useState(null);
  const [scoutReport, setScoutReport] = useState("");
  const [scoutLoading, setScoutLoading] = useState(false);
  const [search, setSearch]           = useState("");
  const [sortF, setSortF]             = useState("overall");
  const [sortD, setSortD]             = useState("desc");
  const [leagueTab, setLeagueTab]     = useState("Premier League");
  const [cupTab, setCupTab]           = useState("UCL");
  const [cupView, setCupView]         = useState("overview"); // overview|groups|bracket
  const [chatMsg, setChatMsg]         = useState("");
  const [ready, setReady]             = useState(false);
  const [contractPlayer, setContractPlayer] = useState(null);  // player being negotiated
  const [offerWage, setOfferWage]     = useState(0);
  const [offerYears, setOfferYears]   = useState(2);
  const [contractMsg, setContractMsg] = useState("");
  const [teamInstructions, setTeamInstructions] = useState({
    // Attacking
    passingStyle:"Mixed", tempo:"Normal", width:"Normal", creativeF:"Normal",
    workBallIntoBox:false, shootOnSight:false, overlapLeft:false, overlapRight:false,
    underlap:false, crossingStyle:"Mixed", throughBalls:"Normal",
    // Defensive
    defLine:"Normal", lineOfEngagement:"Normal", pressingInt:"Medium",
    offsideTrap:false, tacklingInt:"Normal", markingSystem:"Zonal",
    // Transition
    counterAttack:false, counterPress:false, holdShape:false, regroup:false,
    fastDistribution:false,
    // Pressing
    pressingTrigger:"Normal", pressTrap:"None",
    // Build Up
    playOutOfDefense:true, longBallDist:false, buildThroughMid:true,
    focusPlay:"Center",
  });
  const [playerRoles, setPlayerRoles]     = useState({});   // { slotIndex: roleName }
  const [playerInstructions, setPlayerInstructions] = useState({});  // { playerId: {key:val} }
  const [tacticsSub, setTacticsSub]       = useState("formation"); // formation|roles|instructions|attacking|defending|transition|pressing|buildup
  const prevWeekRef = useRef(null);
  const pollRef = useRef(null);

  const toast = useCallback((msg,type="info") => {
    const id = Date.now()+Math.random();
    setToasts(t=>[...t.slice(-3),{id,msg,type}]);
    setTimeout(()=>setToasts(t=>t.filter(x=>x.id!==id)),5000);
  },[]);

  // ── Polling ──────────────────────────────────────────────
  useEffect(()=>{
    const poll = async () => {
      const r = await sGet("room:"+roomCode);
      if (!r?.world) return;
      // heartbeat
      const mi = r.players.findIndex(p=>p.pid===myPid);
      if (mi>=0){ r.players[mi].seen=Date.now(); await sSet("room:"+roomCode,r); }
      setRoom(r);
      const w = r.world;
      // Detect new week
      if (prevWeekRef.current!==null && w.week > prevWeekRef.current) {
        const myMatch = (w.history||[]).filter(h=>h.week===prevWeekRef.current&&(h.homeId===myTeamId||h.awayId===myTeamId)).pop();
        if (myMatch) {
          const ht = REAL_TEAMS.find(t=>t.id===myMatch.homeId);
          const at = REAL_TEAMS.find(t=>t.id===myMatch.awayId);
          if (ht&&at) setShowResult({ht,at,homeScore:myMatch.homeScore,awayScore:myMatch.awayScore,events:myMatch.events,myId:myTeamId});
        }
        toast(`⏭ Week ${w.week} kicked off!`,"success");
        setReady(false);
      }
      prevWeekRef.current = w.week;
      setWorld(w);
    };
    poll();
    pollRef.current = setInterval(poll, POLL_MS);
    return ()=>clearInterval(pollRef.current);
  },[roomCode,myPid,myTeamId]);

  // Find my teamId from room
  useEffect(()=>{
    if (!room) return;
    const me = room.players.find(p=>p.pid===myPid);
    if (me?.teamId) setMyTeamId(me.teamId);
  },[room,myPid]);

  // Auto lineup
  useEffect(()=>{
    if (!world||!myTeamId) return;
    const myP = resolvePlayers(world.deltas).filter(p=>p.teamId===myTeamId);
    const slots = FORMATIONS[formation]?.positions||[];
    const used = new Set();
    const lu = slots.map(pos=>{
      const cands = myP.filter(p=>!used.has(p.id)&&(p.position===pos||(pos==="ST"&&["ST","CF"].includes(p.position))||(pos==="CB"&&p.position==="CB")));
      const best = [...cands].sort((a,b)=>b.overall-a.overall)[0] || myP.filter(p=>!used.has(p.id))[0];
      if(best) used.add(best.id);
      return best?.id||null;
    });
    setLineup(lu);
  },[myTeamId, formation, world?.week]);

  // ── Helpers to write to shared world ─────────────────────
  async function writeWorld(updater) {
    const r = await sGet("room:"+roomCode);
    if (!r?.world) return;
    r.world = updater(r.world);
    await sSet("room:"+roomCode, r);
    setWorld(r.world);
  }

  async function writeRoom(updater) {
    const r = await sGet("room:"+roomCode);
    if (!r) return;
    const updated = updater(r);
    await sSet("room:"+roomCode, updated);
    setRoom(updated);
  }

  // ── Ready up / advance week ───────────────────────────────
  async function markReady() {
    await writeRoom(r=>{
      const mi = r.players.findIndex(p=>p.pid===myPid);
      if(mi>=0) r.players[mi]={...r.players[mi],ready:true,formation,tactic,lineup,training};
      return r;
    });
    setReady(true);
    toast("✅ Ready for next week!","success");
    // Check if all online players ready → advance
    const r = await sGet("room:"+roomCode);
    if (!r) return;
    const online = r.players.filter(p=>Date.now()-p.seen<15000);
    if (online.every(p=>p.ready)) await doAdvance(r);
  }

  async function doAdvance(roomData) {
    const r = roomData || await sGet("room:"+roomCode);
    if (!r?.world) return;
    const w = { ...r.world };
    const newLeagues = JSON.parse(JSON.stringify(w.leagues));
    const newHistory = [...(w.history||[])];
    const newStats   = JSON.parse(JSON.stringify(w.playerStats||{}));
    const allP2 = resolvePlayers(w.deltas); // resolve once for whole advance

    // Play one gameweek per league using on-demand fixture generation
    Object.keys(newLeagues).forEach(lg => {
      const lgData = newLeagues[lg];
      const gw = lgData.gameweek || 0;
      const totalGWs = lgData.totalGWs || 0;
      if (gw >= totalGWs) return; // this league's season is done
      const matchday = getGameweekFixtures(lg, gw);
      matchday.forEach(({ home: homeId, away: awayId }) => {
        const ht = REAL_TEAMS.find(t => t.id === homeId);
        const at = REAL_TEAMS.find(t => t.id === awayId);
        if (!ht || !at) return;
        const hp = allP2.filter(p => p.teamId === homeId).slice(0, 11);
        const ap = allP2.filter(p => p.teamId === awayId).slice(0, 11);
        const res = simulateMatch(ht, at, hp, ap);
        const he = lgData.table.find(e => e.teamId === homeId);
        const ae = lgData.table.find(e => e.teamId === awayId);
        if (he && ae) {
          he.played++; ae.played++;
          he.gf += res.homeScore; he.ga += res.awayScore;
          ae.gf += res.awayScore; ae.ga += res.homeScore;
          he.gd = he.gf - he.ga; ae.gd = ae.gf - ae.ga;
          if (res.homeScore > res.awayScore)      { he.won++; he.points += 3; ae.lost++; }
          else if (res.awayScore > res.homeScore) { ae.won++; ae.points += 3; he.lost++; }
          else { he.drawn++; he.points++; ae.drawn++; ae.points++; }
          newHistory.push({ week: w.week, league: lg, homeId, awayId, home: ht.name, away: at.name, homeScore: res.homeScore, awayScore: res.awayScore, events: res.events });
          [...hp.map(p => ({ p, rating: res.homeRating?.[p.id]||6, clean: res.homeClean })),
           ...ap.map(p => ({ p, rating: res.awayRating?.[p.id]||6, clean: res.awayClean }))].forEach(({ p, rating, clean }) => {
            const s = newStats[p.id] || { goals:0, assists:0, apps:0, cleanSheets:0, totalRating:0 };
            newStats[p.id] = {
              goals:       s.goals   + res.events.filter(e => e.scorerId === p.id).length,
              assists:     s.assists + res.events.filter(e => e.assistId === p.id).length,
              apps:        s.apps    + 1,
              cleanSheets: s.cleanSheets + (p.position === "GK" && clean ? 1 : 0),
              totalRating: +(s.totalRating + rating).toFixed(1),
            };
          });
        }
      });
      lgData.gameweek = gw + 1;
    });

    // Training boosts
    const newDeltas = { ...(w.deltas || {}) };
    allP2.forEach(p => {
      const owner = r.players.find(rp => rp.teamId === p.teamId);
      if (!owner) return;
      const f = owner.training || "Balanced";
      const attr = f==="Attacking"?"shooting":f==="Defensive"?"defending":f==="Physical"?"physical":"passing";
      if (Math.random() < (f==="Balanced" ? 0.08 : 0.12)) {
        const cur = (newDeltas[p.id]||p)[attr]||p[attr];
        newDeltas[p.id] = { ...(newDeltas[p.id]||{}), teamId:(newDeltas[p.id]?.teamId??p.teamId), [attr]:Math.min(99,cur+1) };
      }
    });

    // Cups every 3 weeks
    const newCups = JSON.parse(JSON.stringify(w.cups || {}));
    if (w.week % 3 === 0) {
      ["UCL","UEL","UECL"].forEach(cup => { if (newCups[cup]) stepCup(newCups[cup], newDeltas); });
    }

    // Season ends when ALL leagues have played all their gameweeks
    const allLeaguesDone = Object.values(newLeagues).every(lg => lg.gameweek >= lg.totalGWs);

    let newSeason = w.season;
    let newTrophies = JSON.parse(JSON.stringify(w.trophies || {}));
    let seasonSummary = null;

    if (allLeaguesDone) {
      newSeason = w.season + 1;
      seasonSummary = { season: w.season, leagueWinners: {}, cupWinners: {} };
      // League trophies
      Object.entries(newLeagues).forEach(([lg, lgData]) => {
        const winner = [...lgData.table].sort((a,b) => b.points-a.points||b.gd-a.gd||b.gf-a.gf)[0];
        if (winner) {
          const tid = winner.teamId;
          newTrophies[tid] = newTrophies[tid] || { leagueTitles:[], cups:[] };
          newTrophies[tid].leagueTitles.push({ season: w.season, league: lg });
          seasonSummary.leagueWinners[lg] = tid;
        }
      });
      // Cup trophies
      ["UCL","UEL","UECL"].forEach(cup => {
        const cs = newCups[cup];
        if (cs?.winner) {
          const tid = cs.winner;
          newTrophies[tid] = newTrophies[tid] || { leagueTitles:[], cups:[] };
          newTrophies[tid].cups.push({ season: w.season, cup });
          seasonSummary.cupWinners[cup] = tid;
          newCups[cup] = initCup(cup, newLeagues);
        }
      });
      // Reset leagues (fresh table + gameweek counter, no stored fixtures)
      Object.keys(newLeagues).forEach(lg => { newLeagues[lg] = initLeague(lg); });
    }

    w.leagues     = newLeagues;
    w.history     = newHistory.slice(-300);
    w.deltas      = newDeltas;
    w.playerStats = allLeaguesDone ? {} : newStats;
    w.cups        = newCups;
    w.trophies    = newTrophies;
    w.week        = allLeaguesDone ? 1 : w.week + 1;
    w.season      = newSeason;
    if (seasonSummary) w.lastSeasonSummary = seasonSummary;
    r.world   = w;
    r.players = r.players.map(p => ({ ...p, ready:false }));
    await sSet("room:"+roomCode, r);
    setWorld(w); setRoom(r);
    if (seasonSummary) setShowSeasonEnd(seasonSummary);
  }

  // ── Transfers ─────────────────────────────────────────────
  async function buyPlayer(p) {
    const price = p.askingPrice||p.value*1_000_000;
    if ((world?.finances[myTeamId]?.budget||0)<price){toast("❌ Not enough budget","error");return;}
    await writeWorld(w=>({
      ...w,
      deltas:{...w.deltas,[p.id]:{...(w.deltas[p.id]||{}),teamId:myTeamId}},
      finances:{...w.finances,[myTeamId]:{...w.finances[myTeamId],budget:w.finances[myTeamId].budget-price}},
      marketIds:(w.marketIds||[]).filter(x=>x.id!==p.id),
    }));
    toast(`✅ Signed ${p.name} for €${(price/1e6).toFixed(1)}M`,"success");
  }

  async function sellPlayer(p) {
    const price = Math.floor(p.value * 1_000_000);
    await writeWorld(w => {
      const newDeltas = { ...w.deltas, [p.id]: { ...(w.deltas[p.id]||{}), teamId: 0 } };
      const alreadyListed = (w.marketIds||[]).some(x => x.id === p.id);
      const newMarket = alreadyListed
        ? (w.marketIds||[]).map(x => x.id === p.id ? { ...x, askingPrice: price, isFreeAgent: false } : x)
        : [...(w.marketIds||[]), { id: p.id, askingPrice: price, isFreeAgent: false }];
      return {
        ...w,
        deltas: newDeltas,
        finances: { ...w.finances, [myTeamId]: { ...w.finances[myTeamId], budget: w.finances[myTeamId].budget + price } },
        marketIds: newMarket,
      };
    });
    toast(`💰 Sold ${p.name} for €${p.value}M`, "success");
  }

  function openContract(p) {
    const suggestedWage = Math.round(p.wage * 1.1 / 10) * 10;
    setContractPlayer(p); setOfferWage(suggestedWage); setOfferYears(3); setContractMsg("");
  }

  async function submitContractOffer() {
    const p = contractPlayer;
    if (!p) return;
    const minWage = Math.round(p.wage * 0.95);
    const weeklyBudgetUsed = myPlayers.reduce((s,pl)=>s+(pl.id===p.id?0:pl.wage),0);
    // Player happiness factors
    const wageRatio = offerWage / p.wage;
    const morale = (p.morale||80) / 100;
    const contractYrBonus = offerYears >= 3 ? 0.1 : offerYears >= 2 ? 0 : -0.1;
    const acceptChance = Math.min(0.98, Math.max(0.02, (wageRatio - 0.9) * 1.8 * morale + contractYrBonus));
    const accepted = Math.random() < acceptChance;
    if (accepted) {
      await writeWorld(w=>({
        ...w,
        deltas:{...w.deltas,[p.id]:{...(w.deltas[p.id]||{}),wage:offerWage,contract:offerYears,morale:Math.min(100,(p.morale||80)+8)}},
      }));
      toast(`✅ ${p.name} signed a new ${offerYears}-year contract at €${offerWage}k/wk!`,"success");
      setContractPlayer(null);
    } else {
      const reason = wageRatio < 0.98 ? "The offer is below expectations." : offerYears < 2 ? "Wants a longer contract." : "Considering other options.";
      setContractMsg(`❌ ${p.name} rejected the offer. ${reason} Try improving your offer.`);
    }
  }

  // ── AI Scout ──────────────────────────────────────────────
  async function getScout(p) {
    setScoutTarget(p); setScoutLoading(true); setScoutReport("");
    try {
      const res = await fetch("https://api.anthropic.com/v1/messages",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({model:"claude-sonnet-4-20250514",max_tokens:350,messages:[{role:"user",content:`Football scout report (3-4 sentences) for: ${p.name}, ${p.age}y, ${p.nationality}, ${p.position}. OVR:${p.overall} POT:${p.potential}. Pace:${p.pace} Shoot:${p.shooting} Pass:${p.passing} Drib:${p.dribbling} Def:${p.defending} Phys:${p.physical}. Value €${p.value}M.`}]})});
      const d = await res.json();
      setScoutReport(d.content?.[0]?.text||"Report unavailable.");
    } catch { setScoutReport("Could not generate report."); }
    setScoutLoading(false);
  }

  // ── Chat ──────────────────────────────────────────────────
  async function sendChat() {
    if (!chatMsg.trim()) return;
    await writeRoom(r=>({...r,world:{...r.world,chat:[...(r.world?.chat||[]),{pid:myPid,name:managerName,msg:chatMsg,ts:Date.now()}].slice(-60)}}));
    setChatMsg("");
  }

  // ─────────────────────────────────────────────────────────
  // Hooks must be called unconditionally — before any early return
  const players     = useMemo(() => world ? resolvePlayers(world.deltas||{}) : [], [world?.deltas, world?.week]);
  const market      = useMemo(() => (world?.marketIds||[]).map(m=>{
    const base = players.find(p=>p.id===m.id);
    return base ? {...base, askingPrice:m.askingPrice} : null;
  }).filter(Boolean), [players, world?.marketIds]);

  if (!world||!myTeamId) return (
    <div style={{background:"#050a14",minHeight:"100vh",display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",gap:16,fontFamily:"'Barlow Condensed',sans-serif",color:"#4fc3f7"}}>
      <div style={{fontSize:48,animation:"floatBall 2s ease-in-out infinite"}}>⚽</div>
      <div style={{fontSize:20,fontWeight:900,letterSpacing:3}}>LOADING GAME…</div>
      <div style={{fontSize:12,color:"#546e7a"}}>Connecting to room {roomCode}</div>
      <style>{`@keyframes floatBall{0%,100%{transform:translateY(0)}50%{transform:translateY(-14px)}}`}</style>
    </div>
  );

  const finances  = world.finances||{};
  const leagues   = world.leagues||{};
  const playerStats = world.playerStats||{};
  const history   = world.history||[];
  const cups      = world.cups||{};
  const chat      = world.chat||[];
  const myTeam    = REAL_TEAMS.find(t=>t.id===myTeamId);
  const myPlayers = players.filter(p=>p.teamId===myTeamId);
  const myBudget  = finances[myTeamId]?.budget||0;
  const myLeagueObj = leagues[myTeam?.league]||{};
  const myLeague  = myLeagueObj.table || myLeagueObj || [];
  const myPos     = [...myLeague].sort((a,b)=>b.points-a.points||b.gd-a.gd).findIndex(e=>e.teamId===myTeamId)+1;
  const myStand   = myLeague.find(e=>e.teamId===myTeamId);
  const online    = (room?.players||[]).filter(p=>Date.now()-p.seen<12000);
  const sortedMy  = [...myPlayers].sort((a,b)=>sortD==="desc"?(b[sortF]||0)-(a[sortF]||0):(a[sortF]||0)-(b[sortF]||0));
  const leagueNames = [...new Set(REAL_TEAMS.map(t=>t.league))];

  const TABS = ["squad","tactics","transfers","scouting","training","league","cups","results","chat"];

  return (
    <div style={{fontFamily:"'Barlow Condensed',sans-serif",background:"#0a0e1a",minHeight:"100vh",color:"#e8eaf6"}}>
      <link href="https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@300;400;600;700;900&display=swap" rel="stylesheet"/>
      <style>{`
        ::-webkit-scrollbar{width:4px}::-webkit-scrollbar-thumb{background:#1e3a5f;border-radius:4px}
        .tab{background:none;border:none;color:#6b7db3;font-family:'Barlow Condensed',sans-serif;font-size:12px;font-weight:700;letter-spacing:1px;padding:10px 12px;cursor:pointer;text-transform:uppercase;border-bottom:2px solid transparent;transition:all .2s;white-space:nowrap}
        .tab.on{color:#4fc3f7;border-bottom-color:#4fc3f7}.tab:hover{color:#90caf9}
        .card{background:#111827;border:1px solid #1e2d4a;border-radius:8px;padding:14px}
        .btn{padding:7px 16px;border-radius:6px;border:none;cursor:pointer;font-family:'Barlow Condensed',sans-serif;font-weight:700;font-size:12px;letter-spacing:.5px;text-transform:uppercase;transition:all .15s}
        .bp{background:linear-gradient(135deg,#1565c0,#1976d2);color:#fff}
        .bs{background:linear-gradient(135deg,#2e7d32,#388e3c);color:#fff}
        .bd{background:linear-gradient(135deg,#b71c1c,#c62828);color:#fff}
        .bg{background:rgba(255,255,255,.05);color:#90caf9;border:1px solid rgba(255,255,255,.1)}
        .bg:hover{background:rgba(255,255,255,.1)}
        .pill{display:inline-block;padding:2px 7px;border-radius:10px;font-size:10px;font-weight:700}
        .prow{border-bottom:1px solid #1a2035;transition:background .12s}.prow:hover{background:#161e30}
        select,input[type=text]{background:#111827;color:#e8eaf6;border:1px solid #1e2d4a;border-radius:6px;padding:6px 10px;font-family:'Barlow Condensed',sans-serif;font-size:12px;outline:none}
        input[type=text]{width:100%;box-sizing:border-box}
        input[type=text]:focus{border-color:#4fc3f7}
        @keyframes slideIn{from{transform:translateX(110%);opacity:0}to{transform:translateX(0);opacity:1}}
        @keyframes fadeUp{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:translateY(0)}}
        .toast{animation:slideIn .3s ease}.fade{animation:fadeUp .3s ease}
      `}</style>

      {/* ── TOP BAR ── */}
      <div style={{background:"#0d1b2e",borderBottom:"1px solid #1e2d4a",padding:"0 12px",display:"flex",alignItems:"center",gap:10,flexWrap:"wrap",minHeight:52}}>
        <div style={{display:"flex",alignItems:"center",gap:8,padding:"8px 0"}}>
          <span style={{fontSize:24}}>{myTeam?.badge}</span>
          <div>
            <div style={{fontSize:15,fontWeight:900,color:"#4fc3f7",letterSpacing:.5}}>{myTeam?.name}</div>
            <div style={{fontSize:9,color:"#546e7a",letterSpacing:1,cursor:"pointer"}} onClick={()=>{navigator.clipboard?.writeText(roomCode).then(()=>{}).catch(()=>prompt("Room code:",roomCode));}} title="Click to copy room code">{managerName} · S{world.season} WK{world.week} · <span style={{color:"#ffd54f"}}>{roomCode}</span></div>
          </div>
        </div>

        {/* Online indicators */}
        <div style={{display:"flex",gap:5,flexWrap:"wrap"}}>
          {online.map(p=>{
            const t=REAL_TEAMS.find(t=>t.id===p.teamId);
            return <div key={p.pid} style={{background:p.pid===myPid?"rgba(79,195,247,.1)":"rgba(255,255,255,.04)",border:`1px solid ${p.pid===myPid?"#4fc3f7":"#1e2d4a"}`,borderRadius:5,padding:"2px 7px",fontSize:10,fontWeight:700}}><span style={{color:"#4caf50"}}>●</span> {p.name}{t?` · ${t.shortName}`:""}{p.ready?" ✅":""}</div>;
          })}
        </div>

        {/* Tabs */}
        <div style={{flex:1,display:"flex",overflow:"auto",minWidth:0}}>
          {TABS.map(t=>(
            <button key={t} className={`tab${tab===t?" on":""}`} onClick={()=>setTab(t)}>
              {t==="squad"?"⚽ Squad":t==="tactics"?"🎯 Tactics":t==="transfers"?"💸 Transfers":t==="scouting"?"🔍 Scout":t==="training"?"💪 Train":t==="league"?"🏆 League":t==="cups"?"🥇 Cups":t==="results"?"📋 Results":"💬 Chat"}
            </button>
          ))}
        </div>

        {/* Stats + actions */}
        <div style={{display:"flex",gap:10,alignItems:"center",padding:"4px 0"}}>
          <div style={{textAlign:"center"}}>
            <div style={{color:"#4caf50",fontWeight:900,fontSize:14}}>€{(myBudget/1e6).toFixed(1)}M</div>
            <div style={{color:"#546e7a",fontSize:8,letterSpacing:1}}>BUDGET</div>
          </div>
          {myStand&&<div style={{textAlign:"center"}}>
            <div style={{color:"#ffd54f",fontWeight:900,fontSize:14}}>{myStand.points}pts</div>
            <div style={{color:"#546e7a",fontSize:8,letterSpacing:1}}>{myPos}{myPos===1?"st":myPos===2?"nd":myPos===3?"rd":"th"}</div>
          </div>}
          {!ready
            ? <button className="btn bs" style={{fontSize:11,padding:"6px 12px"}} onClick={markReady}>✅ READY</button>
            : <div style={{fontSize:11,color:"#4caf50",fontWeight:700}}>READY ✅</div>
          }
          {isHost && <button className="btn bp" style={{fontSize:11,padding:"6px 12px"}} onClick={()=>doAdvance()}>▶ ADVANCE</button>}
        </div>
      </div>

      {/* ── TOASTS ── */}
      <div style={{position:"fixed",top:12,right:12,zIndex:999,display:"flex",flexDirection:"column",gap:6}}>
        {toasts.map(n=>(
          <div key={n.id} className="toast" style={{background:n.type==="error"?"#c62828":n.type==="success"?"#2e7d32":"#1565c0",color:"#fff",padding:"9px 14px",borderRadius:7,fontSize:12,fontWeight:700,boxShadow:"0 4px 20px rgba(0,0,0,.5)",maxWidth:260}}>{n.msg}</div>
        ))}
      </div>

      {/* ── MATCH RESULT MODAL ── */}
      {showResult && (
        <div style={{position:"fixed",inset:0,background:"rgba(0,0,0,.82)",zIndex:998,display:"flex",alignItems:"center",justifyContent:"center"}} onClick={()=>setShowResult(null)}>
          <div className="card fade" style={{maxWidth:460,width:"90%",background:"#0d1b2e",border:"1px solid #4fc3f7",boxShadow:"0 0 40px rgba(79,195,247,.2)"}} onClick={e=>e.stopPropagation()}>
            <div style={{textAlign:"center",marginBottom:14}}>
              <div style={{fontSize:10,color:"#546e7a",letterSpacing:2,marginBottom:10}}>MATCH RESULT — WEEK {world.week-1}</div>
              <div style={{display:"flex",alignItems:"center",justifyContent:"center",gap:16}}>
                <div style={{flex:1,textAlign:"right",fontWeight:900,fontSize:16,color:showResult.ht.id===showResult.myId?"#4fc3f7":"#e8eaf6"}}>{showResult.ht.name}</div>
                <div style={{background:"#111827",padding:"10px 18px",borderRadius:8,fontSize:32,fontWeight:900,letterSpacing:4,color:"#ffd54f",minWidth:76,textAlign:"center"}}>{showResult.homeScore}–{showResult.awayScore}</div>
                <div style={{flex:1,fontWeight:900,fontSize:16,color:showResult.at.id===showResult.myId?"#4fc3f7":"#e8eaf6"}}>{showResult.at.name}</div>
              </div>
              {(()=>{
                const myIsHome=showResult.ht.id===showResult.myId;
                const myScore=myIsHome?showResult.homeScore:showResult.awayScore;
                const oppScore=myIsHome?showResult.awayScore:showResult.homeScore;
                if(myScore>oppScore) return <div style={{marginTop:10,color:"#4caf50",fontWeight:900,fontSize:20}}>🎉 VICTORY!</div>;
                if(myScore<oppScore) return <div style={{marginTop:10,color:"#ef5350",fontWeight:900,fontSize:20}}>DEFEAT</div>;
                return <div style={{marginTop:10,color:"#ffd54f",fontWeight:900,fontSize:20}}>DRAW</div>;
              })()}
            </div>
            {(showResult.events||[]).length>0&&(
              <div style={{borderTop:"1px solid #1e2d4a",paddingTop:10,maxHeight:160,overflowY:"auto"}}>
                {showResult.events.map((ev,i)=>(
                  <div key={i} style={{display:"flex",gap:8,fontSize:12,marginBottom:3,color:ev.teamId===showResult.myId?"#4caf50":"#ef5350"}}>
                    <span style={{minWidth:28,color:"#546e7a"}}>{ev.minute}'</span>⚽ {ev.player}
                  </div>
                ))}
              </div>
            )}
            <button className="btn bg" style={{width:"100%",marginTop:12}} onClick={()=>setShowResult(null)}>CLOSE</button>
          </div>
        </div>
      )}

      {/* ── SEASON END TROPHY MODAL ── */}
      {showSeasonEnd && (
        <div style={{position:"fixed",inset:0,background:"rgba(0,0,0,.92)",zIndex:999,display:"flex",alignItems:"center",justifyContent:"center",padding:16}} onClick={()=>setShowSeasonEnd(null)}>
          <div style={{background:"linear-gradient(135deg,#0d1b2e,#111827)",border:"2px solid #ffd54f",borderRadius:16,padding:28,maxWidth:520,width:"100%",fontFamily:"'Barlow Condensed',sans-serif"}} onClick={e=>e.stopPropagation()}>
            <div style={{textAlign:"center",marginBottom:20}}>
              <div style={{fontSize:56}}>🏆</div>
              <div style={{fontSize:28,fontWeight:900,color:"#ffd54f",letterSpacing:2}}>SEASON {showSeasonEnd.season} COMPLETE!</div>
              <div style={{fontSize:13,color:"#546e7a",marginTop:4}}>Trophy Cabinet</div>
            </div>
            {/* League Winners */}
            <div style={{marginBottom:16}}>
              <div style={{fontSize:11,letterSpacing:2,color:"#546e7a",marginBottom:8}}>LEAGUE CHAMPIONS</div>
              {Object.entries(showSeasonEnd.leagueWinners||{}).map(([lg,tid])=>{
                const t=REAL_TEAMS.find(t=>t.id===tid);
                const isMe=tid===myTeamId;
                const lgEmoji={
                  "Premier League":"🏴󠁧󠁢󠁥󠁮󠁧󠁿","La Liga":"🇪🇸","Bundesliga":"🇩🇪",
                  "Serie A":"🇮🇹","Ligue 1":"🇫🇷","Eredivisie":"🇳🇱","Primeira Liga":"🇵🇹"
                }[lg]||"⚽";
                return (
                  <div key={lg} style={{display:"flex",alignItems:"center",gap:10,background:isMe?"rgba(255,213,79,.1)":"rgba(255,255,255,.03)",border:isMe?"1px solid #ffd54f":"1px solid #1e2d4a",borderRadius:8,padding:"8px 12px",marginBottom:6}}>
                    <span style={{fontSize:20}}>{lgEmoji}</span>
                    <div style={{flex:1}}>
                      <div style={{fontSize:10,color:"#546e7a",letterSpacing:1}}>{lg}</div>
                      <div style={{fontWeight:900,fontSize:15,color:isMe?"#ffd54f":"#e8eaf6"}}>{t?.name||"Unknown"} {isMe?"🎉":""}</div>
                    </div>
                    <span style={{fontSize:24}}>🏆</span>
                  </div>
                );
              })}
            </div>
            {/* Cup Winners */}
            {Object.keys(showSeasonEnd.cupWinners||{}).length>0 && (
              <div style={{marginBottom:16}}>
                <div style={{fontSize:11,letterSpacing:2,color:"#546e7a",marginBottom:8}}>EUROPEAN CUPS</div>
                {Object.entries(showSeasonEnd.cupWinners||{}).map(([cup,tid])=>{
                  const t=REAL_TEAMS.find(t=>t.id===tid);
                  const isMe=tid===myTeamId;
                  const cupEmoji={UCL:"⭐",UEL:"🟠",UECL:"🟢"}[cup]||"🥇";
                  return (
                    <div key={cup} style={{display:"flex",alignItems:"center",gap:10,background:isMe?"rgba(255,213,79,.1)":"rgba(255,255,255,.03)",border:isMe?"1px solid #ffd54f":"1px solid #1e2d4a",borderRadius:8,padding:"8px 12px",marginBottom:6}}>
                      <span style={{fontSize:20}}>{cupEmoji}</span>
                      <div style={{flex:1}}>
                        <div style={{fontSize:10,color:"#546e7a",letterSpacing:1}}>{cup}</div>
                        <div style={{fontWeight:900,fontSize:15,color:isMe?"#ffd54f":"#e8eaf6"}}>{t?.name||"Unknown"} {isMe?"🎉":""}</div>
                      </div>
                      <span style={{fontSize:24}}>🏅</span>
                    </div>
                  );
                })}
              </div>
            )}
            {/* All-time trophies for my team */}
            {(()=>{
              const myTr=world?.trophies?.[myTeamId];
              const totalLeague=(myTr?.leagueTitles||[]).length;
              const totalCups=(myTr?.cups||[]).length;
              if(!totalLeague&&!totalCups) return null;
              return (
                <div style={{background:"rgba(79,195,247,.06)",border:"1px solid rgba(79,195,247,.2)",borderRadius:8,padding:"10px 14px",marginBottom:16}}>
                  <div style={{fontSize:11,letterSpacing:2,color:"#4fc3f7",marginBottom:6}}>YOUR ALL-TIME CABINET</div>
                  <div style={{display:"flex",gap:20}}>
                    {totalLeague>0&&<div style={{textAlign:"center"}}><div style={{fontSize:28}}>🏆</div><div style={{fontWeight:900,fontSize:20,color:"#ffd54f"}}>{totalLeague}</div><div style={{fontSize:10,color:"#546e7a"}}>LEAGUE TITLES</div></div>}
                    {totalCups>0&&<div style={{textAlign:"center"}}><div style={{fontSize:28}}>🏅</div><div style={{fontWeight:900,fontSize:20,color:"#ffd54f"}}>{totalCups}</div><div style={{fontSize:10,color:"#546e7a"}}>CUP WINS</div></div>}
                  </div>
                </div>
              );
            })()}
            <div style={{fontSize:11,color:"#546e7a",textAlign:"center",marginBottom:12}}>Season {showSeasonEnd.season+1} kicks off now!</div>
            <button style={{width:"100%",padding:"12px",background:"linear-gradient(135deg,#1565c0,#0d47a1)",border:"none",borderRadius:8,color:"#fff",fontFamily:"'Barlow Condensed',sans-serif",fontWeight:900,fontSize:15,letterSpacing:2,cursor:"pointer"}} onClick={()=>setShowSeasonEnd(null)}>▶ START NEXT SEASON</button>
          </div>
        </div>
      )}

      <div style={{padding:14,maxWidth:1400,margin:"0 auto"}}>

        {/* ════ SQUAD ════ */}
        {tab==="squad" && (
          <div className="fade">
            {/* ── Contract Negotiation Modal ── */}
            {contractPlayer && (
              <div style={{position:"fixed",inset:0,background:"rgba(0,0,0,.75)",zIndex:200,display:"flex",alignItems:"center",justifyContent:"center",padding:16}}>
                <div style={{background:"#0d1525",border:"1px solid #1e3a5f",borderRadius:12,padding:24,width:"100%",maxWidth:480,boxShadow:"0 24px 64px rgba(0,0,0,.6)"}}>
                  {/* Header */}
                  <div style={{display:"flex",alignItems:"center",gap:14,marginBottom:20}}>
                    <div style={{width:52,height:52,borderRadius:"50%",background:`linear-gradient(135deg,${posColor(contractPlayer.position)},${posColor(contractPlayer.position)}88)`,display:"flex",alignItems:"center",justifyContent:"center",fontSize:20,fontWeight:900,color:"#fff"}}>{contractPlayer.overall}</div>
                    <div>
                      <div style={{fontWeight:900,fontSize:18,color:"#e8eaf6"}}>{contractPlayer.name}</div>
                      <div style={{fontSize:11,color:"#546e7a"}}>{contractPlayer.position} · {contractPlayer.age}y · {contractPlayer.nationality}</div>
                      <div style={{fontSize:11,color:contractPlayer.contract<=1?"#ef5350":"#90a4ae",marginTop:2}}>
                        Current: €{contractPlayer.wage}k/wk · {contractPlayer.contract}yr remaining
                      </div>
                    </div>
                  </div>

                  {/* Player mood */}
                  <div style={{background:"#111827",borderRadius:8,padding:12,marginBottom:16}}>
                    <div style={{fontSize:9,color:"#546e7a",letterSpacing:1,marginBottom:6,textTransform:"uppercase"}}>Player Expectations</div>
                    <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8}}>
                      {[["Morale",contractPlayer.morale||80,"%","#4caf50"],["Min Wage",Math.round(contractPlayer.wage*0.95)+"k","","#ffd54f"],["Value",`€${contractPlayer.value}M`,"","#4fc3f7"],["Age Factor",contractPlayer.age<27?"Wants long deal":contractPlayer.age>32?"Short deal ok":"Flexible","","#90caf9"]].map(([l,v,u,c])=>(
                        <div key={l} style={{background:"#0d1b2e",borderRadius:5,padding:"6px 10px"}}>
                          <div style={{fontSize:9,color:"#546e7a",marginBottom:2}}>{l}</div>
                          <div style={{fontSize:13,fontWeight:700,color:c}}>{v}{u}</div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Offer controls */}
                  <div style={{marginBottom:14}}>
                    <div style={{display:"flex",justifyContent:"space-between",marginBottom:4}}>
                      <span style={{fontSize:11,color:"#90caf9"}}>Weekly Wage Offer</span>
                      <span style={{fontSize:13,fontWeight:900,color:"#ffd54f"}}>€{offerWage}k / week</span>
                    </div>
                    <input type="range" min={Math.round(contractPlayer.wage*0.7)} max={Math.round(contractPlayer.wage*2)} step={5}
                      value={offerWage} onChange={e=>setOfferWage(Number(e.target.value))}
                      style={{width:"100%",accentColor:"#ffd54f",height:5,cursor:"pointer"}}/>
                    <div style={{display:"flex",justifyContent:"space-between",fontSize:9,color:"#2d4a6a",marginTop:2}}>
                      <span>€{Math.round(contractPlayer.wage*0.7)}k min</span>
                      <span style={{color:offerWage>=contractPlayer.wage*0.95?"#4caf50":"#ef5350"}}>{offerWage>=contractPlayer.wage*0.95?"✓ Above threshold":"✗ Below threshold"}</span>
                      <span>€{Math.round(contractPlayer.wage*2)}k max</span>
                    </div>
                  </div>

                  <div style={{marginBottom:16}}>
                    <div style={{display:"flex",justifyContent:"space-between",marginBottom:4}}>
                      <span style={{fontSize:11,color:"#90caf9"}}>Contract Length</span>
                      <span style={{fontSize:13,fontWeight:900,color:"#4fc3f7"}}>{offerYears} Year{offerYears!==1?"s":""}</span>
                    </div>
                    <div style={{display:"flex",gap:6}}>
                      {[1,2,3,4,5].map(y=>(
                        <button key={y} onClick={()=>setOfferYears(y)} style={{flex:1,padding:"7px 0",border:"none",borderRadius:5,background:offerYears===y?"linear-gradient(135deg,#1565c0,#0d47a1)":"rgba(255,255,255,.05)",color:offerYears===y?"#fff":"#546e7a",fontFamily:"'Barlow Condensed',sans-serif",fontWeight:900,fontSize:12,cursor:"pointer",border:offerYears===y?"none":"1px solid rgba(255,255,255,.08)"}}>
                          {y}yr
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Acceptance chance indicator */}
                  {(()=>{
                    const wr=offerWage/contractPlayer.wage;
                    const m=(contractPlayer.morale||80)/100;
                    const yb=offerYears>=3?.1:offerYears>=2?0:-.1;
                    const pct=Math.round(Math.min(98,Math.max(2,(wr-0.9)*1.8*m*100+yb*100)));
                    const col=pct>70?"#4caf50":pct>40?"#ffd54f":"#ef5350";
                    return (
                      <div style={{background:"#111827",borderRadius:8,padding:10,marginBottom:14}}>
                        <div style={{display:"flex",justifyContent:"space-between",marginBottom:5}}>
                          <span style={{fontSize:10,color:"#546e7a"}}>Estimated Acceptance Chance</span>
                          <span style={{fontSize:13,fontWeight:900,color:col}}>{pct}%</span>
                        </div>
                        <div style={{background:"#1a2035",borderRadius:4,height:8,overflow:"hidden"}}>
                          <div style={{height:8,borderRadius:4,width:`${pct}%`,background:col,transition:"width .3s"}}/>
                        </div>
                      </div>
                    );
                  })()}

                  {contractMsg && <div style={{padding:"8px 12px",background:"rgba(239,83,80,.1)",border:"1px solid rgba(239,83,80,.3)",borderRadius:6,fontSize:11,color:"#ef9a9a",marginBottom:12}}>{contractMsg}</div>}

                  <div style={{display:"flex",gap:8}}>
                    <button onClick={submitContractOffer} style={{flex:1,padding:"10px 0",border:"none",borderRadius:7,background:"linear-gradient(135deg,#2e7d32,#388e3c)",color:"#fff",fontFamily:"'Barlow Condensed',sans-serif",fontWeight:900,fontSize:13,cursor:"pointer",letterSpacing:.5}}>
                      📝 SUBMIT OFFER
                    </button>
                    <button onClick={()=>{setContractPlayer(null);setContractMsg("");}} style={{padding:"10px 18px",border:"1px solid rgba(255,255,255,.1)",borderRadius:7,background:"transparent",color:"#90a4ae",fontFamily:"'Barlow Condensed',sans-serif",fontWeight:700,fontSize:12,cursor:"pointer"}}>
                      Cancel
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* ── Squad Header ── */}
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:14,flexWrap:"wrap",gap:8}}>
              <h2 style={{margin:0,fontSize:18,fontWeight:900,letterSpacing:1}}>SQUAD <span style={{color:"#546e7a",fontSize:12,fontWeight:400}}>({myPlayers.length})</span></h2>
              <div style={{display:"flex",gap:8,alignItems:"center",flexWrap:"wrap"}}>
                <select value={sortF} onChange={e=>setSortF(e.target.value)} style={{fontSize:11}}>
                  {["overall","potential","age","value","goals","assists","apps","cleanSheets","avgRating","wage","contract","pace","shooting","passing","dribbling","defending","physical"].map(f=><option key={f} value={f}>{f[0].toUpperCase()+f.slice(1)}</option>)}
                </select>
                <button className="btn bg" style={{padding:"5px 10px",fontSize:11}} onClick={()=>setSortD(d=>d==="desc"?"asc":"desc")}>{sortD==="desc"?"↓ DESC":"↑ ASC"}</button>
              </div>
            </div>

            {/* ── Squad Table ── */}
            <div style={{overflowX:"auto"}}>
              <table style={{width:"100%",borderCollapse:"collapse",fontSize:11,minWidth:900}}>
                <thead>
                  <tr style={{borderBottom:"2px solid #1e2d4a",color:"#546e7a",fontSize:9,letterSpacing:.8}}>
                    <th style={{padding:"6px 8px",textAlign:"left",fontWeight:700,whiteSpace:"nowrap"}}>NAME</th>
                    <th style={{padding:"6px 4px",textAlign:"center",fontWeight:700}}>POS</th>
                    <th style={{padding:"6px 4px",textAlign:"center",fontWeight:700}}>AGE</th>
                    <th style={{padding:"6px 4px",textAlign:"center",fontWeight:700}}>OVR</th>
                    <th style={{padding:"6px 4px",textAlign:"center",fontWeight:700}}>POT</th>
                    <th style={{padding:"6px 4px",textAlign:"center",fontWeight:700,background:"rgba(79,195,247,.06)",color:"#4fc3f7"}}>APP</th>
                    <th style={{padding:"6px 4px",textAlign:"center",fontWeight:700,background:"rgba(79,195,247,.06)",color:"#4fc3f7"}}>G</th>
                    <th style={{padding:"6px 4px",textAlign:"center",fontWeight:700,background:"rgba(79,195,247,.06)",color:"#4fc3f7"}}>A</th>
                    <th style={{padding:"6px 4px",textAlign:"center",fontWeight:700,background:"rgba(79,195,247,.06)",color:"#4fc3f7"}}>CS</th>
                    <th style={{padding:"6px 4px",textAlign:"center",fontWeight:700,background:"rgba(79,195,247,.06)",color:"#4fc3f7"}}>RTG</th>
                    <th style={{padding:"6px 4px",textAlign:"center",fontWeight:700}}>PAC</th>
                    <th style={{padding:"6px 4px",textAlign:"center",fontWeight:700}}>SHO</th>
                    <th style={{padding:"6px 4px",textAlign:"center",fontWeight:700}}>PAS</th>
                    <th style={{padding:"6px 4px",textAlign:"center",fontWeight:700}}>DRI</th>
                    <th style={{padding:"6px 4px",textAlign:"center",fontWeight:700}}>DEF</th>
                    <th style={{padding:"6px 4px",textAlign:"center",fontWeight:700}}>PHY</th>
                    <th style={{padding:"6px 4px",textAlign:"center",fontWeight:700}}>VALUE</th>
                    <th style={{padding:"6px 4px",textAlign:"center",fontWeight:700,color:true?"#ef5350":"#546e7a"}}>CONTRACT</th>
                    <th style={{padding:"6px 4px",textAlign:"center",fontWeight:700}}>ACTIONS</th>
                  </tr>
                </thead>
                <tbody>
                  {(()=>{
                    const withStats = myPlayers.map(p=>{
                      const s=playerStats[p.id]||{};
                      const apps=s.apps||0;
                      return {...p, goals:s.goals||0, assists:s.assists||0, apps, cleanSheets:s.cleanSheets||0, avgRating:apps>0?+(s.totalRating/apps).toFixed(1):0};
                    });
                    return [...withStats].sort((a,b)=>sortD==="desc"?(b[sortF]||0)-(a[sortF]||0):(a[sortF]||0)-(b[sortF]||0));
                  })().map(p=>{
                    const inLU=lineup.includes(p.id);
                    const oc=p.overall>=85?"#ffd54f":p.overall>=78?"#4caf50":p.overall>=70?"#90caf9":"#90a4ae";
                    const contractColor=p.contract<=1?"#ef5350":p.contract<=2?"#ffd54f":"#90a4ae";
                    const ratingColor=p.avgRating>=7.5?"#ffd54f":p.avgRating>=6.8?"#4caf50":p.avgRating>0?"#90caf9":"#546e7a";
                    return (
                      <tr key={p.id} className="prow" style={{background:inLU?"rgba(79,195,247,.04)":undefined}}>
                        <td style={{padding:"6px 8px",fontWeight:700,whiteSpace:"nowrap"}}>
                          {inLU&&<span style={{color:"#4fc3f7",marginRight:3,fontSize:9}}>▶</span>}
                          {p.name}
                          <div style={{fontSize:9,color:"#546e7a",fontWeight:400}}>{p.nationality}</div>
                        </td>
                        <td style={{padding:"6px 4px",textAlign:"center"}}><span className="pill" style={{background:posColor(p.position),color:"#fff",fontSize:9}}>{p.position}</span></td>
                        <td style={{padding:"6px 4px",textAlign:"center",color:"#90a4ae"}}>{p.age}</td>
                        <td style={{padding:"6px 4px",textAlign:"center"}}><span style={{fontWeight:900,color:oc,fontSize:13}}>{p.overall}</span></td>
                        <td style={{padding:"6px 4px",textAlign:"center",color:"#90caf9",fontSize:11}}>{p.potential}</td>
                        {/* Season stats cells */}
                        <td style={{padding:"6px 4px",textAlign:"center",background:"rgba(79,195,247,.03)"}}><span style={{fontWeight:700,color:"#90caf9"}}>{p.apps}</span></td>
                        <td style={{padding:"6px 4px",textAlign:"center",background:"rgba(79,195,247,.03)"}}><span style={{fontWeight:900,color:p.goals>0?"#ffd54f":"#546e7a",fontSize:p.goals>10?14:12}}>{p.goals||"—"}</span></td>
                        <td style={{padding:"6px 4px",textAlign:"center",background:"rgba(79,195,247,.03)"}}><span style={{fontWeight:700,color:p.assists>0?"#4caf50":"#546e7a"}}>{p.assists||"—"}</span></td>
                        <td style={{padding:"6px 4px",textAlign:"center",background:"rgba(79,195,247,.03)"}}><span style={{fontWeight:700,color:p.cleanSheets>0?"#4fc3f7":"#546e7a"}}>{p.position==="GK"?p.cleanSheets||"—":"—"}</span></td>
                        <td style={{padding:"6px 4px",textAlign:"center",background:"rgba(79,195,247,.03)"}}><span style={{fontWeight:700,color:ratingColor,fontSize:12}}>{p.avgRating>0?p.avgRating.toFixed(1):"—"}</span></td>
                        {/* Attributes */}
                        {["pace","shooting","passing","dribbling","defending","physical"].map(attr=>(
                          <td key={attr} style={{padding:"6px 4px",textAlign:"center"}}>
                            <span style={{fontSize:10,fontWeight:700,color:statColor(p[attr])}}>{p[attr]}</span>
                          </td>
                        ))}
                        <td style={{padding:"6px 4px",textAlign:"center",color:"#4caf50",fontWeight:700,whiteSpace:"nowrap",fontSize:10}}>€{p.value}M</td>
                        <td style={{padding:"6px 4px",textAlign:"center"}}>
                          <div style={{display:"flex",flexDirection:"column",alignItems:"center",gap:1}}>
                            <span style={{fontWeight:700,color:contractColor,fontSize:11}}>{p.contract}yr</span>
                            <span style={{fontSize:8,color:"#546e7a"}}>€{p.wage}k/wk</span>
                            {p.contract<=2&&<span style={{fontSize:8,color:"#ef5350",fontWeight:700}}>⚠ Expiring</span>}
                          </div>
                        </td>
                        <td style={{padding:"6px 4px"}}>
                          <div style={{display:"flex",gap:3,flexWrap:"wrap",justifyContent:"center"}}>
                            <button className="btn bg" style={{padding:"2px 6px",fontSize:9}} onClick={()=>getScout(p)} title="Scout">🔍</button>
                            <button style={{padding:"2px 6px",fontSize:9,border:"none",borderRadius:4,background:"linear-gradient(135deg,#1565c0,#0d47a1)",color:"#fff",fontFamily:"'Barlow Condensed',sans-serif",fontWeight:700,cursor:"pointer"}} onClick={()=>openContract(p)} title="Negotiate contract">📝</button>
                            <button className="btn bd" style={{padding:"2px 6px",fontSize:9}} onClick={()=>sellPlayer(p)}>SELL</button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* ── Season Stats Summary ── */}
            {myPlayers.length>0&&(()=>{
              const withStats = myPlayers.map(p=>({...p,...(playerStats[p.id]||{goals:0,assists:0,apps:0})}));
              const topScorer = [...withStats].sort((a,b)=>(b.goals||0)-(a.goals||0))[0];
              const topAssist = [...withStats].sort((a,b)=>(b.assists||0)-(a.assists||0))[0];
              const mostApps  = [...withStats].sort((a,b)=>(b.apps||0)-(a.apps||0))[0];
              const totalGoals = withStats.reduce((s,p)=>s+(p.goals||0),0);
              const expiring  = myPlayers.filter(p=>p.contract<=1).length;
              if (!topScorer) return null;
              return (
                <div style={{marginTop:16,display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(160px,1fr))",gap:10}}>
                  {[
                    {label:"Top Scorer",value:`${topScorer.name}`,sub:`${topScorer.goals||0} goals`,color:"#ffd54f"},
                    {label:"Most Assists",value:`${topAssist.name}`,sub:`${topAssist.assists||0} assists`,color:"#4caf50"},
                    {label:"Most Apps",value:`${mostApps.name}`,sub:`${mostApps.apps||0} appearances`,color:"#4fc3f7"},
                    {label:"Team Goals",value:totalGoals,sub:"this season",color:"#ef5350"},
                    {label:"Expiring",value:expiring,sub:"contract(s) ending",color:expiring>0?"#ef5350":"#4caf50"},
                  ].map(({label,value,sub,color})=>(
                    <div key={label} className="card" style={{textAlign:"center",padding:"12px 10px"}}>
                      <div style={{fontSize:9,color:"#546e7a",letterSpacing:.8,marginBottom:4,textTransform:"uppercase"}}>{label}</div>
                      <div style={{fontSize:15,fontWeight:900,color,marginBottom:2,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{value}</div>
                      <div style={{fontSize:9,color:"#546e7a"}}>{sub}</div>
                    </div>
                  ))}
                </div>
              );
            })()}
          </div>
        )}

        {/* ════ TACTICS ════ */}
        {tab==="tactics" && (
          <AdvancedTactics
            formation={formation} setFormation={setFormation}
            tactic={tactic} setTactic={setTactic}
            lineup={lineup} setLineup={setLineup}
            players={players} myPlayers={myPlayers}
            teamInstructions={teamInstructions} setTeamInstructions={setTeamInstructions}
            playerRoles={playerRoles} setPlayerRoles={setPlayerRoles}
            playerInstructions={playerInstructions} setPlayerInstructions={setPlayerInstructions}
          />
        )}

        {/* ════ TRANSFERS ════ */}
        {tab==="transfers" && (
          <div className="fade">
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:14,flexWrap:"wrap",gap:8}}>
              <h2 style={{margin:0,fontSize:18,fontWeight:900,letterSpacing:1}}>TRANSFER MARKET</h2>
              <div style={{display:"flex",gap:8,alignItems:"center",flexWrap:"wrap"}}>
                <input type="text" placeholder="Search name / position…" value={search} onChange={e=>setSearch(e.target.value)} style={{width:220}}/>
                <div style={{color:"#4caf50",fontWeight:900,fontSize:14}}>💰 €{(myBudget/1e6).toFixed(1)}M</div>
              </div>
            </div>
            <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(260px,1fr))",gap:10}}>
              {market.filter(p=>p.name.toLowerCase().includes(search.toLowerCase())||p.position.includes(search.toUpperCase())).slice(0,40).map(p=>{
                const price=p.askingPrice||p.value*1e6;
                const canAfford=myBudget>=price;
                const team=REAL_TEAMS.find(t=>t.id===p.teamId);
                return (
                  <div key={p.id} className="card" style={{borderColor:canAfford?"#1e3a5f":"#1a2035"}}>
                    <div style={{display:"flex",justifyContent:"space-between",marginBottom:8}}>
                      <div><div style={{fontWeight:900,fontSize:14}}>{p.name}</div><div style={{fontSize:10,color:"#546e7a"}}>{p.nationality} · {p.age}y · {team?.name||"Free Agent"}</div></div>
                      <span className="pill" style={{background:posColor(p.position),color:"#fff",height:"fit-content"}}>{p.position}</span>
                    </div>
                    <div style={{display:"grid",gridTemplateColumns:"repeat(6,1fr)",gap:3,marginBottom:8}}>
                      {["pace","shooting","passing","dribbling","defending","physical"].map(attr=>(
                        <div key={attr} style={{textAlign:"center"}}>
                          <div style={{fontSize:12,fontWeight:700,color:statColor(p[attr])}}>{p[attr]}</div>
                          <div style={{fontSize:8,color:"#546e7a"}}>{attr.slice(0,3).toUpperCase()}</div>
                        </div>
                      ))}
                    </div>
                    <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:8}}>
                      <span style={{fontSize:16,fontWeight:900,color:"#ffd54f"}}>{p.overall} <span style={{fontSize:10,color:"#546e7a"}}>OVR</span></span>
                      <div style={{textAlign:"right"}}>
                        <div style={{fontSize:13,fontWeight:900,color:"#4caf50"}}>€{(price/1e6).toFixed(1)}M</div>
                        <div style={{fontSize:9,color:"#546e7a"}}>€{p.wage}k/wk</div>
                      </div>
                    </div>
                    <div style={{display:"flex",gap:6}}>
                      <button className={`btn ${canAfford?"bs":"bg"}`} style={{flex:1,fontSize:10}} onClick={()=>buyPlayer(p)} disabled={!canAfford}>{canAfford?"SIGN PLAYER":"INSUFFICIENT FUNDS"}</button>
                      <button className="btn bg" style={{fontSize:10,padding:"7px 8px"}} onClick={()=>getScout(p)}>🔍</button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ════ SCOUTING ════ */}
        {tab==="scouting" && (
          <div className="fade" style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:16}}>
            <div>
              <h2 style={{fontSize:18,fontWeight:900,letterSpacing:1,marginTop:0}}>SCOUT NETWORK</h2>
              <input type="text" placeholder="Search players…" value={search} onChange={e=>setSearch(e.target.value)} style={{marginBottom:10,width:"100%",boxSizing:"border-box"}}/>
              <div style={{maxHeight:520,overflowY:"auto",borderRadius:8,border:"1px solid #1e2d4a"}}>
                {players.filter(p=>p.teamId!==myTeamId&&(p.name.toLowerCase().includes(search.toLowerCase())||p.nationality.toLowerCase().includes(search.toLowerCase())||p.position.includes(search.toUpperCase()))).sort((a,b)=>b.overall-a.overall).slice(0,30).map(p=>{
                  const t=REAL_TEAMS.find(t=>t.id===p.teamId);
                  return (
                    <div key={p.id} className="prow" style={{padding:"8px 10px",display:"flex",alignItems:"center",gap:8,cursor:"pointer"}} onClick={()=>getScout(p)}>
                      <span className="pill" style={{background:posColor(p.position),color:"#fff"}}>{p.position}</span>
                      <div style={{flex:1}}><div style={{fontWeight:700,fontSize:12}}>{p.name}</div><div style={{fontSize:10,color:"#546e7a"}}>{p.nationality} · {p.age}y · {t?.name||"Free"}</div></div>
                      <span style={{fontWeight:900,color:"#ffd54f",fontSize:14}}>{p.overall}</span>
                      <span style={{fontSize:10,color:"#90caf9"}}>→{p.potential}</span>
                      <span style={{fontSize:11,color:"#4caf50"}}>€{p.value}M</span>
                    </div>
                  );
                })}
              </div>
            </div>
            <div>
              {scoutLoading && <div className="card" style={{textAlign:"center",padding:40}}><div style={{fontSize:36,marginBottom:10}}>🔍</div><div style={{color:"#90caf9",fontWeight:700}}>Scouting {scoutTarget?.name}…</div></div>}
              {!scoutLoading && scoutTarget && (
                <div className="card fade">
                  <div style={{display:"flex",justifyContent:"space-between",marginBottom:12}}>
                    <div><div style={{fontSize:18,fontWeight:900}}>{scoutTarget.name}</div><div style={{color:"#546e7a",fontSize:11}}>{scoutTarget.nationality} · {scoutTarget.age}y · {scoutTarget.position}</div></div>
                    <div style={{textAlign:"center"}}><div style={{fontSize:28,fontWeight:900,color:"#ffd54f"}}>{scoutTarget.overall}</div><div style={{fontSize:8,color:"#546e7a"}}>OVR</div></div>
                  </div>
                  <div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:6,marginBottom:12}}>
                    {["pace","shooting","passing","dribbling","defending","physical"].map(a=>(
                      <div key={a} style={{background:"#0d1b2e",borderRadius:6,padding:"7px 8px"}}>
                        <div style={{fontSize:9,color:"#546e7a",marginBottom:2}}>{a.toUpperCase()}</div>
                        <div style={{fontSize:17,fontWeight:900,color:statColor(scoutTarget[a])}}>{scoutTarget[a]}</div>
                        <div style={{background:"#1a2035",borderRadius:2,height:4}}><div style={{height:4,borderRadius:2,width:`${scoutTarget[a]}%`,background:statColor(scoutTarget[a])}}/></div>
                      </div>
                    ))}
                  </div>
                  {scoutReport && <div style={{background:"#0d1b2e",borderRadius:6,padding:10,marginBottom:10,borderLeft:"3px solid #4fc3f7"}}><div style={{fontSize:9,color:"#4fc3f7",letterSpacing:1,marginBottom:5}}>AI SCOUT REPORT</div><div style={{fontSize:12,lineHeight:1.6,color:"#cdd7e0"}}>{scoutReport}</div></div>}
                  <div style={{display:"flex",gap:8}}>
                    <div style={{flex:1}}><div style={{fontSize:9,color:"#546e7a"}}>VALUE</div><div style={{fontWeight:900,color:"#4caf50"}}>€{scoutTarget.value}M</div></div>
                    <div style={{flex:1}}><div style={{fontSize:9,color:"#546e7a"}}>POTENTIAL</div><div style={{fontWeight:900,color:"#90caf9"}}>{scoutTarget.potential}</div></div>
                    <div style={{flex:1}}><div style={{fontSize:9,color:"#546e7a"}}>CONTRACT</div><div style={{fontWeight:900,color:scoutTarget.contract<=1?"#ef5350":"#90a4ae"}}>{scoutTarget.contract}y</div></div>
                  </div>
                </div>
              )}
              {!scoutLoading&&!scoutTarget&&<div className="card" style={{textAlign:"center",padding:60,color:"#546e7a"}}><div style={{fontSize:48,marginBottom:10}}>🔭</div><div>Click any player for an AI scouting report</div></div>}
            </div>
          </div>
        )}

        {/* ════ TRAINING ════ */}
        {tab==="training" && (
          <div className="fade">
            <h2 style={{fontSize:18,fontWeight:900,letterSpacing:1,marginTop:0}}>TRAINING GROUND</h2>
            <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:16}}>
              <div className="card">
                <div style={{fontSize:11,fontWeight:700,color:"#90caf9",marginBottom:10}}>WEEKLY FOCUS</div>
                <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8}}>
                  {["Balanced","Attacking","Defensive","Physical","Technical","Set Pieces"].map(f=>(
                    <button key={f} className={`btn ${training===f?"bp":"bg"}`} style={{padding:9,fontSize:11,display:"flex",alignItems:"center",gap:6,justifyContent:"center"}} onClick={()=>setTraining(f)}>
                      {f==="Balanced"?"⚖️":f==="Attacking"?"⚽":f==="Defensive"?"🛡️":f==="Physical"?"💪":f==="Technical"?"🎯":"📐"} {f}
                    </button>
                  ))}
                </div>
                <div style={{marginTop:12,fontSize:11,color:"#546e7a",lineHeight:1.6}}>
                  Your training focus affects player stat growth each week. Attacking boosts shooting, Defensive boosts defending, Physical boosts physical, others boost passing.
                </div>
              </div>
              <div className="card">
                <div style={{fontSize:11,fontWeight:700,color:"#90caf9",marginBottom:10}}>SQUAD FITNESS</div>
                {myPlayers.slice(0,15).map(p=>(
                  <div key={p.id} style={{marginBottom:6,padding:"5px 8px",background:"#0d1b2e",borderRadius:5}}>
                    <div style={{display:"flex",justifyContent:"space-between",marginBottom:3}}>
                      <span style={{fontWeight:700,fontSize:11}}>{p.name}</span>
                      <span style={{fontSize:10,color:"#546e7a"}}>{p.position}</span>
                    </div>
                    <div style={{display:"flex",gap:8}}>
                      {[["FIT",p.fitness,p.fitness>80?"#4caf50":p.fitness>60?"#ffd54f":"#ef5350"],["MOR",p.morale,p.morale>75?"#4fc3f7":p.morale>55?"#ffd54f":"#ef5350"]].map(([lbl,val,col])=>(
                        <div key={lbl} style={{flex:1}}>
                          <div style={{fontSize:8,color:"#546e7a",marginBottom:2}}>{lbl} {val}%</div>
                          <div style={{background:"#1a2035",borderRadius:2,height:4}}><div style={{height:4,borderRadius:2,width:`${val}%`,background:col}}/></div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ════ LEAGUE ════ */}
        {tab==="league" && (
          <div className="fade">
            <h2 style={{fontSize:18,fontWeight:900,letterSpacing:1,marginTop:0}}>LEAGUE TABLES</h2>
            <div style={{display:"flex",gap:6,marginBottom:14,flexWrap:"wrap"}}>
              {leagueNames.map(l=>(
                <button key={l} className={`btn ${leagueTab===l?"bp":"bg"}`} style={{fontSize:10,padding:"5px 10px"}} onClick={()=>setLeagueTab(l)}>{l}</button>
              ))}
            </div>
            <div className="card" style={{overflowX:"auto"}}>
              <table style={{width:"100%",borderCollapse:"collapse",fontSize:11}}>
                <thead><tr style={{borderBottom:"2px solid #1e2d4a",color:"#546e7a",fontSize:9,letterSpacing:1}}>
                  {["#","TEAM","MANAGER","P","W","D","L","GF","GA","GD","PTS"].map(h=>(
                    <th key={h} style={{padding:"5px 7px",textAlign:["TEAM","MANAGER"].includes(h)?"left":"center",fontWeight:700}}>{h}</th>
                  ))}
                </tr></thead>
                <tbody>
                  {([...(leagues[leagueTab]?.table || leagues[leagueTab] || [])]).sort((a,b)=>b.points-a.points||b.gd-a.gd||b.gf-a.gf).map((e,i)=>{
                    const t=REAL_TEAMS.find(t=>t.id===e.teamId);
                    const human=room?.players?.find(p=>p.teamId===e.teamId);
                    const isMe=e.teamId===myTeamId;
                    const total=(leagues[leagueTab]?.table || leagues[leagueTab] || []).length;
                    const posC=i<4?"#4caf50":i<6?"#ffd54f":i>=total-3?"#ef5350":"#90a4ae";
                    return (
                      <tr key={e.teamId} style={{borderBottom:"1px solid #1a2035",background:isMe?"rgba(79,195,247,.07)":undefined}}>
                        <td style={{padding:"7px",textAlign:"center",fontWeight:700,color:posC}}>{i+1}</td>
                        <td style={{padding:"7px",fontWeight:isMe?900:600}}><span style={{marginRight:5}}>{t?.badge}</span><span style={{color:isMe?"#4fc3f7":"#e8eaf6"}}>{t?.name}</span></td>
                        <td style={{padding:"7px",fontSize:10,color:human?"#4fc3f7":"#546e7a"}}>{human?`👤 ${human.name}`:""}</td>
                        {[e.played,e.won,e.drawn,e.lost,e.gf,e.ga,e.gd].map((v,j)=>(
                          <td key={j} style={{padding:"7px",textAlign:"center",color:"#90a4ae"}}>{v}</td>
                        ))}
                        <td style={{padding:"7px",textAlign:"center",fontWeight:900,color:"#ffd54f",fontSize:13}}>{e.points}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ════ CUPS ════ */}
        {tab==="cups" && (
          <div className="fade">
            <h2 style={{fontSize:18,fontWeight:900,letterSpacing:1,marginTop:0}}>🥇 EUROPEAN COMPETITIONS</h2>

            {/* Cup selector */}
            <div style={{display:"flex",gap:8,marginBottom:14,flexWrap:"wrap"}}>
              {["UCL","UEL","UECL"].map(c=>{
                const cfg=CUP_CONFIGS[c];
                const cs=cups[c];
                return (
                  <button key={c} onClick={()=>{setCupTab(c);setCupView("overview");}}
                    style={{display:"flex",alignItems:"center",gap:8,padding:"10px 16px",borderRadius:8,border:`2px solid ${cupTab===c?cfg.accent:"#1e2d4a"}`,background:cupTab===c?`${cfg.color}44`:"#111827",cursor:"pointer",transition:"all .2s"}}>
                    <span style={{fontSize:20}}>{cfg.emoji}</span>
                    <div style={{textAlign:"left"}}>
                      <div style={{fontSize:11,fontWeight:900,color:cupTab===c?cfg.accent:"#90a4ae",letterSpacing:.5}}>{c}</div>
                      <div style={{fontSize:9,color:"#546e7a"}}>{cs?.winner?("Winner: "+(REAL_TEAMS.find(t=>t.id===cs.winner)?.name||"?")):cs?.phase||"Not started"}</div>
                    </div>
                  </button>
                );
              })}
            </div>

            {(()=>{
              const cfg = CUP_CONFIGS[cupTab];
              const cs = cups[cupTab];
              if(!cs) return <div className="card" style={{textAlign:"center",padding:40,color:"#546e7a"}}>Cup data loading…</div>;

              // My cup status
              const myInUCL = cs.ko && Object.values(cs.ko).flat().some(m=>m.home===myTeamId||m.away===myTeamId);
              const myInGroups = cs.groups && Object.values(cs.groups).some(g=>g.teams.includes(myTeamId));
              const myGroupLetter = cs.groups && Object.entries(cs.groups).find(([,g])=>g.teams.includes(myTeamId))?.[0];
              const isEliminated = (cs.eliminated||[]).includes(myTeamId);
              const isWinner = cs.winner===myTeamId;

              return (
                <div>
                  {/* Status banner */}
                  <div className="card" style={{marginBottom:14,background:isWinner?"#1b5e20":isEliminated?"#1a0000":myGroupLetter||myInUCL?`${cfg.color}33`:"#111827",borderColor:isWinner?cfg.accent:isEliminated?"#b71c1c":cfg.accent+"66",display:"flex",alignItems:"center",gap:12}}>
                    <span style={{fontSize:32}}>{isWinner?"🏆":isEliminated?"❌":myGroupLetter?"⚽":"📅"}</span>
                    <div>
                      <div style={{fontWeight:900,fontSize:14,color:isWinner?"#ffd54f":isEliminated?"#ef5350":cfg.accent}}>{cfg.name}</div>
                      <div style={{fontSize:11,color:"#90a4ae"}}>
                        {isWinner?"🎉 YOUR TEAM WON THE TROPHY!":
                         isEliminated?"Your team has been eliminated":
                         myGroupLetter?(`Group ${myGroupLetter} · ${cs.phase}`):
                         myInUCL?(`${cs.phase} · Still in competition`):
                         "Your team did not qualify for this competition"}
                      </div>
                    </div>
                    <div style={{marginLeft:"auto",textAlign:"center"}}>
                      <div style={{fontSize:13,fontWeight:900,color:"#ffd54f"}}>{cs.phase}</div>
                      {cs.winner&&<div style={{fontSize:10,color:"#90a4ae"}}>Champion: {REAL_TEAMS.find(t=>t.id===cs.winner)?.badge} {REAL_TEAMS.find(t=>t.id===cs.winner)?.name}</div>}
                    </div>
                  </div>

                  {/* Sub-tabs */}
                  <div style={{display:"flex",gap:6,marginBottom:12}}>
                    {["overview",...(cs.groups?["groups"]:[]),"bracket"].map(v=>(
                      <button key={v} className={`btn ${cupView===v?"bp":"bg"}`} style={{fontSize:10}} onClick={()=>setCupView(v)}>{v==="overview"?"📊 Overview":v==="groups"?"📋 Groups":"🗂️ Bracket"}</button>
                    ))}
                  </div>

                  {/* OVERVIEW */}
                  {cupView==="overview" && (
                    <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(280px,1fr))",gap:10}}>
                      {/* Recent cup results */}
                      <div className="card" style={{gridColumn:"1/-1"}}>
                        <div style={{fontSize:11,fontWeight:700,color:"#546e7a",letterSpacing:1,marginBottom:10}}>RECENT MATCHES</div>
                        {(()=>{
                          const allMatches=[];
                          if(cs.groups) Object.values(cs.groups).forEach(g=>g.matches.filter(m=>m.played).forEach(m=>allMatches.push(m)));
                          Object.values(cs.ko||{}).flat().filter(m=>m.played).forEach(m=>allMatches.push(m));
                          if(allMatches.length===0) return <div style={{color:"#546e7a",fontSize:11,textAlign:"center",padding:20}}>No matches played yet</div>;
                          return allMatches.slice(-10).reverse().map((m,i)=>{
                            const ht=REAL_TEAMS.find(t=>t.id===m.home);
                            const at=REAL_TEAMS.find(t=>t.id===m.away);
                            const myMatch=m.home===myTeamId||m.away===myTeamId;
                            return (
                              <div key={i} style={{display:"flex",alignItems:"center",gap:6,padding:"5px 0",borderBottom:"1px solid #1a2035",background:myMatch?"rgba(79,195,247,.05)":undefined}}>
                                <span style={{flex:1,textAlign:"right",fontSize:11,fontWeight:m.home===myTeamId?900:400,color:m.home===myTeamId?cfg.accent:"#e8eaf6"}}>{ht?.badge} {ht?.name}</span>
                                <span style={{background:"#1a2035",padding:"3px 10px",borderRadius:4,fontWeight:900,fontSize:13,color:"#ffd54f",minWidth:50,textAlign:"center"}}>{m.homeScore}–{m.awayScore}</span>
                                <span style={{flex:1,fontSize:11,fontWeight:m.away===myTeamId?900:400,color:m.away===myTeamId?cfg.accent:"#e8eaf6"}}>{at?.badge} {at?.name}</span>
                              </div>
                            );
                          });
                        })()}
                      </div>
                    </div>
                  )}

                  {/* GROUPS */}
                  {cupView==="groups" && cs.groups && (
                    <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(300px,1fr))",gap:10}}>
                      {Object.entries(cs.groups).map(([letter,grp])=>{
                        const sorted=[...grp.table].sort((a,b)=>b.points-a.points||b.gd-a.gd||b.gf-a.gf);
                        return (
                          <div key={letter} className="card" style={{borderColor:grp.teams.includes(myTeamId)?cfg.accent:"#1e2d4a"}}>
                            <div style={{fontSize:12,fontWeight:900,color:cfg.accent,marginBottom:8,letterSpacing:1}}>GROUP {letter}</div>
                            <table style={{width:"100%",borderCollapse:"collapse",fontSize:10}}>
                              <thead><tr style={{color:"#546e7a",fontSize:9}}>
                                <th style={{textAlign:"left",padding:"2px 4px"}}>TEAM</th>
                                {["P","W","D","L","GD","PTS"].map(h=><th key={h} style={{textAlign:"center",padding:"2px 4px"}}>{h}</th>)}
                              </tr></thead>
                              <tbody>
                                {sorted.map((e,i)=>{
                                  const t=REAL_TEAMS.find(t=>t.id===e.teamId);
                                  return (
                                    <tr key={e.teamId} style={{borderTop:"1px solid #1a2035",background:e.teamId===myTeamId?"rgba(79,195,247,.08)":undefined}}>
                                      <td style={{padding:"4px",fontWeight:e.teamId===myTeamId?900:400,color:e.teamId===myTeamId?cfg.accent:i<2?"#e8eaf6":"#90a4ae"}}>
                                        <span style={{marginRight:3}}>{i<2?"✅":"  "}</span>{t?.badge} {t?.name}
                                      </td>
                                      {[e.played,e.won,e.drawn,e.lost,e.gd,e.points].map((v,j)=>(
                                        <td key={j} style={{textAlign:"center",padding:"4px",color:j===5?"#ffd54f":"#90a4ae",fontWeight:j===5?900:400}}>{v}</td>
                                      ))}
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* BRACKET */}
                  {cupView==="bracket" && (
                    <div style={{overflowX:"auto"}}>
                      {["Round of 16","Quarter-Finals","Semi-Finals","Final"].map(round=>{
                        const matches=cs.ko?.[round];
                        if(!matches||matches.length===0) return null;
                        return (
                          <div key={round} style={{marginBottom:20}}>
                            <div style={{fontSize:11,fontWeight:900,color:cfg.accent,letterSpacing:1,marginBottom:8}}>{round.toUpperCase()}</div>
                            <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(260px,1fr))",gap:8}}>
                              {matches.map((m,i)=>{
                                const ht=REAL_TEAMS.find(t=>t.id===m.home);
                                const at=REAL_TEAMS.find(t=>t.id===m.away);
                                const myM=m.home===myTeamId||m.away===myTeamId;
                                const winner=m.played?(m.homeScore>m.awayScore?m.home:m.away===m.awayScore&&m.homeScore===m.awayScore?null:m.away):null;
                                return (
                                  <div key={i} className="card" style={{padding:"10px 12px",borderColor:myM?cfg.accent:"#1e2d4a",position:"relative"}}>
                                    {!m.played&&<div style={{position:"absolute",top:6,right:8,fontSize:9,color:"#546e7a",fontWeight:700}}>UPCOMING</div>}
                                    {[{id:m.home,t:ht,score:m.homeScore},{id:m.away,t:at,score:m.awayScore}].map((side,si)=>(
                                      <div key={si} style={{display:"flex",alignItems:"center",gap:6,padding:"3px 0",opacity:(m.played&&winner&&winner!==side.id)?.5:1}}>
                                        <span style={{fontSize:14}}>{side.t?.badge||"🏴"}</span>
                                        <span style={{flex:1,fontSize:11,fontWeight:side.id===myTeamId?900:500,color:side.id===myTeamId?cfg.accent:winner===side.id?"#ffd54f":"#e8eaf6"}}>{side.t?.name||"TBD"}</span>
                                        <span style={{fontWeight:900,fontSize:14,color:winner===side.id?"#ffd54f":"#90a4ae",minWidth:20,textAlign:"right"}}>{side.score??"-"}</span>
                                        {winner===side.id&&<span style={{fontSize:10}}>✅</span>}
                                      </div>
                                    ))}
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })}
                      {cs.winner&&(
                        <div style={{textAlign:"center",padding:"30px 0"}}>
                          <div style={{fontSize:48,marginBottom:8}}>🏆</div>
                          <div style={{fontSize:20,fontWeight:900,color:"#ffd54f"}}>{REAL_TEAMS.find(t=>t.id===cs.winner)?.badge} {REAL_TEAMS.find(t=>t.id===cs.winner)?.name}</div>
                          <div style={{fontSize:12,color:cfg.accent,marginTop:4}}>{cfg.name} Champions!</div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })()}
          </div>
        )}

        {/* ════ RESULTS ════ */}
        {tab==="results" && (
          <div className="fade">
            <h2 style={{fontSize:18,fontWeight:900,letterSpacing:1,marginTop:0}}>📋 MATCH RESULTS</h2>
            {history.length===0
              ? <div className="card" style={{textAlign:"center",padding:60,color:"#546e7a"}}><div style={{fontSize:48,marginBottom:10}}>📅</div><div>No matches yet. Hit READY to play!</div></div>
              : (()=>{
                  const leagues = ["Premier League","La Liga","Bundesliga","Serie A","Ligue 1","Eredivisie","Primeira Liga"];
                  // Get team->league mapping
                  const teamLeague = {};
                  REAL_TEAMS.forEach(t => { teamLeague[t.id] = t.league; });
                  // Group history by league
                  const byLeague = {};
                  leagues.forEach(l => { byLeague[l] = []; });
                  byLeague["Other"] = [];
                  [...history].reverse().slice(0,200).forEach(f => {
                    const lg = teamLeague[f.homeId] || "Other";
                    if (byLeague[lg]) byLeague[lg].push(f);
                  });
                  const leagueFlags = {"Premier League":"🏴󠁧󠁢󠁥󠁮󠁧󠁿","La Liga":"🇪🇸","Bundesliga":"🇩🇪","Serie A":"🇮🇹","Ligue 1":"🇫🇷","Eredivisie":"🇳🇱","Primeira Liga":"🇵🇹"};
                  return (
                    <div style={{display:"flex",flexDirection:"column",gap:18}}>
                      {leagues.filter(l => byLeague[l]?.length > 0).map(lg => (
                        <div key={lg}>
                          <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:8,borderBottom:"2px solid #1e2d4a",paddingBottom:6}}>
                            <span style={{fontSize:16}}>{leagueFlags[lg]||"🌍"}</span>
                            <span style={{fontWeight:900,fontSize:13,letterSpacing:1,color:"#4fc3f7"}}>{lg.toUpperCase()}</span>
                            <span style={{fontSize:10,color:"#546e7a",marginLeft:"auto"}}>{byLeague[lg].length} results</span>
                          </div>
                          <div style={{display:"flex",flexDirection:"column",gap:5}}>
                            {byLeague[lg].slice(0,20).map((f,i)=>{
                              const isMyMatch=f.homeId===myTeamId||f.awayId===myTeamId;
                              const myIsHome=f.homeId===myTeamId;
                              const myS=myIsHome?f.homeScore:f.awayScore;
                              const opS=myIsHome?f.awayScore:f.homeScore;
                              const res=isMyMatch?(myS>opS?"WIN":myS<opS?"LOSS":"DRAW"):null;
                              const rc=res==="WIN"?"#2e7d32":res==="LOSS"?"#c62828":res==="DRAW"?"#e65100":"#1e2d4a";
                              const htTeam=REAL_TEAMS.find(t=>t.id===f.homeId);
                              const atTeam=REAL_TEAMS.find(t=>t.id===f.awayId);
                              return (
                                <div key={i} className="card" style={{borderColor:isMyMatch?rc:"#1e2d4a",padding:"8px 12px",borderLeftWidth:isMyMatch?3:1}}>
                                  <div style={{display:"flex",alignItems:"center",gap:8}}>
                                    <span style={{fontSize:9,color:"#546e7a",minWidth:36}}>WK{f.week}</span>
                                    <span style={{flex:1,textAlign:"right",fontWeight:f.homeId===myTeamId?900:500,color:f.homeId===myTeamId?"#4fc3f7":"#e8eaf6",fontSize:11}}>{htTeam?.badge} {f.home}</span>
                                    <span style={{background:"#0a0e1a",padding:"4px 10px",borderRadius:4,fontWeight:900,fontSize:14,letterSpacing:3,color:"#ffd54f",minWidth:52,textAlign:"center"}}>{f.homeScore}–{f.awayScore}</span>
                                    <span style={{flex:1,fontWeight:f.awayId===myTeamId?900:500,color:f.awayId===myTeamId?"#4fc3f7":"#e8eaf6",fontSize:11}}>{atTeam?.badge} {f.away}</span>
                                    {res&&<span className="pill" style={{background:rc,color:"#fff",fontSize:9}}>{res}</span>}
                                  </div>
                                  {(f.events||[]).length>0&&(
                                    <div style={{marginTop:4,paddingTop:4,borderTop:"1px solid #1a2035",display:"flex",gap:8,flexWrap:"wrap"}}>
                                      {f.events.map((ev,j)=><span key={j} style={{fontSize:9,color:"#90a4ae"}}>⚽{ev.minute}' {ev.player}</span>)}
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      ))}
                    </div>
                  );
                })()
            }
          </div>
        )}

        {/* ════ CHAT ════ */}
        {tab==="chat" && (
          <div className="fade">
            <h2 style={{fontSize:18,fontWeight:900,letterSpacing:1,marginTop:0}}>💬 MANAGER BANTER</h2>
            <div className="card" style={{display:"flex",flexDirection:"column",height:440}}>
              <div style={{flex:1,overflowY:"auto",display:"flex",flexDirection:"column",gap:7,marginBottom:10}}>
                {chat.length===0&&<div style={{textAlign:"center",color:"#546e7a",marginTop:40,fontSize:13}}>No messages yet — say hello to your rivals! 👋</div>}
                {chat.map((m,i)=>{
                  const isMe=m.pid===myPid;
                  return (
                    <div key={i} style={{display:"flex",flexDirection:isMe?"row-reverse":"row",gap:8,alignItems:"flex-end"}}>
                      <div style={{background:isMe?"#1565c0":"#1e2d4a",borderRadius:isMe?"12px 12px 2px 12px":"12px 12px 12px 2px",padding:"8px 12px",maxWidth:"70%"}}>
                        <div style={{fontSize:9,color:isMe?"#90caf9":"#546e7a",marginBottom:3}}>{m.name}</div>
                        <div style={{fontSize:12,color:"#e8eaf6"}}>{m.msg}</div>
                      </div>
                    </div>
                  );
                })}
              </div>
              <div style={{display:"flex",gap:8,borderTop:"1px solid #1e2d4a",paddingTop:10}}>
                <input type="text" placeholder="Say something to your rivals…" value={chatMsg} onChange={e=>setChatMsg(e.target.value)} onKeyDown={e=>e.key==="Enter"&&sendChat()} style={{flex:1}}/>
                <button className="btn bp" onClick={sendChat}>SEND</button>
              </div>
            </div>
          </div>
        )}

      </div>
    </div>
  );
}
