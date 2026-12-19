import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Flag,
  Pause,
  Play,
  RotateCcw,
  Shield,
  Swords,
  Trophy,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { battleAudio } from '../utils/battleAudio';
import { GuideCharacterStatus, SearchGuideCharacter } from './SearchGuideCharacter';

type GameState = 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'GAME_OVER';
type Team = 'blue' | 'red';
type WeaponType = 'sword' | 'bow' | 'hand';

interface Warrior {
  id: string;
  name: string;
  team: Team;
  isPlayer: boolean;
  role: 'sword' | 'bow' | 'hand' | 'cavalry';
  weapon: WeaponType;
  onHorse: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  respawnTimer: number;
  deathTimer: number;
  attackCooldown: number;
  swingAnim: number; // >0 shows sword/hand slash arc
  dashCooldown: number;
  dashTimer: number;
  hurtFlash: number;
  spawnAura: number;
  kills: number;
  deaths: number;
  stridePhase: number;
}

interface Arrow {
  id: number;
  team: Team;
  ownerId: string;
  ownerName: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  damage: number;
  life: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

interface FloatingText {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
}

interface KillFeedEntry {
  id: number;
  killerTeam: Team;
  text: string;
}

interface SavedBattleStats {
  matchesWon: number;
  matchesPlayed: number;
  bestPlayerKills: number;
}

const WORLD_W = 1160;
const WORLD_H = 620;
const BLUE_FORT_X = 115;
const RED_FORT_X = 1045;
const CITADEL_X = WORLD_W / 2;
const CITADEL_Y = WORLD_H / 2;
const CITADEL_RADIUS = 88;
const STATS_STORAGE_KEY = 'smart-zone-fort-war-stats-v1';

const OBSTACLES = [
  { x: 375, y: 175, r: 26 },
  { x: 375, y: 445, r: 26 },
  { x: 785, y: 175, r: 26 },
  { x: 785, y: 445, r: 26 },
];

function loadBattleStats(): SavedBattleStats {
  try {
    const raw = localStorage.getItem(STATS_STORAGE_KEY);
    if (!raw) return { matchesWon: 0, matchesPlayed: 0, bestPlayerKills: 0 };
    const p = JSON.parse(raw) as Partial<SavedBattleStats>;
    return {
      matchesWon: Number(p.matchesWon || 0),
      matchesPlayed: Number(p.matchesPlayed || 0),
      bestPlayerKills: Number(p.bestPlayerKills || 0),
    };
  } catch {
    return { matchesWon: 0, matchesPlayed: 0, bestPlayerKills: 0 };
  }
}

function saveBattleStats(stats: SavedBattleStats) {
  try {
    localStorage.setItem(STATS_STORAGE_KEY, JSON.stringify(stats));
  } catch {
    // ignore
  }
}

function clamp(v: number, min: number, max: number) {
  return Math.max(min, Math.min(max, v));
}

function dist(ax: number, ay: number, bx: number, by: number) {
  return Math.hypot(bx - ax, by - ay);
}

function getSpawnPoint(team: Team, idx: number): { x: number; y: number } {
  const spreadY = ((idx % 7) - 3) * 62;
  if (team === 'blue') {
    return { x: 138 + (idx % 3) * 28, y: clamp(WORLD_H / 2 + spreadY, 95, WORLD_H - 95) };
  }
  return { x: WORLD_W - 138 - (idx % 3) * 28, y: clamp(WORLD_H / 2 + spreadY, 95, WORLD_H - 95) };
}

function createArmyRoster(): Warrior[] {
  const roster: Warrior[] = [];

  // Blue Player (Team Captain)
  const pSpawn = getSpawnPoint('blue', 3);
  roster.push({
    id: 'player',
    name: 'Aap (Commander)',
    team: 'blue',
    isPlayer: true,
    role: 'sword',
    weapon: 'sword',
    onHorse: true,
    x: pSpawn.x,
    y: pSpawn.y,
    vx: 0,
    vy: 0,
    angle: 0,
    hp: 210,
    maxHp: 210,
    alive: true,
    respawnTimer: 0,
    deathTimer: 0,
    attackCooldown: 0,
    swingAnim: 0,
    dashCooldown: 0,
    dashTimer: 0,
    hurtFlash: 0,
    spawnAura: 1.5,
    kills: 0,
    deaths: 0,
    stridePhase: 0,
  });

  const roleList: Array<Warrior['role']> = [
    'sword',
    'sword',
    'sword',
    'bow',
    'bow',
    'bow',
    'hand',
    'hand',
    'cavalry',
    'cavalry',
    'sword',
  ];

  // 11 Blue AI Warriors (total 12 Blue)
  roleList.forEach((role, idx) => {
    const sp = getSpawnPoint('blue', idx);
    const onHorse = role === 'cavalry';
    const weapon: WeaponType = role === 'bow' ? 'bow' : role === 'hand' ? 'hand' : 'sword';
    const maxHp = onHorse ? 145 : role === 'hand' ? 120 : role === 'bow' ? 85 : 115;
    roster.push({
      id: `blue-${idx}`,
      name:
        role === 'cavalry'
          ? `Blue Sawar ${idx}`
          : role === 'bow'
            ? `Blue Teerandaz ${idx}`
            : role === 'hand'
              ? `Blue Pehalwan ${idx}`
              : `Blue Talwarbaz ${idx}`,
      team: 'blue',
      isPlayer: false,
      role,
      weapon,
      onHorse,
      x: sp.x,
      y: sp.y,
      vx: 0,
      vy: 0,
      angle: 0,
      hp: maxHp,
      maxHp,
      alive: true,
      respawnTimer: 0,
      deathTimer: 0,
      attackCooldown: Math.random() * 0.6,
      swingAnim: 0,
      dashCooldown: 0,
      dashTimer: 0,
      hurtFlash: 0,
      spawnAura: 1.0,
      kills: 0,
      deaths: 0,
      stridePhase: Math.random() * Math.PI * 2,
    });
  });

  // 12 Red AI Warriors
  const redRoles: Array<Warrior['role']> = [
    'sword',
    'sword',
    'sword',
    'sword',
    'bow',
    'bow',
    'bow',
    'hand',
    'hand',
    'hand',
    'cavalry',
    'cavalry',
  ];

  redRoles.forEach((role, idx) => {
    const sp = getSpawnPoint('red', idx);
    const onHorse = role === 'cavalry';
    const weapon: WeaponType = role === 'bow' ? 'bow' : role === 'hand' ? 'hand' : 'sword';
    const maxHp = onHorse ? 145 : role === 'hand' ? 120 : role === 'bow' ? 85 : 115;
    roster.push({
      id: `red-${idx}`,
      name:
        role === 'cavalry'
          ? `Red Sawar ${idx}`
          : role === 'bow'
            ? `Red Teerandaz ${idx}`
            : role === 'hand'
              ? `Red Pehalwan ${idx}`
              : `Red Talwarbaz ${idx}`,
      team: 'red',
      isPlayer: false,
      role,
      weapon,
      onHorse,
      x: sp.x,
      y: sp.y,
      vx: 0,
      vy: 0,
      angle: Math.PI,
      hp: maxHp,
      maxHp,
      alive: true,
      respawnTimer: 0,
      deathTimer: 0,
      attackCooldown: Math.random() * 0.6,
      swingAnim: 0,
      dashCooldown: 0,
      dashTimer: 0,
      hurtFlash: 0,
      spawnAura: 1.0,
      kills: 0,
      deaths: 0,
      stridePhase: Math.random() * Math.PI * 2,
    });
  });

  return roster;
}

export function FortConquestGame() {
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [targetKills, setTargetKills] = useState<number>(200);
  const [blueKills, setBlueKills] = useState(0);
  const [redKills, setRedKills] = useState(0);
  const [winner, setWinner] = useState<Team | null>(null);
  const [playerStats, setPlayerStats] = useState({
    hp: 210,
    maxHp: 210,
    kills: 0,
    deaths: 0,
    alive: true,
    respawnSec: 0,
    weapon: 'sword' as WeaponType,
    onHorse: true,
  });
  const [citadelOwner, setCitadelOwner] = useState<'neutral' | Team>('neutral');
  const [citadelMeter, setCitadelMeter] = useState(0); // -100 red .. +100 blue
  const [killFeed, setKillFeed] = useState<KillFeedEntry[]>([]);
  const [isMuted, setIsMuted] = useState(false);
  const [matchElapsedSec, setMatchElapsedSec] = useState(0);
  const [savedStats, setSavedStats] = useState<SavedBattleStats>(() => loadBattleStats());

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const simRef = useRef<{
    warriors: Warrior[];
    arrows: Arrow[];
    particles: Particle[];
    floaters: FloatingText[];
    blueKills: number;
    redKills: number;
    citadelMeter: number;
    citadelOwner: 'neutral' | Team;
    nextArrowId: number;
    nextFeedId: number;
    elapsedSec: number;
    targetKills: number;
    worldTime: number;
  }>({
    warriors: createArmyRoster(),
    arrows: [],
    particles: [],
    floaters: [],
    blueKills: 0,
    redKills: 0,
    citadelMeter: 0,
    citadelOwner: 'neutral',
    nextArrowId: 1,
    nextFeedId: 1,
    elapsedSec: 0,
    targetKills: 200,
    worldTime: 0,
  });

  const inputRef = useRef<{
    up: boolean;
    down: boolean;
    left: boolean;
    right: boolean;
    attackHeld: boolean;
    dashQueued: boolean;
    joyX: number;
    joyY: number;
    mouseActive: boolean;
    mouseX: number;
    mouseY: number;
  }>({
    up: false,
    down: false,
    left: false,
    right: false,
    attackHeld: false,
    dashQueued: false,
    joyX: 0,
    joyY: 0,
    mouseActive: false,
    mouseX: WORLD_W / 2,
    mouseY: WORLD_H / 2,
  });

  const joystickTouchRef = useRef<{ active: boolean; centerX: number; centerY: number }>({
    active: false,
    centerX: 0,
    centerY: 0,
  });

  const gameStateRef = useRef<GameState>(gameState);
  useEffect(() => {
    gameStateRef.current = gameState;
  }, [gameState]);

  const toggleMute = () => {
    const next = !isMuted;
    setIsMuted(next);
    battleAudio.setMuted(next);
  };

  const resetAndStartGame = useCallback(
    (goalKills = targetKills) => {
      const roster = createArmyRoster();
      simRef.current = {
        warriors: roster,
        arrows: [],
        particles: [],
        floaters: [],
        blueKills: 0,
        redKills: 0,
        citadelMeter: 0,
        citadelOwner: 'neutral',
        nextArrowId: 1,
        nextFeedId: 1,
        elapsedSec: 0,
        targetKills: goalKills,
        worldTime: 0,
      };
      setBlueKills(0);
      setRedKills(0);
      setWinner(null);
      setCitadelOwner('neutral');
      setCitadelMeter(0);
      setKillFeed([]);
      setMatchElapsedSec(0);
      setPlayerStats({
        hp: 210,
        maxHp: 210,
        kills: 0,
        deaths: 0,
        alive: true,
        respawnSec: 0,
        weapon: 'sword',
        onHorse: true,
      });
      setGameState('PLAYING');
      battleAudio.playWarHorn();
    },
    [targetKills]
  );

  const selectWeapon = useCallback((weapon: WeaponType) => {
    const player = simRef.current.warriors.find((w) => w.isPlayer);
    if (!player) return;
    player.weapon = weapon;
    setPlayerStats((prev) => ({ ...prev, weapon }));
  }, []);

  const togglePlayerHorse = useCallback(() => {
    const player = simRef.current.warriors.find((w) => w.isPlayer);
    if (!player || !player.alive) return;
    player.onHorse = !player.onHorse;
    if (player.onHorse) {
      player.maxHp = 210;
      player.hp = Math.min(210, player.hp + 45);
      simRef.current.floaters.push({
        x: player.x,
        y: player.y - 26,
        text: 'Horse Mounted!',
        color: '#818CF8',
        life: 0.9,
      });
      battleAudio.playHorseHoof();
    } else {
      player.maxHp = 155;
      player.hp = Math.min(155, player.hp);
      simRef.current.floaters.push({
        x: player.x,
        y: player.y - 26,
        text: 'Dismounted',
        color: '#CBD5E1',
        life: 0.8,
      });
    }
    setPlayerStats((prev) => ({
      ...prev,
      onHorse: player.onHorse,
      hp: Math.ceil(player.hp),
      maxHp: player.maxHp,
    }));
  }, []);

  const triggerPlayerDash = useCallback(() => {
    inputRef.current.dashQueued = true;
  }, []);

  // Keyboard Listeners (WASD / Arrows / 1-2-3 / H / Space / Shift / P)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (gameStateRef.current !== 'PLAYING') {
        if (e.key.toLowerCase() === 'p' && gameStateRef.current === 'PAUSED') {
          setGameState('PLAYING');
        }
        return;
      }
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      const k = e.key.toLowerCase();
      if (k === 'w' || e.key === 'ArrowUp') {
        e.preventDefault();
        inputRef.current.up = true;
      } else if (k === 's' || e.key === 'ArrowDown') {
        e.preventDefault();
        inputRef.current.down = true;
      } else if (k === 'a' || e.key === 'ArrowLeft') {
        e.preventDefault();
        inputRef.current.left = true;
      } else if (k === 'd' || e.key === 'ArrowRight') {
        e.preventDefault();
        inputRef.current.right = true;
      } else if (k === ' ') {
        e.preventDefault();
        inputRef.current.attackHeld = true;
      } else if (k === 'shift') {
        inputRef.current.dashQueued = true;
      } else if (k === '1') {
        selectWeapon('sword');
      } else if (k === '2') {
        selectWeapon('bow');
      } else if (k === '3') {
        selectWeapon('hand');
      } else if (k === 'h') {
        togglePlayerHorse();
      } else if (k === 'p') {
        setGameState('PAUSED');
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === 'w' || e.key === 'ArrowUp') inputRef.current.up = false;
      else if (k === 's' || e.key === 'ArrowDown') inputRef.current.down = false;
      else if (k === 'a' || e.key === 'ArrowLeft') inputRef.current.left = false;
      else if (k === 'd' || e.key === 'ArrowRight') inputRef.current.right = false;
      else if (k === ' ') inputRef.current.attackHeld = false;
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [selectWeapon, togglePlayerHorse]);

  // Main 60FPS Simulation & Render Loop
  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();
    let hudSyncAccum = 0;

    const pushFeed = (killerTeam: Team, text: string) => {
      const sim = simRef.current;
      const entry: KillFeedEntry = { id: sim.nextFeedId++, killerTeam, text };
      setKillFeed((prev) => [entry, ...prev].slice(0, 4));
    };

    const spawnParticles = (x: number, y: number, color: string, count: number, speed = 130) => {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = speed * (0.35 + Math.random() * 0.85);
        simRef.current.particles.push({
          x,
          y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp,
          life: 0.35 + Math.random() * 0.25,
          maxLife: 0.6,
          color,
          size: 2.2 + Math.random() * 2.5,
        });
      }
    };

    const applyDamage = (
      attacker: Warrior | null,
      attackerTeam: Team,
      attackerName: string,
      target: Warrior,
      dmg: number,
      knockX: number,
      knockY: number,
      isCrit = false
    ) => {
      if (!target.alive || target.spawnAura > 0.4) return;
      target.hp -= dmg;
      target.hurtFlash = 0.16;
      target.x = clamp(target.x + knockX, 95, WORLD_W - 95);
      target.y = clamp(target.y + knockY, 45, WORLD_H - 45);

      simRef.current.floaters.push({
        x: target.x + (Math.random() - 0.5) * 12,
        y: target.y - 22,
        text: isCrit ? `CRIT -${Math.round(dmg)}` : `-${Math.round(dmg)}`,
        color: isCrit ? '#F59E0B' : target.team === 'red' ? '#FCA5A5' : '#93C5FD',
        life: 0.65,
      });

      if (target.hp <= 0) {
        target.hp = 0;
        target.alive = false;
        target.deaths += 1;
        target.deathTimer = 0.55;
        // Repeatedly respawn every killed fighter until match finishes at 200 kills!
        target.respawnTimer = target.isPlayer ? 2.4 : 2.1 + Math.random() * 0.8;

        if (attacker) {
          attacker.kills += 1;
        }
        if (attackerTeam === 'blue') {
          simRef.current.blueKills += 1;
        } else {
          simRef.current.redKills += 1;
        }

        spawnParticles(target.x, target.y, target.team === 'blue' ? '#60A5FA' : '#F87171', 12, 160);
        if (attacker?.isPlayer || target.isPlayer) {
          pushFeed(attackerTeam, `${attackerName} defeated ${target.name}`);
        } else if (Math.random() < 0.45) {
          pushFeed(attackerTeam, `${attackerName} -> ${target.name}`);
        }
      }
    };

    const performMelee = (w: Warrior, weapon: WeaponType) => {
      const isSword = weapon === 'sword';
      const range = isSword ? (w.onHorse ? 64 : 54) : 42;
      const baseDmg = isSword ? (w.onHorse ? 42 : 34) : 25;
      const cooldown = isSword ? 0.38 : 0.22;
      const arcHalf = isSword ? 1.25 : 0.95;

      w.attackCooldown = cooldown;
      w.swingAnim = 0.22;
      if (w.isPlayer) {
        if (isSword) battleAudio.playSwordSlash();
        else battleAudio.playPunchHit();
      }

      let hitAny = false;
      for (const other of simRef.current.warriors) {
        if (!other.alive || other.team === w.team) continue;
        const d = dist(w.x, w.y, other.x, other.y);
        if (d > range) continue;
        const dirToTarget = Math.atan2(other.y - w.y, other.x - w.x);
        let diff = dirToTarget - w.angle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        if (Math.abs(diff) <= arcHalf || d < 26) {
          const boost =
            simRef.current.citadelOwner === w.team ? 1.15 : 1.0;
          const isCrit = Math.random() < (isSword ? 0.22 : 0.16);
          const dmg = baseDmg * boost * (isCrit ? 1.45 : 1);
          const knockForce = isSword ? 12 : 24;
          applyDamage(
            w,
            w.team,
            w.name,
            other,
            dmg,
            Math.cos(dirToTarget) * knockForce,
            Math.sin(dirToTarget) * knockForce,
            isCrit
          );
          spawnParticles(other.x, other.y, isSword ? '#FDE68A' : '#FFFFFF', 5, 95);
          hitAny = true;
        }
      }
      if (hitAny && w.isPlayer && isSword) {
        battleAudio.playSwordHit();
      }
    };

    const shootArrow = (w: Warrior) => {
      w.attackCooldown = w.isPlayer ? 0.34 : 0.95 + Math.random() * 0.45;
      w.swingAnim = 0.16;
      if (w.isPlayer) battleAudio.playBowShoot();

      const speed = 560;
      const spread = w.isPlayer ? 0 : (Math.random() - 0.5) * 0.14;
      const a = w.angle + spread;
      const boost = simRef.current.citadelOwner === w.team ? 1.15 : 1.0;
      simRef.current.arrows.push({
        id: simRef.current.nextArrowId++,
        team: w.team,
        ownerId: w.id,
        ownerName: w.name,
        x: w.x + Math.cos(a) * 20,
        y: w.y + Math.sin(a) * 20,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed,
        angle: a,
        damage: (w.isPlayer ? 32 : 22) * boost,
        life: 1.05,
      });
    };

    const stepSimulation = (dt: number) => {
      const sim = simRef.current;
      sim.worldTime += dt;
      sim.elapsedSec += dt;

      // Update Particles
      for (let i = sim.particles.length - 1; i >= 0; i--) {
        const p = sim.particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.92;
        p.vy *= 0.92;
        p.life -= dt;
        if (p.life <= 0) sim.particles.splice(i, 1);
      }

      // Update Floating Texts
      for (let i = sim.floaters.length - 1; i >= 0; i--) {
        const f = sim.floaters[i];
        f.y -= 28 * dt;
        f.life -= dt;
        if (f.life <= 0) sim.floaters.splice(i, 1);
      }

      // Update Warriors & Respawns
      let blueInCitadel = 0;
      let redInCitadel = 0;

      sim.warriors.forEach((w, idx) => {
        if (!w.alive) {
          if (w.deathTimer > 0) w.deathTimer = Math.max(0, w.deathTimer - dt);
          w.respawnTimer -= dt;
          if (w.respawnTimer <= 0) {
            // Revive at Fort Gate repeatedly until 200-kill victory!
            const sp = getSpawnPoint(w.team, idx);
            w.x = sp.x;
            w.y = sp.y;
            w.hp = w.maxHp;
            w.alive = true;
            w.hurtFlash = 0;
            w.spawnAura = 1.6;
            w.angle = w.team === 'blue' ? 0 : Math.PI;
            sim.floaters.push({
              x: w.x,
              y: w.y - 26,
              text: 'ZINDA!',
              color: '#34D399',
              life: 0.85,
            });
            if (w.isPlayer) battleAudio.playRespawn();
          }
          return;
        }

        if (w.attackCooldown > 0) w.attackCooldown = Math.max(0, w.attackCooldown - dt);
        if (w.swingAnim > 0) w.swingAnim = Math.max(0, w.swingAnim - dt);
        if (w.dashCooldown > 0) w.dashCooldown = Math.max(0, w.dashCooldown - dt);
        if (w.dashTimer > 0) w.dashTimer = Math.max(0, w.dashTimer - dt);
        if (w.hurtFlash > 0) w.hurtFlash = Math.max(0, w.hurtFlash - dt);
        if (w.spawnAura > 0) w.spawnAura = Math.max(0, w.spawnAura - dt);

        if (dist(w.x, w.y, CITADEL_X, CITADEL_Y) <= CITADEL_RADIUS) {
          if (w.team === 'blue') blueInCitadel += 1;
          else redInCitadel += 1;
        }

        const moraleSpeed = sim.citadelOwner === w.team ? 1.12 : 1.0;

        if (w.isPlayer) {
          const inp = inputRef.current;
          let mx = inp.joyX;
          let my = inp.joyY;
          if (inp.left) mx -= 1;
          if (inp.right) mx += 1;
          if (inp.up) my -= 1;
          if (inp.down) my += 1;
          const mLen = Math.hypot(mx, my);
          if (mLen > 1) {
            mx /= mLen;
            my /= mLen;
          }

          if (inp.dashQueued && w.dashCooldown <= 0) {
            w.dashTimer = 0.24;
            w.dashCooldown = 1.6;
            if (w.onHorse) battleAudio.playHorseHoof();
          }
          inp.dashQueued = false;

          const baseSpeed = (w.onHorse ? 235 : 155) * moraleSpeed * (w.dashTimer > 0 ? 1.85 : 1);
          w.vx = mx * baseSpeed;
          w.vy = my * baseSpeed;
          w.x = clamp(w.x + w.vx * dt, 90, WORLD_W - 90);
          w.y = clamp(w.y + w.vy * dt, 44, WORLD_H - 44);

          if (mLen > 0.1) {
            w.stridePhase += dt * (w.onHorse ? 16 : 11);
            if (w.onHorse) battleAudio.playHorseHoof();
          }

          // Horse Cavalry Trample Damage during Dash
          if (w.onHorse && w.dashTimer > 0) {
            for (const other of sim.warriors) {
              if (!other.alive || other.team === w.team) continue;
              if (dist(w.x, w.y, other.x, other.y) < 34) {
                const a = Math.atan2(other.y - w.y, other.x - w.x);
                applyDamage(w, w.team, w.name, other, 18 * dt * 10, Math.cos(a) * 14, Math.sin(a) * 14);
              }
            }
          }

          if (inp.mouseActive) {
            w.angle = Math.atan2(inp.mouseY - w.y, inp.mouseX - w.x);
          } else if (mLen > 0.15) {
            w.angle = Math.atan2(my, mx);
          }

          if (inp.attackHeld && w.attackCooldown <= 0) {
            if (w.weapon === 'bow') shootArrow(w);
            else performMelee(w, w.weapon);
          }
        } else {
          // Smart Tactical AI Fighter
          let nearestEnemy: Warrior | null = null;
          let nearestDist = Infinity;
          for (const other of sim.warriors) {
            if (!other.alive || other.team === w.team) continue;
            const d = dist(w.x, w.y, other.x, other.y);
            if (d < nearestDist) {
              nearestDist = d;
              nearestEnemy = other;
            }
          }

          const enemyFortX = w.team === 'blue' ? RED_FORT_X - 45 : BLUE_FORT_X + 45;
          const targetX = nearestEnemy ? nearestEnemy.x : enemyFortX;
          const targetY = nearestEnemy ? nearestEnemy.y : CITADEL_Y;

          const angleToTarget = Math.atan2(targetY - w.y, targetX - w.x);
          w.angle = angleToTarget;

          const preferredRange = w.weapon === 'bow' ? 275 : w.onHorse ? 44 : 36;
          const baseSpeed =
            (w.onHorse ? 175 : w.weapon === 'bow' ? 108 : w.weapon === 'hand' ? 132 : 122) *
            moraleSpeed;

          let moveScale = 1;
          if (nearestEnemy && nearestDist < preferredRange * 0.85) {
            moveScale = w.weapon === 'bow' ? -0.65 : 0; // Archers kite back slightly!
          }

          // Subtle separation so warriors form realistic battle lines instead of overlapping
          let sepX = 0;
          let sepY = 0;
          for (const ally of sim.warriors) {
            if (ally === w || !ally.alive) continue;
            const sd = dist(w.x, w.y, ally.x, ally.y);
            if (sd > 0 && sd < 28) {
              sepX += ((w.x - ally.x) / sd) * 38;
              sepY += ((w.y - ally.y) / sd) * 38;
            }
          }

          w.vx = Math.cos(angleToTarget) * baseSpeed * moveScale + sepX;
          w.vy = Math.sin(angleToTarget) * baseSpeed * moveScale + sepY;
          w.x = clamp(w.x + w.vx * dt, 90, WORLD_W - 90);
          w.y = clamp(w.y + w.vy * dt, 44, WORLD_H - 44);
          if (Math.hypot(w.vx, w.vy) > 15) {
            w.stridePhase += dt * (w.onHorse ? 14 : 9);
          }

          if (nearestEnemy && w.attackCooldown <= 0) {
            if (w.weapon === 'bow' && nearestDist <= 380) {
              shootArrow(w);
            } else if (w.weapon !== 'bow' && nearestDist <= preferredRange + 14) {
              performMelee(w, w.weapon);
            }
          }
        }

        // Obstacle soft collision
        for (const obs of OBSTACLES) {
          const od = dist(w.x, w.y, obs.x, obs.y);
          const minD = obs.r + 16;
          if (od > 0 && od < minD) {
            const push = minD - od;
            w.x += ((w.x - obs.x) / od) * push;
            w.y += ((w.y - obs.y) / od) * push;
          }
        }
      });

      // Central Fort Citadel Capture Progress
      if (blueInCitadel > redInCitadel) {
        sim.citadelMeter = Math.min(100, sim.citadelMeter + (blueInCitadel - redInCitadel) * 14 * dt);
      } else if (redInCitadel > blueInCitadel) {
        sim.citadelMeter = Math.max(-100, sim.citadelMeter - (redInCitadel - blueInCitadel) * 14 * dt);
      }
      const prevOwner = sim.citadelOwner;
      if (sim.citadelMeter >= 85) sim.citadelOwner = 'blue';
      else if (sim.citadelMeter <= -85) sim.citadelOwner = 'red';
      else if (Math.abs(sim.citadelMeter) < 25) sim.citadelOwner = 'neutral';

      if (prevOwner !== sim.citadelOwner && sim.citadelOwner !== 'neutral') {
        battleAudio.playWarHorn();
        sim.floaters.push({
          x: CITADEL_X,
          y: CITADEL_Y - 45,
          text: sim.citadelOwner === 'blue' ? 'BLUE CAPTURED CENTRAL FORT!' : 'RED CAPTURED CENTRAL FORT!',
          color: sim.citadelOwner === 'blue' ? '#60A5FA' : '#F87171',
          life: 1.8,
        });
      }

      // Update Flying Arrows
      for (let i = sim.arrows.length - 1; i >= 0; i--) {
        const ar = sim.arrows[i];
        ar.x += ar.vx * dt;
        ar.y += ar.vy * dt;
        ar.life -= dt;

        let removeArrow =
          ar.life <= 0 || ar.x < 75 || ar.x > WORLD_W - 75 || ar.y < 25 || ar.y > WORLD_H - 25;

        if (!removeArrow) {
          for (const obs of OBSTACLES) {
            if (dist(ar.x, ar.y, obs.x, obs.y) <= obs.r) {
              spawnParticles(ar.x, ar.y, '#D6D3D1', 4, 60);
              removeArrow = true;
              break;
            }
          }
        }

        if (!removeArrow) {
          for (const target of sim.warriors) {
            if (!target.alive || target.team === ar.team) continue;
            if (dist(ar.x, ar.y, target.x, target.y) <= (target.onHorse ? 22 : 16)) {
              const owner = sim.warriors.find((u) => u.id === ar.ownerId) || null;
              applyDamage(
                owner,
                ar.team,
                ar.ownerName,
                target,
                ar.damage,
                Math.cos(ar.angle) * 7,
                Math.sin(ar.angle) * 7
              );
              spawnParticles(ar.x, ar.y, '#FBBF24', 5, 90);
              removeArrow = true;
              break;
            }
          }
        }

        if (removeArrow) {
          sim.arrows.splice(i, 1);
        }
      }

      // Check 200-Kill Victory Condition
      if (sim.blueKills >= sim.targetKills || sim.redKills >= sim.targetKills) {
        const winTeam: Team = sim.blueKills >= sim.targetKills ? 'blue' : 'red';
        const player = sim.warriors.find((u) => u.isPlayer);
        setBlueKills(sim.blueKills);
        setRedKills(sim.redKills);
        setWinner(winTeam);
        setGameState('GAME_OVER');
        battleAudio.playVictory();

        setSavedStats((prev) => {
          const updated: SavedBattleStats = {
            matchesPlayed: prev.matchesPlayed + 1,
            matchesWon: prev.matchesWon + (winTeam === 'blue' ? 1 : 0),
            bestPlayerKills: Math.max(prev.bestPlayerKills, player?.kills || 0),
          };
          saveBattleStats(updated);
          return updated;
        });
      }
    };

    const drawCanvas = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const sim = simRef.current;
      const t = sim.worldTime;

      // 1. Battlefield Ground (60% Natural Earth/Grass Tone)
      const grad = ctx.createLinearGradient(0, 0, WORLD_W, 0);
      grad.addColorStop(0, '#1D3326');
      grad.addColorStop(0.5, '#2A3F2B');
      grad.addColorStop(1, '#312323');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, WORLD_W, WORLD_H);

      // Dusty War Road Connecting Blue Fort -> Citadel -> Red Fort
      ctx.fillStyle = 'rgba(146, 118, 86, 0.28)';
      ctx.beginPath();
      ctx.roundRect(80, WORLD_H / 2 - 58, WORLD_W - 160, 116, 28);
      ctx.fill();

      // Subtle Battlefield Grass Markings
      ctx.strokeStyle = 'rgba(255,255,255,0.04)';
      ctx.lineWidth = 1;
      for (let gx = 160; gx < WORLD_W - 160; gx += 120) {
        ctx.beginPath();
        ctx.moveTo(gx, 40);
        ctx.lineTo(gx, WORLD_H - 40);
        ctx.stroke();
      }

      // 2. Central Hill Fort / Capture Zone
      ctx.save();
      ctx.beginPath();
      ctx.arc(CITADEL_X, CITADEL_Y, CITADEL_RADIUS, 0, Math.PI * 2);
      ctx.fillStyle =
        sim.citadelOwner === 'blue'
          ? 'rgba(67, 56, 202, 0.22)'
          : sim.citadelOwner === 'red'
            ? 'rgba(220, 38, 38, 0.22)'
            : 'rgba(255, 255, 255, 0.08)';
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle =
        sim.citadelOwner === 'blue'
          ? '#818CF8'
          : sim.citadelOwner === 'red'
            ? '#F87171'
            : '#CBD5E1';
      ctx.setLineDash([8, 6]);
      ctx.stroke();
      ctx.restore();

      // Central Fort Flagpole & Waving Pennant
      ctx.fillStyle = '#475569';
      ctx.fillRect(CITADEL_X - 2, CITADEL_Y - 38, 4, 42);
      const wave = Math.sin(t * 5) * 4;
      ctx.fillStyle =
        sim.citadelOwner === 'blue'
          ? '#4F46E5'
          : sim.citadelOwner === 'red'
            ? '#DC2626'
            : '#94A3B8';
      ctx.beginPath();
      ctx.moveTo(CITADEL_X + 2, CITADEL_Y - 38);
      ctx.lineTo(CITADEL_X + 34, CITADEL_Y - 30 + wave);
      ctx.lineTo(CITADEL_X + 2, CITADEL_Y - 20);
      ctx.closePath();
      ctx.fill();

      // 3. West Blue Fort & East Red Fort Stone Ramparts
      const drawFort = (isBlue: boolean) => {
        const fx = isBlue ? 0 : WORLD_W - 88;
        ctx.fillStyle = isBlue ? '#1E293B' : '#291D1D';
        ctx.fillRect(fx, 28, 88, WORLD_H - 56);
        ctx.strokeStyle = isBlue ? '#4F46E5' : '#DC2626';
        ctx.lineWidth = 3;
        ctx.strokeRect(fx + 1, 29, 86, WORLD_H - 58);

        // Crenellations & Towers
        ctx.fillStyle = isBlue ? '#334155' : '#452727';
        for (let wy = 45; wy < WORLD_H - 70; wy += 48) {
          ctx.fillRect(isBlue ? fx + 72 : fx - 4, wy, 20, 26);
        }
        // Fort Gate Arch
        ctx.fillStyle = isBlue ? '#4338CA' : '#B91C1C';
        ctx.beginPath();
        ctx.roundRect(isBlue ? fx + 62 : fx - 2, WORLD_H / 2 - 46, 28, 92, 10);
        ctx.fill();

        // Fluttering Team Banner on Top & Bottom Towers
        [68, WORLD_H - 68].forEach((by) => {
          const cx = isBlue ? 44 : WORLD_W - 44;
          ctx.fillStyle = '#0F172A';
          ctx.beginPath();
          ctx.arc(cx, by, 22, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = isBlue ? '#6366F1' : '#EF4444';
          ctx.beginPath();
          ctx.moveTo(cx, by - 14);
          ctx.lineTo(cx + (isBlue ? 24 : -24), by - 6 + wave);
          ctx.lineTo(cx, by + 4);
          ctx.closePath();
          ctx.fill();
        });
      };
      drawFort(true);
      drawFort(false);

      // 4. Battlefield Wooden Barricades / Boulders
      for (const obs of OBSTACLES) {
        ctx.fillStyle = '#4A3728';
        ctx.beginPath();
        ctx.arc(obs.x, obs.y, obs.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#785A40';
        ctx.lineWidth = 3;
        ctx.stroke();
      }

      // 5. Render Warriors (Dead bodies fade briefly, Live warriors with Horse/Weapons/HP)
      for (const w of sim.warriors) {
        if (!w.alive) {
          if (w.deathTimer > 0) {
            ctx.save();
            ctx.globalAlpha = w.deathTimer / 0.55;
            ctx.translate(w.x, w.y);
            ctx.rotate(w.angle + 1.2);
            ctx.fillStyle = w.team === 'blue' ? '#3B82F6' : '#EF4444';
            ctx.fillRect(-10, -5, 20, 10);
            ctx.restore();
          }
          continue;
        }

        ctx.save();
        ctx.translate(w.x, w.y);

        // Respawn Protective Aura
        if (w.spawnAura > 0) {
          ctx.beginPath();
          ctx.arc(0, 0, 26, 0, Math.PI * 2);
          ctx.strokeStyle = 'rgba(52, 211, 153, 0.7)';
          ctx.lineWidth = 2.5;
          ctx.stroke();
        }

        // Player Gold Ring Highlight
        if (w.isPlayer) {
          ctx.beginPath();
          ctx.arc(0, 0, w.onHorse ? 26 : 19, 0, Math.PI * 2);
          ctx.strokeStyle = '#FBBF24';
          ctx.lineWidth = 2.5;
          ctx.stroke();
        }

        ctx.save();
        ctx.rotate(w.angle);

        // Animated Galloping War Horse underneath Rider!
        if (w.onHorse) {
          const gallop = Math.sin(w.stridePhase) * 4;
          // Horse body
          ctx.fillStyle = w.team === 'blue' ? '#78350F' : '#3F271E';
          ctx.beginPath();
          ctx.ellipse(0, 0, 19, 10, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = w.team === 'blue' ? '#93C5FD' : '#FCA5A5';
          ctx.lineWidth = 1.5;
          ctx.stroke();
          // Horse head & neck
          ctx.fillStyle = w.team === 'blue' ? '#92400E' : '#573226';
          ctx.beginPath();
          ctx.ellipse(17 + gallop * 0.25, 0, 7, 4.5, 0, 0, Math.PI * 2);
          ctx.fill();
          // Galloping legs
          ctx.strokeStyle = '#291811';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(10, -8);
          ctx.lineTo(13 + gallop, -13);
          ctx.moveTo(10, 8);
          ctx.lineTo(13 - gallop, 13);
          ctx.moveTo(-11, -8);
          ctx.lineTo(-14 - gallop, -13);
          ctx.moveTo(-11, 8);
          ctx.lineTo(-14 + gallop, 13);
          ctx.stroke();
        }

        // Warrior Shield / Torso
        ctx.fillStyle =
          w.hurtFlash > 0
            ? '#FFFFFF'
            : w.team === 'blue'
              ? w.isPlayer
                ? '#4F46E5'
                : '#2563EB'
              : '#DC2626';
        ctx.beginPath();
        ctx.arc(0, 0, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = w.isPlayer ? '#FDE047' : '#0F172A';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Weapon Visual (Talwar / Teer-Kaman / Haath)
        if (w.weapon === 'sword') {
          const swingOffset = w.swingAnim > 0 ? (0.22 - w.swingAnim) * 9 - 0.8 : -0.3;
          ctx.save();
          ctx.rotate(swingOffset);
          ctx.fillStyle = '#E2E8F0';
          ctx.fillRect(8, -2, 22, 4);
          ctx.fillStyle = '#F59E0B';
          ctx.fillRect(7, -5, 4, 10);
          ctx.restore();
          if (w.swingAnim > 0.05) {
            ctx.beginPath();
            ctx.arc(0, 0, w.onHorse ? 42 : 34, -1.0, 1.0);
            ctx.strokeStyle = 'rgba(253, 224, 71, 0.75)';
            ctx.lineWidth = 4;
            ctx.stroke();
          }
        } else if (w.weapon === 'bow') {
          ctx.strokeStyle = '#D97706';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(8, 0, 11, -1.1, 1.1);
          ctx.stroke();
          ctx.strokeStyle = '#F8FAFC';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(13, -9);
          ctx.lineTo(13, 9);
          ctx.stroke();
        } else {
          // Haath (Hand-to-hand Boxing/Brawler fists)
          const punchPush = w.swingAnim > 0 ? 11 : 0;
          ctx.fillStyle = '#FDE68A';
          ctx.beginPath();
          ctx.arc(12 + punchPush, -7, 4.2, 0, Math.PI * 2);
          ctx.arc(12 + (w.swingAnim > 0.1 ? 0 : punchPush), 7, 4.2, 0, Math.PI * 2);
          ctx.fill();
        }

        // Helmet Crest
        ctx.fillStyle = w.isPlayer ? '#FACC15' : '#E2E8F0';
        ctx.beginPath();
        ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();

        // Compact HP Bar above Warrior
        const barW = w.isPlayer ? 36 : 24;
        const hpRatio = clamp(w.hp / w.maxHp, 0, 1);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
        ctx.fillRect(-barW / 2, -26, barW, 4);
        ctx.fillStyle = w.team === 'blue' ? '#60A5FA' : '#F87171';
        ctx.fillRect(-barW / 2, -26, barW * hpRatio, 4);

        ctx.restore();
      }

      // 6. Flying Feathered Arrows
      for (const ar of sim.arrows) {
        ctx.save();
        ctx.translate(ar.x, ar.y);
        ctx.rotate(ar.angle);
        ctx.strokeStyle = ar.team === 'blue' ? '#93C5FD' : '#FCA5A5';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(-14, 0);
        ctx.lineTo(8, 0);
        ctx.stroke();
        ctx.fillStyle = '#F8FAFC';
        ctx.beginPath();
        ctx.moveTo(11, 0);
        ctx.lineTo(5, -3);
        ctx.lineTo(5, 3);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // 7. Particles & Sparks
      for (const p of sim.particles) {
        ctx.save();
        ctx.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 8. Floating Combat Numbers & Respawn Callouts
      ctx.font = 'bold 12px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      for (const f of sim.floaters) {
        ctx.save();
        ctx.globalAlpha = clamp(f.life / 0.7, 0, 1);
        ctx.fillStyle = f.color;
        ctx.fillText(f.text, f.x, f.y);
        ctx.restore();
      }
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;

      if (gameStateRef.current === 'PLAYING') {
        stepSimulation(dt);
        hudSyncAccum += dt;
        if (hudSyncAccum >= 0.12) {
          hudSyncAccum = 0;
          const sim = simRef.current;
          const p = sim.warriors.find((u) => u.isPlayer);
          setBlueKills(sim.blueKills);
          setRedKills(sim.redKills);
          setCitadelOwner(sim.citadelOwner);
          setCitadelMeter(Math.round(sim.citadelMeter));
          setMatchElapsedSec(Math.floor(sim.elapsedSec));
          if (p) {
            setPlayerStats({
              hp: Math.ceil(p.hp),
              maxHp: p.maxHp,
              kills: p.kills,
              deaths: p.deaths,
              alive: p.alive,
              respawnSec: Math.ceil(p.respawnTimer),
              weapon: p.weapon,
              onHorse: p.onHorse,
            });
          }
        }
      }

      drawCanvas();
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * WORLD_W;
    const y = ((e.clientY - rect.top) / rect.height) * WORLD_H;
    inputRef.current.mouseActive = true;
    inputRef.current.mouseX = x;
    inputRef.current.mouseY = y;
  };

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (gameStateRef.current !== 'PLAYING') return;
    handleCanvasPointerMove(e);
    inputRef.current.attackHeld = true;
  };

  const handleCanvasPointerUp = () => {
    inputRef.current.attackHeld = false;
  };

  const handleJoystickStart = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const rect = e.currentTarget.getBoundingClientRect();
    joystickTouchRef.current = {
      active: true,
      centerX: rect.left + rect.width / 2,
      centerY: rect.top + rect.height / 2,
    };
  };

  const handleJoystickMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!joystickTouchRef.current.active) return;
    const dx = e.clientX - joystickTouchRef.current.centerX;
    const dy = e.clientY - joystickTouchRef.current.centerY;
    const maxR = 36;
    const d = Math.hypot(dx, dy);
    const scale = d > maxR ? maxR / d : 1;
    inputRef.current.joyX = (dx * scale) / maxR;
    inputRef.current.joyY = (dy * scale) / maxR;
    inputRef.current.mouseActive = false;
  };

  const handleJoystickEnd = () => {
    joystickTouchRef.current.active = false;
    inputRef.current.joyX = 0;
    inputRef.current.joyY = 0;
  };

  const guideStatus: GuideCharacterStatus =
    gameState === 'GAME_OVER' ? 'found' : gameState === 'PLAYING' ? 'idle' : 'idle';
  const guideMessage =
    gameState === 'GAME_OVER'
      ? winner === 'blue'
        ? `Zabardast Jeet! Team Blue ne ${targetKills} kills karke Fort Fatah kar liya!`
        : `Koi baat nahi, Enemy Red ${targetKills} kills pahunch gayi — Play Again dabakar badla lo!`
      : undefined;

  const formatTimer = (sec: number) =>
    `${Math.floor(sec / 60)}:${(sec % 60).toString().padStart(2, '0')}`;

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-4 px-4 py-4 sm:px-6 lg:px-8">
      <SearchGuideCharacter
        variant="guide-banner"
        status={guideStatus}
        message={guideMessage}
        idleHints={[
          'Fort Conquest Battle: Talwar (1), Teer-Kaman (2), Haath (3) aur Horse (H) use karke 200 Kills par Fort Fatah karo!',
          'Jab bhi koi soldier kill hoga, woh Fort Gate se dobara zinda (respawn) hokar jang mein laut aayega jab tak 200 kills poore na hon!',
        ]}
      />

      {/* Unobtrusive Top Battle HUD */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E5E8F0] bg-white px-4 py-3 dark:border-[#232A3E] dark:bg-[#131724]">
        {/* Blue Army vs Red Army Scoreboard */}
        <div className="flex flex-1 flex-wrap items-center gap-4 min-w-[260px]">
          <div className="flex items-center gap-2">
            <span className="h-3 w-3 rounded-xs bg-[#4F46E5]" />
            <span className="text-xs font-semibold text-[#111827] dark:text-white whitespace-nowrap">
              Blue Fort
            </span>
            <span className="font-mono text-base font-bold tabular-nums text-[#4338CA] dark:text-[#818CF8]">
              {blueKills} / {targetKills}
            </span>
          </div>

          <div className="h-2.5 flex-1 min-w-[110px] overflow-hidden rounded-full bg-[#E5E8F0] dark:bg-[#232A3E]">
            <div className="flex h-full w-full justify-between">
              <div
                className="h-full bg-[#4F46E5] transition-all duration-150"
                style={{ width: `${Math.min(50, (blueKills / targetKills) * 50)}%` }}
              />
              <div
                className="h-full bg-[#DC2626] transition-all duration-150"
                style={{ width: `${Math.min(50, (redKills / targetKills) * 50)}%` }}
              />
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="font-mono text-base font-bold tabular-nums text-[#DC2626] dark:text-[#F87171]">
              {redKills} / {targetKills}
            </span>
            <span className="text-xs font-semibold text-[#111827] dark:text-white whitespace-nowrap">
              Red Fort
            </span>
            <span className="h-3 w-3 rounded-xs bg-[#DC2626]" />
          </div>
        </div>

        {/* Player Metrics + Controls */}
        <div className="flex flex-wrap items-center gap-3 text-xs text-[#525B6D] dark:text-[#94A3B8]">
          <span className="font-mono tabular-nums">
            HP: <strong className="text-[#111827] dark:text-white">{playerStats.hp}/{playerStats.maxHp}</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">
            Kills: <strong className="text-[#111827] dark:text-white">{playerStats.kills}</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">
            Fort:{' '}
            <strong
              className={
                citadelOwner === 'blue'
                  ? 'text-[#4338CA] dark:text-[#818CF8]'
                  : citadelOwner === 'red'
                    ? 'text-[#DC2626] dark:text-[#F87171]'
                    : 'text-[#111827] dark:text-white'
              }
            >
              {citadelOwner === 'blue' ? 'BLUE' : citadelOwner === 'red' ? 'RED' : `${Math.abs(citadelMeter)}%`}
            </strong>
          </span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">{formatTimer(matchElapsedSec)}</span>

          <button
            type="button"
            onClick={toggleMute}
            aria-label={isMuted ? 'Unmute game sound' : 'Mute game sound'}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#E5E8F0] bg-[#F6F7FB] text-[#111827] hover:border-[#4338CA] dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white"
          >
            {isMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>

          {gameState === 'PLAYING' ? (
            <button
              type="button"
              onClick={() => setGameState('PAUSED')}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#E5E8F0] bg-[#F6F7FB] px-3 py-1.5 text-xs font-semibold text-[#111827] hover:border-[#4338CA] whitespace-nowrap dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white"
            >
              <Pause className="h-3.5 w-3.5" />
              <span>Pause</span>
            </button>
          ) : gameState === 'PAUSED' ? (
            <button
              type="button"
              onClick={() => setGameState('PLAYING')}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#4338CA] px-3 py-1.5 text-xs font-semibold text-white whitespace-nowrap"
            >
              <Play className="h-3.5 w-3.5" />
              <span>Resume</span>
            </button>
          ) : null}
        </div>
      </div>

      {/* Interactive Battlefield Stage */}
      <div className="relative overflow-hidden rounded-2xl border border-[#E5E8F0] bg-[#0B0E17] dark:border-[#232A3E]">
        <canvas
          ref={canvasRef}
          width={WORLD_W}
          height={WORLD_H}
          onPointerMove={handleCanvasPointerMove}
          onPointerDown={handleCanvasPointerDown}
          onPointerUp={handleCanvasPointerUp}
          onPointerLeave={handleCanvasPointerUp}
          className="block aspect-[1160/620] w-full cursor-crosshair touch-none select-none"
        />

        {/* Compact Non-Blocking Kill Feed (Top Right of Stage) */}
        {gameState === 'PLAYING' && killFeed.length > 0 && (
          <div className="pointer-events-none absolute top-3 right-3 flex flex-col items-end gap-1">
            {killFeed.map((entry) => (
              <div
                key={entry.id}
                className="rounded-md bg-[#0B0E17]/75 px-2.5 py-1 text-[11px] font-medium text-white backdrop-blur-xs"
              >
                <span className={entry.killerTeam === 'blue' ? 'text-[#93C5FD]' : 'text-[#FCA5A5]'}>
                  {entry.text}
                </span>
              </div>
            ))}
          </div>
        )}

        {/* Respawn Countdown Notice when Player is Killed */}
        {gameState === 'PLAYING' && !playerStats.alive && (
          <div className="pointer-events-none absolute inset-x-0 top-14 flex justify-center">
            <div className="rounded-xl border border-emerald-400/50 bg-[#0B0E17]/85 px-4 py-2 text-xs font-semibold text-emerald-300">
              Aap kill ho gaye — {playerStats.respawnSec}s mein Blue Fort par dobara Zinda (Respawn) ho rahe hain...
            </div>
          </div>
        )}

        {/* Title Menu Overlay */}
        {gameState === 'TITLE_MENU' && (
          <div className="absolute inset-0 flex items-center justify-center bg-[#0B0E17]/82 p-4 backdrop-blur-xs">
            <div className="w-full max-w-lg rounded-2xl border border-[#232A3E] bg-[#131724] p-6 text-center text-white">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#4338CA] text-white">
                <Swords className="h-6 w-6" />
              </div>
              <h2 className="mt-3 font-display text-2xl font-bold tracking-tight">
                Fort Conquest: 200 Kills War
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[#CBD5E1]">
                Blue Army vs Red Army ki maha-jang! <strong>Talwar</strong>, <strong>Teer-Kaman</strong>,{' '}
                <strong>Haath</strong> aur <strong>War Horse</strong> se ladkar Central Fort fatah karo. Jo team sabse pehle{' '}
                <strong className="text-[#FBBF24]">{targetKills} Kills</strong> karegi woh jitegi — aur har mara hua soldier game khatam hone tak baar-baar{' '}
                <strong className="text-emerald-400">zinda (respawn)</strong> hota rahega!
              </p>

              <div className="mt-4 flex flex-wrap items-center justify-center gap-2 text-xs text-[#94A3B8]">
                <button
                  type="button"
                  onClick={() => setTargetKills(200)}
                  className={`min-h-[36px] rounded-lg border px-3 py-1.5 font-semibold whitespace-nowrap ${
                    targetKills === 200
                      ? 'border-[#6366F1] bg-[#4338CA] text-white'
                      : 'border-[#232A3E] bg-[#0B0E17] text-[#CBD5E1]'
                  }`}
                >
                  200 Kills (Full War)
                </button>
                <button
                  type="button"
                  onClick={() => setTargetKills(100)}
                  className={`min-h-[36px] rounded-lg border px-3 py-1.5 font-semibold whitespace-nowrap ${
                    targetKills === 100
                      ? 'border-[#6366F1] bg-[#4338CA] text-white'
                      : 'border-[#232A3E] bg-[#0B0E17] text-[#CBD5E1]'
                  }`}
                >
                  100 Kills (Medium)
                </button>
                <button
                  type="button"
                  onClick={() => setTargetKills(50)}
                  className={`min-h-[36px] rounded-lg border px-3 py-1.5 font-semibold whitespace-nowrap ${
                    targetKills === 50
                      ? 'border-[#6366F1] bg-[#4338CA] text-white'
                      : 'border-[#232A3E] bg-[#0B0E17] text-[#CBD5E1]'
                  }`}
                >
                  50 Kills (Quick)
                </button>
              </div>

              <p className="mt-3 font-mono text-xs text-[#94A3B8] tabular-nums">
                Record: {savedStats.matchesWon} Wins / {savedStats.matchesPlayed} Battles · Best Kills: {savedStats.bestPlayerKills}
              </p>

              <button
                type="button"
                onClick={() => resetAndStartGame(targetKills)}
                className="mt-5 inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#4338CA] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#3730A3] whitespace-nowrap"
              >
                <Swords className="h-4 w-4" />
                <span>Start Game ({targetKills} Kills War)</span>
              </button>
            </div>
          </div>
        )}

        {/* Pause Overlay */}
        {gameState === 'PAUSED' && (
          <div className="absolute inset-0 flex items-center justify-center bg-[#0B0E17]/75 p-4 backdrop-blur-xs">
            <div className="w-full max-w-sm rounded-2xl border border-[#232A3E] bg-[#131724] p-6 text-center text-white">
              <h3 className="font-display text-xl font-bold">Jang Ruki Hui Hai (Paused)</h3>
              <p className="mt-1 font-mono text-xs text-[#94A3B8] tabular-nums">
                Blue {blueKills} vs Red {redKills} (Goal: {targetKills})
              </p>
              <div className="mt-5 flex flex-col gap-2.5">
                <button
                  type="button"
                  onClick={() => setGameState('PLAYING')}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#4338CA] px-5 text-sm font-semibold text-white"
                >
                  <Play className="h-4 w-4" />
                  <span>Resume Battle</span>
                </button>
                <button
                  type="button"
                  onClick={() => resetAndStartGame(targetKills)}
                  className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl border border-[#232A3E] bg-[#0B0E17] px-5 text-sm font-semibold text-[#CBD5E1]"
                >
                  <RotateCcw className="h-4 w-4" />
                  <span>Restart Match</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Game Over / Victory Summary Modal */}
        {gameState === 'GAME_OVER' && (
          <div className="absolute inset-0 flex items-center justify-center bg-[#0B0E17]/82 p-4 backdrop-blur-xs">
            <div className="w-full max-w-md rounded-2xl border border-[#232A3E] bg-[#131724] p-6 text-center text-white">
              <div
                className={`mx-auto flex h-12 w-12 items-center justify-center rounded-2xl ${
                  winner === 'blue' ? 'bg-emerald-600' : 'bg-[#DC2626]'
                }`}
              >
                <Trophy className="h-6 w-6 text-white" />
              </div>
              <h3 className="mt-3 font-display text-2xl font-bold">
                {winner === 'blue' ? 'Fort Fatah! Team Blue Jeet Gayi!' : 'Team Red Jeet Gayi!'}
              </h3>
              <p className="mt-1 text-sm text-[#CBD5E1]">
                {winner === 'blue'
                  ? `Aapki fauj ne sabse pehle ${targetKills} kills poore karke dushman ke Fort par jhanda lehra diya!`
                  : `Dushman fauj ne ${targetKills} kills pehle poore kar liye. Dobara jang shuru karein!`}
              </p>

              <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl border border-[#232A3E] bg-[#0B0E17] p-3 font-mono text-xs tabular-nums">
                <div>
                  <p className="text-[#94A3B8]">Blue / Red</p>
                  <p className="mt-0.5 font-bold text-white">
                    {blueKills} / {redKills}
                  </p>
                </div>
                <div>
                  <p className="text-[#94A3B8]">Aapke Kills</p>
                  <p className="mt-0.5 font-bold text-emerald-400">{playerStats.kills}</p>
                </div>
                <div>
                  <p className="text-[#94A3B8]">Match Time</p>
                  <p className="mt-0.5 font-bold text-white">{formatTimer(matchElapsedSec)}</p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => resetAndStartGame(targetKills)}
                className="mt-5 inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#4338CA] px-5 text-sm font-semibold text-white hover:bg-[#3730A3] whitespace-nowrap"
              >
                <RotateCcw className="h-4 w-4" />
                <span>Play Again</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Controls Deck: Weapons (Talwar, Teer, Haath, Horse) + Touch Pad */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#E5E8F0] bg-white p-4 dark:border-[#232A3E] dark:bg-[#131724]">
        {/* Touch Move Pad (Great on Mobile & Tablet) */}
        <div className="flex items-center gap-4">
          <div
            onPointerDown={handleJoystickStart}
            onPointerMove={handleJoystickMove}
            onPointerUp={handleJoystickEnd}
            onPointerCancel={handleJoystickEnd}
            title="Drag to move warrior (ya WASD / Arrow keys)"
            className="relative flex h-20 w-20 cursor-grab items-center justify-center rounded-full border-2 border-dashed border-[#CBD2E1] bg-[#F6F7FB] touch-none select-none active:cursor-grabbing dark:border-[#2E3856] dark:bg-[#0B0E17]"
          >
            <div className="h-8 w-8 rounded-full bg-[#4338CA] text-[10px] font-bold text-white flex items-center justify-center">
              MOVE
            </div>
          </div>

          <div className="text-xs leading-relaxed text-[#525B6D] dark:text-[#94A3B8]">
            <p className="font-semibold text-[#111827] dark:text-white">
              Controls (PC &amp; Mobile)
            </p>
            <p>Move: WASD / Arrows / Touch Pad · Aim &amp; Attack: Click or Space</p>
            <p>Keys: 1 Talwar · 2 Teer · 3 Haath · H Horse · Shift Charge</p>
          </div>
        </div>

        {/* Tactile Weapon & Action Switcher */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => selectWeapon('sword')}
            className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              playerStats.weapon === 'sword'
                ? 'border-[#4338CA] bg-[#4338CA] text-white'
                : 'border-[#E5E8F0] bg-[#F6F7FB] text-[#111827] dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-[#E2E8F0]'
            }`}
          >
            <Swords className="h-4 w-4" />
            <span>1. Talwar</span>
          </button>

          <button
            type="button"
            onClick={() => selectWeapon('bow')}
            className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              playerStats.weapon === 'bow'
                ? 'border-[#4338CA] bg-[#4338CA] text-white'
                : 'border-[#E5E8F0] bg-[#F6F7FB] text-[#111827] dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-[#E2E8F0]'
            }`}
          >
            <Flag className="h-4 w-4" />
            <span>2. Teer-Kaman</span>
          </button>

          <button
            type="button"
            onClick={() => selectWeapon('hand')}
            className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              playerStats.weapon === 'hand'
                ? 'border-[#4338CA] bg-[#4338CA] text-white'
                : 'border-[#E5E8F0] bg-[#F6F7FB] text-[#111827] dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-[#E2E8F0]'
            }`}
          >
            <Shield className="h-4 w-4" />
            <span>3. Haath</span>
          </button>

          <button
            type="button"
            onClick={togglePlayerHorse}
            className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              playerStats.onHorse
                ? 'border-amber-500 bg-amber-500 text-white'
                : 'border-[#E5E8F0] bg-[#F6F7FB] text-[#111827] dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-[#E2E8F0]'
            }`}
          >
            <span>H. {playerStats.onHorse ? 'Horse ON' : 'Mount Horse'}</span>
          </button>

          <button
            type="button"
            onPointerDown={() => {
              if (gameState === 'PLAYING') inputRef.current.attackHeld = true;
            }}
            onPointerUp={() => {
              inputRef.current.attackHeld = false;
            }}
            onPointerLeave={() => {
              inputRef.current.attackHeld = false;
            }}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#DC2626] px-4 py-2 text-xs font-semibold text-white hover:bg-[#B91C1C] whitespace-nowrap shrink-0"
          >
            <Swords className="h-4 w-4" />
            <span>ATTACK</span>
          </button>

          <button
            type="button"
            onClick={triggerPlayerDash}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#E5E8F0] bg-[#F6F7FB] px-3.5 py-2 text-xs font-semibold text-[#111827] hover:border-[#4338CA] whitespace-nowrap shrink-0 dark:border-[#232A3E] dark:bg-[#0B0E17] dark:text-white"
          >
            <Zap className="h-4 w-4 text-amber-500" />
            <span>Charge</span>
          </button>
        </div>
      </div>
    </div>
  );
}
