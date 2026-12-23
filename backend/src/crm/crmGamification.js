import { randomUUID } from "node:crypto";
import { getPool } from "../db.js";
import { getSiteConfig, setSiteConfig } from "../siteConfig.js";

const RULES_KEY = "crm_gamification_rules";

export const DEFAULT_GAMIFICATION_RULES = {
  events: {
    disposition_logged: 5,
    task_completed: 8,
    handoff_accepted: 15,
    qualification_complete: 20,
  },
  dailyCap: 200,
  mechanics: {
    levels: true,
    streaks: true,
    leaderboard: true,
    missions: false,
    rewardsStore: true,
  },
  levelXpStep: 100,
  rewards: [
    {
      id: "coffee_voucher",
      title: "Coffee voucher",
      description: "₹300 café credit · ops fulfills within 48h",
      xpCost: 180,
      active: true,
    },
    {
      id: "late_start",
      title: "Late start pass",
      description: "One 11:00 IST start (team lead approves)",
      xpCost: 320,
      active: true,
    },
    {
      id: "team_kudos",
      title: "Team kudos spotlight",
      description: "Featured in Monday digest (G5)",
      xpCost: 120,
      active: true,
    },
  ],
};

function levelFromXp(xp, step = 100) {
  return Math.max(1, Math.floor(Math.sqrt(Math.max(0, xp) / step)) + 1);
}

function xpToNextLevel(xp, step = 100) {
  const level = levelFromXp(xp, step);
  const nextThreshold = level * level * step;
  return Math.max(0, nextThreshold - xp);
}

export async function getGamificationRules() {
  const value = await getSiteConfig(RULES_KEY);
  if (!value || typeof value !== "object") {
    return {
      ...DEFAULT_GAMIFICATION_RULES,
      rewards: [...DEFAULT_GAMIFICATION_RULES.rewards],
    };
  }
  const rewards = Array.isArray(value.rewards)
    ? value.rewards
    : [...DEFAULT_GAMIFICATION_RULES.rewards];
  return { ...DEFAULT_GAMIFICATION_RULES, ...value, rewards };
}

export async function setGamificationRules(patch, actorId = "") {
  const current = await getGamificationRules();
  const next = {
    ...current,
    ...patch,
    events: { ...current.events, ...(patch.events ?? {}) },
    mechanics: { ...current.mechanics, ...(patch.mechanics ?? {}) },
    rewards: Array.isArray(patch.rewards) ? patch.rewards : current.rewards,
  };
  await setSiteConfig(RULES_KEY, next);
  return { rules: next, updatedBy: actorId };
}

export async function redeemGamificationReward(username, rewardId) {
  const pool = getPool();
  if (!pool || !username) return { error: "Database required.", status: 503 };

  const rules = await getGamificationRules();
  if (!rules.mechanics?.rewardsStore) {
    return { error: "Rewards store is disabled.", status: 403 };
  }

  const reward = (rules.rewards ?? []).find((r) => r.id === rewardId && r.active !== false);
  if (!reward) return { error: "Reward not found.", status: 404 };

  const cost = Number(reward.xpCost ?? 0);
  if (!Number.isFinite(cost) || cost <= 0) {
    return { error: "Invalid reward cost.", status: 400 };
  }

  const totals = await pool.query(`SELECT total_xp FROM crm_xp_totals WHERE username = $1`, [
    username,
  ]);
  const totalXp = totals.rows[0]?.total_xp ?? 0;
  if (totalXp < cost) {
    return { error: "Not enough XP.", status: 400, totalXp, xpCost: cost };
  }

  const id = randomUUID();
  await pool.query(
    `INSERT INTO crm_reward_redemptions (id, username, reward_id, reward_title, xp_spent, status)
     VALUES ($1, $2, $3, $4, $5, 'requested')`,
    [id, username, reward.id, String(reward.title ?? reward.id), cost],
  );

  await pool.query(
    `INSERT INTO crm_xp_ledger (id, username, event_type, points, reference_id)
     VALUES ($1, $2, 'reward_redeem', $3, $4)`,
    [randomUUID(), username, -cost, id],
  );
  await pool.query(
    `UPDATE crm_xp_totals SET total_xp = GREATEST(0, total_xp - $2), updated_at = NOW()
     WHERE username = $1`,
    [username, cost],
  );

  const after = await pool.query(`SELECT total_xp, level FROM crm_xp_totals WHERE username = $1`, [
    username,
  ]);
  const newTotal = after.rows[0]?.total_xp ?? 0;
  await pool.query(`UPDATE crm_xp_totals SET level = $2 WHERE username = $1`, [
    username,
    levelFromXp(newTotal, rules.levelXpStep ?? 100),
  ]);

  return {
    redemption: {
      id,
      rewardId: reward.id,
      title: reward.title,
      xpSpent: cost,
      status: "requested",
    },
    totalXp: newTotal,
  };
}

async function dailyXpSoFar(pool, username) {
  const result = await pool.query(
    `SELECT COALESCE(SUM(points), 0)::int AS n FROM crm_xp_ledger
     WHERE username = $1 AND reversed_at IS NULL
       AND created_at >= date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata')`,
    [username],
  );
  return result.rows[0]?.n ?? 0;
}

async function bumpStreak(pool, username) {
  const today = new Date();
  const todayStr = today.toISOString().slice(0, 10);
  const row = await pool.query(`SELECT * FROM crm_xp_totals WHERE username = $1`, [username]);
  const cur = row.rows[0];
  if (!cur) {
    await pool.query(
      `INSERT INTO crm_xp_totals (username, streak_days, last_activity_date)
       VALUES ($1, 1, $2)`,
      [username, todayStr],
    );
    return;
  }
  if (cur.streak_paused_until && new Date(cur.streak_paused_until) > today) {
    return;
  }
  const last = cur.last_activity_date ? String(cur.last_activity_date).slice(0, 10) : null;
  let streak = cur.streak_days ?? 0;
  if (last === todayStr) return;
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  const yStr = yesterday.toISOString().slice(0, 10);
  streak = last === yStr ? streak + 1 : 1;
  await pool.query(
    `UPDATE crm_xp_totals SET streak_days = $2, last_activity_date = $3, updated_at = NOW()
     WHERE username = $1`,
    [username, streak, todayStr],
  );
}

export async function awardXp(username, eventType, referenceId = "", pointsOverride = null) {
  const pool = getPool();
  if (!pool || !username) return { skipped: true, reason: "no_db" };

  const rules = await getGamificationRules();
  const base =
    pointsOverride != null ? pointsOverride : Number(rules.events?.[eventType] ?? 0);
  if (!base) return { skipped: true, reason: "no_points" };

  const daily = await dailyXpSoFar(pool, username);
  const cap = Number(rules.dailyCap) || 200;
  const points = daily >= cap ? 0 : Math.min(base, cap - daily);
  if (points <= 0) return { skipped: true, reason: "daily_cap" };

  const ref = String(referenceId ?? "").slice(0, 120);
  const id = randomUUID();
  try {
    await pool.query(
      `INSERT INTO crm_xp_ledger (id, username, event_type, points, reference_id)
       VALUES ($1, $2, $3, $4, $5)`,
      [id, username, eventType, points, ref],
    );
  } catch (err) {
    if (String(err?.code) === "23505") return { skipped: true, reason: "duplicate" };
    throw err;
  }

  await pool.query(
    `INSERT INTO crm_xp_totals (username, total_xp, level)
     VALUES ($1, $2, 1)
     ON CONFLICT (username) DO UPDATE SET
       total_xp = crm_xp_totals.total_xp + EXCLUDED.total_xp,
       updated_at = NOW()`,
    [username, points],
  );

  const totalRow = await pool.query(`SELECT total_xp FROM crm_xp_totals WHERE username = $1`, [
    username,
  ]);
  const totalXp = totalRow.rows[0]?.total_xp ?? points;
  await pool.query(
    `UPDATE crm_xp_totals SET level = $2 WHERE username = $1`,
    [username, levelFromXp(totalXp, rules.levelXpStep ?? 100)],
  );

  if (rules.mechanics?.streaks) {
    await bumpStreak(pool, username);
  }

  return { awarded: points, eventType, totalXp };
}

export async function getMeGamification(username) {
  const pool = getPool();
  const rules = await getGamificationRules();
  if (!pool) {
    return {
      username,
      totalXp: 0,
      level: 1,
      xpToNextLevel: rules.levelXpStep ?? 100,
      streakDays: 0,
      streakPausedUntil: null,
      rules,
      recentEvents: [],
      leaderboardRank: null,
    };
  }

  const totals = await pool.query(`SELECT * FROM crm_xp_totals WHERE username = $1`, [username]);
  const t = totals.rows[0];
  const totalXp = t?.total_xp ?? 0;
  const level = t?.level ?? levelFromXp(totalXp, rules.levelXpStep ?? 100);

  const recent = await pool.query(
    `SELECT event_type, points, reference_id, created_at
     FROM crm_xp_ledger WHERE username = $1 AND reversed_at IS NULL
     ORDER BY created_at DESC LIMIT 15`,
    [username],
  );

  const rankRes = await pool.query(
    `SELECT COUNT(*)::int + 1 AS rank FROM crm_xp_totals WHERE total_xp > $1`,
    [totalXp],
  );

  return {
    username,
    totalXp,
    level,
    xpToNextLevel: xpToNextLevel(totalXp, rules.levelXpStep ?? 100),
    streakDays: t?.streak_days ?? 0,
    streakPausedUntil: t?.streak_paused_until
      ? String(t.streak_paused_until).slice(0, 10)
      : null,
    rules,
    recentEvents: recent.rows.map((r) => ({
      eventType: r.event_type,
      points: r.points,
      referenceId: r.reference_id,
      createdAt: r.created_at?.toISOString?.() ?? r.created_at,
    })),
    leaderboardRank: rankRes.rows[0]?.rank ?? null,
  };
}

/** Leaderboard shows XP only — never payout amounts (PRD §13). */
export async function getXpLeaderboard({ teamUsernames = [], limit = 10 } = {}) {
  const pool = getPool();
  if (!pool) return [];
  const params = [limit];
  let filter = "";
  if (teamUsernames.length) {
    params.push(teamUsernames);
    filter = ` WHERE x.username = ANY($2::text[])`;
  }
  const result = await pool.query(
    `SELECT x.username, x.total_xp, x.level, x.streak_days, u.display_name
     FROM crm_xp_totals x
     LEFT JOIN admin_users u ON LOWER(u.username) = LOWER(x.username)
     ${filter}
     ORDER BY x.total_xp DESC
     LIMIT $1`,
    params,
  );
  return result.rows.map((r, i) => ({
    rank: i + 1,
    username: r.username,
    displayName: r.display_name || r.username,
    totalXp: r.total_xp ?? 0,
    level: r.level ?? 1,
    streakDays: r.streak_days ?? 0,
  }));
}

export async function listRewardRedemptions({ status = "requested", limit = 50 } = {}) {
  const pool = getPool();
  if (!pool) return [];

  const st = String(status ?? "").trim() || "requested";
  const cap = Math.min(100, Math.max(1, Number(limit) || 50));
  const result = await pool.query(
    `SELECT r.*, u.display_name
     FROM crm_reward_redemptions r
     LEFT JOIN admin_users u ON LOWER(u.username) = LOWER(r.username)
     WHERE r.status = $1
     ORDER BY r.created_at ASC
     LIMIT $2`,
    [st, cap],
  );

  return result.rows.map((row) => ({
    id: row.id,
    username: row.username,
    displayName: row.display_name || row.username,
    rewardId: row.reward_id,
    rewardTitle: row.reward_title,
    xpSpent: row.xp_spent,
    status: row.status,
    adminNote: row.admin_note ?? "",
    fulfilledBy: row.fulfilled_by ?? null,
    fulfilledAt: row.fulfilled_at?.toISOString?.() ?? null,
    createdAt: row.created_at?.toISOString?.() ?? row.created_at,
  }));
}

export async function patchRewardRedemption(id, body, actorId = "") {
  const pool = getPool();
  if (!pool || !id) return { error: "Database required.", status: 503 };

  const nextStatus = String(body?.status ?? "").trim().toLowerCase();
  if (!["fulfilled", "cancelled"].includes(nextStatus)) {
    return { error: "status must be fulfilled or cancelled.", status: 400 };
  }

  const note = String(body?.adminNote ?? body?.note ?? "").slice(0, 2000);
  const row = await pool.query(`SELECT * FROM crm_reward_redemptions WHERE id = $1`, [id]);
  const redemption = row.rows[0];
  if (!redemption) return { error: "Redemption not found.", status: 404 };
  if (redemption.status !== "requested") {
    return { error: "Redemption already processed.", status: 400 };
  }

  const now = new Date().toISOString();
  await pool.query(
    `UPDATE crm_reward_redemptions
     SET status = $2, admin_note = $3, fulfilled_by = $4, fulfilled_at = $5
     WHERE id = $1`,
    [id, nextStatus, note, actorId || null, now],
  );

  if (nextStatus === "cancelled") {
    const xp = Number(redemption.xp_spent ?? 0);
    if (xp > 0) {
      await pool.query(
        `INSERT INTO crm_xp_ledger (id, username, event_type, points, reference_id)
         VALUES ($1, $2, 'reward_refund', $3, $4)`,
        [randomUUID(), redemption.username, xp, id],
      );
      await pool.query(
        `UPDATE crm_xp_totals SET total_xp = total_xp + $2, updated_at = NOW()
         WHERE username = $1`,
        [redemption.username, xp],
      );
      const rules = await getGamificationRules();
      const totalRow = await pool.query(`SELECT total_xp FROM crm_xp_totals WHERE username = $1`, [
        redemption.username,
      ]);
      const totalXp = totalRow.rows[0]?.total_xp ?? xp;
      await pool.query(`UPDATE crm_xp_totals SET level = $2 WHERE username = $1`, [
        redemption.username,
        levelFromXp(totalXp, rules.levelXpStep ?? 100),
      ]);
    }
  }

  return {
    redemption: {
      id,
      status: nextStatus,
      adminNote: note,
      fulfilledBy: actorId || null,
      fulfilledAt: now,
    },
  };
}

export async function countPendingRewardRedemptions() {
  const pool = getPool();
  if (!pool) return 0;
  const result = await pool.query(
    `SELECT COUNT(*)::int AS n FROM crm_reward_redemptions WHERE status = 'requested'`,
  );
  return result.rows[0]?.n ?? 0;
}

export async function pauseStreakForLeave(username, untilDate) {
  const pool = getPool();
  if (!pool) return { ok: false };
  await pool.query(
    `INSERT INTO crm_xp_totals (username) VALUES ($1) ON CONFLICT (username) DO NOTHING`,
    [username],
  );
  await pool.query(
    `UPDATE crm_xp_totals SET streak_paused_until = $2, updated_at = NOW() WHERE username = $1`,
    [username, untilDate],
  );
  return { ok: true };
}